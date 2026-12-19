import type { Activity, Attraction, ForecastDay, Interest } from '@/data/types';
import { addDays, addMinutes, minutesOf } from '@/lib/dates';
import { distanceKm } from '@/lib/geo';
import { isRainy } from '@/lib/weather';

/**
 * Itinerary rules from docs/business-rules.md. These run on the device with sample data now;
 * Phase 4 moves the same logic into the generateItinerary / optimizeItinerary Cloud Functions.
 */

const DAY_START = '09:00';
const LAST_START = '19:00';
const TRAVEL_GAP_MIN = 30;

export function scoreAttraction(a: Attraction, interests: Interest[], favoriteIds: Set<string>): number {
  const matches = a.interests.filter((i) => interests.includes(i)).length;
  return 3 * matches + (favoriteIds.has(a.id) ? 2 : 0) + (a.hasWiki === false ? 0 : 1); // +1 if it has a Wikipedia article
}

/** Recalculates start times from 09:00 with a 30-minute travel gap; drops activities that would start after 19:00. */
export function assignTimes<T extends { durationMin: number }>(items: T[]): (T & { startTime: string; order: number })[] {
  let clock = DAY_START;
  const out: (T & { startTime: string; order: number })[] = [];
  for (const item of items) {
    if (minutesOf(clock) > minutesOf(LAST_START)) break;
    out.push({ ...item, startTime: clock, order: out.length + 1 });
    clock = addMinutes(clock, item.durationMin + TRAVEL_GAP_MIN);
  }
  return out;
}

type GenerateInput = {
  tripId: string;
  startDate: string;
  tripDays: number;
  attractions: Attraction[];
  interests: Interest[];
  favoriteIds: Set<string>;
  dailyLimit: number;
  forecast: ForecastDay[];
  keepManual?: Activity[]; // manual activities stay in their slots on a regenerate
  makeId: () => string;
};

export function generateItinerary(input: GenerateInput): Activity[] {
  const { tripId, startDate, tripDays, attractions, interests, favoriteIds, dailyLimit, forecast, makeId } = input;
  const keep = input.keepManual ?? [];
  const used = new Set(keep.map((a) => a.attractionId));
  const ranked = [...attractions].sort(
    (a, b) => scoreAttraction(b, interests, favoriteIds) - scoreAttraction(a, interests, favoriteIds),
  );
  const byId = new Map(attractions.map((a) => [a.id, a]));
  const result: Activity[] = [];

  for (let day = 1; day <= tripDays; day++) {
    const date = addDays(startDate, day - 1);
    const fc = forecast.find((f) => f.date === date);
    const rainy = fc ? isRainy(fc) : false;
    const manual = keep.filter((a) => a.dayIndex === day);
    const slots = Math.max(0, dailyLimit - manual.length);
    const unused = ranked.filter((a) => !used.has(a.id));
    const pool = rainy ? [...unused.filter((a) => a.indoor), ...unused.filter((a) => !a.indoor)] : unused;
    const seed = pool[0];
    const picked: Attraction[] = [];
    if (seed && slots > 0) {
      picked.push(seed);
      used.add(seed.id);
      for (const radius of [2, 4]) {
        const near = pool
          .filter((a) => !used.has(a.id) && distanceKm(seed.lat, seed.lon, a.lat, a.lon) <= radius)
          .sort((a, b) => distanceKm(seed.lat, seed.lon, a.lat, a.lon) - distanceKm(seed.lat, seed.lon, b.lat, b.lon));
        for (const a of near) {
          if (picked.length >= slots) break;
          picked.push(a);
          used.add(a.id);
        }
        if (picked.length >= slots) break;
      }
    }
    const dayItems = [
      ...manual.map((m) => ({ ...m })),
      ...picked.map((a) => ({
        id: makeId(),
        tripId,
        dayIndex: day,
        attractionId: a.id,
        startTime: DAY_START,
        durationMin: a.durationMin,
        order: 0,
        source: 'generated' as const,
      })),
    ];
    const ordered = orderByNearest(dayItems, byId);
    result.push(...assignTimes(ordered));
  }
  return result;
}

/** Keeps the first activity, then always visits the nearest remaining one (optimizeItinerary). */
export function orderByNearest<T extends { attractionId: string }>(items: T[], byId: Map<string, Attraction>): T[] {
  if (items.length <= 2) return items;
  const remaining = [...items];
  const ordered = [remaining.shift() as T];
  while (remaining.length) {
    const last = byId.get(ordered[ordered.length - 1].attractionId);
    let best = 0;
    let bestDist = Infinity;
    remaining.forEach((item, i) => {
      const a = byId.get(item.attractionId);
      const d = last && a ? distanceKm(last.lat, last.lon, a.lat, a.lon) : 0;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    ordered.push(remaining.splice(best, 1)[0]);
  }
  return ordered;
}

/** Total straight-line walking distance for a day's activities, in km. */
export function dayDistanceKm(items: { attractionId: string }[], byId: Map<string, Attraction>): number {
  let total = 0;
  for (let i = 1; i < items.length; i++) {
    const a = byId.get(items[i - 1].attractionId);
    const b = byId.get(items[i].attractionId);
    if (a && b) total += distanceKm(a.lat, a.lon, b.lat, b.lon);
  }
  return total;
}

export type SwapSuggestion = { activityId: string; from: Attraction; to: Attraction | null };

/** Rain-swap: for each outdoor activity, the highest-scoring unused indoor attraction within 3 km. */
export function rainSwapSuggestions(
  dayActivities: Activity[],
  allTripActivities: Activity[],
  attractions: Attraction[],
  interests: Interest[],
  favoriteIds: Set<string>,
): SwapSuggestion[] {
  const byId = new Map(attractions.map((a) => [a.id, a]));
  const used = new Set(allTripActivities.map((a) => a.attractionId));
  const out: SwapSuggestion[] = [];
  for (const act of dayActivities) {
    const from = byId.get(act.attractionId);
    if (!from || from.indoor) continue;
    const candidates = attractions
      .filter((a) => a.indoor && !used.has(a.id) && distanceKm(from.lat, from.lon, a.lat, a.lon) <= 3)
      .sort((a, b) => scoreAttraction(b, interests, favoriteIds) - scoreAttraction(a, interests, favoriteIds));
    const to = candidates[0] ?? null;
    if (to) used.add(to.id);
    out.push({ activityId: act.id, from, to });
  }
  return out;
}

/** Returns a message if two activities overlap, else null (updateActivities check). */
export function findOverlap(items: { startTime: string; durationMin: number }[]): string | null {
  const sorted = [...items].sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime));
  for (let i = 1; i < sorted.length; i++) {
    const prevEnd = minutesOf(sorted[i - 1].startTime) + sorted[i - 1].durationMin;
    if (minutesOf(sorted[i].startTime) < prevEnd) return 'Two activities overlap. Move one and try again.';
  }
  return null;
}

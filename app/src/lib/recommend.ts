import { ATTRACTIONS } from '@/data/mock';
import type { Attraction, Interest, PackingItem, Activity, Member, Trip } from '@/data/types';
import { scoreAttraction } from '@/lib/itinerary';

/** recommendAttractions: ranks places by the user's interests, with a 0-100 match. */
export function recommendAttractions(
  interests: Interest[],
  favorites: string[],
  destinationId?: string,
  attractions: Attraction[] = ATTRACTIONS,
): (Attraction & { match: number })[] {
  const favs = new Set(favorites);
  const pool = destinationId ? attractions.filter((a) => a.destinationId === destinationId) : attractions;
  const maxScore = 3 * Math.max(1, interests.length) + 3;
  return pool
    .map((a) => ({ ...a, match: Math.min(99, Math.round((scoreAttraction(a, interests, favs) / maxScore) * 100) + 40) }))
    .sort((a, b) => b.match - a.match);
}

/** "Ready" figure on the trip pass: itinerary, packing, budget and crew, each a quarter. */
export function tripReadiness(trip: Trip, activities: Activity[], packing: PackingItem[], members: Member[]): number {
  const hasPlan = activities.length > 0 ? 1 : 0;
  const packed = packing.length ? packing.filter((p) => p.completed).length / packing.length : 0;
  const budget = trip.budgetMinor > 0 ? 1 : 0;
  const crew = members.length ? members.filter((m) => m.status === 'accepted').length / members.length : 1;
  return Math.round(((hasPlan + packed + budget + crew) / 4) * 100);
}

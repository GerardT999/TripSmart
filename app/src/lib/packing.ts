import type { Currency, ForecastDay, Interest, PackingItem } from '@/data/types';
import { weekday } from '@/lib/dates';
import { isRainy } from '@/lib/weather';

export type PackingSuggestion = { label: string; reason: string };

type Input = {
  tripDays: number;
  forecast: ForecastDay[]; // only days inside the trip; empty if beyond the forecast
  interests: Interest[];
  tripCurrency: Currency;
  homeCurrency: Currency;
};

/** Packing rules from docs/business-rules.md. */
export function suggestPacking({ tripDays, forecast, interests, tripCurrency, homeCurrency }: Input): PackingSuggestion[] {
  const out: PackingSuggestion[] = [];
  const add = (label: string, reason: string) => out.push({ label, reason });

  for (const label of ['Phone charger', 'Toiletries', 'ID or passport', 'Travel documents']) add(label, 'Every trip');

  const n = Math.min(tripDays, 7);
  const lengthReason = `${tripDays}-day trip`;
  add(`Underwear ×${n}`, lengthReason);
  add(`Socks ×${n}`, lengthReason);
  add(`Shirts ×${Math.ceil(n * 0.8)}`, lengthReason);
  add(`Pants ×${Math.ceil(n / 3)}`, lengthReason);
  add('Sleepwear', lengthReason);

  if (tripDays > 7) {
    add('Laundry bag', 'Long trip: plan a laundry day');
    add('Travel detergent', 'Long trip: plan a laundry day');
  }

  const rainyDay = forecast.find(isRainy);
  if (rainyDay) {
    const reason = `Rain ${weekday(rainyDay.date)}`;
    for (const label of ['Umbrella', 'Rain jacket', 'Waterproof shoes']) add(label, reason);
  }
  const hotDay = forecast.find((d) => d.high >= 25);
  if (hotDay) {
    const reason = `Hot ${weekday(hotDay.date)}`;
    for (const label of ['Sunscreen', 'Sunglasses', 'Hat', 'Water bottle']) add(label, reason);
  }
  if (forecast.some((d) => d.low <= 10)) {
    for (const label of ['Warm jacket', 'Sweater']) add(label, 'Cool evenings');
  }
  const freezing = forecast.find((d) => d.low <= 0);
  if (freezing) {
    const reason = `Freezing ${weekday(freezing.date)}`;
    for (const label of ['Gloves', 'Beanie', 'Scarf']) add(label, reason);
  }

  if (interests.includes('nature')) {
    add('Walking shoes', 'Nature activities');
    add('Small backpack', 'Nature activities');
  }
  if (interests.includes('nightlife')) add('Evening outfit', 'Nights out');

  if (tripCurrency !== homeCurrency) {
    const reason = `Paying in ${tripCurrency}`;
    add(`Some cash in ${tripCurrency}`, reason);
    add('Card with no foreign fees', reason);
  }
  return out;
}

const MAX_ITEMS = 60;

/**
 * Merge rules: never touch manual or ticked items; drop unticked suggested items that no
 * longer match; add new suggestions whose label isn't already on the list (case-insensitive).
 */
export function mergePacking(
  existing: PackingItem[],
  suggestions: PackingSuggestion[],
  tripId: string,
  makeId: () => string,
): PackingItem[] {
  const suggestedLabels = new Set(suggestions.map((s) => s.label.toLowerCase()));
  const kept = existing.filter(
    (i) => i.source === 'manual' || i.completed || suggestedLabels.has(i.label.toLowerCase()),
  );
  const keptLabels = new Set(kept.map((i) => i.label.toLowerCase()));
  const added: PackingItem[] = suggestions
    .filter((s) => !keptLabels.has(s.label.toLowerCase()))
    .map((s) => ({ id: makeId(), tripId, label: s.label, completed: false, source: 'suggested', reason: s.reason }));
  return [...kept, ...added].slice(0, MAX_ITEMS);
}

import { FIXED_HOLIDAYS } from '@/data/mock';
import type { Holiday } from '@/data/types';
import { parseISODate } from '@/lib/dates';

function yearOf(iso: string): number {
  return parseISODate(iso).getFullYear();
}

/** Sample-mode holidays for a country in the given years. */
export function sampleHolidays(countryCode: string, years: number[]): Holiday[] {
  const list = FIXED_HOLIDAYS[countryCode] ?? [];
  return years.flatMap((y) => list.map((h) => ({ date: `${y}-${h.md}`, name: h.name })));
}

/**
 * Holidays between two dates (inclusive). Pass the country's list (Nager.Date via the
 * catalog) or, in sample mode and tests, a country code.
 */
export function holidaysBetween(source: Holiday[] | string, start: string, end: string): Holiday[] {
  const list =
    typeof source === 'string'
      ? sampleHolidays(source, Array.from({ length: yearOf(end) - yearOf(start) + 1 }, (_, i) => yearOf(start) + i))
      : source;
  return list.filter((h) => h.date >= start && h.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}

/** The next holiday on or after `from`, looking up to a year ahead. */
export function nextHoliday(source: Holiday[] | string, from: string): Holiday | null {
  const y = yearOf(from);
  return holidaysBetween(source, from, `${y + 1}-12-31`)[0] ?? null;
}

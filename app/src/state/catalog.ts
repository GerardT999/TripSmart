import * as Mock from '@/data/mock';
import type { Attraction, Destination, ForecastDay, Holiday } from '@/data/types';
import { sampleHolidays } from '@/lib/holidays';
import { SAMPLE_RATES, type Rates } from '@/lib/money';

/**
 * Places, weather, holidays and rates the app has loaded. In live mode it fills from
 * getMyData (places on the user's trips) and from each API screen as it loads.
 * In sample mode it starts with the sample data.
 */
export type Catalog = {
  destinations: Record<string, Destination>;
  attractions: Record<string, Attraction>;
  forecasts: Record<string, { days: ForecastDay[]; fetchedAt: string }>; // by destination id
  holidays: Record<string, Holiday[]>; // by country code, this year and next
  rates: { rates: Rates; date: string; fetchedAt: string } | null;
};

export type CatalogPatch = {
  destinations?: Destination[];
  attractions?: Attraction[];
  forecasts?: Record<string, { days: ForecastDay[]; fetchedAt: string }>;
  holidays?: Record<string, Holiday[]>;
  rates?: Catalog['rates'];
};

export function emptyCatalog(): Catalog {
  return { destinations: {}, attractions: {}, forecasts: {}, holidays: {}, rates: null };
}

export function sampleCatalog(): Catalog {
  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  return mergeCatalog(emptyCatalog(), {
    destinations: Mock.DESTINATIONS,
    attractions: Mock.ATTRACTIONS,
    forecasts: Object.fromEntries(Object.entries(Mock.FORECASTS).map(([id, days]) => [id, { days, fetchedAt: now }])),
    holidays: Object.fromEntries(
      [...new Set(Mock.DESTINATIONS.map((d) => d.countryCode))].map((cc) => [cc, sampleHolidays(cc, [year, year + 1])]),
    ),
    rates: { rates: SAMPLE_RATES, date: '', fetchedAt: now },
  });
}

export function mergeCatalog(c: Catalog, patch: CatalogPatch): Catalog {
  return {
    destinations: patch.destinations
      ? { ...c.destinations, ...Object.fromEntries(patch.destinations.map((d) => [d.id, d])) }
      : c.destinations,
    attractions: patch.attractions
      ? { ...c.attractions, ...Object.fromEntries(patch.attractions.map((a) => [a.id, a])) }
      : c.attractions,
    forecasts: patch.forecasts ? { ...c.forecasts, ...patch.forecasts } : c.forecasts,
    holidays: patch.holidays ? { ...c.holidays, ...patch.holidays } : c.holidays,
    rates: patch.rates !== undefined ? patch.rates : c.rates,
  };
}

export function attractionsIn(c: Catalog, destinationId: string | undefined): Attraction[] {
  if (!destinationId) return [];
  return Object.values(c.attractions).filter((a) => a.destinationId === destinationId);
}

/** Today's rates if loaded, else the sample rates (previews only; the server saves the real rate). */
export function ratesOf(c: Catalog): Rates {
  return c.rates?.rates ?? SAMPLE_RATES;
}

/** Credit line for rates, e.g. "Exchange rates: Frankfurter, Dec 17". */
export function rateLabel(c: Catalog, mode: 'live' | 'sample'): string {
  if (mode === 'sample' || !c.rates) return 'Sample exchange rate';
  return `Exchange rates: Frankfurter${c.rates.date ? ` · ${c.rates.date}` : ''}`;
}

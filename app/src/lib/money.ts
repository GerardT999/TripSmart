import type { Currency } from '@/data/types';

export type Rates = Record<Currency, Record<Currency, number>>;

/**
 * Sample-mode rates. In live mode the app uses today's Frankfurter rates (getRates) for
 * previews, and the server saves the rate of the day with each expense (convertCurrency).
 */
export const SAMPLE_RATES: Record<Currency, Record<Currency, number>> = {
  USD: { USD: 1, EUR: 0.926 },
  EUR: { EUR: 1, USD: 1.08 },
};

/** Converts integer cents with one rounding step (docs/business-rules.md). */
export function convertMinor(amountMinor: number, from: Currency, to: Currency, rates: Rates = SAMPLE_RATES): number {
  return Math.round(amountMinor * rates[from][to]);
}

const SYMBOL: Record<Currency, string> = { USD: '$', EUR: '€' };

/** formatMoney(123456, 'EUR') -> "€1,234.56"; { whole: true } -> "€1,235". */
export function formatMoney(minor: number, currency: Currency, opts: { whole?: boolean } = {}): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const units = opts.whole ? Math.round(abs / 100) : Math.floor(abs / 100);
  const cents = abs % 100;
  const unitsText = units.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = opts.whole ? unitsText : `${unitsText}.${String(cents).padStart(2, '0')}`;
  return `${negative ? '−' : ''}${SYMBOL[currency]}${body}`;
}

/** Parses "12.50", "12,50" or "$12.50" into cents; null if invalid. */
export function parseAmountToMinor(input: string): number | null {
  const cleaned = input.replace(/[^0-9.,]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return Number.isFinite(minor) ? minor : null;
}

export function currencySymbol(currency: Currency): string {
  return SYMBOL[currency];
}

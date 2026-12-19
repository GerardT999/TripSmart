import type { ForecastDay } from '@/data/types';

const RAIN_CODES = new Set([61, 62, 63, 64, 65, 66, 67, 80, 81, 82, 95, 96, 97, 98, 99]);

/** A day is rainy at 60%+ chance of rain or with a rain/storm weather code (docs/business-rules.md). */
export function isRainy(day: ForecastDay): boolean {
  return day.precipProb >= 60 || RAIN_CODES.has(day.code);
}

/** Short label for an Open-Meteo weather code. */
export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (RAIN_CODES.has(code) && code < 95) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 95) return 'Storms';
  return 'Mixed';
}

/** Feather icon name for a weather code. */
export function weatherIcon(code: number): 'sun' | 'cloud' | 'cloud-drizzle' | 'cloud-rain' | 'cloud-snow' | 'cloud-lightning' {
  if (code <= 1) return 'sun';
  if (code >= 51 && code <= 57) return 'cloud-drizzle';
  if (code >= 71 && code <= 77) return 'cloud-snow';
  if (code >= 95) return 'cloud-lightning';
  if (RAIN_CODES.has(code)) return 'cloud-rain';
  return 'cloud';
}

export function toFahrenheit(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}

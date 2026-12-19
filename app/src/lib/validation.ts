/** Form checks shared by the auth and trip screens. Server-side checks still run in Cloud Code. */

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Enter your email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'That email doesn’t look right.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < 8) return 'Use at least 8 characters.';
  return null;
}

export function validateRequired(value: string, label: string): string | null {
  return value.trim() ? null : `Enter ${label}.`;
}

/** Simulates a network round trip for the sample-data phase. */
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

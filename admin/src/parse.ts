// Parse's prebuilt browser file (it sets window.Parse); the package's main entry doesn't
// bundle cleanly with Vite.
import 'parse/dist/parse.min.js';
import type ParseType from 'parse';

const Parse = (globalThis as unknown as { Parse: typeof ParseType }).Parse;

/**
 * Parse in the browser with the public App ID and JavaScript key only (admin/.env).
 * Never put the master key here: admin powers come from the Admin role, checked by
 * Cloud Code on every call.
 */
const APP_ID = import.meta.env.VITE_PARSE_APP_ID ?? '';
const JS_KEY = import.meta.env.VITE_PARSE_JS_KEY ?? '';
export const configured = APP_ID.length > 0 && JS_KEY.length > 0;

if (configured) {
  Parse.initialize(APP_ID, JS_KEY);
  Parse.serverURL = import.meta.env.VITE_PARSE_SERVER_URL || 'https://parseapi.back4app.com/';
}

export function run<T>(name: string, params: Record<string, unknown> = {}): Promise<T> {
  return Parse.Cloud.run(name, params) as Promise<T>;
}

export function errorText(err: unknown): string {
  const e = err as { code?: number; message?: string };
  if (e?.code === 100) return 'Can’t reach Back4App. Check your connection.';
  if (e?.code === 101) return 'Wrong email or password.';
  if (e?.code === 209) return 'Your session expired. Sign in again.';
  return e?.message || 'Something went wrong.';
}

export { Parse };

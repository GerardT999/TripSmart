import AsyncStorage from '@react-native-async-storage/async-storage';
import Parse from 'parse/react-native.js';

/**
 * Parse client for Back4App. Uses only the public App ID and JavaScript key from app/.env
 * (EXPO_PUBLIC_*). The master key never goes in the app.
 *
 * If the keys are missing, the app runs in sample mode (Phase 1 behavior), which is
 * also what the Jest tests use.
 */
const APP_ID = process.env.EXPO_PUBLIC_PARSE_APP_ID ?? '';
const JS_KEY = process.env.EXPO_PUBLIC_PARSE_JS_KEY ?? '';
const SERVER_URL = process.env.EXPO_PUBLIC_PARSE_SERVER_URL || 'https://parseapi.back4app.com/';

export const isBackendConfigured = APP_ID.length > 0 && JS_KEY.length > 0;

let initialized = false;

export function getParse(): typeof Parse {
  if (!initialized) {
    Parse.setAsyncStorage(AsyncStorage);
    Parse.initialize(APP_ID, JS_KEY);
    Parse.serverURL = SERVER_URL;
    initialized = true;
  }
  return Parse;
}

/** Plain-language message for a Parse or network error. */
export function friendlyError(err: unknown): string {
  const e = err as { code?: number; message?: string };
  switch (e?.code) {
    case 100:
      return 'Can’t reach the server right now. Check your connection and try again.';
    case 101:
      return 'Wrong email or password.';
    case 125:
      return 'Enter a valid email address.';
    case 202:
    case 203:
      return 'An account with this email already exists.';
    case 205:
      return 'No account uses this email.';
    case 209:
      return 'Your session expired. Please sign in again.';
    default:
      return e?.message || 'Something went wrong. Try again.';
  }
}

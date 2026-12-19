import { useCallback, useEffect, useState } from 'react';

import { useAppStore } from '@/state/AppStore';

export type QueryState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: T; fetchedAt: Date };

/**
 * Stand-in for a Cloud Function call. Waits briefly (so loading states show), then returns
 * `load()`. Fails when "Simulate API failure" is on in Settings, to demo the error and retry
 * states (acceptance test 9). Phase 3 replaces the body with Parse.Cloud.run(...).
 *
 * A result is tagged with the inputs it was loaded for; when the inputs change, the hook
 * reports "loading" until the new result arrives (no synchronous state reset in the effect).
 */
export function useMockQuery<T>(load: () => T, deps: unknown[], delayMs = 450): QueryState<T> & { retry: () => void } {
  const { state } = useAppStore();
  const fail = state.simulateApiFailure;
  const [attempt, setAttempt] = useState(0);
  const key = [fail, attempt, ...deps].map(String).join('|');
  const [stored, setStored] = useState<{ key: string; value: QueryState<T> } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const value: QueryState<T> = fail
        ? { status: 'error', message: 'This data is unavailable right now. Check your connection and try again.' }
        : { status: 'success', data: load(), fetchedAt: new Date() };
      setStored({ key, value });
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `key` covers fail, attempt and deps; `load` is recreated every render on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const result: QueryState<T> = stored && stored.key === key ? stored.value : { status: 'loading' };
  return { ...result, retry };
}

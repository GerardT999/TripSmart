import { useCallback, useEffect, useState } from 'react';

import type { Loaded } from '@/data/remote';
import type { QueryState } from '@/hooks/useMockQuery';
import { friendlyError } from '@/lib/parse';
import { useAppStore } from '@/state/AppStore';

const FRESH_MS = 5 * 60 * 1000;
const SAMPLE_DELAY_MS = 400;
const SAMPLE_ERROR = 'This data is unavailable right now. Check your connection and try again.';

/** Results kept while the app is open, so going back to a screen doesn't reload it. */
const memory = new Map<string, { value: QueryState<unknown>; at: number }>();

/**
 * Loads live data from a Cloud Function (live mode) or sample data (sample mode), with the
 * loading, error and retry states every API screen needs.
 *
 * - `key` names the request and its inputs; null means "nothing to load yet".
 * - Successful results are added to the catalog, so other screens can use them.
 * - The "Simulate API failure" switch is passed to the server, which fails on purpose
 *   and logs it (acceptance test 9).
 */
export function useRemote<T>(
  key: string | null,
  live: (opts: { simulateFailure: boolean }) => Promise<Loaded<T>>,
  sample: () => T,
): QueryState<T> & { retry: () => void } {
  const { state, dispatch } = useAppStore();
  const mode = state.mode;
  const fail = state.simulateApiFailure;
  const [attempt, setAttempt] = useState(0);
  const fullKey = key === null ? null : `${mode}|${fail}|${attempt}|${key}`;
  const [stored, setStored] = useState<{ key: string; value: QueryState<T> } | null>(null);

  useEffect(() => {
    if (fullKey === null) return;
    let cancelled = false;
    const remembered = memory.get(fullKey);
    const finish = (value: QueryState<T>) => {
      if (cancelled) return;
      if (value.status === 'success') memory.set(fullKey, { value, at: Date.now() });
      setStored({ key: fullKey, value });
    };

    if (remembered && Date.now() - remembered.at < FRESH_MS) {
      const timer = setTimeout(() => finish(remembered.value as QueryState<T>), 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    if (mode === 'sample') {
      const timer = setTimeout(
        () => finish(fail ? { status: 'error', message: SAMPLE_ERROR } : { status: 'success', data: sample(), fetchedAt: new Date() }),
        SAMPLE_DELAY_MS,
      );
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    live({ simulateFailure: fail })
      .then((res) => {
        if (cancelled) return;
        if (res.patch) dispatch({ type: 'mergeCatalog', patch: res.patch });
        finish({ status: 'success', data: res.data, fetchedAt: new Date(res.fetchedAt) });
      })
      .catch((err) => finish({ status: 'error', message: friendlyError(err) }));
    return () => {
      cancelled = true;
    };
    // fullKey covers every input; live and sample are recreated each render on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const result: QueryState<T> =
    fullKey !== null && stored && stored.key === fullKey ? stored.value : { status: 'loading' };
  return { ...result, retry };
}

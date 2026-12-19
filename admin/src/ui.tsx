import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { errorText } from './parse';

type Load<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: T; at: Date };

/** Loads data from a Cloud Function with loading, error and retry states. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ status: 'ok', data, at: new Date() }))
      .catch((err) => !cancelled && setState({ status: 'error', message: errorText(err) }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, ...deps]);
  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((a) => a + 1);
  }, []);
  return { state, reload };
}

export function View<T>({ load, empty, children }: { load: ReturnType<typeof useLoad<T>>; empty?: (data: T) => boolean; children: (data: T, at: Date) => ReactNode }) {
  const { state, reload } = load;
  if (state.status === 'loading') return <p className="muted" role="status">Loading…</p>;
  if (state.status === 'error')
    return (
      <div className="banner coral" role="alert">
        <strong>{state.message}</strong>
        <button onClick={reload}>Try again</button>
      </div>
    );
  if (empty && empty(state.data)) return <p className="muted">Nothing here yet.</p>;
  return (
    <>
      {children(state.data, state.at)}
      <p className="muted small">
        Updated {state.at.toLocaleTimeString()} · <button className="link" onClick={reload}>Refresh</button>
      </p>
    </>
  );
}

export function Stat({ label, value, tone }: { label: string; value: number | string; tone?: 'coral' | 'teal' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  );
}

export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');
export const day = (iso: string | null) => (iso ? iso.slice(0, 10) : '—');

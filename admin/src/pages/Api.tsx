import { useState } from 'react';

import { run } from '../parse';
import { when, useLoad, View } from '../ui';

type Data = {
  summary: { provider: string; calls: number; errors: number; cacheHitPct: number; avgMs: number }[];
  logs: { id: string; at: string; provider: string; endpoint: string; outcome: string; httpStatus: number; durationMs: number; cacheHit: boolean; error: string }[];
};

/** A6: API monitoring: usage, failures and cache hits per provider (ApiLog). */
export function Api() {
  const [outcome, setOutcome] = useState('');
  const load = useLoad(() => run<Data>('adminApiLogs', { outcome: outcome || undefined }), [outcome]);
  return (
    <>
      <h1>API monitoring</h1>
      <View load={load}>
        {(d) => (
          <>
            <h2>Last 24 hours</h2>
            <table>
              <thead><tr><th>Provider</th><th>Calls</th><th>Problems</th><th>From cache</th><th>Average time</th></tr></thead>
              <tbody>
                {d.summary.map((p) => (
                  <tr key={p.provider}><td>{p.provider}</td><td>{p.calls}</td><td className={p.errors ? 'coral-text' : ''}>{p.errors}</td><td>{p.cacheHitPct}%</td><td>{p.avgMs} ms</td></tr>
                ))}
              </tbody>
            </table>
            <h2>Recent calls</h2>
            <select value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Filter by outcome">
              <option value="">All outcomes</option>
              {['ok', 'error', 'empty', 'timeout', 'rate_limited', 'simulated', 'bad_response'].map((o) => <option key={o}>{o}</option>)}
            </select>
            <table>
              <thead><tr><th>When</th><th>Provider</th><th>Outcome</th><th>Status</th><th>Time</th><th>Cache</th><th>Details</th></tr></thead>
              <tbody>
                {d.logs.map((l) => (
                  <tr key={l.id}>
                    <td>{when(l.at)}</td><td>{l.provider}</td>
                    <td><span className={`tag ${l.outcome === 'ok' ? 'teal' : 'coral'}`}>{l.outcome}</span></td>
                    <td>{l.httpStatus || '—'}</td><td>{l.durationMs} ms</td><td>{l.cacheHit ? 'hit' : ''}</td>
                    <td className="small wrap">{l.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </View>
    </>
  );
}

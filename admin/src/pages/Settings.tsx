import { useState } from 'react';

import { errorText, run } from '../parse';
import { when, useLoad, View } from '../ui';

type Settings = { pushEnabled: boolean; simulateApiFailure: boolean };
type Action = { id: string; at: string; admin: string; action: string; target: string; details: Record<string, unknown> };

/** A8: Application settings, scheduled jobs and the admin action log. */
export function SettingsPage() {
  const settings = useLoad(() => run<Settings>('adminGetSettings'));
  const log = useLoad(() => run<{ actions: Action[] }>('adminActionLog'));
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(next: Settings) {
    setBusy(true);
    try {
      await run('adminSaveSettings', next);
      setMessage('Settings saved. They apply to everyone within 30 seconds.');
      settings.reload();
      log.reload();
    } catch (err) {
      setMessage(errorText(err));
    }
    setBusy(false);
  }

  async function runJob(name: string) {
    setBusy(true);
    try {
      const r = await run<Record<string, unknown>>('adminRunJob', { name });
      setMessage(`${name}: ${JSON.stringify(r)}`);
      log.reload();
    } catch (err) {
      setMessage(errorText(err));
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Settings</h1>
      {message && <div className="banner blue small wrap">{message}</div>}
      <View load={settings}>
        {(s) => (
          <div className="card form">
            <label className="check">
              <input type="checkbox" checked={s.pushEnabled} disabled={busy} onChange={(e) => save({ ...s, pushEnabled: e.target.checked })} />
              Send push notifications (off: alerts are saved in the app but not pushed)
            </label>
            <label className="check">
              <input type="checkbox" checked={s.simulateApiFailure} disabled={busy} onChange={(e) => save({ ...s, simulateApiFailure: e.target.checked })} />
              Simulate API failure for everyone (demo of error states)
            </label>
          </div>
        )}
      </View>
      <h2>Scheduled jobs</h2>
      <p className="muted">They run every day on their own. Run one now to test it; running it twice shows that nobody gets the same alert twice.</p>
      <div className="row">
        <button disabled={busy} onClick={() => runJob('dailyTripReminders')}>Run trip reminders now</button>
        <button disabled={busy} onClick={() => runJob('dailyWeatherCheck')}>Run weather check now</button>
      </div>
      <h2>Admin action log</h2>
      <View load={log} empty={(d) => d.actions.length === 0}>
        {(d) => (
          <table>
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
            <tbody>
              {d.actions.map((a) => (
                <tr key={a.id}><td>{when(a.at)}</td><td>{a.admin}</td><td>{a.action}</td><td>{a.target}</td><td className="small wrap">{JSON.stringify(a.details)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </View>
    </>
  );
}

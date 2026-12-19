import { useState, type FormEvent } from 'react';

import { errorText, run } from '../parse';

/** A5: Push notifications. One person (sendPushNotification) or everyone (adminBroadcast, asks first). Logged. */
export function Push() {
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<{ tone: 'teal' | 'coral'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent, everyone: boolean) {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return setResult({ tone: 'coral', text: 'Enter a title and a message.' });
    if (everyone && !window.confirm(`Send “${title}” to everyone with the app?`)) return;
    setBusy(true);
    setResult(null);
    try {
      if (everyone) {
        const r = await run<{ recipients: number; sent: number; failed: number; skipped: number }>('adminBroadcast', { title, message });
        setResult({ tone: 'teal', text: `Broadcast: ${r.sent} sent, ${r.failed} failed, ${r.skipped} skipped, to ${r.recipients} people.` });
      } else {
        if (!email.trim()) throw new Error('Enter the person’s email, or use Broadcast.');
        const r = await run<{ status: string }>('sendPushNotification', { email, title, message });
        setResult({ tone: r.status === 'sent' ? 'teal' : 'coral', text: `Result: ${r.status}.` });
      }
    } catch (err) {
      setResult({ tone: 'coral', text: errorText(err) });
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Push notifications</h1>
      <form className="card form" onSubmit={(e) => send(e, false)}>
        <label>To (email, leave empty for a broadcast)<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Title<input maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Message<textarea maxLength={180} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        {result && <div className={`banner ${result.tone}`}>{result.text}</div>}
        <div className="row">
          <button type="submit" disabled={busy}>Send to this person</button>
          <button type="button" className="danger" disabled={busy} onClick={(e) => send(e as unknown as FormEvent, true)}>Broadcast to everyone</button>
        </div>
      </form>
    </>
  );
}

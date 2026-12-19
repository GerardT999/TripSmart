import { useState, type FormEvent } from 'react';

import { configured, errorText, Parse, run } from '../parse';

/** A1: Admin login. Signs in with Parse, then adminWhoAmI confirms the Admin role. */
export function Login({ onDone }: { onDone: (email: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await Parse.User.logIn(email.trim().toLowerCase(), password);
      const me = await run<{ email: string }>('adminWhoAmI');
      onDone(me.email);
    } catch (err) {
      const message = errorText(err);
      await Parse.User.logOut().catch(() => undefined); // non-admins don't stay signed in
      setError(message === 'Admins only.' ? 'This account isn’t an admin.' : message);
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <form onSubmit={submit} className="card">
        <h1>TripSmart Admin</h1>
        {!configured && <div className="banner coral">Add VITE_PARSE_APP_ID and VITE_PARSE_JS_KEY to admin/.env, then restart.</div>}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <div className="banner coral" role="alert">{error}</div>}
        <button type="submit" disabled={busy || !configured}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

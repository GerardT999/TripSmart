import { useEffect, useState } from 'react';

import { Api } from './pages/Api';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Notifications } from './pages/Notifications';
import { Push } from './pages/Push';
import { SettingsPage } from './pages/Settings';
import { Trips } from './pages/Trips';
import { Users } from './pages/Users';
import { configured, Parse, run } from './parse';

const PAGES = [
  { path: '/', label: 'Dashboard', el: <Dashboard /> },
  { path: '/users', label: 'Users', el: <Users /> },
  { path: '/trips', label: 'Trips', el: <Trips /> },
  { path: '/push', label: 'Push', el: <Push /> },
  { path: '/api', label: 'API monitoring', el: <Api /> },
  { path: '/notifications', label: 'Notifications', el: <Notifications /> },
  { path: '/settings', label: 'Settings', el: <SettingsPage /> },
];

const currentPath = () => window.location.hash.replace(/^#/, '') || '/';

export function App() {
  const [admin, setAdmin] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [path, setPath] = useState(currentPath());

  useEffect(() => {
    const onHash = () => setPath(currentPath());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // A saved session still has to pass the Admin role check.
  useEffect(() => {
    if (!configured || !Parse.User.current()) {
      setChecking(false);
      return;
    }
    run<{ email: string }>('adminWhoAmI')
      .then((me) => setAdmin(me.email))
      .catch(() => Parse.User.logOut().catch(() => undefined))
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <p className="muted center">Loading…</p>;
  if (!admin) return <Login onDone={setAdmin} />;

  const page = PAGES.find((p) => p.path === path) ?? PAGES[0];
  return (
    <div className="shell">
      <nav>
        <div className="brand">TripSmart<span>Admin</span></div>
        {PAGES.map((p) => (
          <a key={p.path} href={`#${p.path}`} className={p === page ? 'active' : ''} aria-current={p === page ? 'page' : undefined}>
            {p.label}
          </a>
        ))}
        <div className="who">
          {admin}
          <button
            className="link"
            onClick={async () => {
              await Parse.User.logOut().catch(() => undefined);
              setAdmin(null);
            }}>
            Sign out
          </button>
        </div>
      </nav>
      <main>{page.el}</main>
    </div>
  );
}

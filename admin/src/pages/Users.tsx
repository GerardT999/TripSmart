import { useState } from 'react';

import { errorText, run } from '../parse';
import { day, useLoad, View } from '../ui';

type User = { id: string; email: string; name: string; createdAt: string; disabled: boolean; admin: boolean; trips: number };

/** A3: User management. Disabling asks first and is logged. */
export function Users() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const load = useLoad(() => run<{ users: User[] }>('adminListUsers', { search: query }), [query]);

  async function toggle(u: User) {
    const verb = u.disabled ? 'Enable' : 'Disable';
    if (!window.confirm(`${verb} ${u.email}?${u.disabled ? '' : ' They will be signed out everywhere.'}`)) return;
    try {
      await run('adminSetUserDisabled', { userId: u.id, disabled: !u.disabled });
      setMessage(`${u.email} ${u.disabled ? 'enabled' : 'disabled'}.`);
      load.reload();
    } catch (err) {
      setMessage(errorText(err));
    }
  }

  return (
    <>
      <h1>Users</h1>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setQuery(search); }}>
        <input placeholder="Search by email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="submit">Search</button>
      </form>
      {message && <div className="banner blue">{message}</div>}
      <View load={load} empty={(d) => d.users.length === 0}>
        {(d) => (
          <table>
            <thead><tr><th>Email</th><th>Name</th><th>Joined</th><th>Trips</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {d.users.map((u) => (
                <tr key={u.id}>
                  <td>{u.email}</td><td>{u.name}</td><td>{day(u.createdAt)}</td><td>{u.trips}</td>
                  <td>{u.admin ? <span className="tag blue">Admin</span> : 'User'}</td>
                  <td>{u.disabled ? <span className="tag coral">Disabled</span> : <span className="tag teal">Active</span>}</td>
                  <td>{!u.admin && <button className={u.disabled ? '' : 'danger'} onClick={() => toggle(u)}>{u.disabled ? 'Enable' : 'Disable'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </View>
    </>
  );
}

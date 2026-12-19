import { run } from '../parse';
import { Stat, useLoad, View } from '../ui';

type Stats = { users: number; disabled: number; trips: number; upcoming: number; devices: number; notifications: number; pushed: number; failedPush: number; apiCalls24h: number; apiErrors24h: number };

/** A2: Dashboard. */
export function Dashboard() {
  const load = useLoad(() => run<Stats>('adminStats'));
  return (
    <>
      <h1>Dashboard</h1>
      <View load={load}>
        {(s) => (
          <div className="grid">
            <Stat label="Users" value={s.users} />
            <Stat label="Disabled" value={s.disabled} tone={s.disabled ? 'coral' : undefined} />
            <Stat label="Trips" value={s.trips} />
            <Stat label="Upcoming trips" value={s.upcoming} />
            <Stat label="Phones with push" value={s.devices} />
            <Stat label="Alerts saved" value={s.notifications} />
            <Stat label="Pushes sent" value={s.pushed} tone="teal" />
            <Stat label="Pushes failed" value={s.failedPush} tone={s.failedPush ? 'coral' : undefined} />
            <Stat label="API calls (24 h)" value={s.apiCalls24h} />
            <Stat label="API problems (24 h)" value={s.apiErrors24h} tone={s.apiErrors24h ? 'coral' : undefined} />
          </div>
        )}
      </View>
    </>
  );
}

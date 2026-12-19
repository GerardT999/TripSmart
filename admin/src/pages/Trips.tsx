import { run } from '../parse';
import { day, useLoad, View } from '../ui';

type Trip = { id: string; title: string; owner: string; destination: string; startDate: string; endDate: string; currency: string; members: number };

/** A4: Trip management. Metadata only: no expenses, packing or itineraries. */
export function Trips() {
  const load = useLoad(() => run<{ trips: Trip[] }>('adminListTrips'));
  return (
    <>
      <h1>Trips</h1>
      <p className="muted">Trip details only. Expenses and plans stay private to the people on each trip.</p>
      <View load={load} empty={(d) => d.trips.length === 0}>
        {(d) => (
          <table>
            <thead><tr><th>Trip</th><th>Destination</th><th>Dates</th><th>Owner</th><th>People</th><th>Currency</th></tr></thead>
            <tbody>
              {d.trips.map((t) => (
                <tr key={t.id}><td>{t.title}</td><td>{t.destination}</td><td>{day(t.startDate)} → {day(t.endDate)}</td><td>{t.owner}</td><td>{t.members}</td><td>{t.currency}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </View>
    </>
  );
}

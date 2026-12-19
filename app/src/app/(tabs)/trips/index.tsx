import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { EmptyState } from '@/components/states';
import { TripPass } from '@/components/TripPass';
import { Button, Card, Screen, Segmented } from '@/components/ui';
import { summarizeBudget } from '@/lib/budget';
import { todayISO } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useAppStore } from '@/state/AppStore';

/** Screen 13: My trips. Upcoming (including current) and past trips (Trip, TripMember). */
export default function MyTripsScreen() {
  const { state } = useAppStore();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const today = todayISO();
  const trips = state.trips
    .filter((t) => (tab === 'upcoming' ? t.endDate >= today : t.endDate < today))
    .sort((a, b) => (tab === 'upcoming' ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate)));

  return (
    <Screen title="My trips" largeTitle right={<Button label="New" icon="plus" variant="secondary" href="/trips/new" />}>
      <Segmented
        label="Trip list"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'past', label: 'Past' },
        ]}
      />
      {trips.length === 0 ? (
        <Card>
          {tab === 'upcoming' ? (
            <EmptyState icon="map" title="No upcoming trips" message="Plan one and it shows up here as your trip pass." actionLabel="Create a trip" href="/trips/new" />
          ) : (
            <EmptyState icon="archive" title="No past trips yet" message="Finished trips move here with their final totals." />
          )}
        </Card>
      ) : (
        trips.map((trip) => {
          const dest = state.catalog.destinations[trip.destinationId];
          if (!dest) return null;
          const crew = state.members.filter((m) => m.tripId === trip.id && m.status === 'accepted').length;
          const spent = summarizeBudget(trip, state.expenses, today).spentMinor;
          return (
            <Link key={trip.id} href={`/trips/${trip.id}`} asChild>
              <Pressable accessibilityRole="button" accessibilityHint="Opens trip details">
                <TripPass trip={trip} destination={dest} today={today} crew={crew} stubLabel="Spent" stubValue={formatMoney(spent, trip.currency, { whole: true })} />
              </Pressable>
            </Link>
          );
        })
      )}
    </Screen>
  );
}

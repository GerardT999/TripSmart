import { router, useLocalSearchParams } from 'expo-router';

import { TripForm } from '@/components/TripForm';
import { Screen } from '@/components/ui';
import { CURRENT_USER } from '@/data/mock';
import { addDays, todayISO } from '@/lib/dates';
import { wait } from '@/lib/validation';
import { makeId, useAppStore } from '@/state/AppStore';

/** Screen 14: Create trip. Dates, destination, budget, currency, interests (createTrip). */
export default function CreateTripScreen() {
  const { destination } = useLocalSearchParams<{ destination?: string }>();
  const { state, dispatch } = useAppStore();
  const dest = destination ? state.catalog.destinations[destination] : undefined;
  const today = todayISO();

  return (
    <Screen title="New trip">
      <TripForm
        submitLabel="Create trip"
        initial={{
          title: dest ? `${dest.name} trip` : '',
          destinationId: dest?.id ?? '',
          originName: 'New York',
          originCode: 'NYC',
          startDate: addDays(today, 14),
          endDate: addDays(today, 18),
          budgetMinor: 100_000,
          currency: state.preferences.homeCurrency,
          interests: state.preferences.interests,
        }}
        onSubmit={async (values) => {
          if (state.mode === 'sample') await wait(600); // live mode saves in the background
          const id = makeId();
          dispatch({ type: 'createTrip', trip: { ...values, id, ownerId: state.user?.id ?? CURRENT_USER.id } });
          router.replace(`/trips/${id}`);
        }}
      />
    </Screen>
  );
}

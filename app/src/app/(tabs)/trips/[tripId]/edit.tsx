import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { EmptyState } from '@/components/states';
import { TripForm } from '@/components/TripForm';
import { Banner, Button, Card, Screen, SectionHeader } from '@/components/ui';
import { wait } from '@/lib/validation';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 16: Edit trip. Owner only (updateTrip, deleteTrip). */
export default function EditTripScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { dispatch } = useAppStore();
  const { trip, isOwner } = useTrip(tripId);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!trip) {
    return (
      <Screen title="Edit trip">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  if (!isOwner) {
    return (
      <Screen title="Edit trip">
        <Banner tone="amber" icon="lock" title="Only the trip owner can edit this trip" message="Ask the owner to change dates, budget or interests." />
      </Screen>
    );
  }

  return (
    <Screen title="Edit trip">
      <TripForm
        lockDestination
        submitLabel="Save changes"
        initial={trip}
        onSubmit={async (values) => {
          await wait(500);
          dispatch({ type: 'updateTrip', trip: { ...trip, ...values } });
          router.back();
        }}
      />

      <SectionHeader label="Danger zone" />
      <Card>
        {confirmDelete ? (
          <>
            <Banner tone="coral" icon="alert-triangle" title="Delete this trip?" message="Its itinerary, expenses, packing list and members are removed for everyone. This can’t be undone." />
            <Button
              label="Yes, delete trip"
              variant="danger"
              onPress={() => {
                dispatch({ type: 'deleteTrip', tripId: trip.id });
                router.replace('/trips');
              }}
            />
            <Button label="Keep trip" variant="secondary" onPress={() => setConfirmDelete(false)} />
          </>
        ) : (
          <Button label="Delete trip" variant="secondary" icon="trash-2" onPress={() => setConfirmDelete(true)} />
        )}
      </Card>
    </Screen>
  );
}

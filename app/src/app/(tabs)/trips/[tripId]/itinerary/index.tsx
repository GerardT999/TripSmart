import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActivityCard } from '@/components/ActivityCard';
import { DayPicker } from '@/components/DayPicker';
import { EmptyState } from '@/components/states';
import { Banner, Button, Card, IconButton, Screen, SectionHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addDays, daysBetween, formatLongDate, tripLength, weekday } from '@/lib/dates';
import { isRainy } from '@/lib/weather';
import { useTripLiveData } from '@/hooks/useTripLiveData';
import { useTrip } from '@/state/AppStore';

/** Screen 17: Itinerary. Daily schedule with rain and holiday warnings (ItineraryDay, Activity, Nager.Date). */
export default function ItineraryScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const t = useTrip(tripId);
  useTripLiveData(t.trip?.destinationId);
  const [day, setDay] = useState(1);

  if (!t.trip) {
    return (
      <Screen title="Itinerary">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const base = `/trips/${trip.id}`;
  const days = tripLength(trip.startDate, trip.endDate);
  const date = addDays(trip.startDate, day - 1);
  const rainyDays = new Set(t.forecast.filter(isRainy).map((f) => daysBetween(trip.startDate, f.date) + 1));
  const holidayDays = new Set(t.holidays.map((h) => daysBetween(trip.startDate, h.date) + 1));
  const holiday = t.holidays.find((h) => h.date === date);
  const forecast = t.forecast.find((f) => f.date === date);
  const dayActs = t.activities.filter((a) => a.dayIndex === day).sort((a, b) => a.order - b.order);
  const byId = t.attractionsById;

  return (
    <Screen title="Itinerary" right={<IconButton icon="edit-2" label="Edit itinerary" href={`${base}/itinerary/edit?day=${day}`} />}>
      {t.activities.length === 0 ? (
        <Card>
          <EmptyState
            icon="calendar"
            title="No itinerary yet"
            message="Generate a day-by-day plan from your interests. Rainy days get indoor places first."
            actionLabel="Generate itinerary"
            href={`${base}/itinerary/generate`}
          />
        </Card>
      ) : (
        <>
          <DayPicker startDate={trip.startDate} days={days} value={day} onChange={setDay} rainyDays={rainyDays} holidayDays={holidayDays} />
          {forecast && isRainy(forecast) && (
            <Banner tone="coral" icon="cloud-rain" title={`Rain expected ${weekday(date)}`} message={`${forecast.precipProb}% chance. Swap outdoor activities for nearby indoor ones?`}>
              <Button label="Review rain-swap" variant="danger" href={`${base}/itinerary/edit?day=${day}`} />
            </Banner>
          )}
          {holiday && <Banner tone="amber" icon="alert-triangle" title={`Public holiday: ${holiday.name}`} message="Some places may close or keep shorter hours." />}

          <SectionHeader label={formatLongDate(date)} />
          {dayActs.length === 0 ? (
            <Card>
              <EmptyState icon="sun" title="Free day" message="Nothing planned yet. Add places from Explore or edit the itinerary." actionLabel="Edit this day" href={`${base}/itinerary/edit?day=${day}`} />
            </Card>
          ) : (
            <View style={s.list}>
              {dayActs.map((a) => (
                <ActivityCard key={a.id} activity={a} attraction={byId.get(a.attractionId)} highlight={rainyDays.has(day) && byId.get(a.attractionId)?.indoor === false} />
              ))}
            </View>
          )}

          <View style={s.buttons}>
            <Button label="View on map" variant="secondary" icon="map" href={`${base}/map`} style={{ flex: 1 }} />
            <Button label="Regenerate" icon="refresh-cw" href={`${base}/itinerary/generate`} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { gap: Spacing.sm },
  buttons: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
});

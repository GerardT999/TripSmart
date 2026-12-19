import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActivityCard } from '@/components/ActivityCard';
import { DayPicker } from '@/components/DayPicker';
import { EmptyState } from '@/components/states';
import { Banner, Button, Card, IconButton, Screen, SectionHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { useTripLiveData } from '@/hooks/useTripLiveData';
import { attractionsIn } from '@/state/catalog';
import type { Activity } from '@/data/types';
import { addDays, addMinutes, daysBetween, minutesOf, tripLength, weekday } from '@/lib/dates';
import { dayDistanceKm, findOverlap, orderByNearest, rainSwapSuggestions } from '@/lib/itinerary';
import { isRainy } from '@/lib/weather';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Re-times a day from 09:00 with 30-minute gaps, keeping every activity (unlike generation). */
function retime(items: Activity[]): Activity[] {
  let clock = '09:00';
  return items.map((a, i) => {
    const out = { ...a, startTime: clock, order: i + 1 };
    clock = addMinutes(clock, a.durationMin + 30);
    return out;
  });
}

/** Screen 19: Edit itinerary. Reorder, resize, remove, optimize and rain-swap (updateActivities, optimizeItinerary). */
export default function EditItineraryScreen() {
  const { tripId, day: dayParam } = useLocalSearchParams<{ tripId: string; day?: string }>();
  const { state, dispatch } = useAppStore();
  const t = useTrip(tripId);
  const byId = t.attractionsById;
  useTripLiveData(t.trip?.destinationId);
  // Places to add and indoor swaps come from this city's OpenStreetMap list.
  useRemote(t.trip ? `attractions|${t.trip.destinationId}` : null, (o) => Remote.recommendAttractions(t.trip!.destinationId, o), () => []);
  const [day, setDay] = useState(Math.max(1, Number(dayParam) || 1));
  const [draft, setDraft] = useState<Activity[]>(t.activities);
  const [dirty, setDirty] = useState(false);
  const [swapDismissed, setSwapDismissed] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<{ tone: 'teal' | 'coral'; text: string } | null>(null);

  if (!t.trip) {
    return (
      <Screen title="Edit itinerary">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const days = tripLength(trip.startDate, trip.endDate);
  const date = addDays(trip.startDate, day - 1);
  const forecast = t.forecast.find((f) => f.date === date);
  const rainy = !!forecast && isRainy(forecast);
  const rainyDays = new Set(t.forecast.filter(isRainy).map((f) => daysBetween(trip.startDate, f.date) + 1));
  const holidayDays = new Set(t.holidays.map((h) => daysBetween(trip.startDate, h.date) + 1));
  const dayActs = draft.filter((a) => a.dayIndex === day).sort((a, b) => a.order - b.order);
  const attractions = attractionsIn(state.catalog, trip.destinationId);
  const swaps = rainy && !swapDismissed.has(day) ? rainSwapSuggestions(dayActs, draft, attractions, trip.interests, new Set(state.favorites)) : [];
  const runsLate = dayActs.some((a) => minutesOf(a.startTime) > minutesOf('19:00'));

  function setDay_(items: Activity[]) {
    setDraft([...draft.filter((a) => a.dayIndex !== day), ...retime(items)]);
    setDirty(true);
    setNotice(null);
  }
  const markManual = (a: Activity): Activity => (a.source === 'swapped' ? a : { ...a, source: 'manual' });

  function move(index: number, dir: -1 | 1) {
    const items = [...dayActs];
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    [items[index], items[j]] = [markManual(items[j]), markManual(items[index])];
    setDay_(items);
  }
  function resize(index: number, delta: number) {
    setDay_(dayActs.map((a, i) => (i === index ? markManual({ ...a, durationMin: Math.min(240, Math.max(15, a.durationMin + delta)) }) : a)));
  }
  function remove(index: number) {
    setDay_(dayActs.filter((_, i) => i !== index));
  }
  function optimize() {
    const before = dayDistanceKm(dayActs, byId);
    const ordered = orderByNearest(dayActs, byId);
    const after = dayDistanceKm(ordered, byId);
    setDay_(ordered);
    setNotice({ tone: 'teal', text: after < before - 0.05 ? `Route reordered: saves about ${(before - after).toFixed(1)} km.` : 'This day is already in the shortest order.' });
  }
  function applySwaps() {
    const map = new Map(swaps.filter((s) => s.to).map((s) => [s.activityId, s.to!]));
    setDay_(dayActs.map((a) => {
      const to = map.get(a.id);
      return to ? { ...a, attractionId: to.id, durationMin: to.durationMin, source: 'swapped' as const } : a;
    }));
    setNotice({ tone: 'teal', text: `Swapped ${map.size} outdoor ${map.size === 1 ? 'activity' : 'activities'} for indoor ones.` });
  }
  function save() {
    for (let d = 1; d <= days; d++) {
      const items = draft.filter((a) => a.dayIndex === d);
      if (findOverlap(items)) {
        setNotice({ tone: 'coral', text: `Two activities overlap on day ${d}. Move one and try again.` });
        return;
      }
      if (items.some((a) => minutesOf(a.startTime) > minutesOf('19:00'))) {
        setNotice({ tone: 'coral', text: `Day ${d} runs past 19:00. Remove or shorten an activity.` });
        return;
      }
    }
    dispatch({ type: 'setActivities', tripId: trip.id, activities: draft });
    router.back();
  }

  return (
    <Screen title="Edit itinerary">
      <DayPicker startDate={trip.startDate} days={days} value={day} onChange={(d) => { setDay(d); setNotice(null); }} rainyDays={rainyDays} holidayDays={holidayDays} />

      {swaps.length > 0 && (
        <Banner tone="coral" icon="cloud-rain" title={`Rain expected ${weekday(date)}`} message={swaps.map((s) => (s.to ? `${s.from.name} → ${s.to.name}` : `${s.from.name}: no indoor place within 3 km`)).join('\n')}>
          <View style={s.row}>
            <Button label="Swap activities" variant="danger" onPress={applySwaps} disabled={!swaps.some((x) => x.to)} style={{ flex: 1 }} />
            <Button label="Keep plan" variant="secondary" onPress={() => setSwapDismissed(new Set(swapDismissed).add(day))} style={{ flex: 1 }} />
          </View>
        </Banner>
      )}
      {notice && <Banner tone={notice.tone} icon={notice.tone === 'teal' ? 'check-circle' : 'alert-circle'} title={notice.text} />}
      {runsLate && <Banner tone="amber" icon="clock" title="This day runs past 19:00" message="Remove or shorten an activity before saving." />}

      <SectionHeader label={`Day ${day}`} />
      {dayActs.length === 0 ? (
        <Card>
          <EmptyState icon="sun" title="Free day" message="Add places from an attraction’s page, or regenerate the itinerary." actionLabel="Browse attractions" href={`/explore/${trip.destinationId}/attractions`} />
        </Card>
      ) : (
        <View style={s.list}>
          {dayActs.map((a, i) => (
            <ActivityCard
              key={a.id}
              activity={a}
              attraction={byId.get(a.attractionId)}
              highlight={rainy && byId.get(a.attractionId)?.indoor === false}
              actions={
                <View style={s.actions}>
                  <IconButton icon="arrow-up" label="Move earlier" onPress={() => move(i, -1)} />
                  <IconButton icon="arrow-down" label="Move later" onPress={() => move(i, 1)} />
                  <IconButton icon="minus-circle" label="15 minutes shorter" onPress={() => resize(i, -15)} />
                  <IconButton icon="plus-circle" label="15 minutes longer" onPress={() => resize(i, 15)} />
                  <IconButton icon="trash-2" label="Remove activity" onPress={() => remove(i)} />
                </View>
              }
            />
          ))}
        </View>
      )}

      <Button label="Optimize route for this day" variant="secondary" icon="navigation" onPress={optimize} disabled={dayActs.length < 3} />
      <Button label={dirty ? 'Save changes' : 'No changes yet'} onPress={save} disabled={!dirty} />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});

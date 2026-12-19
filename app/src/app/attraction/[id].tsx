import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { PhotoPlaceholder } from '@/components/places';
import { EmptyState, QueryView } from '@/components/states';
import { Banner, Body, Button, Card, IconButton, Screen, SourceNote, Tag } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import * as Remote from '@/data/remote';
import type { Activity } from '@/data/types';
import { useRemote } from '@/hooks/useRemote';
import { addMinutes, minutesOf, timeAgo, todayISO, tripLength } from '@/lib/dates';
import { distanceKm } from '@/lib/geo';
import { makeId, useAppStore } from '@/state/AppStore';

/** Screen 11: Attraction details. Location and information (getAttraction: Attraction + MediaWiki). */
export default function AttractionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useAppStore();
  const [message, setMessage] = useState<{ tone: 'teal' | 'coral'; text: string } | null>(null);
  const catalog = state.catalog;
  const query = useRemote(
    `attraction|${id}`,
    async (o) => {
      const r = await Remote.attractionDetails(id, o);
      return { ...r, data: r.data.attraction };
    },
    () => catalog.attractions[id] ?? null,
  );
  const fav = state.favorites.includes(id);

  return (
    <Screen
      title="Attraction"
      right={
        <IconButton
          icon="heart"
          label={fav ? 'Remove from favorites' : 'Save to favorites'}
          tint={fav ? Colors.alertCoral : Colors.inkNavy}
          onPress={() => dispatch({ type: 'toggleFavorite', id })}
        />
      }>
      <QueryView query={query}>
        {(a, fetchedAt) => {
          if (!a) return <EmptyState icon="map-pin" title="Place not found" message="It may have been removed." />;
          const dest = catalog.destinations[a.destinationId];
          const km = dest ? distanceKm(dest.lat, dest.lon, a.lat, a.lon) : 0;
          const today = todayISO();
          const trip = state.trips.find((t) => t.destinationId === a.destinationId && t.endDate >= today);
          const tripActs = trip ? state.activities.filter((x) => x.tripId === trip.id) : [];
          const already = tripActs.find((x) => x.attractionId === a.id);

          function addToTrip() {
            if (!trip) return;
            const days = tripLength(trip.startDate, trip.endDate);
            let bestDay = 1;
            let bestCount = Infinity;
            for (let d = 1; d <= days; d++) {
              const n = tripActs.filter((x) => x.dayIndex === d).length;
              if (n < bestCount) {
                bestCount = n;
                bestDay = d;
              }
            }
            const dayActs = tripActs.filter((x) => x.dayIndex === bestDay).sort((x, y) => x.order - y.order);
            const lastAct = dayActs[dayActs.length - 1];
            const start = lastAct ? addMinutes(lastAct.startTime, lastAct.durationMin + 30) : '09:00';
            if (minutesOf(start) > minutesOf('19:00')) {
              setMessage({ tone: 'coral', text: 'Every day is full. Remove an activity first.' });
              return;
            }
            if (!a) return;
            const newAct: Activity = {
              id: makeId(),
              tripId: trip.id,
              dayIndex: bestDay,
              attractionId: a.id,
              startTime: start,
              durationMin: a.durationMin,
              order: dayActs.length + 1,
              source: 'manual',
            };
            dispatch({ type: 'setActivities', tripId: trip.id, activities: [...tripActs, newAct] });
            setMessage({ tone: 'teal', text: `Added to day ${bestDay} at ${start}.` });
          }

          return (
            <>
              <View style={s.hero}>
                <PhotoPlaceholder height={170} label={a.name} imageUrl={a.imageUrl} />
              </View>
              <Text style={s.name} accessibilityRole="header">
                {a.name}
              </Text>
              <View style={s.tags}>
                <Tag label={a.category} tone="blue" />
                <Tag label={a.indoor ? 'Indoor' : 'Outdoor'} tone={a.indoor ? 'teal' : 'amber'} />
                {a.interests.map((i) => (
                  <Tag key={i} label={i} />
                ))}
              </View>
              <Body>{a.description}</Body>
              <SourceNote text={`${a.wikiUrl || state.mode === 'sample' ? 'From Wikipedia' : 'From OpenStreetMap'} · updated ${timeAgo(fetchedAt.toISOString())}`} />
              {!!a.wikiUrl && (
                <Button label="Read more on Wikipedia" icon="external-link" variant="secondary" onPress={() => Linking.openURL(a.wikiUrl!)} />
              )}

              <Card>
                <Row label="City" value={dest ? `${dest.name}, ${dest.country}` : '—'} />
                <Row label="Location" value={`${a.lat.toFixed(4)}, ${a.lon.toFixed(4)}`} />
                <Row label="From the center" value={`${km.toFixed(1)} km`} />
                <Row label="Plan for" value={`about ${a.durationMin} min`} />
                <SourceNote text="Location © OpenStreetMap contributors" />
              </Card>

              {message && <Banner tone={message.tone} icon={message.tone === 'teal' ? 'check-circle' : 'alert-circle'} title={message.text} />}
              {trip ? (
                already ? (
                  <Button label={`In your itinerary · day ${already.dayIndex}`} variant="secondary" icon="check" href={`/trips/${trip.id}/itinerary`} />
                ) : (
                  <Button label={`Add to “${trip.title}”`} icon="plus" onPress={addToTrip} />
                )
              ) : (
                <Button label={`Plan a trip to ${dest?.name ?? 'here'}`} icon="plus" href={`/trips/new?destination=${a.destinationId}`} />
              )}
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: Radius.lg, overflow: 'hidden' },
  name: { fontFamily: Fonts.black, fontSize: 28, color: Colors.inkNavy },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md, paddingVertical: 2 },
  rowLabel: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.slate },
  rowValue: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.inkNavy, flexShrink: 1, textAlign: 'right' },
});

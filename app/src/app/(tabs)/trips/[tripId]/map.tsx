import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { interactiveMapAvailable, TripMap } from '@/components/TripMap';
import { Banner, Card, Chip, ListRow, Screen, SourceNote } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { tripLength } from '@/lib/dates';
import { useTrip } from '@/state/AppStore';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');
const DAY_COLORS = [Colors.passBlue, Colors.runwayTeal, Colors.alertCoral, '#8A5A00', Colors.inkNavy, Colors.mapDots, Colors.slate];
const MAP_H = 280;

/**
 * Screen 20: Map. Interactive MapLibre map with OpenFreeMap tiles (in a WebView), pins
 * numbered and colored by day. Builds without the WebView native code show a plot instead.
 */
export default function MapScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const t = useTrip(tripId);
  const [day, setDay] = useState<number | 'all'>('all');
  const [width, setWidth] = useState(0);

  if (!t.trip || !t.destination) {
    return (
      <Screen title="Map">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const byId = t.attractionsById;
  const acts = t.activities
    .filter((a) => day === 'all' || a.dayIndex === day)
    .sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order);
  const points = acts.map((a) => ({ act: a, place: byId.get(a.attractionId) })).filter((p) => p.place);

  const lats = points.map((p) => p.place!.lat);
  const lons = points.map((p) => p.place!.lon);
  const pad = 0.004;
  const minLat = Math.min(...lats, t.destination.lat) - pad;
  const maxLat = Math.max(...lats, t.destination.lat) + pad;
  const minLon = Math.min(...lons, t.destination.lon) - pad;
  const maxLon = Math.max(...lons, t.destination.lon) + pad;
  const x = (lon: number) => ((lon - minLon) / (maxLon - minLon || 1)) * (width - 32) + 16;
  const y = (lat: number) => (1 - (lat - minLat) / (maxLat - minLat || 1)) * (MAP_H - 32) + 16;

  return (
    <Screen title="Map">
      <View style={s.chips}>
        <Chip label="All days" selected={day === 'all'} onPress={() => setDay('all')} />
        {Array.from({ length: tripLength(trip.startDate, trip.endDate) }, (_, i) => i + 1).map((d) => (
          <Chip key={d} label={`Day ${d}`} selected={day === d} onPress={() => setDay(d)} />
        ))}
      </View>

      {points.length === 0 ? (
        <Card>
          <EmptyState icon="map-pin" title="Nothing to show" message="This day has no activities yet." actionLabel="Open itinerary" href={`/trips/${trip.id}/itinerary`} />
        </Card>
      ) : interactiveMapAvailable ? (
        <TripMap
          height={MAP_H + 60}
          center={{ lat: t.destination.lat, lon: t.destination.lon }}
          pins={points.map(({ act, place }, i) => ({
            id: act.id,
            lat: place!.lat,
            lon: place!.lon,
            label: String(day === 'all' ? act.dayIndex : i + 1),
            title: `${day === 'all' ? `Day ${act.dayIndex} · ` : ''}${act.startTime} ${place!.name}`,
            color: DAY_COLORS[(act.dayIndex - 1) % DAY_COLORS.length],
          }))}
        />
      ) : (
        <View style={s.map} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel={`Map of ${points.length} activities in ${t.destination.name}`}>
          <Image source={DOTTED_MAP} style={s.mapBg} resizeMode="cover" accessibilityElementsHidden />
          {width > 0 && (
            <>
              <View style={[s.center, { left: x(t.destination.lon) - 5, top: y(t.destination.lat) - 5 }]} />
              {points.map(({ act, place }, i) => (
                <View
                  key={act.id}
                  style={[s.pin, { left: x(place!.lon) - 14, top: y(place!.lat) - 14, backgroundColor: DAY_COLORS[(act.dayIndex - 1) % DAY_COLORS.length] }]}>
                  <Text style={s.pinText}>{day === 'all' ? act.dayIndex : i + 1}</Text>
                </View>
              ))}
            </>
          )}
        </View>
      )}
      {interactiveMapAvailable ? (
        <SourceNote text="Map: OpenFreeMap © OpenMapTiles Data from OpenStreetMap · pins show the day number" />
      ) : (
        <>
          <SourceNote text="OpenFreeMap © OpenMapTiles Data from OpenStreetMap · white dot = city center" />
          <Banner tone="blue" icon="info" title="Rebuild for the interactive map" message="This build doesn’t include the map viewer yet. It works in Expo Go, or after the next development build." />
        </>
      )}

      <Card style={{ padding: 0 }}>
        {points.map(({ act, place }, i) => (
          <ListRow
            key={act.id}
            title={`${day === 'all' ? `Day ${act.dayIndex}` : `${i + 1}.`} ${place!.name}`}
            subtitle={`${act.startTime} · ${place!.category} · ${place!.lat.toFixed(3)}, ${place!.lon.toFixed(3)}`}
            href={`/attraction/${place!.id}`}
            last={i === points.length - 1}
          />
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  map: { height: MAP_H, borderRadius: Radius.lg, backgroundColor: Colors.passBlue, overflow: 'hidden' },
  mapBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: undefined, height: undefined, opacity: 0.6 },
  center: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.stubWhite },
  pin: { position: 'absolute', width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: Colors.stubWhite, alignItems: 'center', justifyContent: 'center' },
  pinText: { fontFamily: Fonts.black, fontSize: 12, color: Colors.stubWhite },
});

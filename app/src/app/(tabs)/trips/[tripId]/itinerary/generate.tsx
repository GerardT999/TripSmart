import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Banner, Body, Button, Card, Chip, IconButton, Screen, SectionHeader } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { ALL_INTERESTS, type Interest } from '@/data/types';
import { tripLength } from '@/lib/dates';
import { isRainy } from '@/lib/weather';
import { wait } from '@/lib/validation';
import * as Remote from '@/data/remote';
import { useTripLiveData } from '@/hooks/useTripLiveData';
import { friendlyError } from '@/lib/parse';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 18: Generate itinerary. Submit planning preferences (generateItinerary). */
export default function GenerateItineraryScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state, dispatch, actions } = useAppStore();
  const t = useTrip(tripId);
  useTripLiveData(t.trip?.destinationId);
  const [interests, setInterests] = useState<Interest[]>(t.trip?.interests ?? state.preferences.interests);
  const [limit, setLimit] = useState(state.preferences.dailyActivityLimit);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!t.trip) {
    return (
      <Screen title="Generate itinerary">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const days = tripLength(trip.startDate, trip.endDate);
  const rainyCount = t.forecast.filter(isRainy).length;
  const manualCount = t.activities.filter((a) => a.source === 'manual').length;

  async function generate() {
    if (!interests.length) {
      setError('Pick at least one interest.');
      return;
    }
    setError(null);
    setLoading(true);
    if (state.mode === 'sample') {
      await wait(1200);
      setLoading(false);
      if (state.simulateApiFailure) {
        setError('Couldn’t reach the planning service. Try again.');
        return;
      }
      actions.generateItinerary(trip.id, interests, limit);
      router.replace(`/trips/${trip.id}/itinerary`);
      return;
    }
    // Live: generateItinerary runs on the server (fetches places and weather, saves the days,
    // sends "Itinerary ready"). Then reload the trip and its places.
    try {
      const o = { simulateFailure: state.simulateApiFailure };
      const places = await Remote.recommendAttractions(trip.destinationId, o);
      if (places.patch) dispatch({ type: 'mergeCatalog', patch: places.patch });
      await Remote.generateItinerary({ tripId: trip.id, interests, dailyLimit: limit }, o);
      await actions.refresh();
      setLoading(false);
      router.replace(`/trips/${trip.id}/itinerary`);
    } catch (err) {
      setLoading(false);
      setError(friendlyError(err));
    }
  }

  const toggle = (i: Interest) => setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  return (
    <Screen title="Generate itinerary">
      <Body muted>
        TripSmart picks places that match your interests, groups nearby ones on the same day and plans each day from 9:00 with time to get between stops.
      </Body>

      <SectionHeader label="Interests" />
      <View style={s.chips}>
        {ALL_INTERESTS.map((i) => (
          <Chip key={i} label={i[0].toUpperCase() + i.slice(1)} selected={interests.includes(i)} onPress={() => toggle(i)} />
        ))}
      </View>

      <SectionHeader label="Activities per day" />
      <Card style={s.stepper}>
        <IconButton icon="minus" label="Fewer activities per day" onPress={() => setLimit(Math.max(2, limit - 1))} />
        <View style={{ alignItems: 'center' }}>
          <Text style={s.value}>{limit}</Text>
          <Text style={s.small}>per day · {days} days</Text>
        </View>
        <IconButton icon="plus" label="More activities per day" onPress={() => setLimit(Math.min(6, limit + 1))} />
      </Card>

      {t.forecast.length > 0 ? (
        <Banner
          tone={rainyCount ? 'coral' : 'teal'}
          icon={rainyCount ? 'cloud-rain' : 'sun'}
          title={rainyCount ? `${rainyCount} rainy ${rainyCount === 1 ? 'day' : 'days'} in the forecast` : 'Dry forecast'}
          message={rainyCount ? 'Indoor places go first on those days.' : 'Outdoor places are fair game every day.'}
        />
      ) : (
        <Banner tone="blue" icon="info" title="No forecast yet" message="The trip is beyond the 16-day forecast, so days are planned without weather." />
      )}
      {manualCount > 0 && <Banner tone="blue" icon="lock" title={`${manualCount} activities you added stay in place`} message="Everything else is replaced." />}
      {error && <Banner tone="coral" icon="alert-circle" title={error} />}

      <Button label={t.activities.length ? 'Regenerate itinerary' : 'Generate itinerary'} icon="zap" onPress={generate} loading={loading} />
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { fontFamily: Fonts.black, fontSize: 28, color: Colors.inkNavy },
  small: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
});

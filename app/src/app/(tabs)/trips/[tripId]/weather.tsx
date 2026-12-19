import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState, QueryView } from '@/components/states';
import { Banner, Card, ProgressBar, Screen, Segmented, SourceNote } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { daysBetween, formatShortDate, timeAgo, weekday } from '@/lib/dates';
import { isRainy, toFahrenheit, weatherIcon, weatherLabel } from '@/lib/weather';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 21: Weather. Destination forecast for the trip (checkWeather, Open-Meteo). */
export default function WeatherScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state } = useAppStore();
  const t = useTrip(tripId);
  const [unit, setUnit] = useState<'C' | 'F'>(state.preferences.homeCurrency === 'USD' ? 'F' : 'C');
  const query = useRemote(
    `weather|${tripId}`,
    async (o) => {
      const r = await Remote.checkWeather(tripId, o);
      return { ...r, data: r.data.days };
    },
    () => t.forecast,
  );

  if (!t.trip || !t.destination) {
    return (
      <Screen title="Weather">
        <EmptyState icon="cloud" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const temp = (c: number) => `${unit === 'F' ? toFahrenheit(c) : c}°`;

  return (
    <Screen title={`Weather · ${t.destination.name}`}>
      <Segmented
        label="Temperature unit"
        value={unit}
        onChange={setUnit}
        options={[
          { value: 'C', label: '°C' },
          { value: 'F', label: '°F' },
        ]}
      />
      <QueryView query={query}>
        {(days, fetchedAt) =>
          days.length === 0 ? (
            <Card>
              <EmptyState
                icon="calendar"
                title="Too early for a forecast"
                message="Forecasts cover the next 16 days. Check back closer to the trip; the itinerary is planned without weather until then."
              />
            </Card>
          ) : (
            <>
              {days.some(isRainy) && (
                <Banner tone="coral" icon="cloud-rain" title="Rain in the forecast" message="Rainy days are marked. You’ll get an alert the day before, with a rain-swap offer." />
              )}
              <Card style={{ padding: 0 }}>
                {days.map((d, i) => {
                  const rainy = isRainy(d);
                  return (
                    <View key={d.date} style={[s.row, i < days.length - 1 && s.border, rainy && { backgroundColor: Colors.coralTint }]} accessible accessibilityLabel={`Day ${daysBetween(trip.startDate, d.date) + 1}, ${weekday(d.date)}: ${weatherLabel(d.code)}, high ${temp(d.high)}, low ${temp(d.low)}, ${d.precipProb}% chance of rain`}>
                      <View style={{ width: 64 }}>
                        <Text style={s.day}>{weekday(d.date)}</Text>
                        <Text style={s.date}>{formatShortDate(d.date)}</Text>
                      </View>
                      <Feather name={weatherIcon(d.code)} size={24} color={rainy ? Colors.alertCoral : Colors.passBlue} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[s.label, rainy && { color: Colors.coralText }]}>{weatherLabel(d.code)} · {d.precipProb}% rain</Text>
                        <ProgressBar value={d.precipProb} tone={rainy ? 'coral' : 'blue'} />
                      </View>
                      <Text style={s.temps}>
                        {temp(d.high)} <Text style={s.low}>{temp(d.low)}</Text>
                      </Text>
                    </View>
                  );
                })}
              </Card>
              <SourceNote text={`Weather data by Open-Meteo.com · updated ${timeAgo(fetchedAt.toISOString())}`} />
            </>
          )
        }
      </QueryView>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  day: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  date: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
  label: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.inkNavy },
  temps: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy, minWidth: 64, textAlign: 'right' },
  low: { fontFamily: Fonts.regular, color: Colors.slate },
});

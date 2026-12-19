import Feather from '@expo/vector-icons/Feather';
import { Link, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { TripPass } from '@/components/TripPass';
import { Banner, Button, Card, IconButton, Screen, SectionHeader, Stat, type IconName } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { summarizeBudget } from '@/lib/budget';
import { daysBetween, formatLongDate, tripLength, weekday } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { tripReadiness } from '@/lib/recommend';
import { isRainy } from '@/lib/weather';
import { useTripLiveData } from '@/hooks/useTripLiveData';
import { useTrip } from '@/state/AppStore';

/** Screen 15: Trip details. The hub for every trip tool (getTripSummary). */
export default function TripDetailsScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const t = useTrip(tripId);
  useTripLiveData(t.trip?.destinationId); // forecast and holidays for the warnings

  if (!t.trip || !t.destination) {
    return (
      <Screen title="Trip">
        <EmptyState icon="map" title="Trip not found" message="It may have been deleted, or you no longer have access." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const base = `/trips/${trip.id}`;
  const budget = summarizeBudget(trip, t.expenses, t.today);
  const packed = t.packing.filter((p) => p.completed).length;
  const rainy = t.forecast.find(isRainy);
  const crew = t.members.filter((m) => m.status === 'accepted').length;

  const tools: { icon: IconName; label: string; href: string }[] = [
    { icon: 'list', label: 'Itinerary', href: `${base}/itinerary` },
    { icon: 'map', label: 'Map', href: `${base}/map` },
    { icon: 'cloud', label: 'Weather', href: `${base}/weather` },
    { icon: 'credit-card', label: 'Budget', href: `${base}/budget` },
    { icon: 'repeat', label: 'Currency', href: '/currency' },
    { icon: 'briefcase', label: 'Packing', href: `${base}/packing` },
    { icon: 'users', label: 'Crew', href: `${base}/companions` },
    { icon: 'edit-2', label: 'Edit trip', href: `${base}/edit` },
  ];

  return (
    <Screen title={trip.title} right={t.isOwner ? <IconButton icon="edit-2" label="Edit trip" href={`${base}/edit`} /> : undefined}>
      <TripPass
        variant="full"
        trip={trip}
        destination={t.destination}
        today={t.today}
        crew={crew}
        stubLabel="Ready"
        stubValue={`${tripReadiness(trip, t.activities, t.packing, t.members)}%`}
      />

      {t.holidays.length > 0 ? (
        <Banner
          tone="amber"
          icon="alert-triangle"
          title={`Holiday: ${t.holidays[0].name}`}
          message={`${formatLongDate(t.holidays[0].date)} (day ${daysBetween(trip.startDate, t.holidays[0].date) + 1}). Some places may close.`}
        />
      ) : (
        <Banner tone="teal" icon="calendar" title="No public holidays during your trip" message="Holidays from Nager.Date" />
      )}
      {rainy && (
        <Banner tone="coral" icon="cloud-rain" title={`Rain expected ${weekday(rainy.date)}`} message={`Day ${daysBetween(trip.startDate, rainy.date) + 1}: ${rainy.precipProb}% chance of rain.`}>
          <Button label="Review rain-swap" variant="danger" href={`${base}/itinerary/edit?day=${daysBetween(trip.startDate, rainy.date) + 1}`} />
        </Banner>
      )}

      <SectionHeader label="Trip tools" />
      <View style={s.grid}>
        {tools
          .filter((tool) => tool.label !== 'Edit trip' || t.isOwner)
          .map((tool) => (
            <Link key={tool.label} href={tool.href as Href} asChild>
              <Pressable accessibilityRole="button" style={({ pressed }) => [s.tile, pressed && { opacity: 0.8 }]}>
                <Feather name={tool.icon} size={24} color={Colors.passBlue} />
                <Text style={s.tileLabel}>{tool.label}</Text>
              </Pressable>
            </Link>
          ))}
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat value={String(tripLength(trip.startDate, trip.endDate))} label="Days" />
        <Stat value={String(t.activities.length)} label="Activities" />
        <Stat value={formatMoney(budget.spentMinor, trip.currency, { whole: true })} label="Spent" />
        <Stat value={`${packed}/${t.packing.length}`} label="Packed" />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: { width: '23%', flexGrow: 1, minHeight: 84, backgroundColor: Colors.stubWhite, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', gap: 6 },
  tileLabel: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.inkNavy },
});

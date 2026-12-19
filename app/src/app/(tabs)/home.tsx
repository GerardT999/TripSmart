import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlaceCard } from '@/components/places';
import { EmptyState } from '@/components/states';
import { TripPass } from '@/components/TripPass';
import { Banner, Button, Card, ProgressBar, Screen, SectionHeader } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTripLiveData } from '@/hooks/useTripLiveData';
import { PACE_LABEL, summarizeBudget } from '@/lib/budget';
import { daysBetween, todayISO, tripLength, weekday } from '@/lib/dates';
import { convertMinor, formatMoney } from '@/lib/money';
import { recommendAttractions, tripReadiness } from '@/lib/recommend';
import { isRainy } from '@/lib/weather';
import { ratesOf } from '@/state/catalog';
import { useAppStore, useTrip } from '@/state/AppStore';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** Screen 6: Home. Next trip pass, rain alert, budget and recommendations (getTripSummary, recommendAttractions). */
export default function HomeScreen() {
  const { state } = useAppStore();
  const today = todayISO();
  const next = [...state.trips]
    .filter((t) => t.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const t = useTrip(next?.id);
  useTripLiveData(next?.destinationId); // rain alert for the next trip
  const name = state.user?.name ?? 'traveler';

  const rainyDay = t.forecast.find(isRainy);
  const rainyDayIndex = rainyDay && next ? daysBetween(next.startDate, rainyDay.date) + 1 : null;
  const budget = next ? summarizeBudget(next, t.expenses, today) : null;
  const recs = recommendAttractions(state.preferences.interests, state.favorites, next?.destinationId, Object.values(state.catalog.attractions)).slice(0, 4);

  return (
    <Screen>
      <View style={s.head}>
        <View>
          <Text style={s.hello}>{greeting()}</Text>
          <Text style={s.name}>{name}</Text>
        </View>
        <Button label="New trip" icon="plus" variant="secondary" href="/trips/new" />
      </View>

      {!next || !t.destination ? (
        <Card>
          <EmptyState
            icon="map"
            title="Plan your first trip"
            message="Pick a destination and dates, and TripSmart builds your itinerary, budget and packing list."
            actionLabel="Create a trip"
            href="/trips/new"
          />
        </Card>
      ) : (
        <>
          <SectionHeader label={today >= next.startDate ? 'Current trip' : 'Next trip'} actionLabel="All trips" href="/trips" />
          <Link href={`/trips/${next.id}`} asChild>
            <Pressable accessibilityRole="button" accessibilityHint="Opens trip details">
            <TripPass
              trip={next}
              destination={t.destination}
              today={today}
              crew={t.members.filter((m) => m.status === 'accepted').length}
              stubLabel="Ready"
              stubValue={`${tripReadiness(next, t.activities, t.packing, t.members)}%`}
            />
            </Pressable>
          </Link>

          {rainyDay && rainyDayIndex && (
            <Banner
              tone="coral"
              icon="cloud-rain"
              title={`Rain ${weekday(rainyDay.date)} in ${t.destination.name}`}
              message={`Day ${rainyDayIndex}: ${rainyDay.precipProb}% chance of rain. Swap outdoor plans for indoor ones?`}>
              <Button label="Review swap" variant="danger" href={`/trips/${next.id}/itinerary/edit?day=${rainyDayIndex}`} />
            </Banner>
          )}

          {budget && (
            <Card>
              <View style={s.row}>
                <Text style={s.cardTitle}>Budget</Text>
                <Text style={s.muted}>
                  {formatMoney(budget.spentMinor, next.currency, { whole: true })} of {formatMoney(next.budgetMinor, next.currency, { whole: true })}
                  {state.preferences.homeCurrency !== next.currency &&
                    ` · ≈ ${formatMoney(convertMinor(budget.spentMinor, next.currency, state.preferences.homeCurrency, ratesOf(state.catalog)), state.preferences.homeCurrency, { whole: true })}`}
                </Text>
              </View>
              <ProgressBar value={budget.percentUsed} tone={budget.crossed80 ? 'coral' : 'teal'} marker={80} />
              <Text style={[s.status, { color: budget.crossed80 ? Colors.coralText : Colors.tealText }]}>
                {budget.pace.state === 'during'
                  ? `${PACE_LABEL[budget.pace.status]} · day ${budget.pace.dayNumber} of ${budget.pace.tripDays}`
                  : budget.pace.state === 'before'
                    ? `${budget.percentUsed}% booked before the trip · ${formatMoney(Math.max(0, budget.remainingMinor) / Math.max(1, tripLength(next.startDate, next.endDate)), next.currency, { whole: true })} a day left`
                    : 'Trip finished'}
              </Text>
            </Card>
          )}
        </>
      )}

      <SectionHeader label="Recommended for you" actionLabel="Explore" href="/explore" />
      <View style={s.grid}>
        {recs.map((a) => (
          <View key={a.id} style={s.gridItem}>
            <PlaceCard
              title={a.name}
              subtitle={`${a.category} · ${a.match}% match · ${state.catalog.destinations[a.destinationId]?.name ?? ''}`}
              href={`/attraction/${a.id}`}
            />
          </View>
        ))}
      </View>

      <Button label="Currency converter" icon="repeat" variant="secondary" href="/currency" />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: Spacing.md },
  hello: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.slate },
  name: { fontFamily: Fonts.black, fontSize: 26, color: Colors.inkNavy },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  muted: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.slate },
  status: { fontFamily: Fonts.medium, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  gridItem: { width: '47%', flexGrow: 1 },
});

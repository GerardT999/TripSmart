import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Banner, Button, Card, ListRow, ProgressBar, Screen, SectionHeader, Segmented, SourceNote, Tag } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import type { Currency } from '@/data/types';
import { PACE_LABEL, summarizeBudget } from '@/lib/budget';
import { formatShortDate } from '@/lib/dates';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { convertMinor, formatMoney } from '@/lib/money';
import { rateLabel, ratesOf } from '@/state/catalog';
import { useAppStore, useTrip } from '@/state/AppStore';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');

/** Screen 23: Budget dashboard. Spending, 80% warning, pace meter, USD/EUR switch (calculateTripBudget). */
export default function BudgetScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state } = useAppStore();
  const t = useTrip(tripId);
  const [shown, setShown] = useState<Currency | null>(null);
  useRemote('rates', Remote.rates, () => null); // today's rates for the USD/EUR switch

  if (!t.trip) {
    return (
      <Screen title="Budget">
        <EmptyState icon="credit-card" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const base = `/trips/${trip.id}`;
  const show = shown ?? trip.currency;
  const other: Currency = trip.currency === 'USD' ? 'EUR' : 'USD';
  // Display-only conversion: stored amounts never change.
  const rates = ratesOf(state.catalog);
  const fmt = (minor: number, whole = true) => formatMoney(show === trip.currency ? minor : convertMinor(minor, trip.currency, show, rates), show, { whole });
  const b = summarizeBudget(trip, t.expenses, t.today);
  const recent = [...t.expenses].sort((x, y) => y.spentAt.localeCompare(x.spentAt)).slice(0, 4);
  const maxCat = Math.max(1, ...b.byCategory.map((c) => c.minor));

  return (
    <Screen title="Budget">
      <Segmented
        label="Show amounts in"
        value={show}
        onChange={setShown}
        options={[
          { value: 'EUR', label: '€ EUR' },
          { value: 'USD', label: '$ USD' },
        ]}
      />

      <View style={s.hero}>
        <Image source={DOTTED_MAP} style={s.heroMap} resizeMode="cover" accessibilityElementsHidden />
        <Text style={s.heroSmall}>Spent so far</Text>
        <Text style={s.heroBig}>{fmt(b.spentMinor)}</Text>
        <Text style={s.heroText}>
          of {fmt(trip.budgetMinor)} · {b.remainingMinor >= 0 ? `${fmt(b.remainingMinor)} left` : `${fmt(-b.remainingMinor)} over`}
        </Text>
        <Text style={s.heroSmall}>
          ≈ {formatMoney(convertMinor(b.spentMinor, trip.currency, other, rates), other, { whole: true })} · {rateLabel(state.catalog, state.mode)}
        </Text>
        <View style={{ marginTop: Spacing.sm }}>
          <ProgressBar value={b.percentUsed} tone={b.crossed80 ? 'coral' : 'teal'} marker={80} />
        </View>
        <View style={s.heroScale}>
          <Text style={s.heroSmall}>0</Text>
          <Text style={s.heroSmall}>80% warning</Text>
          <Text style={s.heroSmall}>{fmt(trip.budgetMinor)}</Text>
        </View>
      </View>
      {show !== trip.currency && <SourceNote text={`Shown in ${show} for reference. The budget is kept in ${trip.currency}.`} />}

      {b.crossed80 && (
        <Banner tone="coral" icon="alert-triangle" title={`You’ve used ${b.percentUsed}% of the budget`} message="Your crew got a budget alert when spending first crossed 80%." />
      )}

      <Card>
        <View style={s.row}>
          <Text style={s.cardTitle}>Pace meter</Text>
          {b.pace.state === 'during' && <Tag label={PACE_LABEL[b.pace.status]} tone={b.pace.status === 'on' ? 'teal' : b.pace.status === 'tight' ? 'amber' : 'coral'} />}
        </View>
        {b.pace.state === 'during' ? (
          <>
            <ProgressBar value={(b.pace.dayNumber / b.pace.tripDays) * 100} tone="blue" />
            <Text style={s.body}>
              Day {b.pace.dayNumber} of {b.pace.tripDays}. At this pace you’ll spend about <Text style={s.bold}>{fmt(b.pace.projectedMinor)}</Text>
              {b.pace.projectedMinor <= trip.budgetMinor
                ? `, leaving about ${fmt(trip.budgetMinor - b.pace.projectedMinor)}.`
                : `, about ${fmt(b.pace.projectedMinor - trip.budgetMinor)} over budget.`}
            </Text>
          </>
        ) : b.pace.state === 'before' ? (
          <Text style={s.body}>
            Trip starts in {b.pace.daysUntil} {b.pace.daysUntil === 1 ? 'day' : 'days'}. {fmt(b.spentMinor)} already booked; the pace meter starts on day 1.
          </Text>
        ) : (
          <Text style={s.body}>
            Trip finished. Final total {fmt(b.pace.finalMinor)}, {b.remainingMinor >= 0 ? `${fmt(b.remainingMinor)} under budget.` : `${fmt(-b.remainingMinor)} over budget.`}
          </Text>
        )}
      </Card>

      {b.byCategory.length > 0 && (
        <Card>
          <Text style={s.cardTitle}>By category</Text>
          {b.byCategory.map((c) => (
            <View key={c.category} style={s.catRow}>
              <Text style={s.catLabel}>{c.category[0].toUpperCase() + c.category.slice(1)}</Text>
              <View style={{ flex: 1 }}>
                <ProgressBar value={(c.minor / maxCat) * 100} tone="blue" />
              </View>
              <Text style={s.catValue}>{fmt(c.minor)}</Text>
            </View>
          ))}
        </Card>
      )}

      <SectionHeader label="Recent" actionLabel="History" href={`${base}/budget/history`} />
      <Card style={{ padding: 0 }}>
        {recent.length === 0 ? (
          <EmptyState icon="credit-card" title="No expenses yet" message="Log what you spend in dollars or euros; totals convert to the trip currency." />
        ) : (
          recent.map((e, i) => (
            <ListRow
              key={e.id}
              title={e.note || e.category}
              subtitle={`${formatShortDate(e.spentAt)} · ${e.creatorName}${e.currency !== trip.currency ? ` · paid ${formatMoney(e.amountMinor, e.currency)}` : ''}`}
              right={<Text style={s.amount}>{fmt(e.convertedMinor, false)}</Text>}
              last={i === recent.length - 1}
            />
          ))
        )}
      </Card>
      <Button label="Add expense" icon="plus" href={`${base}/budget/add`} />
      <Button label="Currency converter" icon="repeat" variant="secondary" href="/currency" />
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: Radius.lg, backgroundColor: Colors.passBlue, padding: Spacing.lg, overflow: 'hidden', gap: 2 },
  heroMap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: undefined, height: undefined },
  heroSmall: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.inkNavy },
  heroBig: { fontFamily: Fonts.black, fontSize: 40, color: Colors.stubWhite },
  heroText: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.stubWhite },
  heroScale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  body: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 20, color: Colors.inkNavy },
  bold: { fontFamily: Fonts.bold },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  catLabel: { width: 84, fontFamily: Fonts.medium, fontSize: 13, color: Colors.inkNavy },
  catValue: { width: 64, textAlign: 'right', fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy },
  amount: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
});

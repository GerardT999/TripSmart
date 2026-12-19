import Feather from '@expo/vector-icons/Feather';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import type { Destination, Trip } from '@/data/types';
import { daysBetween, formatLongDate, formatRange, tripLength } from '@/lib/dates';
import { formatMoney } from '@/lib/money';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');
const BARS = [2, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 3];

/** Countdown line shown on the pass: "Departs in 3 days", "Day 2 of 4", "Completed". */
export function tripStatusLabel(trip: Trip, today: string): string {
  if (today < trip.startDate) {
    const d = daysBetween(today, trip.startDate);
    return d === 1 ? 'DEPARTS TOMORROW' : `DEPARTS IN ${d} DAYS`;
  }
  if (today > trip.endDate) return 'COMPLETED';
  return `DAY ${daysBetween(trip.startDate, today) + 1} OF ${tripLength(trip.startDate, trip.endDate)}`;
}

type Props = {
  trip: Trip;
  destination: Destination;
  today: string;
  crew: number;
  /** Right-hand stub figure, e.g. readiness or amount spent. */
  stubLabel: string;
  stubValue: string;
  variant?: 'compact' | 'full';
};

/** The Boarding Pass trip card: blue pass with a dotted world map, dashed tear line, white stub. */
export function TripPass({ trip, destination, today, crew, stubLabel, stubValue, variant = 'compact' }: Props) {
  const full = variant === 'full';
  const label = `${trip.title}. ${trip.originName} to ${destination.name}, ${formatRange(trip.startDate, trip.endDate)}. ${tripStatusLabel(trip, today).toLowerCase()}.`;
  return (
    <View style={[s.pass, full && s.passFull]} accessible accessibilityLabel={label}>
      <View style={s.blue}>
        <Image source={DOTTED_MAP} style={s.map} resizeMode="cover" accessibilityElementsHidden />
        <Text style={s.status}>{tripStatusLabel(trip, today)}</Text>
        <View style={s.route}>
          <View>
            <Text style={s.small}>From</Text>
            <Text style={[s.code, full && s.codeFull]}>{trip.originCode}</Text>
            {full && <Text style={s.city}>{trip.originName.toUpperCase()}</Text>}
          </View>
          <Feather name="arrow-right" size={full ? 28 : 22} color={Colors.stubWhite} />
          <View style={full ? { alignItems: 'flex-end' } : undefined}>
            <Text style={s.small}>To</Text>
            <Text style={[s.code, full && s.codeFull]}>{destination.code}</Text>
            {full && <Text style={s.city}>{destination.name.toUpperCase()}</Text>}
          </View>
        </View>
        {full ? (
          <View style={s.datesRow}>
            <Text style={s.dates}>{formatLongDate(trip.startDate)}</Text>
            <Text style={s.dates}>{tripLength(trip.startDate, trip.endDate)} days</Text>
            <Text style={s.dates}>{formatLongDate(trip.endDate)}</Text>
          </View>
        ) : (
          <Text style={s.dates}>
            {formatRange(trip.startDate, trip.endDate)} · {crew} {crew === 1 ? 'traveler' : 'travelers'}
          </Text>
        )}
      </View>

      {full ? (
        <>
          <View style={s.tearH} />
          <View style={s.stubRow}>
            <StubCell label="Budget" value={formatMoney(trip.budgetMinor, trip.currency, { whole: true })} />
            <StubCell label="Crew" value={String(crew)} />
            <StubCell label="Currency" value={trip.currency} />
            <StubCell label={stubLabel} value={stubValue} />
          </View>
        </>
      ) : (
        <>
          <View style={s.tearV} />
          <View style={s.stub}>
            <Text style={s.stubTitle}>TRIP PASS</Text>
            <View>
              <Text style={s.stubSmall}>{stubLabel}</Text>
              <Text style={s.stubValue}>{stubValue}</Text>
            </View>
            <View style={s.barcode} accessibilityElementsHidden>
              {BARS.map((w, i) => (
                <View key={i} style={{ width: w, backgroundColor: Colors.inkNavy }} />
              ))}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

function StubCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.stubSmall}>{label}</Text>
      <Text style={s.stubCell} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  pass: { flexDirection: 'row', borderRadius: Radius.lg, overflow: 'hidden', minHeight: 150 },
  passFull: { flexDirection: 'column' },
  blue: { flex: 1, backgroundColor: Colors.passBlue, padding: Spacing.lg, gap: Spacing.sm, justifyContent: 'space-between', overflow: 'hidden' },
  map: { position: 'absolute', top: 0, left: -40, right: -40, bottom: 0, width: undefined, height: undefined },
  status: { fontFamily: Fonts.bold, fontSize: 11, letterSpacing: 1.5, color: Colors.inkNavy },
  route: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  small: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.inkNavy },
  code: { fontFamily: Fonts.black, fontSize: 30, lineHeight: 34, color: Colors.stubWhite },
  codeFull: { fontSize: 40, lineHeight: 44 },
  city: { fontFamily: Fonts.medium, fontSize: 12, letterSpacing: 1, color: Colors.stubWhite },
  datesRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dates: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.inkNavy },
  tearV: { width: 0, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: Colors.inkNavy },
  tearH: { height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: Colors.inkNavy },
  stub: { width: 100, backgroundColor: Colors.stubWhite, padding: Spacing.md, justifyContent: 'space-between' },
  stubRow: { flexDirection: 'row', backgroundColor: Colors.stubWhite, paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  stubTitle: { fontFamily: Fonts.bold, fontSize: 10, letterSpacing: 2, color: Colors.inkNavy },
  stubSmall: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.inkNavy },
  stubValue: { fontFamily: Fonts.black, fontSize: 22, color: Colors.passBlue },
  stubCell: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.passBlue },
  barcode: { flexDirection: 'row', gap: 2, height: 22 },
});

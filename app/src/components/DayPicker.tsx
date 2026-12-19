import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { addDays, weekday } from '@/lib/dates';

/** Day tabs for the itinerary. Rainy days get a coral outline, holidays an amber one. */
export function DayPicker({ startDate, days, value, onChange, rainyDays, holidayDays }: { startDate: string; days: number; value: number; onChange: (d: number) => void; rainyDays: Set<number>; holidayDays: Set<number> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} accessibilityRole="tablist">
      {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
        const selected = d === value;
        const rainy = rainyDays.has(d);
        const holiday = holidayDays.has(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`Day ${d}, ${weekday(addDays(startDate, d - 1))}${rainy ? ', rain expected' : ''}${holiday ? ', public holiday' : ''}`}
            onPress={() => onChange(d)}
            style={[s.day, selected && s.selected, rainy && s.rainy, holiday && !rainy && s.holiday]}>
            <Text style={[s.small, selected && s.onBlue]}>Day {d}</Text>
            <Text style={[s.big, selected && s.onBlue]}>{weekday(addDays(startDate, d - 1))}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: Spacing.sm, paddingVertical: 2 },
  day: { minWidth: 64, minHeight: 56, borderRadius: Radius.md, backgroundColor: Colors.stubWhite, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  selected: { backgroundColor: Colors.passBlue },
  rainy: { borderWidth: 2, borderColor: Colors.alertCoral },
  holiday: { borderWidth: 2, borderColor: '#C9890F' },
  small: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.slate },
  big: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  onBlue: { color: Colors.stubWhite },
});

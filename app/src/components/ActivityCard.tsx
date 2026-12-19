import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Tag } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import type { Activity, Attraction } from '@/data/types';

/** One activity in the day timeline: time on the left, place card on the right. */
export function ActivityCard({ activity, attraction, highlight, note, actions }: { activity: Activity; attraction: Attraction | undefined; highlight?: boolean; note?: string; actions?: ReactNode }) {
  const name = attraction?.name ?? 'Unknown place';
  const card = (
    <View style={[s.card, highlight && s.highlight]}>
      <View style={s.top}>
        <Text style={s.name} numberOfLines={1}>
          {name}
        </Text>
        {attraction && <Tag label={attraction.indoor ? 'Indoor' : 'Outdoor'} tone={attraction.indoor ? 'teal' : highlight ? 'coral' : 'amber'} />}
      </View>
      <Text style={s.meta}>
        {activity.durationMin} min{attraction ? ` · ${attraction.category}` : ''}
        {activity.source === 'manual' ? ' · added by you' : activity.source === 'swapped' ? ' · rain-swap' : ''}
      </Text>
      {note ? <Text style={s.note}>{note}</Text> : null}
      {actions}
    </View>
  );
  return (
    <View style={s.row}>
      <Text style={s.time}>{activity.startTime}</Text>
      <View style={{ flex: 1 }}>
        {actions || !attraction ? (
          card
        ) : (
          <Link href={`/attraction/${attraction.id}`} asChild>
            <Pressable accessibilityRole="button" accessibilityLabel={`${activity.startTime}, ${name}`}>
              {card}
            </Pressable>
          </Link>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md },
  time: { width: 48, paddingTop: Spacing.md, fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy },
  card: { backgroundColor: Colors.stubWhite, borderRadius: Radius.md, padding: Spacing.md, gap: 4 },
  highlight: { borderWidth: 1.5, borderColor: Colors.alertCoral },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  name: { flex: 1, fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
  note: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.coralText },
});

import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Banner, Button, Card, IconButton, ProgressBar, Screen, SectionHeader, Tag } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import type { PackingItem } from '@/data/types';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 26: Packing checklist. Suggested + manual items, shared with the crew (generatePackingList, togglePackingItem). */
export default function PackingScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { dispatch } = useAppStore();
  const t = useTrip(tripId);
  const [label, setLabel] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  if (!t.trip) {
    return (
      <Screen title="Packing">
        <EmptyState icon="briefcase" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const todo = t.packing.filter((p) => !p.completed);
  const done = t.packing.filter((p) => p.completed);
  const pct = t.packing.length ? (done.length / t.packing.length) * 100 : 0;

  function add() {
    const text = label.trim();
    if (!text) return;
    const dup = t.packing.some((p) => p.label.toLowerCase() === text.toLowerCase());
    dispatch({ type: 'addPacking', tripId: trip.id, label: text });
    setNotice(dup ? `“${text}” is already on the list.` : null);
    setLabel('');
  }
  function refresh() {
    const before = t.packing.length;
    dispatch({ type: 'regeneratePacking', tripId: trip.id });
    setNotice(before ? 'Suggestions updated. Your own items and ticked items stayed.' : 'Suggestions added.');
  }

  return (
    <Screen title="Packing">
      <Card>
        <View style={s.row}>
          <Text style={s.cardTitle}>
            {done.length} of {t.packing.length} packed
          </Text>
          <Text style={s.pct}>{Math.round(pct)}%</Text>
        </View>
        <ProgressBar value={pct} tone="teal" />
      </Card>

      {t.forecast.length === 0 && (
        <Banner tone="blue" icon="info" title="Weather items come later" message="The trip is beyond the 16-day forecast. Refresh suggestions closer to the date." />
      )}
      {notice && <Banner tone="teal" icon="check-circle" title={notice} />}

      <View style={s.addRow}>
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder="Add an item"
          placeholderTextColor={Colors.slate}
          onSubmitEditing={add}
          returnKeyType="done"
          accessibilityLabel="New packing item"
          style={s.input}
        />
        <Button label="Add" onPress={add} disabled={!label.trim()} />
      </View>

      {t.packing.length === 0 ? (
        <Card>
          <EmptyState icon="briefcase" title="Nothing on the list" message="Get suggestions from the trip length, forecast and your interests." actionLabel="Suggest items" onAction={refresh} />
        </Card>
      ) : (
        <>
          {todo.length > 0 && <SectionHeader label={`To pack · ${todo.length}`} />}
          {todo.length > 0 && <ItemList items={todo} onToggle={(id) => dispatch({ type: 'togglePacking', id })} onDelete={(id) => dispatch({ type: 'deletePacking', id })} />}
          {done.length > 0 && <SectionHeader label={`Packed · ${done.length}`} />}
          {done.length > 0 && <ItemList items={done} onToggle={(id) => dispatch({ type: 'togglePacking', id })} onDelete={(id) => dispatch({ type: 'deletePacking', id })} />}
        </>
      )}
      <Button label="Refresh suggestions" variant="secondary" icon="refresh-cw" onPress={refresh} />
    </Screen>
  );
}

function ItemList({ items, onToggle, onDelete }: { items: PackingItem[]; onToggle: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <Card style={{ padding: 0 }}>
      {items.map((item, i) => (
        <View key={item.id} style={[s.item, i < items.length - 1 && s.border]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.completed }}
            accessibilityLabel={item.label}
            onPress={() => onToggle(item.id)}
            style={s.check}>
            <View style={[s.box, item.completed && s.boxOn]}>{item.completed && <Feather name="check" size={16} color={Colors.stubWhite} />}</View>
            <View style={{ flex: 1 }}>
              <Text style={[s.label, item.completed && s.labelDone]}>{item.label}</Text>
              <Text style={s.reason}>{item.reason}</Text>
            </View>
          </Pressable>
          {item.source === 'manual' ? (
            <IconButton icon="trash-2" label={`Remove ${item.label}`} onPress={() => onDelete(item.id)} />
          ) : (
            <Tag label="Suggested" tone="blue" />
          )}
        </View>
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.inkNavy },
  pct: { fontFamily: Fonts.black, fontSize: 20, color: Colors.runwayTeal },
  addRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  input: { flex: 1, minHeight: TouchTarget + 4, borderRadius: Radius.md, backgroundColor: Colors.stubWhite, paddingHorizontal: Spacing.md, fontFamily: Fonts.medium, fontSize: 15, color: Colors.inkNavy },
  item: { flexDirection: 'row', alignItems: 'center', paddingRight: Spacing.md },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, paddingLeft: Spacing.lg, minHeight: TouchTarget + 8 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: Colors.passBlue, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: Colors.runwayTeal, borderColor: Colors.runwayTeal },
  label: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  labelDone: { color: Colors.slate, textDecorationLine: 'line-through' },
  reason: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
});

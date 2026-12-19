import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Card, Chip, IconButton, ListRow, Screen } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { EXPENSE_CATEGORIES, type Currency, type ExpenseCategory } from '@/data/types';
import { formatShortDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 25: Expense history. Filter and review expenses; creator or owner can delete (Expense, deleteExpense). */
export default function ExpenseHistoryScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state, dispatch } = useAppStore();
  const t = useTrip(tripId);
  const [category, setCategory] = useState<ExpenseCategory | 'all'>('all');
  const [paidIn, setPaidIn] = useState<Currency | 'all'>('all');

  if (!t.trip) {
    return (
      <Screen title="Expense history">
        <EmptyState icon="credit-card" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const me = state.user?.name ?? 'Gerard';
  const list = t.expenses
    .filter((e) => (category === 'all' || e.category === category) && (paidIn === 'all' || e.currency === paidIn))
    .sort((a, b) => b.spentAt.localeCompare(a.spentAt));
  const total = list.reduce((sum, e) => sum + e.convertedMinor, 0);

  return (
    <Screen title="Expense history">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label="All" selected={category === 'all'} onPress={() => setCategory('all')} />
        {EXPENSE_CATEGORIES.map((c) => (
          <Chip key={c} label={c[0].toUpperCase() + c.slice(1)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>
      <View style={s.chipsRow}>
        <Chip label="Any currency" selected={paidIn === 'all'} onPress={() => setPaidIn('all')} />
        <Chip label="Paid in $" selected={paidIn === 'USD'} onPress={() => setPaidIn('USD')} />
        <Chip label="Paid in €" selected={paidIn === 'EUR'} onPress={() => setPaidIn('EUR')} />
      </View>

      <Card style={s.total}>
        <Text style={s.totalLabel}>
          {list.length} {list.length === 1 ? 'expense' : 'expenses'}
        </Text>
        <Text style={s.totalValue}>{formatMoney(total, trip.currency)}</Text>
      </Card>

      <Card style={{ padding: 0 }}>
        {list.length === 0 ? (
          <EmptyState icon="filter" title="No matching expenses" message="Try another filter, or add an expense." actionLabel="Add expense" href={`/trips/${trip.id}/budget/add`} />
        ) : (
          list.map((e, i) => {
            const canDelete = t.isOwner || e.creatorName === me;
            return (
              <ListRow
                key={e.id}
                title={`${e.note || e.category} · ${formatMoney(e.convertedMinor, trip.currency)}`}
                subtitle={`${formatShortDate(e.spentAt)} · ${e.category} · ${e.creatorName}${e.currency !== trip.currency ? ` · paid ${formatMoney(e.amountMinor, e.currency)} at ${e.rate}` : ''}`}
                right={canDelete ? <IconButton icon="trash-2" label={`Delete ${e.note || 'expense'}`} onPress={() => dispatch({ type: 'deleteExpense', id: e.id })} /> : undefined}
                last={i === list.length - 1}
              />
            );
          })
        )}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { gap: Spacing.sm },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.slate },
  totalValue: { fontFamily: Fonts.black, fontSize: 22, color: Colors.inkNavy },
});

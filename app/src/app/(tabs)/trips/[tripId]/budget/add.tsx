import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Banner, Button, Card, Chip, Screen, Segmented, SourceNote, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { EXPENSE_CATEGORIES, type Currency, type ExpenseCategory } from '@/data/types';
import { summarizeBudget } from '@/lib/budget';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { convertMinor, formatMoney, parseAmountToMinor } from '@/lib/money';
import { friendlyError } from '@/lib/parse';
import { wait } from '@/lib/validation';
import { makeId, useAppStore, useTrip } from '@/state/AppStore';
import { rateLabel, ratesOf } from '@/state/catalog';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Screen 24: Add expense. Records an expense in USD or EUR (addExpense, convertCurrency). */
export default function AddExpenseScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state, dispatch, actions } = useAppStore();
  const t = useTrip(tripId);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(t.trip?.currency ?? 'USD');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(t.today);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Today's rates for the preview line (live: Frankfurter via getRates).
  useRemote('rates', Remote.rates, () => null);
  const rates = ratesOf(state.catalog);

  if (!t.trip) {
    return (
      <Screen title="Add expense">
        <EmptyState icon="credit-card" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const minor = parseAmountToMinor(amount);

  async function save() {
    const next = {
      amount: minor === null || minor <= 0 ? 'Enter an amount above 0, like 12.50.' : minor > 10_000_000 ? 'Amount can be up to 100,000.' : null,
      date: DATE_RE.test(date) ? null : 'Use YYYY-MM-DD.',
    };
    setErrors(next);
    setFormError(null);
    if (next.amount || next.date || minor === null) return;
    setSaving(true);
    // Business rule: never save an expense without a rate. Live mode asks the server
    // (convertCurrency) for the rate on that day first, so a failure shows here.
    let added = convertMinor(minor, currency, trip.currency, rates);
    if (state.mode === 'live' && currency !== trip.currency) {
      try {
        added = (await Remote.convertCurrency({ amountMinor: minor, from: currency, to: trip.currency, date }, { simulateFailure: state.simulateApiFailure })).convertedMinor;
      } catch (err) {
        setSaving(false);
        setFormError(friendlyError(err));
        return;
      }
    } else if (state.mode === 'sample') {
      await wait(500);
      if (state.simulateApiFailure && currency !== trip.currency) {
        setSaving(false);
        setFormError('Exchange rates are unavailable right now. Try again.');
        return;
      }
    }
    setSaving(false);
    const before = summarizeBudget(trip, t.expenses, t.today);
    actions.addExpense({ tripId: trip.id, amountMinor: minor, currency, category, note: note.trim(), spentAt: date });
    if (!before.crossed80 && trip.budgetMinor > 0 && before.spentMinor + added >= 0.8 * trip.budgetMinor && state.preferences.alerts.budget) {
      dispatch({
        type: 'addNotification',
        notification: {
          id: `local-${makeId()}`,
          type: 'budget',
          title: 'Budget at 80%',
          message: `${trip.title}: spending just crossed 80% of ${formatMoney(trip.budgetMinor, trip.currency, { whole: true })}.`,
          url: `/trips/${trip.id}/budget`,
          createdAt: new Date().toISOString(),
          readAt: null,
        },
      });
    }
    router.back();
  }

  return (
    <Screen title="Add expense">
      {formError && <Banner tone="coral" icon="alert-circle" title="Couldn’t save the expense" message={formError} />}
      <Segmented
        label="Paid in"
        value={currency}
        onChange={setCurrency}
        options={[
          { value: 'USD', label: '$ USD' },
          { value: 'EUR', label: '€ EUR' },
        ]}
      />
      <TextField label={`Amount (${currency})`} value={amount} onChangeText={setAmount} error={errors.amount} keyboardType="decimal-pad" placeholder="12.50" autoFocus />
      {minor !== null && minor > 0 && currency !== trip.currency && (
        <Card>
          <Text style={s.convert}>
            {formatMoney(minor, currency)} ≈ <Text style={s.bold}>{formatMoney(convertMinor(minor, currency, trip.currency, rates), trip.currency)}</Text> in the trip currency
          </Text>
          <SourceNote text={`${rateLabel(state.catalog, state.mode)}. The rate of the day you paid is saved with the expense, so totals don’t change later.`} />
        </Card>
      )}
      <Text style={s.label}>Category</Text>
      <View style={s.chips}>
        {EXPENSE_CATEGORIES.map((c) => (
          <Chip key={c} label={c[0].toUpperCase() + c.slice(1)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <TextField label="Note (optional)" value={note} onChangeText={setNote} placeholder="Dinner in Alfama" maxLength={80} />
      <TextField label="Date" value={date} onChangeText={setDate} error={errors.date} placeholder="2027-03-15" keyboardType="numbers-and-punctuation" />
      <Button label="Save expense" onPress={save} loading={saving} />
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  convert: { fontFamily: Fonts.regular, fontSize: 15, color: Colors.inkNavy },
  bold: { fontFamily: Fonts.bold },
});

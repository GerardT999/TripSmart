import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { QueryView } from '@/components/states';
import { Card, IconButton, Screen, Segmented, SourceNote, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import type { Currency } from '@/data/types';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { timeAgo } from '@/lib/dates';
import { convertMinor, formatMoney, parseAmountToMinor, SAMPLE_RATES } from '@/lib/money';
import { useAppStore } from '@/state/AppStore';

/** Screen 22: Currency converter. USD and EUR at today's rate (getRates, Frankfurter). */
export default function CurrencyScreen() {
  const { state } = useAppStore();
  const [from, setFrom] = useState<Currency>(state.preferences.homeCurrency);
  const [amount, setAmount] = useState('100');
  const to: Currency = from === 'USD' ? 'EUR' : 'USD';
  const query = useRemote(
    'rates',
    async (o) => {
      const r = await Remote.rates(o);
      return { ...r, data: r.data.rates };
    },
    () => SAMPLE_RATES,
  );
  const minor = parseAmountToMinor(amount);

  return (
    <Screen title="Currency converter">
      <Segmented
        label="Convert from"
        value={from}
        onChange={setFrom}
        options={[
          { value: 'USD', label: '$ USD → € EUR' },
          { value: 'EUR', label: '€ EUR → $ USD' },
        ]}
      />
      <TextField
        label={`Amount in ${from}`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        error={amount.trim() && minor === null ? 'Enter a number like 12 or 12.50.' : null}
        placeholder="100"
      />
      <QueryView query={query}>
        {(rates, fetchedAt) => (
          <>
            <Card style={s.result}>
              <Text style={s.from}>{minor !== null ? formatMoney(minor, from) : '—'}</Text>
              <IconButton icon="refresh-cw" label="Swap currencies" onPress={() => setFrom(to)} />
              <Text style={s.to} accessibilityLiveRegion="polite">
                {minor !== null ? formatMoney(convertMinor(minor, from, to, rates), to) : '—'}
              </Text>
            </Card>
            <View style={s.rates}>
              <Text style={s.rate}>1 USD = {rates.USD.EUR.toFixed(4)} EUR</Text>
              <Text style={s.rate}>1 EUR = {rates.EUR.USD.toFixed(4)} USD</Text>
            </View>
            <SourceNote
              text={state.mode === 'live' ? `Exchange rates: Frankfurter · updated ${timeAgo(fetchedAt.toISOString())}` : 'Sample exchange rate'}
            />
          </>
        )}
      </QueryView>
    </Screen>
  );
}

const s = StyleSheet.create({
  result: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl },
  from: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.slate },
  to: { fontFamily: Fonts.black, fontSize: 38, color: Colors.passBlue },
  rates: { flexDirection: 'row', justifyContent: 'space-between' },
  rate: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.inkNavy },
});

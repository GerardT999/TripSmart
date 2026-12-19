import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Chip, Segmented, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { DESTINATIONS } from '@/data/mock';
import * as Remote from '@/data/remote';
import { ALL_INTERESTS, type Currency, type Destination, type Interest, type Trip } from '@/data/types';
import { useRemote } from '@/hooks/useRemote';
import { useAppStore } from '@/state/AppStore';
import { formatRange, todayISO, tripLength } from '@/lib/dates';
import { parseAmountToMinor } from '@/lib/money';

export type TripFormValues = Omit<Trip, 'id' | 'ownerId'>;

type Props = {
  initial: TripFormValues;
  submitLabel: string;
  /** Lock the destination when editing (changing it would invalidate the itinerary). */
  lockDestination?: boolean;
  onSubmit: (values: TripFormValues) => Promise<void> | void;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Shared by Create trip and Edit trip. Validation mirrors createTrip on the server. */
export function TripForm({ initial, submitLabel, lockDestination, onSubmit }: Props) {
  const [destinationId, setDestinationId] = useState(initial.destinationId);
  const [title, setTitle] = useState(initial.title);
  const [originName, setOriginName] = useState(initial.originName);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [budget, setBudget] = useState(initial.budgetMinor ? String(initial.budgetMinor / 100) : '');
  const [currency, setCurrency] = useState<Currency>(initial.currency);
  const [interests, setInterests] = useState<Interest[]>(initial.interests);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState(false);
  const [cityText, setCityText] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const { state } = useAppStore();
  const catalog = state.catalog;

  // Destination choices: the popular cities, any city found with the search box, and the current pick.
  const featured = useRemote('featured', Remote.featuredDestinations, () => DESTINATIONS);
  const found = useRemote<Destination[]>(
    cityQuery.length >= 2 ? `search|${cityQuery.toLowerCase()}` : null,
    (o) => Remote.searchDestinations(cityQuery, o),
    () => DESTINATIONS.filter((d) => d.name.toLowerCase().includes(cityQuery.toLowerCase())),
  );
  const choices: Destination[] = [];
  const add = (d: Destination | undefined) => d && !choices.some((c) => c.id === d.id) && choices.push(d);
  add(catalog.destinations[destinationId]);
  if (found.status === 'success') found.data.slice(0, 6).forEach(add);
  if (featured.status === 'success') featured.data.forEach(add);

  const validDates = DATE_RE.test(startDate) && DATE_RE.test(endDate) && endDate >= startDate;
  const days = validDates ? tripLength(startDate, endDate) : 0;

  async function submit() {
    const budgetMinor = budget.trim() === '' ? 0 : parseAmountToMinor(budget);
    const dest = catalog.destinations[destinationId];
    const next: Record<string, string | null> = {
      destination: dest ? null : 'Pick a destination.',
      title: title.trim() ? null : 'Give the trip a name.',
      origin: originName.trim() ? null : 'Where are you leaving from?',
      startDate: DATE_RE.test(startDate) ? (startDate < todayISO() && !lockDestination ? 'Start date is in the past.' : null) : 'Use YYYY-MM-DD.',
      endDate: !DATE_RE.test(endDate) ? 'Use YYYY-MM-DD.' : endDate < startDate ? 'End date is before the start.' : tripLength(startDate, endDate) > 14 ? 'Trips can be up to 14 days.' : null,
      budget: budgetMinor === null ? 'Enter an amount like 1200 or 1200.50.' : budgetMinor > 10_000_000 ? 'Budget can be up to 100,000.' : null,
      interests: interests.length ? null : 'Pick at least one interest.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || !dest || budgetMinor === null) return;
    setSaving(true);
    await onSubmit({
      title: title.trim(),
      destinationId,
      originName: originName.trim(),
      originCode: originName.trim().replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'HOME',
      startDate,
      endDate,
      budgetMinor,
      currency,
      interests,
    });
    setSaving(false);
  }

  const toggle = (i: Interest) => setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  return (
    <>
      <Text style={s.label}>Destination</Text>
      {!lockDestination && (
        <TextField
          label="Search a city"
          value={cityText}
          onChangeText={setCityText}
          onSubmitEditing={() => setCityQuery(cityText.trim())}
          onBlur={() => setCityQuery(cityText.trim())}
          returnKeyType="search"
          placeholder="Type a city, then tap Search on the keyboard"
          error={found.status === 'error' ? found.message : null}
        />
      )}
      <View style={s.chips}>
        {(lockDestination ? choices.filter((d) => d.id === destinationId) : choices).map((d) => (
          <Chip
            key={d.id}
            label={d.countryCode && choices.filter((c) => c.name === d.name).length > 1 ? `${d.name}, ${d.countryCode}` : d.name}
            selected={destinationId === d.id}
            onPress={lockDestination ? undefined : () => {
              setDestinationId(d.id);
              if (!title.trim() || choices.some((x) => title === `${x.name} trip`)) setTitle(`${d.name} trip`);
            }}
          />
        ))}
      </View>
      {errors.destination && <Text style={s.error}>{errors.destination}</Text>}
      {lockDestination && <Text style={s.hint}>The destination can’t change after the trip is created.</Text>}

      <TextField label="Trip name" value={title} onChangeText={setTitle} error={errors.title} placeholder="Lisbon with friends" />
      <TextField label="Leaving from" value={originName} onChangeText={setOriginName} error={errors.origin} placeholder="New York" />
      <View style={s.twoCol}>
        <View style={{ flex: 1 }}>
          <TextField label="Start date" value={startDate} onChangeText={setStartDate} error={errors.startDate} placeholder="2027-03-14" keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="End date" value={endDate} onChangeText={setEndDate} error={errors.endDate} placeholder="2027-03-18" keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      {validDates && <Text style={s.hint}>{formatRange(startDate, endDate)} · {days} {days === 1 ? 'day' : 'days'}</Text>}

      <Text style={s.label}>Trip currency</Text>
      <Segmented
        label="Trip currency"
        value={currency}
        onChange={setCurrency}
        options={[
          { value: 'USD', label: '$ USD' },
          { value: 'EUR', label: '€ EUR' },
        ]}
      />
      <TextField label={`Budget (${currency})`} value={budget} onChangeText={setBudget} error={errors.budget} placeholder="1200" keyboardType="decimal-pad" />

      <Text style={s.label}>Interests</Text>
      <View style={s.chips}>
        {ALL_INTERESTS.map((i) => (
          <Chip key={i} label={i[0].toUpperCase() + i.slice(1)} selected={interests.includes(i)} onPress={() => toggle(i)} />
        ))}
      </View>
      {errors.interests && <Text style={s.error}>{errors.interests}</Text>}

      {Object.values(errors).some(Boolean) && <Banner tone="coral" icon="alert-circle" title="Check the highlighted fields" />}
      <Button label={submitLabel} onPress={submit} loading={saving} />
    </>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy, marginTop: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  error: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.coralText },
  hint: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
  twoCol: { flexDirection: 'row', gap: Spacing.md },
});

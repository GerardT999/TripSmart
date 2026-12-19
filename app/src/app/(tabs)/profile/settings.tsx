import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PushTestCard } from '@/components/PushTestCard';
import { Button, Card, Chip, IconButton, Screen, SectionHeader, Segmented, SourceNote, SwitchRow } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { ALL_INTERESTS, type Interest, type Preferences } from '@/data/types';
import { useAppStore } from '@/state/AppStore';

const ALERTS: { key: keyof Preferences['alerts']; label: string; subtitle: string }[] = [
  { key: 'tripReminder', label: 'Trip reminders', subtitle: '3 days before a trip starts' },
  { key: 'weather', label: 'Weather alerts', subtitle: 'Rain expected tomorrow' },
  { key: 'budget', label: 'Budget warnings', subtitle: 'When spending crosses 80%' },
  { key: 'invitation', label: 'Trip invitations', subtitle: 'When someone invites you' },
  { key: 'itinerary', label: 'Itinerary ready', subtitle: 'When a plan finishes generating' },
];

/** Screen 30: Settings. Preferences, alert opt-outs (UserPreferences) and test tools. */
export default function SettingsScreen() {
  const { state, dispatch } = useAppStore();
  const prefs = state.preferences;
  const setPrefs = (p: Partial<Preferences>) => dispatch({ type: 'setPreferences', preferences: p });
  const toggleInterest = (i: Interest) =>
    setPrefs({ interests: prefs.interests.includes(i) ? prefs.interests.filter((x) => x !== i) : [...prefs.interests, i] });

  return (
    <Screen title="Settings">
      <SectionHeader label="Home currency" />
      <Segmented
        label="Home currency"
        value={prefs.homeCurrency}
        onChange={(v) => setPrefs({ homeCurrency: v })}
        options={[
          { value: 'USD', label: '$ USD' },
          { value: 'EUR', label: '€ EUR' },
        ]}
      />

      <SectionHeader label="Interests" />
      <View style={s.chips}>
        {ALL_INTERESTS.map((i) => (
          <Chip key={i} label={i[0].toUpperCase() + i.slice(1)} selected={prefs.interests.includes(i)} onPress={() => toggleInterest(i)} />
        ))}
      </View>

      <SectionHeader label="Activities per day" />
      <Card style={s.stepper}>
        <IconButton
          icon="minus"
          label="Fewer activities per day"
          onPress={() => setPrefs({ dailyActivityLimit: Math.max(2, prefs.dailyActivityLimit - 1) })}
        />
        <View style={{ alignItems: 'center' }}>
          <Text style={s.stepValue}>{prefs.dailyActivityLimit}</Text>
          <Text style={s.stepLabel}>per day (2–6)</Text>
        </View>
        <IconButton
          icon="plus"
          label="More activities per day"
          onPress={() => setPrefs({ dailyActivityLimit: Math.min(6, prefs.dailyActivityLimit + 1) })}
        />
      </Card>

      <SectionHeader label="Notifications" />
      <Card style={{ padding: 0 }}>
        {ALERTS.map((a, i) => (
          <SwitchRow
            key={a.key}
            label={a.label}
            subtitle={a.subtitle}
            value={prefs.alerts[a.key]}
            onChange={(v) => setPrefs({ alerts: { ...prefs.alerts, [a.key]: v } })}
            last={i === ALERTS.length - 1}
          />
        ))}
      </Card>

      <SectionHeader label="Testing tools" />
      <Card style={{ padding: 0 }}>
        <SwitchRow
          label="Simulate API failure"
          subtitle="Screens show their error and retry states (acceptance test 9)"
          value={state.simulateApiFailure}
          onChange={(v) => dispatch({ type: 'setSimulateApiFailure', value: v })}
          last
        />
      </Card>
      <PushTestCard />

      <SectionHeader label="About" />
      <Card>
        <SourceNote text="Weather data by Open-Meteo.com · Places © OpenStreetMap contributors · Text from Wikipedia · Exchange rates: Frankfurter · Holidays from Nager.Date · Map tiles: OpenFreeMap © OpenMapTiles Data from OpenStreetMap" />
        {state.mode === 'sample' && <SourceNote text="Sample mode: add your Back4App keys to app/.env to save data." />}
      </Card>

      <Button
        label="Sign out"
        variant="secondary"
        icon="log-out"
        onPress={() => {
          dispatch({ type: 'signOut' });
          router.replace('/login');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.stubWhite },
  stepValue: { fontFamily: Fonts.black, fontSize: 28, color: Colors.inkNavy },
  stepLabel: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Banner, Body, Button, Card, IconButton, Screen, SectionHeader, Tag, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { validateEmail, wait } from '@/lib/validation';
import { useAppStore, useTrip } from '@/state/AppStore';

/** Screen 27: Travel companions. Owner invites and removes members (inviteTripMember, removeTripMember). */
export default function CompanionsScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { state, dispatch } = useAppStore();
  const t = useTrip(tripId);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (!t.trip) {
    return (
      <Screen title="Travel companions">
        <EmptyState icon="users" title="Trip not found" message="It may have been deleted." actionLabel="My trips" href="/trips" />
      </Screen>
    );
  }
  const trip = t.trip;
  const myEmail = (state.user?.email ?? 'you@example.com').toLowerCase();

  async function invite() {
    const e = email.trim().toLowerCase();
    let err = validateEmail(e);
    if (!err && e === myEmail) err = 'You’re already on this trip.';
    if (!err && t.members.some((m) => m.email === e)) err = 'This person is already invited.';
    setError(err);
    setNotice(null);
    if (err) return;
    setSending(true);
    await wait(600);
    setSending(false);
    if (state.simulateApiFailure) {
      setError('Couldn’t send the invitation right now. Try again.');
      return;
    }
    dispatch({ type: 'inviteMember', tripId: trip.id, email: e });
    setEmail('');
    setNotice(`Invitation sent to ${e}. They’ll get a push notification, or an email if they don’t have the app yet.`);
  }

  return (
    <Screen title="Travel companions">
      <Body muted>Everyone who accepts can see the itinerary, budget and packing list. Only the owner manages who’s on the trip.</Body>

      {notice && <Banner tone="teal" icon="send" title={notice} />}
      {t.isOwner ? (
        <Card>
          <TextField label="Invite by email" value={email} onChangeText={setEmail} error={error} autoCapitalize="none" keyboardType="email-address" placeholder="friend@example.com" onSubmitEditing={invite} />
          <Button label="Send invitation" icon="user-plus" onPress={invite} loading={sending} />
        </Card>
      ) : (
        <Banner tone="amber" icon="lock" title="Only the owner can invite or remove people" />
      )}

      <SectionHeader label={`Crew · ${t.members.length}`} />
      <Card style={{ padding: 0 }}>
        {t.members.map((m, i) => (
          <View key={m.id} style={[s.row, i < t.members.length - 1 && s.border]}>
            <View style={s.avatar}>
              <Text style={s.initial}>{m.name[0]?.toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.name}>
                {m.name}
                {m.email === myEmail ? ' (you)' : ''}
              </Text>
              <Text style={s.email}>{m.email}</Text>
              <View style={s.tags}>
                <Tag label={m.role === 'owner' ? 'Owner' : 'Member'} tone="blue" />
                <Tag label={m.status === 'accepted' ? 'Joined' : m.status === 'invited' ? 'Invited' : 'Declined'} tone={m.status === 'accepted' ? 'teal' : m.status === 'invited' ? 'amber' : 'coral'} />
              </View>
            </View>
            {t.isOwner && m.role !== 'owner' && <IconButton icon="user-x" label={`Remove ${m.name}`} onPress={() => dispatch({ type: 'removeMember', id: m.id })} />}
          </View>
        ))}
      </Card>

      {!t.isOwner && <Button label="Leave trip" variant="secondary" icon="log-out" onPress={() => router.replace('/trips')} />}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.watermark, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: Fonts.black, fontSize: 18, color: Colors.passBlue },
  name: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  email: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
  tags: { flexDirection: 'row', gap: 6 },
});

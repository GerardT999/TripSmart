import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, ListRow, Screen, Stat, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { validateEmail, validateRequired, wait } from '@/lib/validation';
import { useAppStore } from '@/state/AppStore';

/** Screen 29: Profile. Edit name and email (Phase 2: _User save). */
export default function ProfileScreen() {
  const { state, dispatch } = useAppStore();
  const user = state.user ?? { id: 'guest', name: 'Guest', email: '' };
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [errors, setErrors] = useState<{ name?: string | null; email?: string | null }>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const dirty = name !== user.name || email !== user.email;
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const tripCount = state.trips.length;
  const favCount = state.favorites.length;

  async function save() {
    const next = { name: validateRequired(name, 'your name'), email: validateEmail(email) };
    setErrors(next);
    if (next.name || next.email) return;
    setSaving(true);
    await wait(500);
    setSaving(false);
    dispatch({ type: 'updateProfile', name: name.trim(), email: email.trim().toLowerCase() });
    setSaved(true);
  }

  return (
    <Screen title="Profile" largeTitle>
      <View style={s.head}>
        <View style={s.avatar} accessibilityElementsHidden>
          <Text style={s.initials}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{user.name}</Text>
          <Text style={s.email}>{user.email || 'Not signed in'}</Text>
        </View>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat value={String(tripCount)} label="Trips" />
        <Stat value={String(favCount)} label="Favorites" />
        <Stat value={state.preferences.homeCurrency} label="Home currency" />
      </Card>

      {saved && !dirty && <Banner tone="teal" icon="check-circle" title="Profile saved" />}
      <Card>
        <TextField label="Name" value={name} onChangeText={(t) => { setName(t); setSaved(false); }} error={errors.name} autoComplete="name" />
        <TextField
          label="Email"
          value={email}
          onChangeText={(t) => { setEmail(t); setSaved(false); }}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Button label="Save changes" onPress={save} loading={saving} disabled={!dirty} />
      </Card>

      <Card style={{ padding: 0 }}>
        <ListRow icon="heart" title="Favorites" subtitle={`${favCount} saved places`} href="/profile/favorites" />
        <ListRow icon="settings" title="Settings" subtitle="Currency, interests, alerts" href="/profile/settings" last />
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
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.passBlue, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: Fonts.black, fontSize: 24, color: Colors.stubWhite },
  name: { fontFamily: Fonts.black, fontSize: 22, color: Colors.inkNavy },
  email: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.slate },
});

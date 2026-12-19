import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Chip, Screen, Segmented, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { ALL_INTERESTS, type Currency, type Interest } from '@/data/types';
import { validateEmail, validatePassword, validateRequired } from '@/lib/validation';
import { useAppStore } from '@/state/AppStore';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'interests', string | null>>;

/** Screen 4: Registration. Live mode: Parse signUp, then savePreferences creates the UserPreferences row. */
export default function RegisterScreen() {
  const { actions } = useAppStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [interests, setInterests] = useState<Interest[]>(['history', 'food']);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = (i: Interest) =>
    setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  async function submit() {
    const next: Errors = {
      name: validateRequired(name, 'your name'),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: confirm === password ? null : 'Passwords don’t match.',
      interests: interests.length ? null : 'Pick at least one interest.',
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;
    setLoading(true);
    const result = await actions.register({ name, email, password, homeCurrency: currency, interests });
    setLoading(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    router.replace('/home');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title="Create account">
        {formError && <Banner tone="coral" icon="alert-circle" title="Couldn’t create your account" message={formError} />}
        <TextField label="Name" value={name} onChangeText={setName} error={errors.name} autoComplete="name" placeholder="Alex Rivera" />
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@example.com"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />
        <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} error={errors.confirm} secureTextEntry placeholder="Type it again" />

        <Text style={s.label}>Home currency</Text>
        <Segmented
          label="Home currency"
          value={currency}
          onChange={setCurrency}
          options={[
            { value: 'USD', label: '$ USD' },
            { value: 'EUR', label: '€ EUR' },
          ]}
        />

        <Text style={s.label}>Interests</Text>
        <View style={s.chips}>
          {ALL_INTERESTS.map((i) => (
            <Chip key={i} label={i[0].toUpperCase() + i.slice(1)} selected={interests.includes(i)} onPress={() => toggle(i)} />
          ))}
        </View>
        {errors.interests && <Text style={s.error}>{errors.interests}</Text>}

        <Button label="Create account" onPress={submit} loading={loading} style={{ marginTop: Spacing.sm }} />
        <View style={s.footer}>
          <Text style={s.muted}>Already have an account?</Text>
          <Link href="/login" style={s.link}>
            Sign in
          </Link>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy, marginTop: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  error: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.coralText },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.slate },
  link: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.passBlue, paddingVertical: Spacing.sm },
});

import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Screen, TextField } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { validateEmail } from '@/lib/validation';
import { useAppStore } from '@/state/AppStore';

/** Screen 3: Login. Live mode signs in with Parse.User.logIn, then loads the user's data. */
export default function LoginScreen() {
  const { state, actions } = useAppStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = { email: validateEmail(email), password: password ? null : 'Enter your password.' };
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;
    setLoading(true);
    const result = await actions.login(email, password);
    setLoading(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    router.replace('/home');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={s.brand}>
          <Text style={s.logo}>TripSmart</Text>
          <Text style={s.subtitle}>Sign in to plan your next trip.</Text>
        </View>
        {formError && <Banner tone="coral" icon="alert-circle" title="Couldn’t sign in" message={formError} />}
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="name@example.com"
          textContentType="emailAddress"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          placeholder="Your password"
          onSubmitEditing={submit}
        />
        <Link href="/forgot-password" style={s.link}>
          Forgot password?
        </Link>
        <Button label="Sign in" onPress={submit} loading={loading} />
        <View style={s.footer}>
          <Text style={s.muted}>New to TripSmart?</Text>
          <Link href="/register" style={s.link}>
            Create an account
          </Link>
        </View>
        {state.mode === 'sample' && (
          <Text style={s.note}>Sample mode: any email and password sign you in. Add Back4App keys to app/.env to use real accounts.</Text>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  brand: { paddingTop: Spacing.xxl, paddingBottom: Spacing.lg, gap: 6 },
  logo: { fontFamily: Fonts.black, fontSize: 36, color: Colors.passBlue },
  subtitle: { fontFamily: Fonts.medium, fontSize: 16, color: Colors.inkNavy },
  link: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.passBlue, paddingVertical: Spacing.sm, alignSelf: 'flex-start' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.slate },
  note: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate, textAlign: 'center', marginTop: Spacing.lg },
});

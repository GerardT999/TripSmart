import { useState } from 'react';

import { Banner, Body, Button, Screen, TextField } from '@/components/ui';
import { validateEmail } from '@/lib/validation';
import { useAppStore } from '@/state/AppStore';

/** Screen 5: Forgot password. Live mode: Parse.User.requestPasswordReset(email). */
export default function ForgotPasswordScreen() {
  const { actions } = useAppStore();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const e = validateEmail(email);
    setError(e);
    setFormError(null);
    if (e) return;
    setLoading(true);
    const result = await actions.resetPassword(email);
    setLoading(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setSent(true);
  }

  return (
    <Screen title="Reset password">
      {sent ? (
        <>
          <Banner
            tone="teal"
            icon="mail"
            title="Check your email"
            message={`If an account exists for ${email.trim()}, a reset link is on its way.`}
          />
          <Button label="Back to sign in" href="/login" variant="secondary" />
        </>
      ) : (
        <>
          <Body muted>Enter the email you signed up with and we’ll send you a link to choose a new password.</Body>
          {formError && <Banner tone="coral" icon="alert-circle" title="Couldn’t send the email" message={formError} />}
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={error}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="name@example.com"
            onSubmitEditing={submit}
          />
          <Button label="Send reset link" onPress={submit} loading={loading} />
        </>
      )}
    </Screen>
  );
}

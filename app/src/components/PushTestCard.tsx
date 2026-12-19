import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { registerForPushNotificationsAsync } from '@/lib/push';

/**
 * Temporary Phase 1 push test. Gets this phone's Expo push token so you can send
 * a test from https://expo.dev/notifications. Remove once Phase 6 registers devices automatically.
 */
export function PushTestCard() {
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastReceived, setLastReceived] = useState<string | null>(null);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((n) => {
      setLastReceived(n.request.content.title ?? n.request.content.body ?? 'Notification received');
    });
    return () => sub.remove();
  }, []);

  async function getToken() {
    setLoading(true);
    setError(null);
    const result = await registerForPushNotificationsAsync();
    setLoading(false);
    if (result.ok) setToken(result.token);
    else setError(result.reason);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>PUSH TEST (PHASE 1)</Text>
      <Pressable
        accessibilityRole="button"
        onPress={getToken}
        disabled={loading}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        {loading ? (
          <ActivityIndicator color={Colors.stubWhite} />
        ) : (
          <Text style={styles.buttonText}>{token ? 'Refresh push token' : 'Get push token'}</Text>
        )}
      </Pressable>

      {error && <Text style={styles.error}>{error}</Text>}

      {token && (
        <>
          <Text selectable style={styles.token}>
            {token}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => Share.share({ message: token })}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
            <Text style={styles.secondaryText}>Share token</Text>
          </Pressable>
          <Text style={styles.hint}>
            Paste it at expo.dev/notifications, add a title, and send.
          </Text>
        </>
      )}

      {lastReceived && <Text style={styles.success}>Received: {lastReceived}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.stubWhite,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  label: { fontFamily: Fonts.bold, fontSize: 12, letterSpacing: 2, color: Colors.slate },
  button: {
    minHeight: TouchTarget + 4,
    borderRadius: Radius.md,
    backgroundColor: Colors.passBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.stubWhite },
  secondary: {
    minHeight: TouchTarget,
    borderRadius: Radius.md,
    backgroundColor: Colors.watermark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.passBlue },
  pressed: { opacity: 0.8 },
  token: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.inkNavy },
  hint: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
  error: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.coralText,
    backgroundColor: Colors.coralTint,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
  success: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.tealText,
    backgroundColor: Colors.tealTint,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
});

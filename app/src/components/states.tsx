import Feather from '@expo/vector-icons/Feather';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button, type IconName } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import type { QueryState } from '@/hooks/useMockQuery';

/** The four screen states every data screen handles (CLAUDE.md): loading, empty, error + retry, data. */

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={s.box} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={Colors.passBlue} />
      <Text style={s.muted}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={s.box} accessibilityRole="alert">
      <View style={[s.icon, { backgroundColor: Colors.coralTint }]}>
        <Feather name="wifi-off" size={26} color={Colors.coralText} />
      </View>
      <Text style={s.title}>Couldn’t load this</Text>
      <Text style={s.muted}>{message}</Text>
      <Button label="Try again" icon="refresh-cw" onPress={onRetry} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

export function EmptyState({ icon, title, message, actionLabel, href, onAction }: { icon: IconName; title: string; message: string; actionLabel?: string; href?: Href; onAction?: () => void }) {
  return (
    <View style={s.box}>
      <View style={[s.icon, { backgroundColor: Colors.watermark }]}>
        <Feather name={icon} size={26} color={Colors.passBlue} />
      </View>
      <Text style={s.title}>{title}</Text>
      <Text style={s.muted}>{message}</Text>
      {actionLabel && <Button label={actionLabel} href={href} onPress={onAction} style={{ alignSelf: 'stretch' }} />}
    </View>
  );
}

/** Renders loading / error / content for a useMockQuery result. Empty is handled by the caller's render. */
export function QueryView<T>({ query, children }: { query: QueryState<T> & { retry: () => void }; children: (data: T, fetchedAt: Date) => ReactNode }) {
  if (query.status === 'loading') return <LoadingState />;
  if (query.status === 'error') return <ErrorState message={query.message} onRetry={query.retry} />;
  return <>{children(query.data, query.fetchedAt)}</>;
}

const s = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.lg, gap: Spacing.md },
  icon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.inkNavy, textAlign: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.slate, textAlign: 'center', lineHeight: 20 },
});

import Feather from '@expo/vector-icons/Feather';
import { Link, router, type Href } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export type Tone = 'blue' | 'coral' | 'teal' | 'amber' | 'neutral';

const TONES: Record<Tone, { bg: string; fg: string; icon: string }> = {
  blue: { bg: Colors.watermark, fg: Colors.inkNavy, icon: Colors.passBlue },
  coral: { bg: Colors.coralTint, fg: Colors.coralText, icon: '#B53A26' },
  teal: { bg: Colors.tealTint, fg: Colors.tealText, icon: Colors.tealText },
  amber: { bg: '#FDF3E1', fg: '#6B4600', icon: '#8A5A00' },
  neutral: { bg: Colors.watermark, fg: Colors.slate, icon: Colors.slate },
};

// ---------- Layout ----------

type ScreenProps = {
  title?: string;
  /** Show a back button (default true when a title is set). */
  back?: boolean;
  right?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** Large page title instead of a centered header (tab roots). */
  largeTitle?: boolean;
};

export function Screen({ title, back, right, scroll = true, children, contentStyle, largeTitle }: ScreenProps) {
  const showBack = back ?? (!!title && !largeTitle);
  const body = <View style={[styles.content, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {title && largeTitle && (
        <View style={styles.largeHeader}>
          <Text style={styles.largeTitle} accessibilityRole="header">
            {title}
          </Text>
          {right}
        </View>
      )}
      {title && !largeTitle && (
        <View style={styles.header}>
          {showBack ? (
            <IconButton icon="chevron-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {right ?? <View style={styles.headerSpacer} />}
        </View>
      )}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeader({ label, actionLabel, href }: { label: string; actionLabel?: string; href?: Href }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionLabel}>{label.toUpperCase()}</Text>
      {actionLabel && href && (
        <Link href={href} style={styles.sectionAction} accessibilityRole="link">
          {actionLabel}
        </Link>
      )}
    </View>
  );
}

// ---------- Controls ----------

type ButtonProps = {
  label: string;
  onPress?: () => void;
  href?: Href;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, href, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const v = BUTTON_VARIANTS[variant];
  const content = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg },
        (pressed || disabled) && { opacity: disabled ? 0.5 : 0.85 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Feather name={icon} size={18} color={v.fg} />}
          <Text style={[styles.buttonText, { color: v.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {content}
    </Link>
  ) : (
    content
  );
}

const BUTTON_VARIANTS = {
  primary: { bg: Colors.passBlue, fg: Colors.stubWhite },
  secondary: { bg: Colors.stubWhite, fg: Colors.passBlue },
  danger: { bg: Colors.alertCoral, fg: Colors.stubWhite },
  ghost: { bg: 'transparent', fg: Colors.passBlue },
} as const;

export function IconButton({ icon, label, onPress, href, tint = Colors.inkNavy }: { icon: IconName; label: string; onPress?: () => void; href?: Href; tint?: string }) {
  const btn = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}>
      <Feather name={icon} size={20} color={tint} />
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {btn}
    </Link>
  ) : (
    btn
  );
}

export function Chip({ label, selected, onPress, tone = 'blue' }: { label: string; selected?: boolean; onPress?: () => void; tone?: Tone }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected ? { backgroundColor: Colors.inkNavy } : { backgroundColor: Colors.stubWhite }, tone === 'coral' && !selected && { borderColor: Colors.alertCoral, borderWidth: 1.5 }]}>
      <Text style={[styles.chipText, { color: selected ? Colors.stubWhite : Colors.inkNavy }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]}>
      <Text style={[styles.tagText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, tone = 'teal', marker }: { value: number; tone?: 'teal' | 'blue' | 'coral'; marker?: number }) {
  const fill = tone === 'teal' ? Colors.runwayTeal : tone === 'coral' ? Colors.alertCoral : Colors.passBlue;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: fill }]} />
      {marker !== undefined && <View style={[styles.progressMarker, { left: `${marker}%` }]} />}
    </View>
  );
}

export function TextField({ label, error, ...props }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.slate}
        accessibilityLabel={label}
        {...props}
        style={[styles.input, error ? { borderColor: Colors.alertCoral } : null, props.style]}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && { backgroundColor: Colors.passBlue }]}>
            <Text style={[styles.segmentText, { color: selected ? Colors.stubWhite : Colors.inkNavy }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ListRow({ title, subtitle, icon, right, onPress, href, tone = 'blue', last }: { title: string; subtitle?: string; icon?: IconName; right?: ReactNode; onPress?: () => void; href?: Href; tone?: Tone; last?: boolean }) {
  const t = TONES[tone];
  const row = (
    <Pressable
      accessibilityRole={href || onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!href && !onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && { backgroundColor: Colors.background }]}>
      {icon && (
        <View style={[styles.rowIcon, { backgroundColor: t.bg }]}>
          <Feather name={icon} size={20} color={t.icon} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? ((href || onPress) && <Feather name="chevron-right" size={18} color={Colors.slate} />)}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {row}
    </Link>
  ) : (
    row
  );
}

export function SwitchRow({ label, subtitle, value, onChange, last }: { label: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{label}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: Colors.passBlue, false: Colors.border }}
        thumbColor={Colors.stubWhite}
      />
    </View>
  );
}

export function Banner({ tone, icon, title, message, children }: { tone: Tone; icon: IconName; title: string; message?: string; children?: ReactNode }) {
  const t = TONES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]} accessibilityRole="summary">
      <View style={styles.bannerTop}>
        <Feather name={icon} size={22} color={t.icon} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.bannerTitle, { color: t.fg }]}>{title}</Text>
          {message ? <Text style={[styles.bannerMessage, { color: t.fg }]}>{message}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** Small grey line under API data: source credit + freshness. */
export function SourceNote({ text }: { text: string }) {
  return <Text style={styles.sourceNote}>{text}</Text>;
}

export const Body = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <Text style={[styles.body, muted && { color: Colors.slate }]}>{children}</Text>
);

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: Spacing.xxl },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, gap: Spacing.sm },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: Fonts.bold, fontSize: 18, color: Colors.inkNavy },
  headerSpacer: { width: TouchTarget, height: TouchTarget },
  largeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, paddingBottom: Spacing.xs },
  largeTitle: { fontFamily: Fonts.black, fontSize: 28, color: Colors.inkNavy },
  card: { backgroundColor: Colors.stubWhite, borderRadius: Radius.md, padding: Spacing.lg, gap: Spacing.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: Spacing.xs, minHeight: 28 },
  sectionLabel: { fontFamily: Fonts.bold, fontSize: 12, letterSpacing: 2, color: Colors.slate },
  sectionAction: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.passBlue, paddingVertical: Spacing.sm },
  button: { minHeight: TouchTarget + 4, borderRadius: Radius.md, paddingHorizontal: Spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  buttonText: { fontFamily: Fonts.bold, fontSize: 15 },
  iconButton: { width: TouchTarget, height: TouchTarget, borderRadius: TouchTarget / 2, backgroundColor: Colors.stubWhite, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 38, paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: Fonts.bold, fontSize: 13 },
  tag: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontFamily: Fonts.bold, fontSize: 11 },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: Colors.watermark, overflow: 'visible', justifyContent: 'center' },
  progressFill: { height: 10, borderRadius: 5 },
  progressMarker: { position: 'absolute', width: 2, height: 18, backgroundColor: Colors.alertCoral, marginLeft: -1 },
  field: { gap: 6 },
  fieldLabel: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkNavy },
  input: { minHeight: TouchTarget + 4, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.stubWhite, paddingHorizontal: Spacing.md, fontFamily: Fonts.medium, fontSize: 15, color: Colors.inkNavy },
  fieldError: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.coralText },
  segmented: { flexDirection: 'row', backgroundColor: Colors.stubWhite, borderRadius: Radius.pill, padding: 3 },
  segment: { flex: 1, minHeight: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.md },
  segmentText: { fontFamily: Fonts.bold, fontSize: 13 },
  row: { minHeight: TouchTarget + 12, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.lg },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  rowSubtitle: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate, marginTop: 2 },
  banner: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.md },
  bannerTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  bannerTitle: { fontFamily: Fonts.bold, fontSize: 14 },
  bannerMessage: { fontFamily: Fonts.regular, fontSize: 13, marginTop: 2 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: Fonts.black, fontSize: 20, color: Colors.inkNavy },
  statLabel: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.slate },
  sourceNote: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.slate },
  body: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 22, color: Colors.inkNavy },
});

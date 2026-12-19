import Feather from '@expo/vector-icons/Feather';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/states';
import { Button, Card, Screen, SectionHeader, Segmented, type IconName, type Tone } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import type { AppNotification, NotificationType } from '@/data/types';
import { timeAgo } from '@/lib/dates';
import { useAppStore } from '@/state/AppStore';

const STYLE: Record<NotificationType, { icon: IconName; tone: Tone }> = {
  weather: { icon: 'cloud-rain', tone: 'coral' },
  budget: { icon: 'credit-card', tone: 'coral' },
  invitation: { icon: 'user-plus', tone: 'blue' },
  itinerary: { icon: 'check-circle', tone: 'teal' },
  trip_reminder: { icon: 'map', tone: 'blue' },
  broadcast: { icon: 'bell', tone: 'blue' },
  admin: { icon: 'bell', tone: 'neutral' },
};
const TONE_BG: Record<Tone, string> = { coral: Colors.coralTint, blue: Colors.watermark, teal: Colors.tealTint, amber: '#FDF3E1', neutral: Colors.watermark };
const TONE_FG: Record<Tone, string> = { coral: '#B53A26', blue: Colors.passBlue, teal: Colors.tealText, amber: '#8A5A00', neutral: Colors.slate };

/** Screen 28: Notification center. Read alerts and open the related screen (Notification, markNotificationRead). */
export default function AlertsScreen() {
  const { state, dispatch } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  // Read the clock once per mount so grouping stays stable while the screen is open.
  const [mountedAt] = useState(() => Date.now());
  const unread = state.notifications.filter((n) => !n.readAt).length;
  const list = [...state.notifications]
    .filter((n) => filter === 'all' || !n.readAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const dayAgo = mountedAt - 86_400_000;
  const today = list.filter((n) => new Date(n.createdAt).getTime() >= dayAgo);
  const earlier = list.filter((n) => new Date(n.createdAt).getTime() < dayAgo);

  function open(n: AppNotification) {
    dispatch({ type: 'markRead', id: n.id });
    if (n.url !== '/alerts') router.push(n.url as Href);
  }

  return (
    <Screen
      title="Alerts"
      largeTitle
      right={unread > 0 ? <Button label="Mark all read" variant="ghost" onPress={() => dispatch({ type: 'markAllRead' })} /> : undefined}>
      <Segmented
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: `Unread · ${unread}` },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon="bell"
            title={filter === 'unread' ? 'You’re all caught up' : 'No alerts yet'}
            message="Trip reminders, rain alerts, budget warnings and invitations show up here."
          />
        </Card>
      ) : (
        <>
          {today.length > 0 && <SectionHeader label="Today" />}
          {today.length > 0 && <Group items={today} onOpen={open} onRespond={(id, accept) => dispatch({ type: 'respondInvite', notificationId: id, accept })} />}
          {earlier.length > 0 && <SectionHeader label="Earlier" />}
          {earlier.length > 0 && <Group items={earlier} onOpen={open} onRespond={(id, accept) => dispatch({ type: 'respondInvite', notificationId: id, accept })} />}
        </>
      )}
    </Screen>
  );
}

function Group({ items, onOpen, onRespond }: { items: AppNotification[]; onOpen: (n: AppNotification) => void; onRespond: (id: string, accept: boolean) => void }) {
  return (
    <Card style={{ padding: 0 }}>
      {items.map((n, i) => {
        const st = STYLE[n.type] ?? STYLE.admin;
        return (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            accessibilityLabel={`${n.readAt ? '' : 'Unread. '}${n.title}. ${n.message}`}
            onPress={() => onOpen(n)}
            style={({ pressed }) => [s.row, i < items.length - 1 && s.border, pressed && { backgroundColor: Colors.background }]}>
            <View style={[s.icon, { backgroundColor: TONE_BG[st.tone] }]}>
              <Feather name={st.icon} size={20} color={TONE_FG[st.tone]} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.title, !n.readAt && s.unreadTitle]}>{n.title}</Text>
              <Text style={s.message}>{n.message}</Text>
              <Text style={s.time}>{timeAgo(n.createdAt)}</Text>
              {n.inviteId && (
                <View style={s.actions}>
                  <Button label="Accept" onPress={() => onRespond(n.id, true)} style={{ flex: 1 }} />
                  <Button label="Decline" variant="secondary" onPress={() => onRespond(n.id, false)} style={{ flex: 1, backgroundColor: Colors.watermark }} />
                </View>
              )}
            </View>
            {!n.readAt && <View style={s.dot} accessibilityElementsHidden />}
          </Pressable>
        );
      })}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.lg },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.medium, fontSize: 15, color: Colors.inkNavy },
  unreadTitle: { fontFamily: Fonts.bold },
  message: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.slate, lineHeight: 18 },
  time: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.slate },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.passBlue, marginTop: 6 },
});

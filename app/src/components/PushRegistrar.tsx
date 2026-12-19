import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import * as Remote from '@/data/remote';
import { registerForPushNotificationsAsync } from '@/lib/push';
import { useAppStore } from '@/state/AppStore';

let currentToken: string | null = null;

/** The push token saved for this phone, so signing out can turn it off. */
export function getRegisteredPushToken(): string | null {
  return currentToken;
}

/** Only in-app paths, so a push can't send the app somewhere unexpected. */
function safePath(url: unknown): Href | null {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? (url as Href) : null;
}

/**
 * Live mode: after sign-in, registers this phone for push (registerDevice), reloads alerts
 * when a push arrives, and opens the screen a push points to when it's tapped (acceptance
 * test 7), including when the tap starts the app.
 */
export function PushRegistrar() {
  const { state, actions } = useAppStore();
  const live = state.mode === 'live';
  const userId = state.user?.id;
  const refresh = useRef(actions.refresh);
  useEffect(() => {
    refresh.current = actions.refresh;
  }, [actions.refresh]);

  useEffect(() => {
    if (!live || !userId) return;
    let cancelled = false;
    registerForPushNotificationsAsync().then(async (result) => {
      if (cancelled || !result.ok) return;
      try {
        await Remote.registerDevice(result.token, Platform.OS);
        currentToken = result.token;
      } catch {
        // Not fatal: alerts still show in the app.
      }
    });
    return () => {
      cancelled = true;
    };
  }, [live, userId]);

  useEffect(() => {
    if (!live) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const path = safePath(response?.notification.request.content.data?.url);
      if (path) router.push(path);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => undefined);
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => refresh.current());
    return () => {
      tapped.remove();
      received.remove();
    };
  }, [live]);

  return null;
}

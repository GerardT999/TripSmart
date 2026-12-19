import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { Colors } from '@/constants/theme';

// Show alerts while the app is open, too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushTokenResult = { ok: true; token: string } | { ok: false; reason: string };

/**
 * Asks for notification permission and returns this device's Expo push token.
 * Follows Expo's push setup guide for SDK 58. Needs a development build on a physical phone.
 * Phase 6 sends the token to the `registerDevice` Cloud Function.
 */
export async function registerForPushNotificationsAsync(): Promise<PushTokenResult> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: Colors.passBlue,
    });
  }

  if (!Device.isDevice) {
    return { ok: false, reason: 'Push notifications need a physical phone, not a simulator.' };
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== 'granted') {
    return { ok: false, reason: 'Notification permission was not granted. Turn it on in phone settings.' };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { ok: false, reason: 'No EAS project ID. Run `eas init` in the app folder, then rebuild.' };
  }

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { ok: true, token: data };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `Couldn't get a push token: ${message}` };
  }
}

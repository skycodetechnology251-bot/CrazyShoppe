import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import type { Target } from './types';

/**
 * Push notifications through Firebase. The website sends them (Admin → Push Notifications) for every account
 * notification: orders, shipping, chat replies, payouts, and offers. Needs google-services.json in the build;
 * without it, registering quietly does nothing.
 */
let lastToken: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function registerForPush(ask = true): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Orders, messages and offers',
        importance: AndroidImportance.HIGH,
        lightColor: '#F9BD00',
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const { data } = await Notifications.getDevicePushTokenAsync();
    const token = typeof data === 'string' ? data : null;
    if (!token) return null;
    lastToken = token;
    await api.pushRegister(token, Platform.OS);
    return token;
  } catch {
    // No Firebase setup in this build, or no network: try again next time the app opens.
    return null;
  }
}

/** After sign-in or sign-out, links the phone to the new account (or to no account). */
export async function relinkPush() {
  if (lastToken) {
    try {
      await api.pushRegister(lastToken, Platform.OS);
    } catch {
      // ignore
    }
  } else {
    await registerForPush(false);
  }
}

/** Where a tapped notification should open, from the "target" the website sends with it. */
export function targetFromData(data: Record<string, unknown> | undefined | null): { target: Target | null; url: string | null } {
  if (!data) return { target: null, url: null };
  let target: Target | null = null;
  const raw = data.target;
  if (typeof raw === 'string' && raw) {
    try {
      target = JSON.parse(raw) as Target;
    } catch {
      target = null;
    }
  } else if (raw && typeof raw === 'object') target = raw as Target;
  return { target, url: typeof data.url === 'string' ? data.url : null };
}

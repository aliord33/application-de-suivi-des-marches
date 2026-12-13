/**
 * Notifications locales (sur le téléphone, sans serveur). Fonctionnent dans Expo Go.
 * Sur le web (tests), elles sont remplacées par un simple journal.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export type EtatPermission = 'accordee' | 'refusee' | 'inconnue';
const web = Platform.OS === 'web';

if (!web) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function lirePermission(): Promise<EtatPermission> {
  if (web) return 'inconnue';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'accordee' : p.canAskAgain ? 'inconnue' : 'refusee';
}

export async function demanderPermission(): Promise<EtatPermission> {
  if (web) return 'inconnue';
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return p.granted ? 'accordee' : 'refusee';
}

export async function notifier(titre: string, corps: string) {
  if (web) { (globalThis as { __notifs?: string[] }).__notifs?.push(`${titre} | ${corps}`); return; }
  await Notifications.scheduleNotificationAsync({ content: { title: titre, body: corps, sound: true }, trigger: null });
}

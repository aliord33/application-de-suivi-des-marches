/**
 * Notifications locales (sur le téléphone, sans serveur). Fonctionnent dans Expo Go.
 * Sur le web (tests), elles sont remplacées par un simple journal.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export type EtatPermission = 'accordee' | 'refusee' | 'inconnue' | 'web';
const web = Platform.OS === 'web';
/** Version web installée sur l'écran d'accueil : ni notifications locales ni Calendrier (les tests, eux, posent __notifs). */
export const versionWeb = () => web && !(globalThis as { __notifs?: unknown }).__notifs;

if (!web) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function lirePermission(): Promise<EtatPermission> {
  if (versionWeb()) return 'web';
  if (web) return 'inconnue';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'accordee' : p.canAskAgain ? 'inconnue' : 'refusee';
}

export async function demanderPermission(): Promise<EtatPermission> {
  if (versionWeb()) return 'web';
  if (web) return 'inconnue';
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return p.granted ? 'accordee' : 'refusee';
}

export async function notifier(titre: string, corps: string) {
  if (web) { (globalThis as { __notifs?: string[] }).__notifs?.push(`${titre} | ${corps}`); return; }
  await Notifications.scheduleNotificationAsync({ content: { title: titre, body: corps, sound: true }, trigger: null });
}

/**
 * Reprogramme les rappels de l'agenda (identifiants « agenda-… ») sans toucher aux autres notifications.
 * Renvoie le nombre de rappels programmés, ou null si les notifications ne sont pas autorisées.
 */
export async function synchroniserRappels(rappels: { id: string; quand: number; titre: string; corps: string }[]): Promise<number | null> {
  if (web) { (globalThis as { __rappels?: unknown }).__rappels = rappels; return rappels.length; }
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted) return null;
  const deja = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(deja.filter((n) => n.identifier.startsWith('agenda-')).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  for (const r of rappels) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.titre, body: r.corps, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.quand },
    });
  }
  return rappels.length;
}

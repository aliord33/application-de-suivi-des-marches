/**
 * Rappels locaux (tâches et annonces) via expo-notifications.
 * Ils sonnent application fermée car c'est iOS qui les déclenche.
 * Les alertes de prix, elles, demandent un serveur (jalon 3).
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { instantEvenement, LIBELLE_CATEGORIE } from '../core/agenda';
import { heureParis, paris } from '../core/temps';
import type { Etat } from './etat';

/** iOS garde au plus 64 notifications programmées par application. */
const MAX_RAPPELS = 60;

export interface Rappel {
  id: string;
  quand: number;
  titre: string;
  corps: string;
  genre: 'tache' | 'annonce';
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Vrai si l'instant tombe dans la plage « ne pas déranger » (heure de Paris, plage pouvant passer minuit). */
export function dansSilence(utc: number, debut: string, fin: string): boolean {
  const p = paris(utc);
  const m = p.heure * 60 + p.minute;
  const d = minutes(debut);
  const f = minutes(fin);
  return d <= f ? m >= d && m < f : m >= d || m < f;
}

/** Liste des rappels à venir, triés, limités à MAX_RAPPELS. Fonction pure (testée). */
export function rappelsAVenir(etat: Etat, maintenant: number): Rappel[] {
  const liste: Rappel[] = [];
  for (const t of etat.taches) {
    if (t.faite || t.echeance === null || t.rappelMinutes === null) continue;
    liste.push({
      id: `tache-${t.id}`,
      quand: t.echeance - t.rappelMinutes * 60_000,
      titre: 'Tâche',
      corps: `${t.titre} — échéance ${heureParis(t.echeance)}`,
      genre: 'tache',
    });
  }
  for (const e of etat.evenements) {
    if (e.rappelMinutes === null || e.journeeEntiere) continue;
    const debut = instantEvenement(e);
    liste.push({
      id: `annonce-${e.id}`,
      quand: debut - e.rappelMinutes * 60_000,
      titre: `${LIBELLE_CATEGORIE[e.categorie]} : ${e.titre}`,
      corps: `${e.heureApprox ? 'Vers ' : 'À '}${heureParis(debut)} (heure de Paris), dans ${e.rappelMinutes} min.`,
      genre: 'annonce',
    });
  }
  return liste.filter((r) => r.quand > maintenant).sort((a, b) => a.quand - b.quand).slice(0, MAX_RAPPELS);
}

let configure = false;
function configurer() {
  if (configure) return;
  configure = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function demanderAutorisation(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  configurer();
  const actuel = await Notifications.getPermissionsAsync();
  if (actuel.granted) return true;
  const r = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return r.granted;
}

/** Reprogramme tous les rappels (simple et fiable : on annule tout puis on recrée). */
export async function synchroniserRappels(etat: Etat): Promise<number> {
  if (Platform.OS === 'web') return 0;
  configurer();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const rappels = rappelsAVenir(etat, Date.now());
  for (const r of rappels) {
    const silencieux = dansSilence(r.quand, etat.reglages.silenceDebut, etat.reglages.silenceFin);
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.titre, body: r.corps, sound: silencieux ? false : 'default', data: { genre: r.genre } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.quand },
    });
  }
  return rappels.length;
}

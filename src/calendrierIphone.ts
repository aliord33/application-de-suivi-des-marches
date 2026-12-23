/**
 * Lecture du Calendrier de l'iPhone (sur le téléphone, rien n'est envoyé ailleurs).
 * Dans Expo Go, seule l'interface « legacy » d'expo-calendar est disponible.
 * Chaque étape est journalisée (visible dans le terminal Metro) pour diagnostiquer un échec.
 */
import { Platform } from 'react-native';
import * as Cal from 'expo-calendar/legacy';
import type { EvenementExterne } from './importAgenda';

export type LectureCalendrier =
  | { ok: true; evenements: EvenementExterne[]; calendriers: number }
  | { ok: false; raison: 'refuse' | 'indisponible' | 'erreur'; detail: string };

const journal = (...m: unknown[]) => console.log('[Calendrier]', ...m);

export async function lireCalendrierIphone(debut: Date, fin: Date): Promise<LectureCalendrier> {
  if (Platform.OS === 'web') {
    const essai = (globalThis as { __agendaIphone?: EvenementExterne[] }).__agendaIphone;
    return essai ? { ok: true, evenements: essai, calendriers: 1 } : { ok: false, raison: 'indisponible', detail: 'web' };
  }
  let etape = 'disponibilité';
  try {
    if (!(await Cal.isAvailableAsync())) return { ok: false, raison: 'indisponible', detail: 'module Calendrier absent' };
    etape = 'autorisation';
    const avant = await Cal.getCalendarPermissionsAsync();
    journal('autorisation avant', avant.status, 'redemander:', avant.canAskAgain);
    const p = avant.granted ? avant : await Cal.requestCalendarPermissionsAsync();
    journal('autorisation après', p.status, 'redemander:', p.canAskAgain);
    if (!p.granted) return { ok: false, raison: 'refuse', detail: `statut ${p.status}${p.canAskAgain ? '' : ', ne peut plus être redemandée'}` };
    etape = 'liste des calendriers';
    const calendriers = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
    journal('calendriers', calendriers.length);
    if (!calendriers.length) return { ok: true, evenements: [], calendriers: 0 };
    etape = 'lecture des rendez-vous';
    const evs = await Cal.getEventsAsync(calendriers.map((c) => c.id), debut, fin);
    journal('rendez-vous lus', evs.length);
    return {
      ok: true,
      calendriers: calendriers.length,
      evenements: evs.map((e) => ({ id: e.id, titre: e.title ?? '', debut: new Date(e.startDate).getTime(), journee: !!e.allDay })),
    };
  } catch (e) {
    const detail = `${etape} : ${e instanceof Error ? e.message : String(e)}`;
    journal('erreur', detail);
    return { ok: false, raison: 'erreur', detail };
  }
}

/**
 * Lecture du Calendrier de l'iPhone (sur le téléphone, rien n'est envoyé ailleurs).
 * Dans Expo Go, seule l'interface « legacy » d'expo-calendar est disponible.
 */
import { Platform } from 'react-native';
import * as Cal from 'expo-calendar/legacy';
import type { EvenementExterne } from './importAgenda';

export type LectureCalendrier = { ok: true; evenements: EvenementExterne[] } | { ok: false; raison: 'refuse' | 'indisponible' };

export async function lireCalendrierIphone(debut: Date, fin: Date): Promise<LectureCalendrier> {
  if (Platform.OS === 'web') {
    const essai = (globalThis as { __agendaIphone?: EvenementExterne[] }).__agendaIphone;
    return essai ? { ok: true, evenements: essai } : { ok: false, raison: 'indisponible' };
  }
  const p = await Cal.requestCalendarPermissionsAsync();
  if (!p.granted) return { ok: false, raison: 'refuse' };
  const calendriers = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
  if (!calendriers.length) return { ok: true, evenements: [] };
  const evs = await Cal.getEventsAsync(calendriers.map((c) => c.id), debut, fin);
  return {
    ok: true,
    evenements: evs.map((e) => ({ id: e.id, titre: e.title ?? '', debut: new Date(e.startDate).getTime(), journee: !!e.allDay })),
  };
}

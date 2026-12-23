/**
 * Ouvertures des marchés : calculées chaque jour ouvré dans le fuseau de la place,
 * puis affichées en heure de Paris (changements d'heure compris). Jours fériés non pris en compte.
 */
import { ajouterJours, heureMurale, heureParis, versUtc } from './core/temps';
import type { Session } from './core/agenda';
import type { Rappel } from './rappels';

export const SESSIONS_APP: Session[] = [
  { id: 'asie', nom: 'Tokyo (Asie)', zone: 'Asia/Tokyo', heure: 9, minute: 0 },
  { id: 'londres', nom: 'Londres', zone: 'Europe/London', heure: 8, minute: 0 },
  { id: 'paris', nom: 'Paris (Euronext)', zone: 'Europe/Paris', heure: 9, minute: 0 },
  { id: 'ny', nom: 'New York forex et métaux', zone: 'America/New_York', heure: 8, minute: 0 },
  { id: 'wallstreet', nom: 'Wall Street', zone: 'America/New_York', heure: 9, minute: 30 },
];

export type SuiviSession = { active: boolean; rappel: number | null };
export const SUIVI_DEFAUT: SuiviSession = { active: false, rappel: null };

/** « Ouverture Wall Street », « Ouverture Tokyo », « Ouverture Asie »… → identifiant de session. */
export function sessionDe(titre: string): string | null {
  const t = titre.trim();
  if (!/^ouverture\b/i.test(t)) return null;
  const place = t.replace(/^ouverture\s*(de\s+|du\s+|des\s+|d['’]\s*)?/i, '');
  if (/forex|m[ée]taux|comex|devises/i.test(place)) return 'ny';
  if (/wall\s*st|nyse|nasdaq|new[-\s]?york|\bus\b|[ée]tats[-\s]?unis|am[ée]ricain/i.test(place)) return 'wallstreet';
  if (/tokyo|asie|asia|japon|nikkei/i.test(place)) return 'asie';
  if (/londres|london|lse|royaume/i.test(place)) return 'londres';
  if (/paris|euronext|cac|europe/i.test(place)) return 'paris';
  return null;
}

/** Ouvertures des `jours` prochains jours calendaires, jours ouvrés de la place seulement, triées. */
export function ouvertures(ids: string[], maintenant: number, jours = 7): { session: Session; instant: number }[] {
  const liste: { session: Session; instant: number }[] = [];
  for (const s of SESSIONS_APP.filter((x) => ids.includes(x.id))) {
    const auj = heureMurale(s.zone, maintenant);
    for (let n = 0; n <= jours; n++) {
      const instant = versUtc(s.zone, ajouterJours(s.zone, { ...auj, heure: s.heure, minute: s.minute }, n));
      const js = heureMurale(s.zone, instant).joursemaine;
      if (instant > maintenant && instant <= maintenant + jours * 86_400_000 && js >= 1 && js <= 5) liste.push({ session: s, instant });
    }
  }
  return liste.sort((a, b) => a.instant - b.instant);
}

/** Rappels des ouvertures suivies (sur 7 jours ; reprogrammés à chaque ouverture de l'app). */
export function rappelsSessions(suivi: Record<string, SuiviSession>, maintenant: number): Rappel[] {
  const ids = Object.keys(suivi).filter((k) => suivi[k].active && suivi[k].rappel != null);
  return ouvertures(ids, maintenant, 7)
    .map(({ session, instant }) => {
      const d = suivi[session.id].rappel!;
      return { id: `agenda-session-${session.id}-${instant}`, quand: instant - d * 60_000, titre: `Ouverture ${session.nom}`, corps: `À ${heureParis(instant)} (heure de Paris)${d ? `, dans ${d} min` : ''}.` };
    })
    .filter((r) => r.quand > maintenant);
}

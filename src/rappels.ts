/**
 * Rappels de l'agenda : notifications programmées à l'avance.
 * C'est iOS qui les déclenche : elles sonnent même app fermée.
 */
import { instantEvenement, LIBELLE_CATEGORIE, type Evenement } from './core/agenda';
import { heureMurale, heureParis, versUtc, type HeureMurale } from './core/temps';

/** iOS garde au plus 64 notifications programmées par app ; on en garde pour les alertes. */
export const MAX_RAPPELS = 60;
export const CHOIX_RAPPEL: (number | null)[] = [15, 30, 60, null];
/** Part réservée aux annonces quand des ouvertures de marché sont aussi suivies. */
export const MAX_ANNONCES = 40;

/** Annonces d'abord (40 au plus), puis ouvertures de marché, dans la limite d'iOS. */
export function fusionnerRappels(annonces: Rappel[], sessions: Rappel[]): Rappel[] {
  const a = annonces.slice(0, sessions.length ? MAX_ANNONCES : MAX_RAPPELS);
  return [...a, ...sessions.slice(0, MAX_RAPPELS - a.length)].sort((x, y) => x.quand - y.quand);
}

export interface Rappel { id: string; quand: number; titre: string; corps: string }

/** Délai de rappel retenu : choix de l'utilisateur, sinon celui de l'événement. */
export const delaiRappel = (e: Evenement, choix: Record<string, number | null>) => (e.id in choix ? choix[e.id] : e.rappelMinutes);

/** Choix suivant dans le cycle 15 → 30 → 60 → aucun → 15. */
export const rappelSuivant = (actuel: number | null) => CHOIX_RAPPEL[(CHOIX_RAPPEL.indexOf(actuel) + 1) % CHOIX_RAPPEL.length];

export function rappelsAVenir(evenements: Evenement[], choix: Record<string, number | null>, maintenant: number): Rappel[] {
  const liste: Rappel[] = [];
  for (const e of evenements) {
    const delai = delaiRappel(e, choix);
    if (delai == null || e.journeeEntiere) continue;
    const debut = instantEvenement(e);
    liste.push({
      id: `agenda-${e.id}`,
      quand: debut - delai * 60_000,
      titre: `${LIBELLE_CATEGORIE[e.categorie]} : ${e.titre}`,
      corps: `${e.heureApprox ? 'Vers ' : 'À '}${heureParis(debut)} (heure de Paris), dans ${delai} min.`,
    });
  }
  return liste.filter((r) => r.quand > maintenant).sort((a, b) => a.quand - b.quand).slice(0, MAX_RAPPELS);
}

/** Lit « 17/12/2027 » et « 14:15 » (ou « 14h15 », ou vide = toute la journée), heure de Paris. */
export function lireDateHeure(date: string, heure: string, maintenant: number): { ok: true; local: HeureMurale; journee: boolean } | { ok: false; erreur: string } {
  const d = date.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!d) return { ok: false, erreur: 'Date au format JJ/MM/AAAA.' };
  const [jour, mois, annee] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const verif = new Date(Date.UTC(annee, mois - 1, jour));
  if (verif.getUTCMonth() !== mois - 1 || verif.getUTCDate() !== jour) return { ok: false, erreur: 'Cette date n’existe pas.' };
  const h = heure.trim();
  let hh = 0, mm = 0;
  if (h) {
    const x = h.match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?$/);
    if (!x || Number(x[1]) > 23 || Number(x[2] ?? 0) > 59) return { ok: false, erreur: 'Heure au format HH:MM.' };
    hh = Number(x[1]); mm = Number(x[2] ?? 0);
  }
  const local = { annee, mois, jour, heure: hh, minute: mm };
  const fin = h ? versUtc('Europe/Paris', local) : versUtc('Europe/Paris', { ...local, heure: 23, minute: 59 });
  if (fin <= maintenant) return { ok: false, erreur: 'Ce moment est déjà passé.' };
  return { ok: true, local, journee: !h };
}

/** Clé de mois « décembre 2026 » à Paris, pour regrouper la liste. */
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const moisParis = (utc: number) => { const p = heureMurale('Europe/Paris', utc); return `${MOIS[p.mois - 1]} ${p.annee}`; };

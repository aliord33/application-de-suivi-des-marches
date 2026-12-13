/**
 * Agenda : annonces macro et sessions de marché.
 * Chaque annonce est saisie dans le fuseau de l'institution qui la publie
 * (Fed : New York, BCE : Paris/Francfort, BoE : Londres, BoJ : Tokyo),
 * puis convertie en heure de Paris au moment de l'affichage.
 */
import { ajouterJours, heureMurale, versUtc, type HeureMurale, type Zone } from './temps';

export type Categorie = 'fed' | 'bce' | 'boe' | 'boj' | 'emploi_us' | 'inflation_us' | 'g20' | 'autre';

export const LIBELLE_CATEGORIE: Record<Categorie, string> = {
  fed: 'Fed',
  bce: 'BCE',
  boe: 'BoE',
  boj: 'BoJ',
  emploi_us: 'Emploi US',
  inflation_us: 'Inflation US',
  g20: 'G20',
  autre: 'Autre',
};

/** Heure habituelle de publication, dans le fuseau de l'institution. */
export const HEURE_HABITUELLE: Record<Categorie, { zone: Zone; heure: number; minute: number } | null> = {
  fed: { zone: 'America/New_York', heure: 14, minute: 0 }, // communiqué FOMC
  bce: { zone: 'Europe/Paris', heure: 14, minute: 15 }, // décision de politique monétaire
  boe: { zone: 'Europe/London', heure: 12, minute: 0 },
  boj: null, // pas d'heure fixe : en général fin de matinée à Tokyo
  emploi_us: { zone: 'America/New_York', heure: 8, minute: 30 },
  inflation_us: { zone: 'America/New_York', heure: 8, minute: 30 },
  g20: null,
  autre: null,
};

export interface Evenement {
  id: string;
  titre: string;
  categorie: Categorie;
  /** Date et heure locales dans `zone`. Pour un événement sur la journée, l'heure est ignorée. */
  zone: Zone;
  local: HeureMurale;
  /** Nombre de jours (1 pour un seul jour). */
  duree?: number;
  journeeEntiere?: boolean;
  /** Heure indicative seulement (ex. BoJ). */
  heureApprox?: boolean;
  lieu?: string;
  note?: string;
  /** Minutes avant l'événement pour le rappel ; null = pas de rappel. */
  rappelMinutes: number | null;
}

/** Instant UTC de l'événement (début de journée à Paris s'il dure toute la journée). */
export function instantEvenement(e: Evenement): number {
  if (e.journeeEntiere) {
    return versUtc('Europe/Paris', { ...e.local, heure: 0, minute: 0 });
  }
  return versUtc(e.zone, e.local);
}

/** Fin de l'événement (pour savoir s'il est encore en cours). */
export function finEvenement(e: Evenement): number {
  if (e.journeeEntiere) {
    const fin = ajouterJours('Europe/Paris', { ...e.local, heure: 0, minute: 0 }, e.duree ?? 1);
    return versUtc('Europe/Paris', fin);
  }
  return instantEvenement(e) + 60 * 60_000;
}

export function trierEvenements(liste: Evenement[]): Evenement[] {
  return [...liste].sort((a, b) => instantEvenement(a) - instantEvenement(b));
}

/** Prochaine annonce : la première qui n'est pas terminée. */
export function prochainEvenement(liste: Evenement[], maintenant: number): Evenement | null {
  return trierEvenements(liste).find((e) => finEvenement(e) > maintenant) ?? null;
}

/* ---------- Sessions de marché ---------- */

export interface Session {
  id: string;
  nom: string;
  /** Ouverture en heure locale de la place, jours ouvrés de la place. */
  zone: Zone;
  heure: number;
  minute: number;
}

/**
 * Sessions définies dans le fuseau de chaque place, pour rester justes
 * lors des semaines de décalage d'heure d'été. En hiver, elles tombent
 * aux heures de Paris du cahier des charges : 01h00, 09h00, 14h00, 15h30.
 */
export const SESSIONS: Session[] = [
  { id: 'asie', nom: 'Asie (Tokyo)', zone: 'Asia/Tokyo', heure: 9, minute: 0 },
  { id: 'londres', nom: 'Londres', zone: 'Europe/London', heure: 8, minute: 0 },
  { id: 'ny', nom: 'New York forex et métaux', zone: 'America/New_York', heure: 8, minute: 0 },
  { id: 'wallstreet', nom: 'Wall Street', zone: 'America/New_York', heure: 9, minute: 30 },
];

/** Prochaines ouvertures de chaque session après `maintenant`, triées. */
export function prochainesSessions(maintenant: number, sessions = SESSIONS): { session: Session; instant: number }[] {
  return sessions
    .map((s) => {
      const auj = heureMurale(s.zone, maintenant);
      for (let n = 0; n < 8; n++) {
        const jour = ajouterJours(s.zone, { ...auj, heure: s.heure, minute: s.minute }, n);
        const instant = versUtc(s.zone, jour);
        const js = heureMurale(s.zone, instant).joursemaine;
        if (instant > maintenant && js >= 1 && js <= 5) return { session: s, instant };
      }
      throw new Error('Session introuvable');
    })
    .sort((a, b) => a.instant - b.instant);
}

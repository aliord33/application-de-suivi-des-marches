/**
 * Fuseaux horaires sans dépendre d'Intl (Hermes ne garantit pas toutes les zones).
 * Règles d'heure d'été codées en dur, valables depuis 2007 (États-Unis) et 1996 (UE / Royaume-Uni) :
 * - UE et Royaume-Uni : du dernier dimanche de mars au dernier dimanche d'octobre, à 01:00 UTC.
 * - États-Unis : du 2e dimanche de mars 02:00 locale au 1er dimanche de novembre 02:00 locale.
 * - Japon : pas d'heure d'été.
 * Les semaines où l'Europe et les États-Unis ne sont pas décalés au même moment
 * (mi-mars et fin octobre / début novembre) sont donc gérées.
 */

export type Zone = 'Europe/Paris' | 'Europe/London' | 'America/New_York' | 'Asia/Tokyo';

export const LIBELLE_ZONE: Record<Zone, string> = {
  'Europe/Paris': 'Paris',
  'Europe/London': 'Londres',
  'America/New_York': 'New York',
  'Asia/Tokyo': 'Tokyo',
};

const HEURE = 3_600_000;
const MINUTE = 60_000;
const JOUR = 24 * HEURE;

/** Jour du mois du n-ième dimanche (n ≥ 1) ou du dernier dimanche (n = -1). mois : 1–12. */
function dimanche(annee: number, mois: number, n: number): number {
  if (n === -1) {
    const dernier = new Date(Date.UTC(annee, mois, 0)); // dernier jour du mois
    return dernier.getUTCDate() - dernier.getUTCDay();
  }
  const premier = new Date(Date.UTC(annee, mois - 1, 1)).getUTCDay();
  return 1 + ((7 - premier) % 7) + (n - 1) * 7;
}

function heureEteUE(utc: number): boolean {
  const a = new Date(utc).getUTCFullYear();
  const debut = Date.UTC(a, 2, dimanche(a, 3, -1), 1);
  const fin = Date.UTC(a, 9, dimanche(a, 10, -1), 1);
  return utc >= debut && utc < fin;
}

function heureEteUS(utc: number): boolean {
  const a = new Date(utc).getUTCFullYear();
  const debut = Date.UTC(a, 2, dimanche(a, 3, 2), 2 + 5); // 02:00 EST = 07:00 UTC
  const fin = Date.UTC(a, 10, dimanche(a, 11, 1), 2 + 4); // 02:00 EDT = 06:00 UTC
  return utc >= debut && utc < fin;
}

/** Décalage par rapport à UTC, en minutes, à l'instant donné. */
export function decalage(zone: Zone, utc: number): number {
  switch (zone) {
    case 'Europe/Paris':
      return heureEteUE(utc) ? 120 : 60;
    case 'Europe/London':
      return heureEteUE(utc) ? 60 : 0;
    case 'America/New_York':
      return heureEteUS(utc) ? -240 : -300;
    case 'Asia/Tokyo':
      return 540;
  }
}

export interface HeureMurale {
  annee: number;
  mois: number; // 1–12
  jour: number;
  heure: number;
  minute: number;
}

/** Heure locale (« murale ») dans une zone → instant UTC (ms). */
export function versUtc(zone: Zone, h: HeureMurale): number {
  const naif = Date.UTC(h.annee, h.mois - 1, h.jour, h.heure, h.minute);
  // Deux passes suffisent : on corrige l'estimation avec le décalage réel à cet instant.
  let utc = naif - decalage(zone, naif) * MINUTE;
  utc = naif - decalage(zone, utc) * MINUTE;
  return utc;
}

/** Instant UTC → heure murale dans une zone (+ jour de la semaine, 0 = dimanche). */
export function heureMurale(zone: Zone, utc: number): HeureMurale & { joursemaine: number } {
  const d = new Date(utc + decalage(zone, utc) * MINUTE);
  return {
    annee: d.getUTCFullYear(),
    mois: d.getUTCMonth() + 1,
    jour: d.getUTCDate(),
    heure: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    joursemaine: d.getUTCDay(),
  };
}

export const paris = (utc: number) => heureMurale('Europe/Paris', utc);

const deux = (n: number) => String(n).padStart(2, '0');
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 20h00 » (heure de Paris). */
export const heureParis = (utc: number) => {
  const p = paris(utc);
  return `${deux(p.heure)}h${deux(p.minute)}`;
};

/** « jeudi 17 décembre » */
export const dateLongueParis = (utc: number) => {
  const p = paris(utc);
  return `${JOURS[p.joursemaine]} ${p.jour === 1 ? '1er' : p.jour} ${MOIS[p.mois - 1]}`;
};

/** « jeu. 17 déc. » */
export const dateCourteParis = (utc: number) => {
  const p = paris(utc);
  return `${JOURS_COURTS[p.joursemaine]} ${p.jour} ${MOIS_COURTS[p.mois - 1]}`;
};

/** Clé de jour « 2026-12-17 » à Paris, pour regrouper par jour. */
export const cleJourParis = (utc: number) => {
  const p = paris(utc);
  return `${p.annee}-${deux(p.mois)}-${deux(p.jour)}`;
};

/** Début du jour (00:00 Paris) contenant l'instant donné. */
export function debutJourParis(utc: number): number {
  const p = paris(utc);
  return versUtc('Europe/Paris', { annee: p.annee, mois: p.mois, jour: p.jour, heure: 0, minute: 0 });
}

/** Ajoute n jours calendaires (en heure murale), robuste aux changements d'heure. */
export function ajouterJours(zone: Zone, h: HeureMurale, n: number): HeureMurale {
  const d = new Date(Date.UTC(h.annee, h.mois - 1, h.jour + n));
  return { ...h, annee: d.getUTCFullYear(), mois: d.getUTCMonth() + 1, jour: d.getUTCDate() };
}

/** « dans 2 j 4 h », « dans 3 h 05 min », « dans 12 min », « maintenant », « il y a 3 h ». */
export function compteARebours(cible: number, maintenant: number): string {
  const ecart = cible - maintenant;
  const abs = Math.abs(ecart);
  if (abs < MINUTE) return 'maintenant';
  const j = Math.floor(abs / JOUR);
  const h = Math.floor((abs % JOUR) / HEURE);
  const m = Math.floor((abs % HEURE) / MINUTE);
  let texte: string;
  if (j > 0) texte = h > 0 ? `${j} j ${h} h` : `${j} j`;
  else if (h > 0) texte = `${h} h ${deux(m)} min`;
  else texte = `${m} min`;
  return ecart > 0 ? `dans ${texte}` : `il y a ${texte}`;
}

export const CONSTANTES = { MINUTE, HEURE, JOUR };

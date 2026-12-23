import { cleJourParis } from './temps';

export interface Tache {
  id: string;
  titre: string;
  /** Échéance (instant UTC, ms) ou null si pas d'échéance. */
  echeance: number | null;
  /** Minutes avant l'échéance pour le rappel ; null = pas de rappel. */
  rappelMinutes: number | null;
  faite: boolean;
  creeLe: number;
}

/** Tâches du jour : non faites, échéance aujourd'hui (Paris) ou en retard. */
export function tachesDuJour(taches: Tache[], maintenant: number): Tache[] {
  const auj = cleJourParis(maintenant);
  return taches
    .filter((t) => !t.faite && t.echeance !== null && (cleJourParis(t.echeance) === auj || t.echeance < maintenant))
    .sort((a, b) => (a.echeance ?? 0) - (b.echeance ?? 0));
}

export const enRetard = (t: Tache, maintenant: number) => !t.faite && t.echeance !== null && t.echeance < maintenant;

/** Ordre d'affichage : non faites d'abord (par échéance, sans échéance à la fin), puis faites. */
export function trierTaches(taches: Tache[]): Tache[] {
  const cle = (t: Tache) => (t.echeance ?? Number.MAX_SAFE_INTEGER);
  return [...taches].sort((a, b) => Number(a.faite) - Number(b.faite) || cle(a) - cle(b));
}

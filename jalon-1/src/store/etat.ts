import type { Evenement } from '../core/agenda';
import type { Tache } from '../core/taches';
import {
  ALERTES_DEPART,
  ECHELLES_DEPART,
  EVENEMENTS_DEPART,
  POSITIONS_DEPART,
  TACHES_DEPART,
  type AlertePrix,
  type Echelle,
  type Position,
} from '../data/depart';

export interface PrixManuel {
  prix: number;
  /** Instant de la saisie. */
  le: number;
}

export interface Reglages {
  plafondRisqueParTrade: number;
  plafondRisqueCumule: number;
  /** Ne pas déranger, heure de Paris. */
  silenceDebut: string; // « 23:30 »
  silenceFin: string; // « 07:00 »
  exceptionStops: boolean;
  /** Cours EUR/USD utilisé pour les conversions tant qu'aucun cours en direct n'est disponible. */
  eurUsdManuel: number | null;
}

export interface Etat {
  version: 1;
  taches: Tache[];
  evenements: Evenement[];
  positions: Position[];
  echelles: Echelle[];
  alertes: AlertePrix[];
  prixManuels: Record<string, PrixManuel>;
  reglages: Reglages;
}

export const ETAT_INITIAL: Etat = {
  version: 1,
  taches: TACHES_DEPART,
  evenements: EVENEMENTS_DEPART,
  positions: POSITIONS_DEPART,
  echelles: ECHELLES_DEPART,
  alertes: ALERTES_DEPART,
  prixManuels: {},
  reglages: {
    plafondRisqueParTrade: 30,
    plafondRisqueCumule: 30,
    silenceDebut: '23:30',
    silenceFin: '07:00',
    exceptionStops: true,
    eurUsdManuel: null,
  },
};

export type Action =
  | { type: 'charger'; etat: Etat }
  | { type: 'tache/ajouter'; tache: Tache }
  | { type: 'tache/basculer'; id: string }
  | { type: 'tache/supprimer'; id: string }
  | { type: 'evenement/ajouter'; evenement: Evenement }
  | { type: 'evenement/supprimer'; id: string }
  | { type: 'prix/manuel'; actif: string; prix: number; le: number }
  | { type: 'prix/effacer'; actif: string }
  | { type: 'reinitialiser' };

export function reducteur(etat: Etat, a: Action): Etat {
  switch (a.type) {
    case 'charger':
      return a.etat;
    case 'tache/ajouter':
      return { ...etat, taches: [...etat.taches, a.tache] };
    case 'tache/basculer':
      return { ...etat, taches: etat.taches.map((t) => (t.id === a.id ? { ...t, faite: !t.faite } : t)) };
    case 'tache/supprimer':
      return { ...etat, taches: etat.taches.filter((t) => t.id !== a.id) };
    case 'evenement/ajouter':
      return { ...etat, evenements: [...etat.evenements, a.evenement] };
    case 'evenement/supprimer':
      return { ...etat, evenements: etat.evenements.filter((e) => e.id !== a.id) };
    case 'prix/manuel':
      return { ...etat, prixManuels: { ...etat.prixManuels, [a.actif]: { prix: a.prix, le: a.le } } };
    case 'prix/effacer': {
      const { [a.actif]: _, ...reste } = etat.prixManuels;
      return { ...etat, prixManuels: reste };
    }
    case 'reinitialiser':
      return ETAT_INITIAL;
  }
}

/** Lecture tolérante d'une sauvegarde : complète les champs manquants avec les valeurs par défaut. */
export function migrer(brut: unknown): Etat {
  if (!brut || typeof brut !== 'object') return ETAT_INITIAL;
  const b = brut as Partial<Etat>;
  return {
    ...ETAT_INITIAL,
    ...b,
    version: 1,
    reglages: { ...ETAT_INITIAL.reglages, ...(b.reglages ?? {}) },
  };
}

export const nouvelId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

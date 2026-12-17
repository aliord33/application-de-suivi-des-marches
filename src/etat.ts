/**
 * État de l'app, sauvegardé en entier sur le téléphone (AsyncStorage).
 * Aucune donnée personnelle dans le code : position, compte et clés sont saisis dans l'app.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PALIERS_PAR_DEFAUT, type PaliersCourtier, type Sens } from './core/calculs';
import type { CompteurAV } from './alphaVantage';
import type { Point } from './historique';
import type { Note } from './notes';
import type { Alerte } from './alertes';
import type { Evenement } from './core/agenda';
import type { SuiviSession } from './sessions';

/** Prix, heure de réception (ms), variation du jour en % et jour de cotation si la source les donne. */
export type Px = { v: number; t: number; pct?: number; jour?: string; veille?: number };

export interface PositionArgent {
  /** Achat ou vente (absent dans les anciennes sauvegardes : achat). */
  sens?: Sens;
  unites: number;
  entree: number;
  stop: number | null;
  objectifs: number[];
  levier: number;
}

export interface Compte {
  /** Valeur du compte chez le courtier, en $, au moment de la saisie. */
  valeur: number;
  /** Marge réservée par les positions ouvertes, en $. */
  margeReservee: number;
  /** Heure de la saisie. */
  le: number;
}

export interface Etat {
  version: 1;
  cleTwelveData: string;
  cleAlphaVantage: string;
  /** Fin du dernier cycle Alpha Vantage. */
  avMaj: number;
  avCompteur: CompteurAV | null;
  prix: Record<string, Px>;
  /** Prix saisis à la main (secours), même format daté. */
  prixManuels: Record<string, Px>;
  /** Prix reçus des sources, pour les mini-courbes (7 jours). */
  historique: Record<string, Point[]>;
  derniereMaj: number;
  position: PositionArgent | null;
  compte: Compte | null;
  paliers: PaliersCourtier;
  /** Notes personnelles par valeur (thèse, invalidation, notes). */
  notes: Record<string, Note[]>;
  /** Alertes de prix haut et bas, toutes valeurs confondues. */
  alertes: Alerte[];
  /** Agenda : délai de rappel choisi par événement (minutes, null = aucun) et rendez-vous ajoutés à la main. */
  agenda: { rappels: Record<string, number | null>; perso: Evenement[]; sessions: Record<string, SuiviSession> };
}

export const ETAT_VIDE: Etat = {
  version: 1,
  cleTwelveData: '',
  cleAlphaVantage: '',
  avMaj: 0,
  avCompteur: null,
  prix: {},
  prixManuels: {},
  historique: {},
  derniereMaj: 0,
  position: null,
  compte: null,
  paliers: PALIERS_PAR_DEFAUT,
  notes: {},
  alertes: [],
  agenda: { rappels: {}, perso: [], sessions: {} },
};

const CLE = 'am.etat';

/** Complète une sauvegarde partielle avec les valeurs par défaut. */
export function migrer(brut: unknown): Etat {
  if (!brut || typeof brut !== 'object') return ETAT_VIDE;
  const b = brut as Partial<Etat>;
  return { ...ETAT_VIDE, ...b, version: 1, paliers: { ...PALIERS_PAR_DEFAUT, ...(b.paliers ?? {}) }, agenda: { rappels: {}, perso: [], sessions: {}, ...(b.agenda ?? {}) } };
}

export async function chargerEtat(): Promise<Etat> {
  const [[, brut], [, ancienneCle], [, anciensPrix], [, ancienneMaj]] = await AsyncStorage.multiGet([CLE, 'am.key', 'am.px', 'am.last']);
  if (brut) return migrer(JSON.parse(brut));
  // Reprise des anciennes clés de la première version.
  return migrer({
    cleTwelveData: ancienneCle ?? '',
    prix: anciensPrix ? JSON.parse(anciensPrix) : {},
    derniereMaj: ancienneMaj ? Number(ancienneMaj) : 0,
  });
}

export const sauverEtat = (e: Etat) => AsyncStorage.setItem(CLE, JSON.stringify(e));

/**
 * Règles de calcul du cahier des charges (sections 4 et 17).
 * Fonctions pures, sans arrondi : l'appelant arrondit à l'affichage.
 * L'application calcule et rappelle ; elle ne recommande rien.
 */

export type Sens = 'achat' | 'vente';

/** Résultat d'une position : (actuel − entrée) × unités pour un achat, l'inverse pour une vente. */
export function resultatPosition(sens: Sens, unites: number, prixEntree: number, prixActuel: number): number {
  const brut = (prixActuel - prixEntree) * unites;
  return sens === 'achat' ? brut : -brut;
}

/** Distance au stop, en prix (toujours positive tant que le stop n'est pas touché) et en %. */
export function distanceAuStop(sens: Sens, prixActuel: number, stop: number) {
  const ecart = sens === 'achat' ? prixActuel - stop : stop - prixActuel;
  return { ecart, pourcent: (ecart / prixActuel) * 100, stopTouche: ecart <= 0 };
}

/** Perte maximale si le stop est exécuté au prix prévu (nombre positif). */
export function perteMaximale(sens: Sens, unites: number, prixEntree: number, stop: number): number {
  return -resultatPosition(sens, unites, prixEntree, stop);
}

/**
 * Taille de position : unités = perte maximale acceptée ÷ (risque par unité).
 * Le risque par unité inclut l'estimation des frais de nuit :
 * |entrée − stop| + fraisNuitParUnite × nuits.
 * `pas` arrondit à l'unité négociable inférieure (on ne dépasse jamais le risque accepté).
 */
export function taillePosition(opts: {
  perteMaxAcceptee: number;
  prixEntree: number;
  stop: number;
  fraisNuitParUnite?: number;
  nuits?: number;
  pas?: number;
}): { unitesExactes: number; unites: number; risqueParUnite: number; risqueReel: number } {
  const { perteMaxAcceptee, prixEntree, stop, fraisNuitParUnite = 0, nuits = 0, pas = 1 } = opts;
  const risqueParUnite = Math.abs(prixEntree - stop) + fraisNuitParUnite * nuits;
  if (risqueParUnite <= 0) throw new Error('Le stop doit être différent du prix d’entrée.');
  const unitesExactes = perteMaxAcceptee / risqueParUnite;
  const unites = Math.floor(unitesExactes / pas + 1e-9) * pas;
  return { unitesExactes, unites, risqueParUnite, risqueReel: unites * risqueParUnite };
}

/** Rapport gain/risque : (objectif − entrée) ÷ (entrée − stop). Valable à l'achat comme à la vente. */
export function rapportGainRisque(prixEntree: number, stop: number, objectif: number): number {
  const risque = prixEntree - stop;
  if (risque === 0) throw new Error('Le stop doit être différent du prix d’entrée.');
  return (objectif - prixEntree) / risque;
}

/* ---------- Échelle d'achat (ordres limites) ---------- */

export type EtatOrdre = 'a_placer' | 'place' | 'execute';

export interface OrdreLimite {
  prix: number;
  /** Montant engagé dans la devise de cotation (ex. 53,25 €). */
  montant: number;
  etat: EtatOrdre;
}

export const quantiteOrdre = (o: OrdreLimite) => o.montant / o.prix;

/** Prix moyen = somme des montants ÷ somme des quantités (sur les ordres retenus). */
export function prixMoyen(ordres: OrdreLimite[]): number | null {
  const q = ordres.reduce((s, o) => s + quantiteOrdre(o), 0);
  if (q === 0) return null;
  return ordres.reduce((s, o) => s + o.montant, 0) / q;
}

/**
 * Synthèse d'une échelle.
 * - `execute` : uniquement les ordres exécutés (prix moyen réel).
 * - `complete` : si tous les ordres sont exécutés (scénario plein).
 * Le risque est la perte si l'on sort au niveau d'invalidation.
 */
export function syntheseEchelle(ordres: OrdreLimite[], invalidation: number) {
  const executes = ordres.filter((o) => o.etat === 'execute');
  const resume = (liste: OrdreLimite[]) => {
    const quantite = liste.reduce((s, o) => s + quantiteOrdre(o), 0);
    const engage = liste.reduce((s, o) => s + o.montant, 0);
    return {
      quantite,
      engage,
      prixMoyen: prixMoyen(liste),
      risque: engage - quantite * invalidation,
    };
  };
  return { execute: resume(executes), complete: resume(ordres) };
}

/* ---------- Marge et levier ---------- */

/** Exposition (valeur notionnelle) et marge utilisée = exposition ÷ levier. */
export function marge(unites: number, prix: number, levier: number) {
  const exposition = unites * prix;
  return { exposition, margeUtilisee: exposition / levier };
}

export interface PaliersCourtier {
  premierAppel: number; // 0,80
  deuxiemeAppel: number; // 0,60
  fermeture: number; // 0,50
}
export const PALIERS_PAR_DEFAUT: PaliersCourtier = { premierAppel: 0.8, deuxiemeAppel: 0.6, fermeture: 0.5 };

/**
 * Écran « Marge de maintenance » (section 17).
 * Règles du courtier actuel, réglables. Tous les résultats sont des estimations.
 */
export function margeMaintenance(opts: {
  valeurCompte: number;
  margeReservee: number;
  unites: number;
  prixReference: number;
  paliers?: PaliersCourtier;
  /** Achat par défaut ; pour une vente, la fermeture arrive quand le prix monte. */
  sens?: Sens;
}) {
  const { valeurCompte, margeReservee, unites, prixReference, paliers = PALIERS_PAR_DEFAUT, sens = 'achat' } = opts;
  const seuilFermeture = margeReservee * paliers.fermeture;
  const seuilDeuxiemeAppel = margeReservee * paliers.deuxiemeAppel;
  const seuilPremierAppel = margeReservee * paliers.premierAppel;
  const perteSupportable = valeurCompte - seuilFermeture;
  return {
    ratio: margeReservee > 0 ? valeurCompte / margeReservee : Infinity,
    seuilPremierAppel,
    seuilDeuxiemeAppel,
    seuilFermeture,
    perteSupportable,
    /** Formule du cahier des charges : prix − perte supportable ÷ unités (marge supposée fixe). */
    prixFermeture: sens === 'achat' ? prixReference - perteSupportable / unites : prixReference + perteSupportable / unites,
  };
}

/**
 * Variante plus fine, pour comparaison : la marge réservée baisse avec le prix
 * (marge = unités × prix ÷ levier), donc le seuil de fermeture aussi.
 * Résout valeurCompte + unités × (P − P0) = fermeture × unités × P ÷ levier.
 * Achat uniquement.
 */
export function prixFermetureMargeVariable(opts: {
  valeurCompte: number;
  unites: number;
  prixReference: number;
  levier: number;
  palierFermeture?: number;
}): number {
  const { valeurCompte, unites, prixReference, levier, palierFermeture = 0.5 } = opts;
  return (prixReference - valeurCompte / unites) / (1 - palierFermeture / levier);
}

/* ---------- Plafond de risque ---------- */

export interface RisquePosition {
  libelle: string;
  /** Risque en euros (déjà converti). */
  risqueEur: number;
}

/**
 * Contrôle du plafond : signale chaque position au-dessus du plafond par trade,
 * et le risque cumulé au-dessus du plafond global.
 */
export function controleRisque(positions: RisquePosition[], plafondParTrade = 30, plafondCumule = 30) {
  const cumul = positions.reduce((s, p) => s + Math.max(0, p.risqueEur), 0);
  return {
    cumul,
    depasseCumul: cumul > plafondCumule,
    positionsAuDessus: positions.filter((p) => p.risqueEur > plafondParTrade).map((p) => p.libelle),
  };
}

/** Conversion dollars → euros avec le cours EUR/USD (1 € = eurUsd $). */
export const usdVersEur = (usd: number, eurUsd: number) => usd / eurUsd;
export const eurVersUsd = (eur: number, eurUsd: number) => eur * eurUsd;

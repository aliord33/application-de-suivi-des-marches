import { describe, expect, it } from 'vitest';
import {
  controleRisque,
  distanceAuStop,
  marge,
  margeMaintenance,
  perteMaximale,
  prixFermetureMargeVariable,
  prixMoyen,
  rapportGainRisque,
  resultatPosition,
  syntheseEchelle,
  taillePosition,
  usdVersEur,
  type OrdreLimite,
} from '../src/core/calculs';
import { arrondi, auCentime, montantSigne, pourcentSigne } from '../src/core/nombres';

/*
 * Calculs manuels de référence (critère d'acceptation 2) — position argent du cahier des charges :
 * achat 8 unités à 42,655 $, stop 41,60 $, objectifs 44,60 $ et 47,00 $, levier x10.
 *   à 43,82 $ : (43,82 − 42,655) × 8 = 1,165 × 8 = 9,32 $
 *   au stop : (41,60 − 42,655) × 8 = −1,055 × 8 = −8,44 $
 *   objectif 1 : 1,945 × 8 = 15,56 $ ; objectif 2 : 4,345 × 8 = 34,76 $
 *   gain/risque : 1,945 ÷ 1,055 = 1,8436… ; 4,345 ÷ 1,055 = 4,1185…
 */
describe('Position argent (section 12)', () => {
  const p = { unites: 8, entree: 42.655, stop: 41.6 };

  it('résultat au centime près', () => {
    expect(auCentime(resultatPosition('achat', p.unites, p.entree, 43.82))).toBe(9.32);
    expect(auCentime(resultatPosition('achat', p.unites, p.entree, 41.6))).toBe(-8.44);
    expect(auCentime(resultatPosition('achat', p.unites, p.entree, 44.6))).toBe(15.56);
    expect(auCentime(resultatPosition('achat', p.unites, p.entree, 47))).toBe(34.76);
    expect(auCentime(resultatPosition('achat', p.unites, p.entree, 42.655))).toBe(0);
  });

  it('une vente donne le résultat inverse', () => {
    expect(auCentime(resultatPosition('vente', p.unites, p.entree, 43.82))).toBe(-9.32);
    expect(auCentime(resultatPosition('vente', p.unites, p.entree, 41.6))).toBe(8.44);
  });

  it('perte maximale au stop, en dollars et en euros', () => {
    expect(auCentime(perteMaximale('achat', p.unites, p.entree, p.stop))).toBe(8.44);
    // 8,44 ÷ 1,1720 = 7,2013… → 7,20 €
    expect(auCentime(usdVersEur(perteMaximale('achat', p.unites, p.entree, p.stop), 1.172))).toBe(7.2);
    expect(auCentime(perteMaximale('vente', 2, 100, 104))).toBe(8);
  });

  it('distance au stop', () => {
    const d = distanceAuStop('achat', 43.82, p.stop);
    expect(arrondi(d.ecart, 3)).toBe(2.22);
    expect(arrondi(d.pourcent, 2)).toBe(5.07); // 2,22 ÷ 43,82 = 5,066 %
    expect(d.stopTouche).toBe(false);
    expect(distanceAuStop('achat', 41.5, p.stop).stopTouche).toBe(true);
    expect(distanceAuStop('vente', 41.5, 42).stopTouche).toBe(false);
  });

  it('rapport gain/risque', () => {
    expect(arrondi(rapportGainRisque(p.entree, p.stop, 44.6), 4)).toBe(1.8436);
    expect(arrondi(rapportGainRisque(p.entree, p.stop, 47), 4)).toBe(4.1185);
    // vente : entrée 100, stop 104, objectif 92 → (92 − 100) ÷ (100 − 104) = 2
    expect(rapportGainRisque(100, 104, 92)).toBe(2);
    expect(() => rapportGainRisque(10, 10, 12)).toThrow();
  });

  it('marge et exposition, levier x10', () => {
    // 8 × 43,825 = 350,60 $ d'exposition, marge 35,06 $ (exemple de la section 17)
    const m = marge(8, 43.825, 10);
    expect(auCentime(m.exposition)).toBe(350.6);
    expect(auCentime(m.margeUtilisee)).toBe(35.06);
  });
});

describe('Taille de position', () => {
  it('unités = perte maximale ÷ (entrée − stop), arrondi vers le bas', () => {
    // 30 ÷ 1,055 = 28,436… → 28 unités, risque réel 28 × 1,055 = 29,54
    const t = taillePosition({ perteMaxAcceptee: 30, prixEntree: 42.655, stop: 41.6 });
    expect(arrondi(t.unitesExactes, 3)).toBe(28.436);
    expect(t.unites).toBe(28);
    expect(auCentime(t.risqueReel)).toBe(29.54);
  });

  it('inclut les frais de nuit estimés', () => {
    // risque par unité = 1,055 + 0,012 × 10 nuits = 1,175 ; 30 ÷ 1,175 = 25,53 → 25
    const t = taillePosition({ perteMaxAcceptee: 30, prixEntree: 42.655, stop: 41.6, fraisNuitParUnite: 0.012, nuits: 10 });
    expect(arrondi(t.risqueParUnite, 3)).toBe(1.175);
    expect(t.unites).toBe(25);
  });

  it('respecte un pas fractionnaire et refuse un stop égal à l’entrée', () => {
    expect(taillePosition({ perteMaxAcceptee: 10, prixEntree: 50, stop: 47.5, pas: 0.01 }).unites).toBe(4);
    expect(taillePosition({ perteMaxAcceptee: 10, prixEntree: 50, stop: 47, pas: 0.01 }).unites).toBeCloseTo(3.33, 10);
    expect(() => taillePosition({ perteMaxAcceptee: 10, prixEntree: 50, stop: 50 })).toThrow();
  });
});

/*
 * Échelle Solana (section 12) : 53,25 € à 52,50 € ; 74,55 € à 50,50 € ; 85,20 € à 49,00 €.
 *   quantités : 1,014286 + 1,476238 + 1,738776 = 4,229299 SOL
 *   prix moyen : 213,00 ÷ 4,229299 = 50,3630 €
 *   risque si sortie à 47,50 € : 213,00 − 4,229299 × 47,50 = 12,11 €
 */
describe('Échelle d’achat Solana', () => {
  const ordres: OrdreLimite[] = [
    { prix: 52.5, montant: 53.25, etat: 'a_placer' },
    { prix: 50.5, montant: 74.55, etat: 'a_placer' },
    { prix: 49, montant: 85.2, etat: 'a_placer' },
  ];

  it('prix moyen et risque de l’échelle complète', () => {
    const s = syntheseEchelle(ordres, 47.5);
    expect(auCentime(s.complete.engage)).toBe(213);
    expect(arrondi(s.complete.quantite, 6)).toBe(4.229299);
    expect(arrondi(s.complete.prixMoyen!, 4)).toBe(50.363);
    expect(auCentime(s.complete.risque)).toBe(12.11);
    expect(s.execute.prixMoyen).toBeNull();
    expect(s.execute.risque).toBe(0);
  });

  it('prix moyen des seuls ordres exécutés', () => {
    const partiel = ordres.map((o, i) => ({ ...o, etat: i < 2 ? ('execute' as const) : o.etat }));
    const s = syntheseEchelle(partiel, 47.5);
    // 127,80 ÷ (1,014286 + 1,476238) = 127,80 ÷ 2,490524 = 51,3145
    expect(arrondi(s.execute.prixMoyen!, 4)).toBe(51.3145);
    // 127,80 − 2,490524 × 47,50 = 9,50 €
    expect(auCentime(s.execute.risque)).toBe(9.5);
  });

  it('prix moyen = somme des montants ÷ somme des quantités', () => {
    expect(prixMoyen([{ prix: 10, montant: 100, etat: 'execute' }, { prix: 20, montant: 100, etat: 'execute' }])).toBeCloseTo(13.3333, 4);
    expect(prixMoyen([])).toBeNull();
  });
});

describe('Marge de maintenance (section 17)', () => {
  it('paliers et perte supportable de l’exemple', () => {
    // Marge réservée non arrondie 35,055 $ (affichée 35,06 $ chez le courtier).
    const m = margeMaintenance({ valeurCompte: 109.22, margeReservee: 35.055, unites: 8, prixReference: 43.825 });
    expect(auCentime(m.seuilFermeture)).toBe(17.53);
    expect(auCentime(m.seuilDeuxiemeAppel)).toBe(21.03);
    expect(auCentime(m.seuilPremierAppel)).toBe(28.04);
    expect(auCentime(m.perteSupportable)).toBe(91.69);
    expect(Math.round(m.ratio * 100)).toBe(312); // 109,22 ÷ 35,055 = 311,6 %
    // 43,825 − 91,6925 ÷ 8 = 43,825 − 11,4616 = 32,36 $
    expect(auCentime(m.prixFermeture)).toBe(32.36);
  });

  it('variante à marge variable : cohérente avec sa propre équation', () => {
    const P = prixFermetureMargeVariable({ valeurCompte: 109.22, unites: 8, prixReference: 43.825, levier: 10 });
    const valeur = 109.22 + 8 * (P - 43.825);
    const seuil = 0.5 * (8 * P) / 10;
    expect(valeur).toBeCloseTo(seuil, 9);
    expect(auCentime(P)).toBe(31.76);
  });
});

describe('Plafond de risque', () => {
  it('signale le dépassement par trade et cumulé', () => {
    const r = controleRisque([
      { libelle: 'Argent', risqueEur: 7.2 },
      { libelle: 'Solana', risqueEur: 12.11 },
    ]);
    expect(auCentime(r.cumul)).toBe(19.31);
    expect(r.depasseCumul).toBe(false);
    expect(r.positionsAuDessus).toEqual([]);

    const r2 = controleRisque([{ libelle: 'A', risqueEur: 31 }, { libelle: 'B', risqueEur: 5 }], 30, 30);
    expect(r2.depasseCumul).toBe(true);
    expect(r2.positionsAuDessus).toEqual(['A']);
  });
});

describe('Formats', () => {
  it('arrondi moitié vers le haut sans erreur flottante', () => {
    expect(arrondi(1.005, 2)).toBe(1.01);
    expect(arrondi(-8.445, 2)).toBe(-8.45);
    expect(arrondi(2.675, 2)).toBe(2.68);
  });
  it('signe toujours visible', () => {
    expect(montantSigne(9.32, 'USD')).toBe('+9,32 $');
    expect(montantSigne(-8.44, 'USD')).toBe('−8,44 $');
    expect(montantSigne(-0.001, 'EUR')).toBe('0,00 €');
    expect(montantSigne(1234.5, 'EUR')).toBe('+1 234,50 €');
    expect(pourcentSigne(-9.2234)).toBe('−9,22 %');
  });
});

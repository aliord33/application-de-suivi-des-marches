import { describe, expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
import { prixArgent, syntheseArgent } from '../src/argent';
import { ETAT_VIDE, migrer, type Etat } from '../src/etat';
import { auCentime } from '../src/core/nombres';

const base: Etat = {
  ...ETAT_VIDE,
  position: { unites: 8, entree: 42.655, stop: 41.6, objectifs: [44.6, 47], levier: 10 },
  compte: { valeur: 109.22, margeReservee: 35.055, le: 0 },
};

describe('Synthèse argent', () => {
  it('sans position : rien', () => expect(syntheseArgent(ETAT_VIDE)).toBeNull());

  it('sans prix : pas de résultat, marge calculée sur le prix d’entrée', () => {
    const s = syntheseArgent(base)!;
    expect(s.resultat).toBeNull();
    expect(s.referenceMarge).toBe('entree');
    expect(auCentime(s.perteAuStop!)).toBe(8.44);
    expect(s.objectifs.map((o) => auCentime(o.gain))).toEqual([15.56, 34.76]);
    // 42,655 − 91,6925 ÷ 8 = 31,19
    expect(auCentime(s.marge!.prixFermeture)).toBe(31.19);
  });

  it('avec prix : résultat au centime et fermeture depuis le prix actuel', () => {
    const s = syntheseArgent({ ...base, prixManuels: { XAG: { v: 43.825, t: 1 } } })!;
    expect(auCentime(s.resultat!)).toBe(9.36);
    expect(auCentime(s.marge!.seuilFermeture)).toBe(17.53);
    expect(auCentime(s.marge!.prixFermeture)).toBe(32.36);
  });

  it('prend le prix le plus récent entre source et manuel', () => {
    const e = { ...base, prix: { XAG: { v: 43, t: 10 } }, prixManuels: { XAG: { v: 44, t: 20 } } };
    expect(prixArgent(e)).toEqual({ v: 44, t: 20, source: 'manuel' });
    expect(prixArgent({ ...e, prix: { XAG: { v: 43, t: 30 } } })?.source).toBe('source');
  });
});

describe('Sauvegarde', () => {
  it('complète une sauvegarde partielle', () => {
    const e = migrer({ cleTwelveData: 'x', paliers: { fermeture: 0.4 } });
    expect(e.cleTwelveData).toBe('x');
    expect(e.paliers).toEqual({ premierAppel: 0.8, deuxiemeAppel: 0.6, fermeture: 0.4 });
    expect(e.position).toBeNull();
  });
});

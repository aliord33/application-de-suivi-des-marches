import { describe, expect, it } from 'vitest';
import { ajouterPoint, dernieres24h, tracer, variationDepuisHier, DUREE_HISTORIQUE } from '../src/historique';
import { lireGroupe, lireQuote } from '../src/twelveData';

const H = 3600_000;
const t0 = new Date(2026, 11, 13, 10, 0).getTime();

describe('Historique', () => {
  it('ajoute dans l’ordre, remplace un doublon, oublie au-delà de 7 jours', () => {
    let h = ajouterPoint(undefined, { t: t0, v: 1 });
    h = ajouterPoint(h, { t: t0, v: 2 });
    h = ajouterPoint(h, { t: t0 - H, v: 9 }); // plus ancien : ignoré
    h = ajouterPoint(h, { t: t0 + 2 * H, v: 3 });
    expect(h).toEqual([{ t: t0, v: 2 }, { t: t0 + 2 * H, v: 3 }]);
    h = ajouterPoint(h, { t: t0 + DUREE_HISTORIQUE + 3 * H, v: 4 });
    expect(h.map((p) => p.v)).toEqual([4]);
  });
  it('dernières 24 h', () => {
    const h = [{ t: t0 - 30 * H, v: 1 }, { t: t0 - 2 * H, v: 2 }, { t: t0, v: 3 }];
    expect(dernieres24h(h, t0).map((p) => p.v)).toEqual([2, 3]);
  });
  it('variation depuis hier (argent spot)', () => {
    const hier = new Date(2026, 11, 12, 22, 0).getTime();
    const h = [{ t: hier - 4 * H, v: 40 }, { t: hier, v: 42 }, { t: t0 - H, v: 43 }];
    const r = variationDepuisHier(h, { t: t0, v: 43.05 })!;
    expect(r.veille).toBe(42);
    expect(r.pct).toBeCloseTo(2.5, 10);
    expect(variationDepuisHier([{ t: t0 - H, v: 43 }], { t: t0, v: 44 })).toBeNull();
  });
});

describe('Tracé', () => {
  it('rien sous 2 points ; sinon chemin dans le cadre', () => {
    expect(tracer([{ t: 0, v: 1 }], 60, 24)).toBeNull();
    const r = tracer([{ t: 0, v: 10 }, { t: 1, v: 12 }, { t: 2, v: 11 }], 60, 24, 9)!;
    expect(r.ligne.startsWith('M0.0,')).toBe(true);
    expect(r.ligne).toContain('L60.0,');
    expect(r.yReference).toBeCloseTo(22, 5); // référence au plus bas de l'échelle
    expect(r.aire.endsWith('Z')).toBe(true);
  });
});

describe('Twelve Data /quote', () => {
  const sol = { symbol: 'SOL/EUR', close: '53.79', previous_close: '52.98', percent_change: '1.52888' };
  it('un symbole', () => expect(lireQuote(sol)).toEqual({ ok: true, prix: 53.79, pct: 1.52888, veille: 52.98 }));
  it('groupe avec une erreur par symbole', () => {
    const r = lireGroupe({ 'SOL/EUR': sol, NVO: { code: 404, message: 'not found', status: 'error' } }, ['SOL/EUR', 'NVO']);
    expect(r['SOL/EUR'].ok).toBe(true);
    expect(r.NVO).toEqual({ ok: false, raison: 'symbole' });
  });
  it('un seul symbole : objet direct', () => expect(lireGroupe(sol, ['SOL/EUR'])['SOL/EUR'].ok).toBe(true));
  it('quota atteint pour tout le groupe', () => {
    const r = lireGroupe({ code: 429, message: 'You have run out of API credits', status: 'error' }, ['A', 'B']);
    expect(r.A).toEqual({ ok: false, raison: 'quota' });
    expect(r.B).toEqual({ ok: false, raison: 'quota' });
  });
});

import { describe, expect, it } from 'vitest';
import { ajouterNote, modifierNote, supprimerNote, texteValide, trierNotes } from '../src/notes';
import { statsPeriode } from '../src/historique';

describe('notes', () => {
  it('refuse une note vide et nettoie les espaces', () => {
    expect(ajouterNote([], 'note', '   ', 1)).toEqual([]);
    expect(texteValide('  stop sous 38 \n')).toBe('stop sous 38');
  });
  it('ajoute, modifie, supprime', () => {
    let l = ajouterNote(undefined, 'these', 'Demande solaire', 1000);
    l = ajouterNote(l, 'invalidation', 'Clôture sous 38 $', 2000);
    expect(l).toHaveLength(2);
    const id = l[0].id;
    l = modifierNote(l, id, 'these', 'Demande solaire + déficit', 3000);
    expect(l[0]).toMatchObject({ texte: 'Demande solaire + déficit', creee: 1000, modifiee: 3000 });
    expect(modifierNote(l, id, 'these', '  ', 4000)[0].texte).toBe('Demande solaire + déficit');
    l = supprimerNote(l, id);
    expect(l.map((n) => n.genre)).toEqual(['invalidation']);
  });
  it('trie thèse, invalidation, puis notes récentes d\'abord', () => {
    let l = ajouterNote([], 'note', 'a', 1);
    l = ajouterNote(l, 'note', 'b', 5);
    l = ajouterNote(l, 'invalidation', 'c', 2);
    l = ajouterNote(l, 'these', 'd', 3);
    expect(trierNotes(l).map((n) => n.texte)).toEqual(['d', 'c', 'b', 'a']);
  });
});

describe('statsPeriode', () => {
  const h = 3600_000, now = 10 * 24 * h;
  const pts = [{ t: now - 3 * 24 * h, v: 40 }, { t: now - 20 * h, v: 42 }, { t: now - 2 * h, v: 44 }, { t: now, v: 41 }];
  it('1J : points des dernières 24 h', () => {
    const s = statsPeriode(pts, '1J', now);
    expect(s.points).toHaveLength(3);
    expect(s).toMatchObject({ haut: 44, bas: 41 });
    expect(s.variation).toBeCloseTo(-2.381, 3);
  });
  it('1S : toute la semaine', () => {
    expect(statsPeriode(pts, '1S', now).variation).toBeCloseTo(2.5, 6);
  });
  it('vide ou un seul point', () => {
    expect(statsPeriode([], '1J', now).haut).toBeNull();
    expect(statsPeriode([{ t: now, v: 5 }], '1J', now).variation).toBeNull();
  });
});

describe('espacer les étiquettes', () => {
  it('garde au moins 12 px entre deux étiquettes et reste dans le cadre', async () => {
    const { espacer } = await import('../src/historique');
    const r = espacer([{ y: 5 }, { y: 6 }, { y: 7 }, { y: 168 }, { y: 169 }], 170);
    const ys = r.map((e) => e.yEtiquette);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12);
    expect(Math.max(...ys)).toBeLessThanOrEqual(163);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(8);
  });
});

import { describe, expect, it } from 'vitest';
import { creerAlerte, erreurAlerte, reactiver, supprimerAlerte, verifierAlertes } from '../src/alertes';

describe('alertes de prix', () => {
  it('refuse un seuil vide, négatif ou déjà atteint', () => {
    expect(erreurAlerte('haut', null, 43)).toMatch(/positif/);
    expect(erreurAlerte('haut', -1, 43)).toMatch(/positif/);
    expect(erreurAlerte('haut', 42, 43)).toMatch(/au-dessus/);
    expect(erreurAlerte('bas', 44, 43)).toMatch(/en dessous/);
    expect(erreurAlerte('haut', 45, 43)).toBeNull();
    expect(erreurAlerte('bas', 40, null)).toBeNull();
  });
  it('se déclenche une seule fois, seulement pour son actif', () => {
    let l = creerAlerte([], 'XAG', 'haut', 45, 1);
    l = creerAlerte(l, 'XAG', 'bas', 40, 2);
    l = creerAlerte(l, 'BTC', 'haut', 45, 3);
    let r = verifierAlertes(l, 'XAG', 44.99, 10);
    expect(r.declenchees).toHaveLength(0);
    r = verifierAlertes(r.liste, 'XAG', 45, 20);
    expect(r.declenchees.map((a) => a.sens)).toEqual(['haut']);
    expect(r.declenchees[0].declenchee).toEqual({ t: 20, prix: 45 });
    expect(r.liste.find((a) => a.actif === 'BTC')!.active).toBe(true);
    r = verifierAlertes(r.liste, 'XAG', 46, 30);
    expect(r.declenchees).toHaveLength(0);
    r = verifierAlertes(r.liste, 'XAG', 39.5, 40);
    expect(r.declenchees.map((a) => a.sens)).toEqual(['bas']);
  });
  it('réactiver puis supprimer', () => {
    let l = creerAlerte([], 'XAG', 'haut', 45, 1);
    l = verifierAlertes(l, 'XAG', 46, 2).liste;
    expect(l[0].active).toBe(false);
    l = reactiver(l, l[0].id);
    expect(verifierAlertes(l, 'XAG', 47, 3).declenchees).toHaveLength(1);
    expect(supprimerAlerte(l, l[0].id)).toEqual([]);
  });
});

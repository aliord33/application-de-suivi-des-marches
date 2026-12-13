import { describe, expect, it } from 'vitest';
import { lireDate, lireHeure, lireNombre } from '../src/core/saisie';

describe('Saisie', () => {
  it('nombres français', () => {
    expect(lireNombre('42,655')).toBe(42.655);
    expect(lireNombre(' 1 234,5 ')).toBe(1234.5);
    expect(lireNombre('42.6')).toBe(42.6);
    expect(lireNombre('abc')).toBeNull();
    expect(lireNombre('')).toBeNull();
  });
  it('dates', () => {
    expect(lireDate('17/12/2026', 2026)).toEqual({ annee: 2026, mois: 12, jour: 17 });
    expect(lireDate('3/1', 2027)).toEqual({ annee: 2027, mois: 1, jour: 3 });
    expect(lireDate('17/12/27', 2026)).toEqual({ annee: 2027, mois: 12, jour: 17 });
    expect(lireDate('31/02/2027', 2027)).toBeNull();
    expect(lireDate('demain', 2027)).toBeNull();
  });
  it('heures', () => {
    expect(lireHeure('14:15')).toEqual({ heure: 14, minute: 15 });
    expect(lireHeure('14h15')).toEqual({ heure: 14, minute: 15 });
    expect(lireHeure('9h')).toEqual({ heure: 9, minute: 0 });
    expect(lireHeure('24:00')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { CALENDRIER } from '../src/calendrier';
import { instantEvenement } from '../src/core/agenda';
import { heureParis, dateCourteParis } from '../src/core/temps';
import { lireDateHeure, MAX_RAPPELS, rappelSuivant, rappelsAVenir } from '../src/rappels';

const trouve = (id: string) => CALENDRIER.find((e) => e.id === id)!;
const paris = (id: string) => `${dateCourteParis(instantEvenement(trouve(id)))} ${heureParis(instantEvenement(trouve(id)))}`;

describe('calendrier officiel en heure de Paris', () => {
  it('Fed : 20h00 en temps normal, 19h00 pendant le décalage de mars (US déjà à l’heure d’été)', () => {
    expect(paris('fed-2027-1')).toBe('mer. 27 janv. 20h00');
    expect(paris('fed-2027-3')).toBe('mer. 17 mars 19h00');
    expect(paris('fed-2027-4')).toBe('mer. 28 avr. 20h00');
    expect(paris('fed-2027-10')).toBe('mer. 27 oct. 20h00');
    expect(paris('fed-2027-11')).toBe('mer. 17 nov. 20h00');
  });
  it('BCE 14h15, BoE 13h00, emploi US 14h30', () => {
    expect(paris('bce-2027-3')).toBe('jeu. 18 mars 14h15');
    expect(paris('bce-2027-12')).toBe('jeu. 16 déc. 14h15');
    expect(paris('boe-2027-6')).toBe('jeu. 17 juin 13h00');
    expect(paris('boe-2026-12')).toBe('jeu. 17 déc. 13h00');
    expect(paris('emploi-2027-1')).toBe('ven. 8 janv. 14h30');
  });
  it('12 rapports emploi et 12 CPI en 2027, 14h30 à Paris', () => {
    for (const c of ['emploi_us', 'inflation_us']) expect(CALENDRIER.filter((e) => e.categorie === c)).toHaveLength(12);
    expect(paris('emploi-2027-4')).toBe('ven. 2 avr. 14h30');
    expect(paris('cpi-2027-3')).toBe('mer. 10 mars 14h30'); // heure d'été US le 14 mars seulement
    expect(paris('cpi-2027-12')).toBe('ven. 10 déc. 14h30');
  });
  it('8 décisions Fed, BCE, BoE et BoJ en 2027, identifiants uniques', () => {
    for (const c of ['fed', 'bce', 'boe', 'boj']) expect(CALENDRIER.filter((e) => e.categorie === c && e.local.annee === 2027)).toHaveLength(8);
    expect(new Set(CALENDRIER.map((e) => e.id)).size).toBe(CALENDRIER.length);
  });
});

describe('rappels', () => {
  const maintenant = Date.UTC(2026, 11, 13, 12);
  it('30 min avant par défaut, aucun pour la BoJ ni le G20, choix de l’utilisateur prioritaire', () => {
    const r = rappelsAVenir(CALENDRIER, { 'bce-2026-12': 60, 'boe-2026-12': null }, maintenant);
    expect(r.find((x) => x.id === 'agenda-boj-2026-12')).toBeUndefined();
    expect(r.find((x) => x.id === 'agenda-g20-2026')).toBeUndefined();
    expect(r.find((x) => x.id === 'agenda-boe-2026-12')).toBeUndefined();
    const bce = r.find((x) => x.id === 'agenda-bce-2026-12')!;
    expect(heureParis(bce.quand)).toBe('13h15');
    expect(bce.corps).toBe('À 14h15 (heure de Paris), dans 60 min.');
    expect(r.length).toBeLessThanOrEqual(MAX_RAPPELS);
    expect(r.every((x, i) => i === 0 || x.quand >= r[i - 1].quand)).toBe(true);
  });
  it('ignore les rappels passés', () => {
    expect(rappelsAVenir(CALENDRIER, {}, Date.UTC(2028, 0, 1))).toEqual([]);
  });
  it('cycle des choix', () => {
    expect([15, 30, 60, null].map(rappelSuivant)).toEqual([30, 60, null, 15]);
  });
});

describe('saisie d’un rendez-vous', () => {
  const maintenant = Date.UTC(2026, 11, 13, 12);
  it('lit date et heure de Paris', () => {
    expect(lireDateHeure('5/02/2027', '14h30', maintenant)).toEqual({ ok: true, local: { annee: 2027, mois: 2, jour: 5, heure: 14, minute: 30 }, journee: false });
    expect(lireDateHeure('05.02.2027', '', maintenant)).toMatchObject({ ok: true, journee: true });
  });
  it('refuse les erreurs', () => {
    expect(lireDateHeure('31/02/2027', '', maintenant)).toMatchObject({ ok: false, erreur: 'Cette date n’existe pas.' });
    expect(lireDateHeure('2027-02-05', '', maintenant)).toMatchObject({ ok: false });
    expect(lireDateHeure('05/02/2027', '25:00', maintenant)).toMatchObject({ ok: false, erreur: 'Heure au format HH:MM.' });
    expect(lireDateHeure('01/12/2026', '10:00', maintenant)).toMatchObject({ ok: false, erreur: 'Ce moment est déjà passé.' });
  });
});

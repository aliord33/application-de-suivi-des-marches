import { describe, expect, it } from 'vitest';
import { evenementsDuJour, FERIES_NYSE } from '../src/evenementsJour';
import { heureParis } from '../src/core/temps';

const t = (iso: string) => new Date(iso).getTime();
const resume = (iso: string) => evenementsDuJour(t(iso)).evenements.map((e) => [heureParis(e.instant), e.heureLocale, e.etiquette ?? e.titre]);

describe('événements de marché du jour', () => {
  it('jour de BCE en hiver (17/12/2026) : décision 14h15, Lagarde 14h45, NYSE 14h00 et 15h30', () => {
    expect(resume('2026-12-17T08:00:00+01:00')).toEqual([
      ['14h00', '08h00 New York', 'pré-ouverture'],
      ['14h15', '14h15 Francfort', 'Décision de taux de la BCE'],
      ['14h45', '14h45 Francfort', 'Conférence de presse de Christine Lagarde'],
      ['15h30', '09h30 New York', 'Ouverture de la Bourse de New York'],
    ]);
  });
  it('en été aussi : 14h00 et 15h30, les deux places ayant changé d’heure', () => {
    expect(resume('2027-07-14T10:00:00+02:00')).toEqual([
      ['14h00', '08h00 New York', 'pré-ouverture'],
      ['15h30', '09h30 New York', 'Ouverture de la Bourse de New York'],
    ]);
  });
  it('semaines décalées : 13h00 et 14h30 (mars et fin octobre)', () => {
    for (const iso of ['2027-03-15T10:00:00+01:00', '2027-03-25T10:00:00+01:00', '2027-11-01T10:00:00+01:00']) {
      expect(resume(iso).map((x) => x[0])).toEqual(['13h00', '14h30']);
    }
    expect(resume('2027-03-29T10:00:00+02:00').map((x) => x[0])).toEqual(['14h00', '15h30']); // Paris passé à l'heure d'été le 28/03
    expect(resume('2027-11-08T10:00:00+01:00').map((x) => x[0])).toEqual(['14h00', '15h30']); // New York revenu à l'heure d'hiver le 07/11
  });
  it('week-end et fériés : pas d’événement New York, information affichée', () => {
    const sam = evenementsDuJour(t('2026-12-19T10:00:00+01:00'));
    expect(sam.evenements).toEqual([]);
    expect(sam.infos).toContain('Bourse de New York fermée (week-end).');
    const noel = evenementsDuJour(t('2026-12-25T10:00:00+01:00'));
    expect(noel.evenements).toEqual([]);
    expect(noel.infos).toContain('Bourse de New York fermée : Noël.');
    expect(evenementsDuJour(t('2027-03-26T10:00:00+01:00')).infos).toContain('Bourse de New York fermée : Vendredi saint.');
    expect(Object.keys(FERIES_NYSE).filter((d) => d.startsWith('2027'))).toHaveLength(10);
  });
  it('clôture anticipée signalée, sans décaler l’ouverture', () => {
    const e = evenementsDuJour(t('2027-11-26T10:00:00+01:00')).evenements.find((x) => x.id.startsWith('nyse-ouverture'))!;
    expect(heureParis(e.instant)).toBe('15h30');
    expect(e.note).toBe('Clôture anticipée à 19h00 (13h00 New York).');
  });
  it('jour sans BCE : prochaine décision indiquée', () => {
    expect(evenementsDuJour(t('2026-12-18T10:00:00+01:00')).infos[0]).toBe('Pas de décision BCE aujourd’hui. Prochaine : jeu. 4 févr. à 14h15.');
  });
  it('même résultat à chaque appel dans la journée (pas de doublon), change à minuit', () => {
    const a = evenementsDuJour(t('2026-12-17T00:01:00+01:00'));
    const b = evenementsDuJour(t('2026-12-17T23:59:00+01:00'));
    expect(b.evenements.map((e) => e.id)).toEqual(a.evenements.map((e) => e.id));
    expect(new Set(a.evenements.map((e) => e.id)).size).toBe(a.evenements.length);
    expect(evenementsDuJour(t('2026-12-18T00:01:00+01:00')).jour).toBe('2026-12-18');
  });
});

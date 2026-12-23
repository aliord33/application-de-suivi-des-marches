import { describe, expect, it, vi } from 'vitest';
vi.mock('expo-notifications', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
import { dansSilence, rappelsAVenir } from '../src/store/rappels';
import { ETAT_INITIAL } from '../src/store/etat';
import { versUtc } from '../src/core/temps';

const p = (j: number, h: number, m: number) => versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: j, heure: h, minute: m });

describe('Ne pas déranger 23h30 – 7h00 (heure de Paris)', () => {
  it('plage qui passe minuit', () => {
    expect(dansSilence(p(13, 23, 29), '23:30', '07:00')).toBe(false);
    expect(dansSilence(p(13, 23, 30), '23:30', '07:00')).toBe(true);
    expect(dansSilence(p(14, 3, 30), '23:30', '07:00')).toBe(true);
    expect(dansSilence(p(14, 7, 0), '23:30', '07:00')).toBe(false);
  });
});

describe('Rappels programmés', () => {
  it('annonces 30 min avant, heure de Paris, sans les événements sur la journée', () => {
    const r = rappelsAVenir(ETAT_INITIAL, p(13, 12, 0));
    expect(r.map((x) => x.id)).toEqual(['annonce-boe-2026-12', 'annonce-bce-2026-12', 'annonce-boj-2026-12']);
    expect(r[0].quand).toBe(p(17, 12, 30)); // BoE 13h00 Paris − 30 min
    expect(r[1].corps).toContain('14h15');
    expect(r[2].corps.startsWith('Vers ')).toBe(true);
  });
  it('rappel de tâche, ignore les tâches faites et passées', () => {
    const etat = {
      ...ETAT_INITIAL,
      evenements: [],
      taches: [
        { id: 'a', titre: 'Vérifier le stop', echeance: p(14, 9, 0), rappelMinutes: 15, faite: false, creeLe: 0 },
        { id: 'b', titre: 'Faite', echeance: p(14, 9, 0), rappelMinutes: 15, faite: true, creeLe: 0 },
        { id: 'c', titre: 'Passée', echeance: p(12, 9, 0), rappelMinutes: 15, faite: false, creeLe: 0 },
      ],
    };
    const r = rappelsAVenir(etat, p(13, 12, 0));
    expect(r).toHaveLength(1);
    expect(r[0].quand).toBe(p(14, 8, 45));
  });
});

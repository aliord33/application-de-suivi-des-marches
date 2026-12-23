import { describe, expect, it } from 'vitest';
import { ETAT_INITIAL, migrer, reducteur } from '../src/store/etat';
import { tachesDuJour, trierTaches, type Tache } from '../src/core/taches';
import { prochainEvenement } from '../src/core/agenda';
import { EVENEMENTS_DEPART } from '../src/data/depart';
import { versUtc } from '../src/core/temps';

const t = (id: string, echeance: number | null, faite = false): Tache => ({ id, titre: id, echeance, rappelMinutes: null, faite, creeLe: 0 });

describe('Stockage', () => {
  it('ajoute, coche et supprime une tâche', () => {
    let e = reducteur(ETAT_INITIAL, { type: 'tache/ajouter', tache: t('a', null) });
    e = reducteur(e, { type: 'tache/basculer', id: 'a' });
    expect(e.taches[0].faite).toBe(true);
    e = reducteur(e, { type: 'tache/supprimer', id: 'a' });
    expect(e.taches).toEqual([]);
  });
  it('migre une sauvegarde incomplète sans perdre les réglages par défaut', () => {
    const e = migrer({ taches: [t('x', null)], reglages: { plafondRisqueParTrade: 40 } });
    expect(e.taches).toHaveLength(1);
    expect(e.reglages.plafondRisqueParTrade).toBe(40);
    expect(e.reglages.silenceDebut).toBe('23:30');
    expect(migrer(null)).toBe(ETAT_INITIAL);
  });
});

describe('Tâches du jour', () => {
  const maintenant = versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 13, heure: 10, minute: 0 });
  it('garde aujourd’hui et les retards, ignore demain, les faites et sans échéance', () => {
    const liste = [
      t('demain', maintenant + 20 * 3_600_000),
      t('ce-soir', versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 13, heure: 23, minute: 30 })),
      t('retard', maintenant - 2 * 86_400_000),
      t('faite', maintenant, true),
      t('libre', null),
    ];
    expect(tachesDuJour(liste, maintenant).map((x) => x.id)).toEqual(['retard', 'ce-soir']);
    expect(trierTaches(liste).map((x) => x.id)).toEqual(['retard', 'faite', 'ce-soir', 'demain', 'libre'].filter((x) => x !== 'faite').concat('faite'));
  });
});

describe('Prochaine annonce', () => {
  it('le G20 reste « en cours » le 15 décembre, puis la BoE', () => {
    const le15 = versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 15, heure: 18, minute: 0 });
    expect(prochainEvenement(EVENEMENTS_DEPART, le15)?.id).toBe('g20-2026');
    const le16 = versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 16, heure: 1, minute: 0 });
    expect(prochainEvenement(EVENEMENTS_DEPART, le16)?.id).toBe('boe-2026-12');
  });
});

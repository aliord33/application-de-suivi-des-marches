import { describe, expect, it } from 'vitest';
import { ouvertures, rappelsSessions, sessionDe } from '../src/sessions';
import { fusionnerRappels, MAX_RAPPELS } from '../src/rappels';
import { dateCourteParis, heureParis } from '../src/core/temps';

const t = (iso: string) => new Date(iso).getTime();

describe('titres « Ouverture … »', () => {
  it('reconnaît les places, y compris les fautes de frappe', () => {
    expect(sessionDe('Ouverture Wall Street')).toBe('wallstreet');
    expect(sessionDe('Ouverture wall steer')).toBe('wallstreet');
    expect(sessionDe('Ouverture de Wall St.')).toBe('wallstreet');
    expect(sessionDe('Ouverture Tokyo')).toBe('asie');
    expect(sessionDe('Ouverture Asie')).toBe('asie');
    expect(sessionDe('Ouverture Londres')).toBe('londres');
    expect(sessionDe('Ouverture Paris')).toBe('paris');
    expect(sessionDe('Ouverture forex New York')).toBe('ny');
    expect(sessionDe('Ouverture du magasin')).toBeNull();
    expect(sessionDe('Réunion Wall Street')).toBeNull();
  });
});

describe('ouvertures calculées', () => {
  it('heures de Paris en hiver', () => {
    const o = ouvertures(['asie', 'londres', 'paris', 'wallstreet'], t('2026-12-13T22:00:00+01:00'), 1);
    expect(o.map((x) => `${x.session.id} ${dateCourteParis(x.instant)} ${heureParis(x.instant)}`)).toEqual([
      'asie lun. 14 déc. 01h00', 'londres lun. 14 déc. 09h00', 'paris lun. 14 déc. 09h00', 'wallstreet lun. 14 déc. 15h30',
    ]);
  });
  it('semaine de décalage de mars : Wall Street à 14h30, Paris inchangé', () => {
    const o = ouvertures(['wallstreet', 'paris'], t('2027-03-16T06:00:00+01:00'), 1);
    expect(o.map((x) => `${x.session.id} ${heureParis(x.instant)}`)).toEqual(['paris 09h00', 'wallstreet 14h30']);
  });
  it('pas d’ouverture le week-end', () => {
    const o = ouvertures(['wallstreet'], t('2026-12-18T23:00:00+01:00'), 2);
    expect(o).toEqual([]);
  });
});

describe('rappels des ouvertures', () => {
  it('seulement les places suivies avec un rappel, sur 7 jours', () => {
    const r = rappelsSessions({ wallstreet: { active: true, rappel: 15 }, asie: { active: true, rappel: null }, paris: { active: false, rappel: 15 } }, t('2026-12-13T22:00:00+01:00'));
    expect(r).toHaveLength(5);
    expect(heureParis(r[0].quand)).toBe('15h15');
    expect(r[0].corps).toBe('À 15h30 (heure de Paris), dans 15 min.');
  });
  it('garde de la place pour les annonces', () => {
    const mk = (n: number, p: string) => Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, quand: i, titre: '', corps: '' }));
    const f = fusionnerRappels(mk(70, 'a'), mk(30, 's'));
    expect(f).toHaveLength(MAX_RAPPELS);
    expect(f.filter((x) => x.id.startsWith('a'))).toHaveLength(40);
    expect(fusionnerRappels(mk(70, 'a'), [])).toHaveLength(MAX_RAPPELS);
  });
});

describe('import des « Ouverture … »', async () => {
  const { candidatsSessions } = await import('../src/importAgenda');
  it('regroupe par place et signale un écart d’heure', () => {
    const maintenant = t('2027-03-12T22:00:00+01:00');
    const ext = [
      { id: '1', titre: 'Ouverture Wall Street', debut: t('2027-03-15T15:30:00+01:00'), journee: false }, // faux : 14h30 cette semaine
      { id: '2', titre: 'Ouverture wall steer', debut: t('2027-03-16T15:30:00+01:00'), journee: false },
      { id: '3', titre: 'Ouverture Tokyo', debut: t('2027-03-15T01:00:00+01:00'), journee: false },
      { id: '4', titre: 'Ouverture Asie', debut: t('2027-03-16T01:00:00+01:00'), journee: false },
      { id: '5', titre: 'Dentiste', debut: t('2027-03-16T10:00:00+01:00'), journee: false },
    ];
    expect(candidatsSessions(ext, { asie: { active: true, rappel: null } }, maintenant)).toEqual([
      { id: 'asie', nom: 'Tokyo (Asie)', nombre: 2, heureCalendrier: '01h00', heureApp: '01h00', deja: true },
      { id: 'wallstreet', nom: 'Wall Street', nombre: 2, heureCalendrier: '15h30', heureApp: '14h30', deja: false },
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import { candidatsImport, categorieDe, versEvenement } from '../src/importAgenda';
import { CALENDRIER } from '../src/calendrier';
import { heureParis, dateCourteParis } from '../src/core/temps';
import { instantEvenement } from '../src/core/agenda';

const t = (iso: string) => new Date(iso).getTime();
const maintenant = t('2026-12-13T22:00:00+01:00');

describe('import depuis le Calendrier', () => {
  it('reconnaît emploi et inflation US, ignore le reste', () => {
    expect(categorieDe('Emploi US (NFP)')).toBe('emploi_us');
    expect(categorieDe('Employment Situation')).toBe('emploi_us');
    expect(categorieDe('Nonfarm payrolls')).toBe('emploi_us');
    expect(categorieDe('CPI US')).toBe('inflation_us');
    expect(categorieDe('Inflation américaine')).toBe('inflation_us');
    expect(categorieDe('Dentiste')).toBeNull();
    expect(categorieDe('Dîner chez Paul')).toBeNull();
  });
  it('filtre, dédoublonne et repère ce qui est déjà dans l’agenda', () => {
    const c = candidatsImport([
      { id: '1', titre: 'Dentiste', debut: t('2027-02-03T10:00:00+01:00'), journee: false },
      { id: '2', titre: 'Emploi US', debut: t('2027-01-08T14:30:00+01:00'), journee: false }, // déjà dans le calendrier officiel
      { id: '3', titre: 'Emploi US', debut: t('2027-02-05T14:30:00+01:00'), journee: false }, // désormais aussi dans le calendrier officiel
      { id: '4', titre: 'NFP', debut: t('2027-02-05T14:30:00+01:00'), journee: false }, // doublon
      { id: '5', titre: 'CPI', debut: t('2027-03-11T13:30:00+01:00'), journee: false },
      { id: '6', titre: 'CPI', debut: t('2026-11-10T14:30:00+01:00'), journee: false }, // passé
    ], CALENDRIER, maintenant);
    expect(c.map((x) => [x.ext.id, x.categorie, x.deja])).toEqual([['2', 'emploi_us', true], ['3', 'emploi_us', true], ['5', 'inflation_us', false]]);
  });
  it('convertit en heure de Paris, rappel 30 min', () => {
    const e = versEvenement({ ext: { id: 'x', titre: '  CPI mars ', debut: t('2027-03-11T12:30:00Z'), journee: false }, categorie: 'inflation_us', deja: false });
    expect(`${dateCourteParis(instantEvenement(e))} ${heureParis(instantEvenement(e))}`).toBe('jeu. 11 mars 13h30');
    expect(e).toMatchObject({ titre: 'CPI mars', rappelMinutes: 30, journeeEntiere: false, id: 'perso-ical-inflation_us-2027-03-11' });
    const j = versEvenement({ ext: { id: 'y', titre: 'Emploi', debut: t('2027-04-01T22:00:00Z'), journee: true }, categorie: 'emploi_us', deja: false });
    expect(j).toMatchObject({ journeeEntiere: true, rappelMinutes: null, local: { jour: 2, mois: 4 } });
  });
});

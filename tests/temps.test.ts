import { describe, expect, it } from 'vitest';
import { decalage, heureMurale, heureParis, versUtc, compteARebours, type Zone, debutJourParis } from '../src/core/temps';
import { instantEvenement, prochainesSessions, type Evenement } from '../src/core/agenda';

const ZONES: Zone[] = ['Europe/Paris', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];

/** Référence : base de fuseaux de Node (ICU), indisponible de façon fiable sur le téléphone. */
const fmts = new Map<Zone, Intl.DateTimeFormat>();
function decalageIcu(zone: Zone, utc: number): number {
  let f = fmts.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    });
    fmts.set(zone, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(utc)).map((x) => [x.type, Number(x.value)]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(utc / 60000) * 60000) / 60000;
}

describe('Règles d’heure d’été', () => {
  it('identiques à la base ICU, toutes les 15 min d’octobre 2026 à fin 2028', () => {
    const debut = Date.UTC(2026, 9, 1);
    const fin = Date.UTC(2029, 0, 1);
    for (const zone of ZONES) {
      for (let t = debut; t < fin; t += 15 * 60_000) {
        if (decalage(zone, t) !== decalageIcu(zone, t)) {
          throw new Error(`${zone} ${new Date(t).toISOString()}: ${decalage(zone, t)} ≠ ${decalageIcu(zone, t)}`);
        }
      }
    }
  }, 60_000);

  it('aller-retour heure murale ↔ UTC', () => {
    const h = { annee: 2027, mois: 3, jour: 17, heure: 14, minute: 0 };
    for (const zone of ZONES) {
      const u = versUtc(zone, h);
      const m = heureMurale(zone, u);
      expect([m.annee, m.mois, m.jour, m.heure, m.minute]).toEqual([2027, 3, 17, 14, 0]);
    }
  });
});

const fed = (annee: number, mois: number, jour: number): Evenement => ({
  id: 'x', titre: 'Fed', categorie: 'fed', zone: 'America/New_York', local: { annee, mois, jour, heure: 14, minute: 0 }, rappelMinutes: 30,
});

describe('Heures de Paris des annonces (critère d’acceptation 3)', () => {
  it('Fed 14h00 New York = 20h00 Paris en temps normal', () => {
    expect(heureParis(instantEvenement(fed(2026, 12, 9)))).toBe('20h00');
    expect(heureParis(instantEvenement(fed(2027, 6, 16)))).toBe('20h00');
  });
  it('Fed = 19h00 Paris pendant les semaines de décalage', () => {
    // 2027 : heure d'été US le 14 mars, UE le 28 mars ; fin UE le 31 octobre, fin US le 7 novembre.
    expect(heureParis(instantEvenement(fed(2027, 3, 17)))).toBe('19h00');
    expect(heureParis(instantEvenement(fed(2027, 11, 3)))).toBe('19h00');
    expect(heureParis(instantEvenement(fed(2027, 3, 29)))).toBe('20h00');
    expect(heureParis(instantEvenement(fed(2027, 11, 8)))).toBe('20h00');
  });
  it('emploi US 8h30 New York = 14h30 ou 13h30 Paris', () => {
    const e = (m: number, j: number): Evenement => ({ ...fed(2027, m, j), categorie: 'emploi_us', local: { annee: 2027, mois: m, jour: j, heure: 8, minute: 30 } });
    expect(heureParis(instantEvenement(e(1, 8)))).toBe('14h30');
    expect(heureParis(instantEvenement(e(3, 19)))).toBe('13h30');
  });
  it('BCE 14h15 Paris, BoE 12h00 Londres = 13h00 Paris', () => {
    const bce: Evenement = { ...fed(2026, 12, 17), categorie: 'bce', zone: 'Europe/Paris', local: { annee: 2026, mois: 12, jour: 17, heure: 14, minute: 15 } };
    const boe: Evenement = { ...fed(2026, 12, 17), categorie: 'boe', zone: 'Europe/London', local: { annee: 2026, mois: 12, jour: 17, heure: 12, minute: 0 } };
    expect(heureParis(instantEvenement(bce))).toBe('14h15');
    expect(heureParis(instantEvenement(boe))).toBe('13h00');
  });
});

describe('Sessions de marché', () => {
  it('heures de Paris en hiver : 01h00, 09h00, 14h00, 15h30', () => {
    const lundi = versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 14, heure: 0, minute: 30 });
    const s = prochainesSessions(lundi);
    expect(s.map((x) => [x.session.id, heureParis(x.instant)])).toEqual([
      ['asie', '01h00'], ['londres', '09h00'], ['ny', '14h00'], ['wallstreet', '15h30'],
    ]);
  });
  it('Wall Street ouvre à 14h30 Paris pendant le décalage de mars', () => {
    const t = versUtc('Europe/Paris', { annee: 2027, mois: 3, jour: 16, heure: 10, minute: 0 });
    const ws = prochainesSessions(t).find((x) => x.session.id === 'wallstreet')!;
    expect(heureParis(ws.instant)).toBe('14h30');
  });
  it('saute le week-end', () => {
    const samedi = versUtc('Europe/Paris', { annee: 2026, mois: 12, jour: 12, heure: 12, minute: 0 });
    const s = prochainesSessions(samedi);
    // Prochaine : Asie lundi 14 décembre 01h00 Paris (= lundi 9h00 Tokyo)
    expect(s[0].session.id).toBe('asie');
    expect(heureMurale('Europe/Paris', s[0].instant).jour).toBe(14);
  });
});

describe('Compte à rebours', () => {
  const t0 = Date.UTC(2026, 11, 13, 12, 0);
  it('formats', () => {
    expect(compteARebours(t0 + 30_000, t0)).toBe('maintenant');
    expect(compteARebours(t0 + 12 * 60_000, t0)).toBe('dans 12 min');
    expect(compteARebours(t0 + (3 * 60 + 5) * 60_000, t0)).toBe('dans 3 h 05 min');
    expect(compteARebours(t0 + (52 * 60) * 60_000, t0)).toBe('dans 2 j 4 h');
    expect(compteARebours(t0 - 3 * 3_600_000, t0)).toBe('il y a 3 h 00 min');
  });
  it('début de journée à Paris', () => {
    expect(new Date(debutJourParis(t0)).toISOString()).toBe('2026-12-12T23:00:00.000Z');
  });
});

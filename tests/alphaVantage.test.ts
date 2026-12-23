import { describe, expect, it } from 'vitest';
import { compter, lireCotation, lireSpot, restantAujourdhui } from '../src/alphaVantage';

describe('Lecture des réponses Alpha Vantage', () => {
  it('argent (réponse réelle du 13/12)', () => {
    expect(lireSpot({ nominal: 'XAGUSD', timestamp: '2026-12-13 20:56:31', price: '43.823260056' })).toEqual({ ok: true, prix: 43.823260056 });
  });
  it('cotation BYDDY (réponse réelle)', () => {
    const r = lireCotation({ 'Global Quote': { '01. symbol': 'BYDDY', '05. price': '7.1500', '07. latest trading day': '2026-12-11', '10. change percent': '3.4732%' } });
    expect(r).toEqual({ ok: true, prix: 7.15, variationPct: 3.4732, jourCotation: '2026-12-11' });
  });
  it('quota atteint', () => {
    expect(lireCotation({ Information: 'Thank you for using Alpha Vantage! ... rate limit is 25 requests per day.' })).toEqual({ ok: false, raison: 'quota' });
    expect(lireSpot({ Note: 'Please consider spreading out your free API requests more sparingly' })).toEqual({ ok: false, raison: 'quota' });
  });
  it('clé invalide', () => {
    expect(lireCotation({ 'Error Message': 'the parameter apikey is invalid or missing.' })).toEqual({ ok: false, raison: 'cle' });
  });
  it('réponse vide ou inattendue', () => {
    expect(lireCotation({ 'Global Quote': {} })).toEqual({ ok: false, raison: 'format' });
    expect(lireSpot(null)).toEqual({ ok: false, raison: 'format' });
  });
});

describe('Compteur journalier (25 requêtes)', () => {
  const t = new Date(2026, 11, 13, 10, 0).getTime();
  it('décompte et remise à zéro le lendemain', () => {
    let c = null as ReturnType<typeof compter> | null;
    for (let i = 0; i < 24; i++) c = compter(c, t);
    expect(restantAujourdhui(c, t)).toBe(1);
    c = compter(c, t);
    expect(restantAujourdhui(c, t)).toBe(0);
    expect(restantAujourdhui(c, t + 24 * 3600_000)).toBe(25);
  });
});

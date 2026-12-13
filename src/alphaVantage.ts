/**
 * Alpha Vantage : argent (GOLD_SILVER_SPOT), Schneider (SU.PAR) et BYD (BYDDY, certificat américain).
 * Offre gratuite : 25 requêtes par jour et 1 par seconde. La clé est saisie dans l'app.
 */
export const AV_LIMITE_JOUR = 25;
export const AV_ESPACEMENT_MS = 2000; // plus d'une seconde entre deux requêtes

export type CibleAV = { id: string; url: (cle: string) => string; lire: (j: unknown) => LectureAV };
export type LectureAV =
  | { ok: true; prix: number; variationPct?: number; jourCotation?: string }
  | { ok: false; raison: 'quota' | 'cle' | 'format' };

const BASE = 'https://www.alphavantage.co/query';

/** Messages d'erreur d'Alpha Vantage : quota (Note / Information / rate limit) ou clé invalide. */
function erreur(j: any): LectureAV | null {
  const msg = String(j?.Note ?? j?.Information ?? j?.['Error Message'] ?? j?.error?.message ?? '');
  if (!msg) return null;
  if (/apikey|api key/i.test(msg) && /invalid|missing/i.test(msg)) return { ok: false, raison: 'cle' };
  if (/rate limit|requests per day|premium|sparingly|frequency/i.test(msg)) return { ok: false, raison: 'quota' };
  return { ok: false, raison: 'format' };
}

export function lireSpot(j: unknown): LectureAV {
  const e = erreur(j);
  if (e) return e;
  const p = parseFloat((j as any)?.price);
  return Number.isFinite(p) && p > 0 ? { ok: true, prix: p } : { ok: false, raison: 'format' };
}

export function lireCotation(j: unknown): LectureAV {
  const e = erreur(j);
  if (e) return e;
  const q = (j as any)?.['Global Quote'];
  const p = parseFloat(q?.['05. price']);
  if (!Number.isFinite(p) || p <= 0) return { ok: false, raison: 'format' };
  const v = parseFloat(String(q?.['10. change percent'] ?? '').replace('%', ''));
  return { ok: true, prix: p, variationPct: Number.isFinite(v) ? v : undefined, jourCotation: q?.['07. latest trading day'] };
}

export const CIBLES_AV: CibleAV[] = [
  { id: 'XAG', url: (k) => `${BASE}?function=GOLD_SILVER_SPOT&symbol=XAG&apikey=${encodeURIComponent(k)}`, lire: lireSpot },
  { id: 'SU', url: (k) => `${BASE}?function=GLOBAL_QUOTE&symbol=SU.PAR&apikey=${encodeURIComponent(k)}`, lire: lireCotation },
  { id: 'BYD', url: (k) => `${BASE}?function=GLOBAL_QUOTE&symbol=BYDDY&apikey=${encodeURIComponent(k)}`, lire: lireCotation },
];

/** Compteur de requêtes du jour (jour local du téléphone). */
export type CompteurAV = { jour: string; n: number };
export const jourLocal = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function restantAujourdhui(c: CompteurAV | null, maintenant: number): number {
  const n = c && c.jour === jourLocal(maintenant) ? c.n : 0;
  return Math.max(0, AV_LIMITE_JOUR - n);
}

export function compter(c: CompteurAV | null, maintenant: number): CompteurAV {
  const jour = jourLocal(maintenant);
  return { jour, n: (c && c.jour === jour ? c.n : 0) + 1 };
}

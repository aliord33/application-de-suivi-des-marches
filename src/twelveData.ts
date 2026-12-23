/** Lecture des réponses /quote de Twelve Data (1 crédit par symbole, comme /price). */
export type LectureTD = { ok: true; prix: number; pct?: number; veille?: number } | { ok: false; raison: 'quota' | 'cle' | 'symbole' };

export function lireQuote(o: any): LectureTD {
  if (!o || typeof o !== 'object') return { ok: false, raison: 'symbole' };
  if (o.status === 'error' || o.code) {
    if (o.code === 429) return { ok: false, raison: 'quota' };
    if (o.code === 401 || o.code === 403) return { ok: false, raison: 'cle' };
    return { ok: false, raison: 'symbole' };
  }
  const prix = parseFloat(o.close);
  if (!Number.isFinite(prix) || prix <= 0) return { ok: false, raison: 'symbole' };
  const pct = parseFloat(o.percent_change);
  const veille = parseFloat(o.previous_close);
  return { ok: true, prix, pct: Number.isFinite(pct) ? pct : undefined, veille: Number.isFinite(veille) ? veille : undefined };
}

/** Réponse groupée : un objet par symbole ; un seul symbole : l'objet directement ; erreur globale : {code, status}. */
export function lireGroupe(j: any, symboles: string[]): Record<string, LectureTD> {
  const out: Record<string, LectureTD> = {};
  const globale = j && (j.status === 'error' || (j.code && !j[symboles[0]])) ? lireQuote(j) : null;
  for (const s of symboles) out[s] = globale ?? lireQuote(symboles.length === 1 ? j : j?.[s]);
  return out;
}

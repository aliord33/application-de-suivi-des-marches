/**
 * Historique local des prix reçus, pour les mini-courbes.
 * Avec une actualisation toutes les 2 h, il y a au plus une douzaine de points par jour.
 */
export type Point = { t: number; v: number };
export const DUREE_HISTORIQUE = 7 * 24 * 3600_000;
export const MAX_POINTS = 200;

export function ajouterPoint(h: Point[] | undefined, p: Point): Point[] {
  const liste = [...(h ?? [])];
  const dernier = liste[liste.length - 1];
  if (dernier && dernier.t === p.t) liste[liste.length - 1] = p;
  else if (!dernier || p.t > dernier.t) liste.push(p);
  const limite = p.t - DUREE_HISTORIQUE;
  return liste.filter((x) => x.t >= limite).slice(-MAX_POINTS);
}

/** Points des dernières 24 h (la mini-courbe). */
export const dernieres24h = (h: Point[] | undefined, maintenant: number) => (h ?? []).filter((x) => x.t >= maintenant - 24 * 3600_000);

const debutJour = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/**
 * Variation « depuis hier » quand la source n'en donne pas (argent spot) :
 * dernier prix reçu avant minuit (heure du téléphone) comparé au prix actuel.
 */
export function variationDepuisHier(h: Point[] | undefined, actuel: Point): { pct: number; veille: number } | null {
  const minuit = debutJour(actuel.t);
  const avant = (h ?? []).filter((x) => x.t < minuit);
  const veille = avant[avant.length - 1];
  if (!veille) return null;
  return { pct: ((actuel.v - veille.v) / veille.v) * 100, veille: veille.v };
}

/** Coordonnées d'une mini-courbe dans un rectangle l × h, ligne de référence comprise dans l'échelle. */
export function tracer(points: Point[], l: number, h: number, reference?: number, autres: number[] = []) {
  if (points.length < 2) return null;
  const vs = points.map((p) => p.v).concat(reference !== undefined ? [reference] : [], autres);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (max === min) { max += 1; min -= 1; }
  const t0 = points[0].t, t1 = points[points.length - 1].t;
  const x = (t: number) => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * l);
  const y = (v: number) => h - 2 - ((v - min) / (max - min)) * (h - 4);
  const ligne = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  return { ligne, aire: `${ligne} L${l},${h} L0,${h} Z`, yReference: reference !== undefined ? y(reference) : null, y };
}

export type Periode = '1J' | '1S';
export const DUREES: Record<Periode, number> = { '1J': 24 * 3600_000, '1S': 7 * 24 * 3600_000 };

/** Points de la période, plus haut, plus bas et variation entre le premier et le dernier point. */
export function statsPeriode(h: Point[] | undefined, periode: Periode, maintenant: number) {
  const points = (h ?? []).filter((x) => x.t >= maintenant - DUREES[periode]);
  if (!points.length) return { points, haut: null, bas: null, variation: null };
  const vs = points.map((p) => p.v);
  const premier = points[0].v, dernier = points[points.length - 1].v;
  return { points, haut: Math.max(...vs), bas: Math.min(...vs), variation: points.length < 2 ? null : ((dernier - premier) / premier) * 100 };
}

/** Écarte verticalement les étiquettes trop proches (au moins 12 px), sans sortir du cadre. */
export function espacer<T extends { y: number }>(liste: T[], h: number, pas = 12): (T & { yEtiquette: number })[] {
  const haut = 8, bas = h - 7; // place pour la hauteur des lettres et les jambages
  const tri = [...liste].sort((a, b) => a.y - b.y).map((e) => ({ ...e, yEtiquette: Math.min(bas, Math.max(haut, e.y)) }));
  for (let i = 1; i < tri.length; i++) tri[i].yEtiquette = Math.max(tri[i].yEtiquette, tri[i - 1].yEtiquette + pas);
  // Ce qui déborde en bas remonte, en poussant seulement les étiquettes trop proches.
  if (tri.length) tri[tri.length - 1].yEtiquette = Math.min(tri[tri.length - 1].yEtiquette, bas);
  for (let i = tri.length - 2; i >= 0; i--) tri[i].yEtiquette = Math.min(tri[i].yEtiquette, tri[i + 1].yEtiquette - pas);
  return tri;
}

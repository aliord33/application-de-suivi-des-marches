/**
 * Arrondis monétaires. Les calculs internes gardent toute la précision ;
 * on n'arrondit qu'au moment de l'affichage ou de la comparaison au centime.
 * Arrondi « au plus proche, moitié vers le haut » (ce que fait un calcul à la main).
 */
export function arrondi(x: number, decimales = 2): number {
  if (!Number.isFinite(x)) return x;
  const signe = x < 0 ? -1 : 1;
  // Passage par la notation exponentielle pour éviter 1.005 * 100 = 100.49999…
  const v = Number(`${Math.abs(x)}e${decimales}`);
  return (signe * Math.round(v + 1e-9)) / 10 ** decimales;
}

/** Montant arrondi au centime. */
export const auCentime = (x: number) => arrondi(x, 2);

const formateurs = new Map<string, Intl.NumberFormat>();
function formateur(dec: number): Intl.NumberFormat {
  const cle = String(dec);
  let f = formateurs.get(cle);
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    formateurs.set(cle, f);
  }
  return f;
}

/** 1234.5 → « 1 234,50 » (espace fine insécable fournie par Intl, remplacée par une espace insécable simple). */
export function nombreFr(x: number, decimales = 2): string {
  return formateur(decimales).format(arrondi(x, decimales)).replace(/ /g, ' ');
}

export type Devise = 'EUR' | 'USD' | 'HKD';
const SYMBOLES: Record<Devise, string> = { EUR: '€', USD: '$', HKD: 'HK$' };

/** « 9,32 $ », « −8,44 $ ». Le signe moins typographique aide la lecture. */
export function montant(x: number, devise: Devise, decimales = 2): string {
  const s = nombreFr(Math.abs(x), decimales);
  const signe = arrondi(x, decimales) < 0 ? '−' : '';
  return `${signe}${s} ${SYMBOLES[devise]}`;
}

/** Montant toujours signé : « +9,32 $ », « −8,44 $ », « 0,00 $ ». Pour les daltoniens, le signe double la couleur. */
export function montantSigne(x: number, devise: Devise, decimales = 2): string {
  const r = arrondi(x, decimales);
  if (r === 0) return montant(0, devise, decimales);
  return (r > 0 ? '+' : '') + montant(r, devise, decimales);
}

export function pourcentSigne(x: number, decimales = 2): string {
  const r = arrondi(x, decimales);
  const s = nombreFr(Math.abs(r), decimales);
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${s} %`;
}

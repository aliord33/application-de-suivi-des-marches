/** Lecture des champs saisis à la main (dates, heures, prix en notation française). */

/** « 42,655 », « 42.655 », « 1 234,5 » → nombre ; null si invalide. */
export function lireNombre(s: string): number | null {
  const t = s.trim().replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** « 17/12/2026 », « 17/12/26 », « 17/12 » (année par défaut) → {annee, mois, jour} ; null si invalide. */
export function lireDate(s: string, anneeParDefaut: number): { annee: number; mois: number; jour: number } | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/);
  if (!m) return null;
  const jour = Number(m[1]);
  const mois = Number(m[2]);
  let annee = m[3] ? Number(m[3]) : anneeParDefaut;
  if (annee < 100) annee += 2000;
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) return null;
  return { annee, mois, jour };
}

/** « 14:15 », « 14h15 », « 14h », « 9 » → {heure, minute} ; null si invalide. */
export function lireHeure(s: string): { heure: number; minute: number } | null {
  const m = s.trim().toLowerCase().match(/^(\d{1,2})(?:[:h](\d{2})?)?$/);
  if (!m) return null;
  const heure = Number(m[1]);
  const minute = m[2] ? Number(m[2]) : 0;
  if (heure > 23 || minute > 59) return null;
  return { heure, minute };
}

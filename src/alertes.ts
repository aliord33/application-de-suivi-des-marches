/**
 * Alertes de prix haut et bas, vérifiées à chaque prix reçu d'une source.
 * Une alerte se déclenche une seule fois ; on peut la réactiver.
 */
export type Sens = 'haut' | 'bas';
export interface Alerte {
  id: string;
  actif: string;
  sens: Sens;
  seuil: number;
  active: boolean;
  creee: number;
  /** Déclenchement : heure et prix qui l'a provoqué. */
  declenchee?: { t: number; prix: number };
}

export const atteint = (sens: Sens, seuil: number, prix: number) => (sens === 'haut' ? prix >= seuil : prix <= seuil);

/** Contrôle de saisie : message d'erreur, ou null si l'alerte est valable. */
export function erreurAlerte(sens: Sens, seuil: number | null, prixActuel: number | null): string | null {
  if (seuil == null || !Number.isFinite(seuil) || seuil <= 0) return 'Indique un prix positif.';
  if (prixActuel != null && atteint(sens, seuil, prixActuel)) {
    return sens === 'haut' ? 'Ce prix est déjà atteint : choisis un seuil au-dessus du prix actuel.' : 'Ce prix est déjà atteint : choisis un seuil en dessous du prix actuel.';
  }
  return null;
}

export function creerAlerte(liste: Alerte[], actif: string, sens: Sens, seuil: number, maintenant: number): Alerte[] {
  const id = `${maintenant.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return [...liste, { id, actif, sens, seuil, active: true, creee: maintenant }];
}

/** Compare un nouveau prix aux alertes actives de cet actif. */
export function verifierAlertes(liste: Alerte[], actif: string, prix: number, t: number): { liste: Alerte[]; declenchees: Alerte[] } {
  const declenchees: Alerte[] = [];
  const nouvelle = liste.map((a) => {
    if (a.actif !== actif || !a.active || !atteint(a.sens, a.seuil, prix)) return a;
    const d = { ...a, active: false, declenchee: { t, prix } };
    declenchees.push(d);
    return d;
  });
  return { liste: nouvelle, declenchees };
}

/** Réactive une alerte déclenchée (sans effacer l'historique tant qu'elle n'a pas sonné à nouveau). */
export const reactiver = (liste: Alerte[], id: string): Alerte[] => liste.map((a) => (a.id === id ? { ...a, active: true } : a));
export const supprimerAlerte = (liste: Alerte[], id: string): Alerte[] => liste.filter((a) => a.id !== id);

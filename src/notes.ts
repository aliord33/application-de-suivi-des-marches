/**
 * Notes personnelles par valeur (section 17 B, « Minds » remplacé par des notes privées).
 * Restent sur le téléphone, dans l'état sauvegardé.
 */
export type GenreNote = 'these' | 'invalidation' | 'note';
export interface Note { id: string; genre: GenreNote; texte: string; creee: number; modifiee: number }
export const GENRES: Record<GenreNote, string> = { these: 'Thèse', invalidation: 'Invalidation', note: 'Note' };
export const LONGUEUR_MAX = 2000;

/** Texte nettoyé, ou null s'il est vide. */
export function texteValide(texte: string): string | null {
  const t = texte.trim().slice(0, LONGUEUR_MAX);
  return t ? t : null;
}

export function ajouterNote(liste: Note[] | undefined, genre: GenreNote, texte: string, maintenant: number): Note[] {
  const t = texteValide(texte);
  if (!t) return liste ?? [];
  const id = `${maintenant.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return [...(liste ?? []), { id, genre, texte: t, creee: maintenant, modifiee: maintenant }];
}

export function modifierNote(liste: Note[] | undefined, id: string, genre: GenreNote, texte: string, maintenant: number): Note[] {
  const t = texteValide(texte);
  if (!t) return liste ?? [];
  return (liste ?? []).map((n) => (n.id === id ? { ...n, genre, texte: t, modifiee: maintenant } : n));
}

export const supprimerNote = (liste: Note[] | undefined, id: string): Note[] => (liste ?? []).filter((n) => n.id !== id);

/** Thèse d'abord, puis invalidation, puis notes ; les plus récentes en premier dans chaque groupe. */
export function trierNotes(liste: Note[] | undefined): Note[] {
  const ordre: Record<GenreNote, number> = { these: 0, invalidation: 1, note: 2 };
  return [...(liste ?? [])].sort((a, b) => ordre[a.genre] - ordre[b.genre] || b.modifiee - a.modifiee);
}

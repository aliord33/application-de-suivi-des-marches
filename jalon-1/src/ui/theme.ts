/** Thème sombre validé (section 18). */
export const C = {
  fond: '#0c0c0f',
  carte: '#1b1c21',
  separateur: '#2b2c33',
  texte: '#f4f4f6',
  texte2: '#9b9eab',
  hausse: '#3ddc84',
  hausseFond: '#12331f',
  baisse: '#ff6b75',
  baisseFond: '#3a161a',
  neutre: '#9b9eab',
  neutreFond: '#2a2b32',
  barre: '#26272e',
  actifFond: '#ffffff',
  actifTexte: '#14151a',
  alerte: '#ffb547',
} as const;

export type Segment = 'accueil' | 'actions' | 'matieres' | 'cryptos' | 'agenda';

export const DEGRADES: Record<Segment, [string, string]> = {
  accueil: ['#5b2bd9', '#8b5cf6'],
  actions: ['#0b7a8f', '#1fa46c'],
  matieres: ['#7a5f24', '#c9a24a'],
  cryptos: ['#2a2790', '#5b57d6'],
  agenda: ['#262a31', '#4d535e'],
};

export const POLICE = {
  regulier: 'DMSans_400Regular',
  moyen: 'DMSans_500Medium',
  gras: 'DMSans_700Bold',
} as const;

/** Chiffres tabulaires : les colonnes de prix restent alignées. */
export const CHIFFRES = { fontVariant: ['tabular-nums' as const] };

export const RAYON = 18;
export const MARGE = 16;

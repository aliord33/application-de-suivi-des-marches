/**
 * Données de départ (section 12 du cahier des charges).
 * Les dates 2027 de la Fed, de la BCE, de l'emploi et de l'inflation US ne sont pas
 * incluses : elles seront importées depuis le calendrier de l'utilisateur ou les pages
 * officielles (non joignables depuis l'environnement de développement).
 */
import type { Evenement } from '../core/agenda';
import type { OrdreLimite, Sens } from '../core/calculs';
import type { Tache } from '../core/taches';

export interface Position {
  id: string;
  actif: string; // identifiant d'instrument
  libelle: string;
  sens: Sens;
  instrument: 'CFD' | 'comptant';
  unites: number;
  prixEntree: number;
  devise: 'USD' | 'EUR';
  levier: number;
  stop: number;
  objectifs: number[];
}

export interface Echelle {
  id: string;
  actif: string;
  libelle: string;
  devise: 'EUR' | 'USD';
  budget: number;
  ordres: OrdreLimite[];
  /** Invalidation sur clôture 4 h sous ce niveau. */
  invalidation: number;
  resistances: { libelle: string; bas: number; haut?: number }[];
}

export interface AlertePrix {
  id: string;
  actif: string;
  seuil: number;
  devise: 'USD' | 'EUR';
  /** Le sens est déterminé au moment de la création selon le dernier prix connu. */
  direction: 'hausse' | 'baisse' | 'a_determiner';
  active: boolean;
}

export interface Instrument {
  id: string;
  nom: string;
  symbole: string;
  segment: 'matieres' | 'cryptos' | 'actions';
  devise: 'USD' | 'EUR' | 'HKD';
  source: 'Twelve Data' | 'Alpha Vantage';
  /** Symbole chez la source. */
  symboleSource: string;
  mention?: string;
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'xag', nom: 'Argent', symbole: 'XAG/USD', segment: 'matieres', devise: 'USD', source: 'Alpha Vantage', symboleSource: 'XAG', mention: 'Cours spot : peut différer du prix du courtier' },
  { id: 'xau', nom: 'Or', symbole: 'XAU/USD', segment: 'matieres', devise: 'USD', source: 'Twelve Data', symboleSource: 'XAU/USD' },
  { id: 'btc', nom: 'Bitcoin', symbole: 'BTC/USD', segment: 'cryptos', devise: 'USD', source: 'Twelve Data', symboleSource: 'BTC/USD' },
  { id: 'sol-eur', nom: 'Solana', symbole: 'SOL/EUR', segment: 'cryptos', devise: 'EUR', source: 'Twelve Data', symboleSource: 'SOL/EUR' },
  { id: 'sol-usd', nom: 'Solana', symbole: 'SOL/USD', segment: 'cryptos', devise: 'USD', source: 'Twelve Data', symboleSource: 'SOL/USD' },
  { id: 'eth', nom: 'Ethereum', symbole: 'ETH/USD', segment: 'cryptos', devise: 'USD', source: 'Twelve Data', symboleSource: 'ETH/USD' },
  { id: 'eurusd', nom: 'Euro / Dollar', symbole: 'EUR/USD', segment: 'matieres', devise: 'USD', source: 'Twelve Data', symboleSource: 'EUR/USD' },
  { id: 'nvda', nom: 'Nvidia', symbole: 'NVDA', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'NVDA' },
  { id: 'tsm', nom: 'TSMC', symbole: 'TSM', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'TSM', mention: 'Certificat américain (ADR)' },
  { id: 'tsla', nom: 'Tesla', symbole: 'TSLA', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'TSLA' },
  { id: 'baba', nom: 'Alibaba', symbole: 'BABA', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'BABA', mention: 'Certificat américain (ADR)' },
  { id: 'googl', nom: 'Alphabet', symbole: 'GOOGL', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'GOOGL' },
  { id: 'lulu', nom: 'Lululemon', symbole: 'LULU', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'LULU' },
  { id: 't', nom: 'AT&T', symbole: 'T', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'T' },
  { id: 'rivn', nom: 'Rivian', symbole: 'RIVN', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'RIVN' },
  { id: 'nvo', nom: 'Novo Nordisk', symbole: 'NVO', segment: 'actions', devise: 'USD', source: 'Twelve Data', symboleSource: 'NVO', mention: 'Certificat américain (ADR)' },
  { id: 'su', nom: 'Schneider Electric', symbole: 'SU.PA', segment: 'actions', devise: 'EUR', source: 'Alpha Vantage', symboleSource: 'SU.PAR' },
  { id: 'byd', nom: 'BYD', symbole: 'BYDDY', segment: 'actions', devise: 'USD', source: 'Alpha Vantage', symboleSource: 'BYDDY', mention: 'Certificat américain' },
];

export const POSITIONS_DEPART: Position[] = [
  {
    id: 'pos-argent',
    actif: 'xag',
    libelle: 'Argent',
    sens: 'achat',
    instrument: 'CFD',
    unites: 8,
    prixEntree: 42.655,
    devise: 'USD',
    levier: 10,
    stop: 41.6,
    objectifs: [44.6, 47.0],
  },
];

export const ECHELLES_DEPART: Echelle[] = [
  {
    id: 'ech-sol',
    actif: 'sol-eur',
    libelle: 'Solana',
    devise: 'EUR',
    budget: 213,
    ordres: [
      { prix: 52.5, montant: 53.25, etat: 'a_placer' },
      { prix: 50.5, montant: 74.55, etat: 'a_placer' },
      { prix: 49.0, montant: 85.2, etat: 'a_placer' },
    ],
    invalidation: 47.5,
    resistances: [
      { libelle: 'Résistance', bas: 59.98 },
      { libelle: 'Zone de résistance', bas: 64, haut: 67 },
    ],
  },
];

export const ALERTES_DEPART: AlertePrix[] = [
  { id: 'al-1', actif: 'xag', seuil: 44.6, devise: 'USD', direction: 'hausse', active: true },
  { id: 'al-2', actif: 'xag', seuil: 42.5, devise: 'USD', direction: 'baisse', active: true },
  { id: 'al-3', actif: 'sol-eur', seuil: 59.98, devise: 'EUR', direction: 'a_determiner', active: true },
  { id: 'al-4', actif: 'sol-eur', seuil: 49.91, devise: 'EUR', direction: 'a_determiner', active: true },
  { id: 'al-5', actif: 'sol-eur', seuil: 48, devise: 'EUR', direction: 'a_determiner', active: true },
];

const ev = (
  id: string,
  titre: string,
  categorie: Evenement['categorie'],
  zone: Evenement['zone'],
  date: [number, number, number],
  heure: [number, number] | null,
  extra: Partial<Evenement> = {},
): Evenement => ({
  id,
  titre,
  categorie,
  zone,
  local: { annee: date[0], mois: date[1], jour: date[2], heure: heure?.[0] ?? 0, minute: heure?.[1] ?? 0 },
  journeeEntiere: heure === null,
  rappelMinutes: heure === null ? null : 30,
  ...extra,
});

export const EVENEMENTS_DEPART: Evenement[] = [
  ev('g20-2026', 'Sommet du G20', 'g20', 'America/New_York', [2026, 12, 14], null, { duree: 2, lieu: 'Miami' }),
  ev('boe-2026-12', 'Décision de la BoE', 'boe', 'Europe/London', [2026, 12, 17], [12, 0]),
  ev('bce-2026-12', 'Décision de la BCE', 'bce', 'Europe/Paris', [2026, 12, 17], [14, 15], {
    note: 'Conférence de presse à 14h45.',
  }),
  ev('boj-2026-12', 'Décision de la BoJ', 'boj', 'Asia/Tokyo', [2026, 12, 18], [12, 0], {
    heureApprox: true,
    note: 'Pas d’heure fixe : généralement entre 3h et 5h à Paris.',
  }),
];

export const TACHES_DEPART: Tache[] = [];

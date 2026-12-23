/**
 * Événements de marché du jour (heure de Paris) : décision BCE et conférence de presse,
 * pré-ouverture et ouverture de la Bourse de New York. Recalculés à chaque appel, rien n'est stocké.
 */
import { heureMurale, versUtc, paris, cleJourParis, dateCourteParis, heureParis, type Zone } from './core/temps';
import { instantEvenement, type Evenement } from './core/agenda';
import { CALENDRIER } from './calendrier';

export type Lien = { libelle: string; url: string; officiel: boolean };

export interface EvenementJour {
  id: string;
  titre: string;
  etiquette?: string;
  instant: number;
  /** « 09h30 New York » : heure locale de la place. */
  heureLocale: string;
  note?: string;
  liens: Lien[];
}

/** Liens vérifiés le 17/12/2026 : BCE (réponse 200). Les autres sont bloqués depuis l'environnement de test. */
export const LIENS = {
  decisionBce: { libelle: 'Décision BCE', url: 'https://www.ecb.europa.eu/press/govcdec/mopo/html/index.en.html', officiel: true },
  conferenceBce: { libelle: 'Conférence de presse', url: 'https://www.ecb.europa.eu/press/press_conference/monetary-policy-statement/html/index.en.html', officiel: true },
  horairesNyse: { libelle: 'Horaires NYSE', url: 'https://www.nyse.com/trade/hours-calendars', officiel: true },
  reuters: { libelle: 'Reuters', url: 'https://www.reuters.com/markets/', officiel: false },
  bloomberg: { libelle: 'Bloomberg', url: 'https://www.bloomberg.com/markets', officiel: false },
  cnbc: { libelle: 'CNBC', url: 'https://www.cnbc.com/', officiel: false },
} satisfies Record<string, Lien>;

/** Jours de fermeture de la Bourse de New York (date de New York). Source : calendrier NYSE 2027, à revérifier. */
export const FERIES_NYSE: Record<string, string> = {
  '2026-12-25': 'Noël',
  '2027-01-01': 'Jour de l’an',
  '2027-01-18': 'Martin Luther King Jr. Day',
  '2027-02-15': 'Presidents’ Day',
  '2027-03-26': 'Vendredi saint',
  '2027-05-31': 'Memorial Day',
  '2027-06-18': 'Juneteenth (observé)',
  '2027-07-05': 'Independence Day (observé)',
  '2027-09-06': 'Labor Day',
  '2027-11-25': 'Thanksgiving',
  '2027-12-24': 'Noël (observé)',
};
/** Clôtures anticipées à 13h00 heure de New York. */
export const CLOTURES_ANTICIPEES_NYSE: Record<string, number> = { '2026-12-24': 13, '2027-11-26': 13 };
/** Dernière date couverte par la liste des fériés. */
export const FERIES_CONNUS_JUSQUA = '2027-12-31';

const NY: Zone = 'America/New_York';
const VILLE: Record<Zone, string> = { 'Europe/Paris': 'Francfort', 'Europe/London': 'Londres', 'America/New_York': 'New York', 'Asia/Tokyo': 'Tokyo' };
const deux = (n: number) => String(n).padStart(2, '0');

export function heureLocale(zone: Zone, instant: number): string {
  const h = heureMurale(zone, instant);
  return `${deux(h.heure)}h${deux(h.minute)} ${VILLE[zone]}`;
}

/** Liste du jour (Paris) contenant `maintenant`, triée, et lignes d'information (fermeture, prochaine BCE…). */
export function evenementsDuJour(maintenant: number, calendrier: Evenement[] = CALENDRIER): { jour: string; evenements: EvenementJour[]; infos: string[] } {
  const jour = cleJourParis(maintenant);
  const p = paris(maintenant);
  const evenements: EvenementJour[] = [];
  const infos: string[] = [];

  // BCE : seulement les jours de réunion de politique monétaire.
  const bce = calendrier.filter((e) => e.categorie === 'bce').map((e) => ({ e, instant: instantEvenement(e) })).sort((a, b) => a.instant - b.instant);
  const duJour = bce.find((x) => cleJourParis(x.instant) === jour);
  if (duJour) {
    evenements.push({ id: `bce-decision-${jour}`, titre: 'Décision de taux de la BCE', instant: duJour.instant, heureLocale: heureLocale(duJour.e.zone, duJour.instant), liens: [LIENS.decisionBce, LIENS.reuters, LIENS.bloomberg] });
    const conf = duJour.instant + 30 * 60_000;
    evenements.push({ id: `bce-conference-${jour}`, titre: 'Conférence de presse de Christine Lagarde', instant: conf, heureLocale: heureLocale(duJour.e.zone, conf), note: '30 minutes après la décision.', liens: [LIENS.conferenceBce, LIENS.reuters, LIENS.bloomberg] });
  } else {
    const prochaine = bce.find((x) => x.instant > maintenant);
    infos.push(prochaine ? `Pas de décision BCE aujourd’hui. Prochaine : ${dateCourteParis(prochaine.instant)} à ${heureParis(prochaine.instant)}.` : 'Pas de décision BCE aujourd’hui.');
  }

  // NYSE : même date calendaire à New York (8h00 et 9h30 y tombent toujours le même jour qu'à Paris).
  const date = { annee: p.annee, mois: p.mois, jour: p.jour };
  const js = heureMurale(NY, versUtc(NY, { ...date, heure: 12, minute: 0 })).joursemaine;
  const ferie = FERIES_NYSE[jour];
  if (js === 0 || js === 6) infos.push('Bourse de New York fermée (week-end).');
  else if (ferie) infos.push(`Bourse de New York fermée : ${ferie}.`);
  else {
    const pre = versUtc(NY, { ...date, heure: 8, minute: 0 });
    const ouv = versUtc(NY, { ...date, heure: 9, minute: 30 });
    evenements.push({ id: `nyse-preouverture-${jour}`, titre: 'Bourse de New York', etiquette: 'pré-ouverture', instant: pre, heureLocale: heureLocale(NY, pre), liens: [LIENS.horairesNyse, LIENS.cnbc, LIENS.reuters] });
    const cloture = CLOTURES_ANTICIPEES_NYSE[jour];
    evenements.push({ id: `nyse-ouverture-${jour}`, titre: 'Ouverture de la Bourse de New York', instant: ouv, heureLocale: heureLocale(NY, ouv),
      note: cloture ? `Clôture anticipée à ${heureParis(versUtc(NY, { ...date, heure: cloture, minute: 0 }))} (${deux(cloture)}h00 New York).` : undefined,
      liens: [LIENS.horairesNyse, LIENS.cnbc, LIENS.reuters] });
  }
  if (jour > FERIES_CONNUS_JUSQUA) infos.push('Jours fériés de New York connus jusqu’à fin 2027 seulement.');

  return { jour, evenements: evenements.sort((a, b) => a.instant - b.instant), infos };
}

export const CE_QUI_FAIT_BOUGER = [
  'Le marché réagit surtout à l’écart entre la décision et les anticipations, pas à la décision seule. Une décision attendue bouge peu ; une surprise peut provoquer de fortes variations.',
  'Taux plus élevés ou ton restrictif : euro souvent plus fort, obligations en baisse, valeurs de croissance et immobilier plus fragiles, banques parfois mieux orientées.',
  'Taux plus bas ou ton accommodant : euro souvent plus faible, or souvent soutenu.',
  'Le ton de la conférence de presse peut peser autant que le taux.',
  'Les premières minutes après une annonce sont souvent brutales : attendre avant de décider.',
];
export const MENTION_INFO = 'Information générale, pas un conseil financier.';

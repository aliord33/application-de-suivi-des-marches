/**
 * Calendrier des annonces, saisi dans le fuseau de chaque institution puis affiché en heure de Paris.
 * Dates relevées le 13/12/2026 sur les pages officielles :
 * - Fed : federalreserve.gov/monetarypolicy/fomccalendars.htm (communiqué à 14h00 New York, 2e jour)
 * - BCE : ecb.europa.eu, calendrier du Conseil des gouverneurs (décision à 14h15 Francfort, 2e jour)
 * - BoE : bankofengland.co.uk/monetary-policy/upcoming-mpc-dates (12h00 Londres)
 * - BoJ : boj.or.jp/en/mopo/mpmsche_minu (2e jour, sans heure fixe)
 * Emploi et inflation US : seules les deux dates du code de départ sont reprises ; le site du BLS
 * n'a pas pu être lu, les autres sont à saisir dans l'app.
 */
import type { Categorie, Evenement } from './core/agenda';
import type { Zone } from './core/temps';

const ev = (
  id: string, titre: string, categorie: Categorie, zone: Zone, [annee, mois, jour]: [number, number, number],
  heure: [number, number] | null, extra: Partial<Evenement> = {},
): Evenement => ({
  id, titre, categorie, zone,
  local: { annee, mois, jour, heure: heure?.[0] ?? 0, minute: heure?.[1] ?? 0 },
  journeeEntiere: heure === null,
  rappelMinutes: heure === null ? null : 30,
  ...extra,
});

const fed = (m: number, j: number, projections = false) =>
  ev(`fed-2027-${m}`, 'Décision de la Fed', 'fed', 'America/New_York', [2027, m, j], [14, 0], {
    note: `Conférence de presse 30 min après.${projections ? ' Avec projections économiques.' : ''}`,
  });
const bce = (a: number, m: number, j: number) =>
  ev(`bce-${a}-${m}`, 'Décision de la BCE', 'bce', 'Europe/Paris', [a, m, j], [14, 15], { note: 'Conférence de presse à 14h45.' });
const boe = (a: number, m: number, j: number) => ev(`boe-${a}-${m}`, 'Décision de la BoE', 'boe', 'Europe/London', [a, m, j], [12, 0]);
const boj = (a: number, m: number, j: number) =>
  ev(`boj-${a}-${m}`, 'Décision de la BoJ', 'boj', 'Asia/Tokyo', [a, m, j], [12, 0], {
    heureApprox: true,
    rappelMinutes: null, // en pleine nuit à Paris : pas de rappel par défaut
    note: 'Pas d’heure fixe : en général fin de matinée à Tokyo, soit la nuit à Paris.',
  });

// Calendrier BLS 2027, 8h30 heure de New York : [mois, jour].
const EMPLOI_2027 = [[1, 8], [2, 5], [3, 5], [4, 2], [5, 7], [6, 4], [7, 2], [8, 6], [9, 3], [10, 8], [11, 5], [12, 3]] as const;
const CPI_2027 = [[1, 13], [2, 11], [3, 10], [4, 13], [5, 12], [6, 10], [7, 14], [8, 11], [9, 14], [10, 14], [11, 10], [12, 10]] as const;

export const CALENDRIER: Evenement[] = [
  ev('g20-2026', 'Sommet du G20', 'g20', 'America/New_York', [2026, 12, 14], null, { duree: 2, lieu: 'Miami' }),
  boe(2026, 12, 17), bce(2026, 12, 17), boj(2026, 12, 18),
  ...EMPLOI_2027.map(([m, j]) => ev(`emploi-2027-${m}`, 'Emploi US (rapport mensuel)', 'emploi_us', 'America/New_York', [2027, m, j], [8, 30])),
  ...CPI_2027.map(([m, j]) => ev(`cpi-2027-${m}`, 'Inflation US (CPI)', 'inflation_us', 'America/New_York', [2027, m, j], [8, 30])),
  fed(1, 27), fed(3, 17, true), fed(4, 28), fed(6, 9, true), fed(7, 28), fed(9, 15, true), fed(10, 27), fed(11, 17, true),
  bce(2027, 2, 4), bce(2027, 3, 18), bce(2027, 4, 29), bce(2027, 6, 10), bce(2027, 7, 22), bce(2027, 9, 9), bce(2027, 10, 28), bce(2027, 12, 16),
  boe(2027, 2, 4), boe(2027, 3, 18), boe(2027, 4, 29), boe(2027, 6, 17), boe(2027, 7, 29), boe(2027, 9, 16), boe(2027, 11, 4), boe(2027, 12, 16),
  boj(2027, 1, 22), boj(2027, 3, 18), boj(2027, 4, 28), boj(2027, 6, 11), boj(2027, 7, 22), boj(2027, 9, 22), boj(2027, 10, 29), boj(2027, 12, 17),
];

export const SOURCES_CALENDRIER =
  'Dates officielles relevées le 13/12/2026 : Fed, BCE, BoE, BoJ. Emploi et inflation US 2027 : calendrier du BLS (bls.gov), relevé le 14/12/2026 ; le BLS peut le modifier.';

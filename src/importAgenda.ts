/**
 * Import de rendez-vous depuis le Calendrier de l'iPhone : on ne garde que les annonces
 * emploi et inflation US (mots-clés dans le titre). Le reste de l'agenda est ignoré aussitôt.
 */
import { instantEvenement, type Categorie, type Evenement } from './core/agenda';
import { cleJourParis, heureMurale, heureParis } from './core/temps';
import { ouvertures, sessionDe, SESSIONS_APP, type SuiviSession } from './sessions';

export type EvenementExterne = { id: string; titre: string; debut: number; journee: boolean };
export type Candidat = { ext: EvenementExterne; categorie: Categorie; deja: boolean };

const EMPLOI = /(emploi|employment|\bnfp\b|non[-\s]?farm|payrolls?|ch[ôo]mage|jobs report)/i;
const INFLATION = /(\bcpi\b|\bipc\b|inflation|prix [àa] la consommation|consumer price)/i;

export function categorieDe(titre: string): Categorie | null {
  if (EMPLOI.test(titre)) return 'emploi_us';
  if (INFLATION.test(titre)) return 'inflation_us';
  return null;
}

/** Rendez-vous à proposer : à venir, reconnus, triés ; « deja » si l'agenda a la même annonce ce jour-là. */
export function candidatsImport(externes: EvenementExterne[], existants: Evenement[], maintenant: number): Candidat[] {
  const pris = new Set(existants.map((e) => `${e.categorie}|${cleJourParis(instantEvenement(e))}`));
  const vus = new Set<string>();
  const liste: Candidat[] = [];
  for (const ext of [...externes].sort((a, b) => a.debut - b.debut)) {
    const categorie = categorieDe(ext.titre);
    if (!categorie || ext.debut <= maintenant) continue;
    const cle = `${categorie}|${cleJourParis(ext.debut)}`;
    if (vus.has(cle)) continue; // doublon dans le Calendrier lui-même
    vus.add(cle);
    liste.push({ ext, categorie, deja: pris.has(cle) });
  }
  return liste;
}

/** Rendez-vous de l'app, en heure de Paris, avec rappel 30 min (aucun pour une journée entière). */
export function versEvenement(c: Candidat): Evenement {
  const m = heureMurale('Europe/Paris', c.ext.debut);
  return {
    id: `perso-ical-${c.categorie}-${cleJourParis(c.ext.debut)}`,
    titre: c.ext.titre.trim().slice(0, 80),
    categorie: c.categorie,
    zone: 'Europe/Paris',
    local: { annee: m.annee, mois: m.mois, jour: m.jour, heure: c.ext.journee ? 0 : m.heure, minute: c.ext.journee ? 0 : m.minute },
    journeeEntiere: c.ext.journee,
    rappelMinutes: c.ext.journee ? null : 30,
  };
}

export type CandidatSession = { id: string; nom: string; nombre: number; heureCalendrier: string; heureApp: string | null; deja: boolean };

/** Rendez-vous « Ouverture … » regroupés par place : on active le suivi au lieu de copier chaque date. */
export function candidatsSessions(externes: EvenementExterne[], suivi: Record<string, SuiviSession>, maintenant: number): CandidatSession[] {
  const parPlace = new Map<string, EvenementExterne[]>();
  for (const e of externes) {
    const id = sessionDe(e.titre);
    if (!id || e.debut <= maintenant) continue;
    parPlace.set(id, [...(parPlace.get(id) ?? []), e]);
  }
  return SESSIONS_APP.filter((s) => parPlace.has(s.id)).map((s) => {
    const evs = parPlace.get(s.id)!.sort((a, b) => a.debut - b.debut);
    const app = ouvertures([s.id], maintenant, 7)[0];
    return { id: s.id, nom: s.nom, nombre: evs.length, heureCalendrier: heureParis(evs[0].debut), heureApp: app ? heureParis(app.instant) : null, deja: !!suivi[s.id]?.active };
  });
}

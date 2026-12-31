// « Ma journée » : bénéfice réel, frais compris. Sans page ni réseau, testé par donnees.test.js.

/** Date locale, « 2026-12-31 ». Avant 6 h, on finit encore la journée de la veille. */
export const cleJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
export const jourDeTravail = (maintenant) => cleJour(new Date(maintenant - 6 * 36e5))
export const dateDe = (cle) => new Date(`${cle}T12:00`)

/** Part de la location et du nettoyage pour un jour travaillé. */
export const fraisFixes = (f) => ((f.locationMois * 12) / 52 + f.nettoyageSemaine) / Math.max(1, Math.min(7, f.joursSemaine))

/** Total de plusieurs journées : gains, frais, bénéfice, et bénéfice par heure et par km. */
export function bilan(journees, f) {
  const somme = (cle) => journees.reduce((t, j) => t + (j[cle] || 0), 0)
  const gains = somme("gains")
  const frais = somme("carburant") + somme("autres") + journees.length * fraisFixes(f) + (gains * f.partCotisations) / 100
  const benefice = gains - frais
  // Une journée sans heures ou sans km fausserait la moyenne : on la laisse de côté pour ce chiffre.
  const par = (cle) => {
    const lues = journees.filter((j) => j[cle] > 0)
    const total = lues.reduce((t, j) => t + j[cle], 0)
    return total ? (lues.length === journees.length ? benefice : bilan(lues, f).benefice) / total : null
  }
  return { jours: journees.length, gains, frais, benefice, heures: somme("heures"), parHeure: par("heures"), parKm: par("km") }
}

/** Journées remplies (des gains saisis) entre deux dates comprises. */
export const entre = (journees, debut, fin) => Object.entries(journees).filter(([cle, j]) => j.gains > 0 && cle >= debut && cle <= fin).map(([cle, j]) => ({ ...j, cle }))

/** Bénéfice par heure de chaque jour de la semaine, du meilleur au moins bon. */
export function meilleursJours(journees, f) {
  const groupes = {}
  for (const j of journees) if (j.heures > 0) (groupes[dateDe(j.cle).getDay()] ||= []).push(j)
  return Object.entries(groupes).map(([jour, l]) => ({ jour: +jour, jours: l.length, parHeure: bilan(l, f).parHeure })).sort((a, b) => b.parHeure - a.parHeure)
}

/** Synthèse de la position argent : résultat, risque, marge. Fonction pure, testée. */
import { margeMaintenance, perteMaximale, rapportGainRisque, resultatPosition } from './core/calculs';
import type { Etat, Px } from './etat';

/** Prix de l'argent retenu : le plus récent entre le prix de la source et le prix manuel. */
export function prixArgent(e: Etat): (Px & { source: 'source' | 'manuel' }) | null {
  const s = e.prix['XAG'];
  const m = e.prixManuels['XAG'];
  if (s && (!m || s.t >= m.t)) return { ...s, source: 'source' };
  if (m) return { ...m, source: 'manuel' };
  return null;
}

export function syntheseArgent(e: Etat) {
  const p = e.position;
  if (!p) return null;
  const px = prixArgent(e);
  const sens = p.sens ?? 'achat';
  const resultat = px ? resultatPosition(sens, p.unites, p.entree, px.v) : null;
  const perteAuStop = p.stop !== null ? perteMaximale(sens, p.unites, p.entree, p.stop) : null;
  const objectifs = p.objectifs.map((o) => ({
    niveau: o,
    gain: resultatPosition(sens, p.unites, p.entree, o),
    gainRisque: p.stop !== null && p.stop !== p.entree ? rapportGainRisque(p.entree, p.stop, o) : null,
  }));
  const marge = e.compte
    ? margeMaintenance({
        valeurCompte: e.compte.valeur,
        margeReservee: e.compte.margeReservee,
        unites: p.unites,
        // Prix de référence : prix actuel s'il est connu, sinon prix d'entrée.
        prixReference: px?.v ?? p.entree,
        paliers: e.paliers,
        sens,
      })
    : null;
  return { sens, px, resultat, perteAuStop, objectifs, marge, referenceMarge: px ? ('actuel' as const) : ('entree' as const) };
}

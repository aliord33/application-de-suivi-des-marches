/** Blocs partagés entre écrans. */
import { router } from 'expo-router';
import { Alert, Platform, Pressable, View } from 'react-native';
import { instantEvenement, LIBELLE_CATEGORIE, type Evenement } from '../core/agenda';
import { enRetard, type Tache } from '../core/taches';
import { compteARebours, dateCourteParis, heureParis, heureMurale, LIBELLE_ZONE } from '../core/temps';
import { useMagasin } from '../store/Magasin';
import { INSTRUMENTS, type Instrument } from '../data/depart';
import { montant } from '../core/nombres';
import { Icone } from './Icone';
import { Carte, EtatVide, Ligne, Pastille, T, vibrer } from './base';
import { C, CHIFFRES, POLICE } from './theme';

export function confirmer(titre: string, message: string, action: string, surOk: () => void) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (globalThis.confirm?.(`${titre}\n${message}`)) surOk();
    return;
  }
  Alert.alert(titre, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: action, style: 'destructive', onPress: surOk },
  ]);
}

/** « Jeu. 17 déc. · 20h00 Paris (14h00 New York) » */
export function horaireEvenement(e: Evenement): string {
  const t = instantEvenement(e);
  if (e.journeeEntiere) {
    return e.duree && e.duree > 1 ? `${dateCourteParis(t)}, ${e.duree} jours` : `${dateCourteParis(t)}, toute la journée`;
  }
  let s = `${dateCourteParis(t)} · ${e.heureApprox ? 'vers ' : ''}${heureParis(t)}`;
  if (e.zone !== 'Europe/Paris' && !e.heureApprox) {
    const l = heureMurale(e.zone, t);
    s += ` (${String(l.heure).padStart(2, '0')}h${String(l.minute).padStart(2, '0')} ${LIBELLE_ZONE[e.zone]})`;
  }
  return s;
}

export function LigneEvenement({ e, maintenant, dernier, supprimable }: { e: Evenement; maintenant: number; dernier?: boolean; supprimable?: boolean }) {
  const { envoyer } = useMagasin();
  const t = instantEvenement(e);
  const enCours = e.journeeEntiere && t <= maintenant;
  return (
    <Ligne
      titre={`${LIBELLE_CATEGORIE[e.categorie]} · ${e.titre}${e.lieu ? ` (${e.lieu})` : ''}`}
      sousTitre={horaireEvenement(e) + (e.note ? `\n${e.note}` : '')}
      droite={enCours ? 'en cours' : compteARebours(t, maintenant).replace('dans ', '')}
      droite2={e.rappelMinutes !== null && !e.journeeEntiere ? `rappel ${e.rappelMinutes} min` : undefined}
      dernier={dernier}
      onLongPress={
        supprimable
          ? () => confirmer('Supprimer ce rendez-vous ?', e.titre, 'Supprimer', () => envoyer({ type: 'evenement/supprimer', id: e.id }))
          : undefined
      }
    />
  );
}

export function LigneTache({ t, maintenant, dernier }: { t: Tache; maintenant: number; dernier?: boolean }) {
  const { envoyer } = useMagasin();
  const retard = enRetard(t, maintenant);
  const sous = t.echeance
    ? `${retard ? 'En retard · ' : ''}${dateCourteParis(t.echeance)} · ${heureParis(t.echeance)}${t.rappelMinutes !== null ? ` · rappel ${t.rappelMinutes} min avant` : ''}`
    : 'Sans échéance';
  return (
    <Ligne
      titre={t.titre}
      sousTitre={sous}
      attenue={t.faite}
      dernier={dernier}
      gauche={
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: t.faite }}
          accessibilityLabel={t.faite ? 'Marquer non faite' : 'Marquer faite'}
          hitSlop={10}
          onPress={() => {
            vibrer();
            envoyer({ type: 'tache/basculer', id: t.id });
          }}
        >
          <Icone nom={t.faite ? 'checkmark.circle.fill' : 'circle'} taille={24} couleur={t.faite ? C.hausse : retard ? C.baisse : C.texte2} />
        </Pressable>
      }
      onLongPress={() => confirmer('Supprimer cette tâche ?', t.titre, 'Supprimer', () => envoyer({ type: 'tache/supprimer', id: t.id }))}
    />
  );
}

/** Liste d'instruments. Tant que les cours en direct ne sont pas branchés (jalon 2),
 *  le prix affiché est « indisponible » ou le prix manuel, toujours daté. */
export function ListeInstruments({ segment, maintenant }: { segment: Instrument['segment']; maintenant: number }) {
  const { etat } = useMagasin();
  const liste = INSTRUMENTS.filter((i) => i.segment === segment);
  return (
    <Carte>
      {liste.map((i, n) => {
        const pm = etat.prixManuels[i.id];
        return (
          <Pressable
            key={i.id}
            onPress={() => router.push({ pathname: '/prix-manuel', params: { actif: i.id } })}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16 }, pressed && { backgroundColor: '#23242a' }]}
          >
            <View
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 12,
                paddingRight: 16,
                gap: 12,
                borderBottomWidth: n === liste.length - 1 ? 0 : 0.5,
                borderBottomColor: C.separateur,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontFamily: POLICE.gras, fontSize: 17 }}>{i.symbole}</T>
                <T style={{ color: C.texte2, fontSize: 14 }} nb={1}>
                  {i.nom}
                  {i.mention ? ` · ${i.mention}` : ''}
                </T>
                <T style={{ color: C.texte2, fontSize: 12 }} nb={1}>
                  {pm ? `Prix manuel · saisi ${compteARebours(pm.le, maintenant)}` : `Source : ${i.source}`}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T style={[{ fontFamily: POLICE.gras, fontSize: 17 }, CHIFFRES]}>{pm ? montant(pm.prix, i.devise, i.id === 'eurusd' ? 4 : 2) : '—'}</T>
                <Pastille texte={pm ? 'manuel' : 'indisponible'} tendance="neutre" />
              </View>
            </View>
          </Pressable>
        );
      })}
    </Carte>
  );
}

export function AvisCours() {
  return (
    <EtatVide texte="Cours en direct : jalon 2. En attendant, touche une ligne pour saisir un prix manuel. Il reste marqué « manuel » avec son heure de saisie." />
  );
}

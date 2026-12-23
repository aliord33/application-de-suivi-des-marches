import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { prochainEvenement, prochainesSessions } from '../../core/agenda';
import { perteMaximale, rapportGainRisque, resultatPosition } from '../../core/calculs';
import { montant, montantSigne, nombreFr, pourcentSigne } from '../../core/nombres';
import { tachesDuJour } from '../../core/taches';
import { compteARebours, dateLongueParis, heureParis } from '../../core/temps';
import { useMagasin, useMaintenant } from '../../store/Magasin';
import { BoutonRond, Carte, EtatVide, Ecran, Ligne, Pastille, Section, T } from '../../ui/base';
import { LigneEvenement, LigneTache } from '../../ui/blocs';
import { C, CHIFFRES, POLICE } from '../../ui/theme';

export default function Accueil() {
  const { etat } = useMagasin();
  const maintenant = useMaintenant();
  const pos = etat.positions.find((p) => p.actif === 'xag');
  const pm = pos ? etat.prixManuels[pos.actif] : undefined;
  const resultat = pos && pm ? resultatPosition(pos.sens, pos.unites, pos.prixEntree, pm.prix) : null;
  const sessions = prochainesSessions(maintenant);
  const annonce = prochainEvenement(etat.evenements, maintenant);
  const taches = tachesDuJour(etat.taches, maintenant);

  const enTete = (
    <Pressable onPress={() => router.push({ pathname: '/prix-manuel', params: { actif: 'xag' } })} style={{ alignItems: 'center', paddingTop: 22, paddingBottom: 4, gap: 6 }}>
      <T style={{ color: 'rgba(255,255,255,0.8)', fontFamily: POLICE.moyen, fontSize: 14 }}>Position argent · latent</T>
      <T style={[{ fontFamily: POLICE.gras, fontSize: 46, color: '#fff', letterSpacing: -1 }, CHIFFRES]}>
        {resultat === null ? '—' : montantSigne(resultat, 'USD')}
      </T>
      {resultat !== null && pos && pm ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pastille
            texte={`${resultat >= 0 ? '▲' : '▼'} ${pourcentSigne(((pm.prix - pos.prixEntree) / pos.prixEntree) * 100)}`}
            tendance={resultat > 0 ? 'hausse' : resultat < 0 ? 'baisse' : 'neutre'}
          />
          <T style={[{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }, CHIFFRES]}>
            prix manuel {nombreFr(pm.prix, 3)} $ · {compteARebours(pm.le, maintenant)}
          </T>
        </View>
      ) : (
        <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Prix indisponible. Touche pour saisir le prix du courtier.</T>
      )}
    </Pressable>
  );

  return (
    <Ecran
      segment="accueil"
      titre="Accueil"
      sousTitre={dateLongueParis(maintenant).replace(/^./, (c) => c.toUpperCase())}
      droite={<BoutonRond icone="gearshape.fill" libelle="Réglages" onPress={() => router.push('/reglages')} />}
      enTete={enTete}
    >
      <Section titre="Prochaine session">
        <Carte>
          {sessions.slice(0, 2).map((s, i) => (
            <Ligne
              key={s.session.id}
              titre={s.session.nom}
              sousTitre={`Ouverture ${heureParis(s.instant)}, heure de Paris`}
              droite={compteARebours(s.instant, maintenant).replace('dans ', '')}
              dernier={i === 1}
            />
          ))}
        </Carte>
      </Section>

      <Section titre="Prochaine annonce">
        {annonce ? (
          <Carte>
            <LigneEvenement e={annonce} maintenant={maintenant} dernier />
          </Carte>
        ) : (
          <EtatVide texte="Aucune annonce à venir. Ajoute-en une dans l’Agenda." />
        )}
      </Section>

      <Section titre="Alertes déclenchées">
        <EtatVide texte={`Aucune alerte déclenchée. ${etat.alertes.filter((a) => a.active).length} alertes prêtes ; la surveillance des prix arrive au jalon 2.`} />
      </Section>

      <Section
        titre="Tâches du jour"
        action={
          <Pressable onPress={() => router.push('/nouvelle-tache')} hitSlop={8}>
            <T style={{ color: C.texte2, fontFamily: POLICE.moyen }}>Ajouter</T>
          </Pressable>
        }
      >
        {taches.length ? (
          <Carte>
            {taches.map((t, i) => (
              <LigneTache key={t.id} t={t} maintenant={maintenant} dernier={i === taches.length - 1} />
            ))}
          </Carte>
        ) : (
          <EtatVide texte="Aucune tâche aujourd’hui. Ajoute-en une." />
        )}
      </Section>

      {pos ? (
        <Section titre="Niveaux à surveiller · argent">
          <Carte>
            <Ligne titre="Entrée" sousTitre={`${pos.sens === 'achat' ? 'Achat' : 'Vente'} ${pos.instrument} · ${pos.unites} unités · levier x${pos.levier}`} droite={montant(pos.prixEntree, 'USD', 3)} />
            <Ligne
              titre="Stop"
              sousTitre={`Perte si touché : ${montantSigne(-perteMaximale(pos.sens, pos.unites, pos.prixEntree, pos.stop), 'USD')}`}
              droite={montant(pos.stop, 'USD')}
            />
            {pos.objectifs.map((o, i) => (
              <Ligne
                key={o}
                titre={`Objectif ${i + 1}`}
                sousTitre={`${montantSigne(resultatPosition(pos.sens, pos.unites, pos.prixEntree, o), 'USD')} · gain/risque ${nombreFr(rapportGainRisque(pos.prixEntree, pos.stop, o), 2)}`}
                droite={montant(o, 'USD')}
                dernier={i === pos.objectifs.length - 1}
              />
            ))}
          </Carte>
          <T style={{ color: C.texte2, fontSize: 12, paddingHorizontal: 4 }}>
            Calculs indicatifs à partir de tes niveaux. Le prix de référence pour le stop est celui de ton courtier. Ce n’est pas un conseil.
          </T>
        </Section>
      ) : null}
    </Ecran>
  );
}

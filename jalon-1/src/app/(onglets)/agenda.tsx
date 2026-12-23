import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { finEvenement, instantEvenement, trierEvenements } from '../../core/agenda';
import { trierTaches } from '../../core/taches';
import { cleJourParis, dateLongueParis } from '../../core/temps';
import { useMagasin, useMaintenant } from '../../store/Magasin';
import { BoutonRond, Carte, EtatVide, Ecran, Section, T, vibrer } from '../../ui/base';
import { LigneEvenement, LigneTache } from '../../ui/blocs';
import { C, POLICE } from '../../ui/theme';

type Vue = 'annonces' | 'taches';

export default function Agenda() {
  const { etat } = useMagasin();
  const maintenant = useMaintenant();
  const [vue, setVue] = useState<Vue>('annonces');

  const aVenir = trierEvenements(etat.evenements).filter((e) => finEvenement(e) > maintenant);
  const passes = etat.evenements.length - aVenir.length;
  const parJour = new Map<string, typeof aVenir>();
  for (const e of aVenir) {
    const k = cleJourParis(instantEvenement(e));
    parJour.set(k, [...(parJour.get(k) ?? []), e]);
  }
  const taches = trierTaches(etat.taches);

  const selecteur = (
    <View style={{ flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 12, padding: 3, marginHorizontal: 16, marginTop: 16 }}>
      {(['annonces', 'taches'] as Vue[]).map((v) => (
        <Pressable
          key={v}
          accessibilityRole="tab"
          accessibilityState={{ selected: vue === v }}
          onPress={() => {
            vibrer();
            setVue(v);
          }}
          style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: vue === v ? C.actifFond : 'transparent' }}
        >
          <T style={{ fontFamily: POLICE.moyen, fontSize: 14, color: vue === v ? C.actifTexte : C.texte }}>
            {v === 'annonces' ? `Annonces (${aVenir.length})` : `Tâches (${etat.taches.filter((t) => !t.faite).length})`}
          </T>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Ecran
      segment="agenda"
      titre="Agenda"
      sousTitre="Heures de Paris"
      droite={
        <BoutonRond
          icone="plus"
          libelle={vue === 'annonces' ? 'Ajouter un rendez-vous' : 'Ajouter une tâche'}
          onPress={() => router.push(vue === 'annonces' ? '/nouvel-evenement' : '/nouvelle-tache')}
        />
      }
      enTete={selecteur}
    >
      {vue === 'annonces' ? (
        <>
          {aVenir.length === 0 ? <EtatVide texte="Aucune annonce à venir. Ajoute un rendez-vous avec +." /> : null}
          {[...parJour.entries()].map(([k, liste]) => (
            <Section key={k} titre={dateLongueParis(instantEvenement(liste[0])).replace(/^./, (c) => c.toUpperCase())}>
              <Carte>
                {liste.map((e, i) => (
                  <LigneEvenement key={e.id} e={e} maintenant={maintenant} dernier={i === liste.length - 1} supprimable />
                ))}
              </Carte>
            </Section>
          ))}
          <T style={{ color: C.texte2, fontSize: 13, paddingHorizontal: 4 }}>
            {passes > 0 ? `${passes} rendez-vous passé${passes > 1 ? 's' : ''} masqué${passes > 1 ? 's' : ''}. ` : ''}
            Appui long sur une ligne pour la supprimer. Les dates 2027 de la Fed, de la BCE, de l’emploi et de l’inflation US restent à importer.
          </T>
        </>
      ) : taches.length ? (
        <>
          <Carte>
            {taches.map((t, i) => (
              <LigneTache key={t.id} t={t} maintenant={maintenant} dernier={i === taches.length - 1} />
            ))}
          </Carte>
          <T style={{ color: C.texte2, fontSize: 13, paddingHorizontal: 4 }}>Touche le cercle pour cocher. Appui long pour supprimer.</T>
        </>
      ) : (
        <EtatVide texte="Aucune tâche. Ajoute-en une avec +." />
      )}
    </Ecran>
  );
}

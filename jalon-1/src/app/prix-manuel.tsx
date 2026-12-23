import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { compteARebours } from '../core/temps';
import { lireNombre } from '../core/saisie';
import { INSTRUMENTS } from '../data/depart';
import { useMagasin } from '../store/Magasin';
import { Bouton, T } from '../ui/base';
import { Champ, Feuille } from '../ui/formulaire';
import { C } from '../ui/theme';

export default function PrixManuel() {
  const { actif } = useLocalSearchParams<{ actif: string }>();
  const { etat, envoyer } = useMagasin();
  const inst = INSTRUMENTS.find((i) => i.id === actif);
  const actuel = actif ? etat.prixManuels[actif] : undefined;
  const [texte, setTexte] = useState(actuel ? String(actuel.prix).replace('.', ',') : '');
  const [essai, setEssai] = useState(false);
  if (!inst) return null;
  const prix = lireNombre(texte);

  return (
    <Feuille>
      <T style={{ fontSize: 20 }}>
        {inst.nom} · {inst.symbole}
      </T>
      <T style={{ color: C.texte2, fontSize: 14 }}>
        Secours quand la source ne répond pas. Pour l’argent, saisis le prix de ton courtier : c’est lui qui compte pour le stop.
        {actuel ? ` Dernière saisie ${compteARebours(actuel.le, Date.now())}.` : ''}
      </T>
      <Champ
        libelle={`Prix (${inst.devise})`}
        valeur={texte}
        onChange={setTexte}
        clavier="decimal-pad"
        indication="42,655"
        autoFocus
        erreur={essai && (prix === null || prix <= 0) ? 'Saisis un prix positif, par exemple 42,655.' : null}
      />
      <Bouton
        libelle="Enregistrer le prix"
        onPress={() => {
          setEssai(true);
          if (prix === null || prix <= 0) return;
          envoyer({ type: 'prix/manuel', actif: inst.id, prix, le: Date.now() });
          router.back();
        }}
      />
      {actuel ? (
        <Bouton
          discret
          libelle="Effacer le prix manuel"
          onPress={() => {
            envoyer({ type: 'prix/effacer', actif: inst.id });
            router.back();
          }}
        />
      ) : null}
    </Feuille>
  );
}

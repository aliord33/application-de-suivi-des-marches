import { useMaintenant } from '../../store/Magasin';
import { Ecran, EtatVide, Section } from '../../ui/base';
import { AvisCours, ListeInstruments } from '../../ui/blocs';

export default function Segment() {
  const maintenant = useMaintenant();
  return (
    <Ecran segment="actions" titre="Actions" sousTitre="Liste de suivi">
      <Section titre="Cours">
        <ListeInstruments segment="actions" maintenant={maintenant} />
      </Section>
      <AvisCours />
      <Section titre="Hors Bourse">
        <EtatVide texte="Anthropic n’est pas cotée : pas de cours. Notes et actualités : jalon 5." />
      </Section>
    </Ecran>
  );
}

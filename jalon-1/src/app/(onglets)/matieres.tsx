import { useMaintenant } from '../../store/Magasin';
import { Ecran, Section } from '../../ui/base';
import { AvisCours, ListeInstruments } from '../../ui/blocs';

export default function Segment() {
  const maintenant = useMaintenant();
  return (
    <Ecran segment="matieres" titre="Matières" sousTitre="Métaux et change">
      <Section titre="Cours">
        <ListeInstruments segment="matieres" maintenant={maintenant} />
      </Section>
      <AvisCours />

    </Ecran>
  );
}

import { useMaintenant } from '../../store/Magasin';
import { Ecran, Section } from '../../ui/base';
import { AvisCours, ListeInstruments } from '../../ui/blocs';

export default function Segment() {
  const maintenant = useMaintenant();
  return (
    <Ecran segment="cryptos" titre="Cryptos" sousTitre="Bitcoin, Solana, Ethereum">
      <Section titre="Cours">
        <ListeInstruments segment="cryptos" maintenant={maintenant} />
      </Section>
      <AvisCours />

    </Ecran>
  );
}

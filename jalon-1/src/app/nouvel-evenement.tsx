import { router } from 'expo-router';
import { useState } from 'react';
import { HEURE_HABITUELLE, LIBELLE_CATEGORIE, type Categorie } from '../core/agenda';
import { lireDate, lireHeure } from '../core/saisie';
import { LIBELLE_ZONE, paris, type Zone } from '../core/temps';
import { nouvelId } from '../store/etat';
import { useMagasin } from '../store/Magasin';
import { demanderAutorisation } from '../store/rappels';
import { Bouton, T } from '../ui/base';
import { horaireEvenement } from '../ui/blocs';
import { Champ, Choix, Feuille } from '../ui/formulaire';
import { C } from '../ui/theme';

const deux = (n: number) => String(n).padStart(2, '0');
const CATEGORIES: Categorie[] = ['fed', 'bce', 'boe', 'boj', 'emploi_us', 'inflation_us', 'g20', 'autre'];
const TITRES: Record<Categorie, string> = {
  fed: 'Décision de la Fed',
  bce: 'Décision de la BCE',
  boe: 'Décision de la BoE',
  boj: 'Décision de la BoJ',
  emploi_us: 'Emploi US (NFP)',
  inflation_us: 'Inflation US (CPI)',
  g20: 'Sommet du G20',
  autre: '',
};

export default function NouvelEvenement() {
  const { envoyer } = useMagasin();
  const auj = paris(Date.now());
  const [categorie, setCategorie] = useState<Categorie>('fed');
  const [titre, setTitre] = useState(TITRES.fed);
  const [zone, setZone] = useState<Zone>('America/New_York');
  const [date, setDate] = useState(`${deux(auj.jour)}/${deux(auj.mois)}/${auj.annee}`);
  const [heure, setHeure] = useState('14:00');
  const [journee, setJournee] = useState(false);
  const [rappel, setRappel] = useState<number | null>(30);
  const [essai, setEssai] = useState(false);

  const changerCategorie = (c: Categorie) => {
    setCategorie(c);
    setTitre(TITRES[c]);
    const h = HEURE_HABITUELLE[c];
    if (h) {
      setZone(h.zone);
      setHeure(`${deux(h.heure)}:${deux(h.minute)}`);
      setJournee(false);
    } else if (c === 'g20') {
      setJournee(true);
    } else if (c === 'boj') {
      setZone('Asia/Tokyo');
      setHeure('12:00');
      setJournee(false);
    }
  };

  const d = lireDate(date, auj.annee);
  const h = lireHeure(heure);
  const brouillon =
    d && (journee || h)
      ? {
          id: 'x',
          titre,
          categorie,
          zone,
          local: { ...d, ...(h ?? { heure: 0, minute: 0 }) },
          journeeEntiere: journee,
          heureApprox: categorie === 'boj',
          rappelMinutes: journee ? null : rappel,
        }
      : null;

  const enregistrer = async () => {
    setEssai(true);
    if (!titre.trim() || !brouillon) return;
    envoyer({ type: 'evenement/ajouter', evenement: { ...brouillon, id: nouvelId(), titre: titre.trim() } });
    if (brouillon.rappelMinutes !== null) await demanderAutorisation().catch(() => false);
    router.back();
  };

  return (
    <Feuille>
      <Choix libelle="Type" valeur={categorie} onChange={changerCategorie} options={CATEGORIES.map((c) => ({ v: c, t: LIBELLE_CATEGORIE[c] }))} />
      <Champ libelle="Titre" valeur={titre} onChange={setTitre} erreur={essai && !titre.trim() ? 'Donne un titre.' : null} />
      <Champ libelle="Date (JJ/MM/AAAA)" valeur={date} onChange={setDate} clavier="numbers-and-punctuation" erreur={essai && !d ? 'Date au format JJ/MM/AAAA.' : null} />
      <Choix
        libelle="Horaire"
        valeur={journee ? 'j' : 'h'}
        onChange={(v) => setJournee(v === 'j')}
        options={[
          { v: 'h', t: 'À une heure précise' },
          { v: 'j', t: 'Toute la journée' },
        ]}
      />
      {!journee ? (
        <>
          <Choix
            libelle="Heure saisie dans le fuseau de"
            valeur={zone}
            onChange={setZone}
            options={(Object.keys(LIBELLE_ZONE) as Zone[]).map((z) => ({ v: z, t: LIBELLE_ZONE[z] }))}
          />
          <Champ libelle={`Heure de ${LIBELLE_ZONE[zone]} (HH:MM)`} valeur={heure} onChange={setHeure} clavier="numbers-and-punctuation" erreur={essai && !h ? 'Heure au format HH:MM.' : null} />
          <Choix
            libelle="Rappel sonore"
            valeur={rappel}
            onChange={setRappel}
            options={[
              { v: null, t: 'Aucun' },
              { v: 15, t: '15 min avant' },
              { v: 30, t: '30 min avant' },
              { v: 60, t: '1 h avant' },
            ]}
          />
        </>
      ) : null}
      {brouillon ? <T style={{ color: C.texte2, fontSize: 14 }}>À Paris : {horaireEvenement(brouillon)}</T> : null}
      <Bouton libelle="Ajouter le rendez-vous" onPress={enregistrer} />
    </Feuille>
  );
}

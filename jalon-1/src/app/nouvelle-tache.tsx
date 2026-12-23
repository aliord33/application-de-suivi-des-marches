import { router } from 'expo-router';
import { useState } from 'react';
import { lireDate, lireHeure } from '../core/saisie';
import { ajouterJours, paris, versUtc } from '../core/temps';
import { nouvelId } from '../store/etat';
import { useMagasin } from '../store/Magasin';
import { demanderAutorisation } from '../store/rappels';
import { Bouton } from '../ui/base';
import { Champ, Choix, Feuille } from '../ui/formulaire';

const deux = (n: number) => String(n).padStart(2, '0');

export default function NouvelleTache() {
  const { envoyer } = useMagasin();
  const auj = paris(Date.now());
  const fmt = (j: { annee: number; mois: number; jour: number }) => `${deux(j.jour)}/${deux(j.mois)}/${j.annee}`;
  const [titre, setTitre] = useState('');
  const [date, setDate] = useState(fmt(auj));
  const [heure, setHeure] = useState('18:00');
  const [avecEcheance, setAvecEcheance] = useState(true);
  const [rappel, setRappel] = useState<number | null>(15);
  const [essai, setEssai] = useState(false);

  const d = lireDate(date, auj.annee);
  const h = lireHeure(heure);
  const erreurTitre = essai && !titre.trim() ? 'Donne un titre.' : null;
  const erreurDate = essai && avecEcheance && !d ? 'Date au format JJ/MM/AAAA.' : null;
  const erreurHeure = essai && avecEcheance && !h ? 'Heure au format HH:MM.' : null;

  const enregistrer = async () => {
    setEssai(true);
    if (!titre.trim() || (avecEcheance && (!d || !h))) return;
    const echeance = avecEcheance && d && h ? versUtc('Europe/Paris', { ...d, ...h }) : null;
    envoyer({
      type: 'tache/ajouter',
      tache: { id: nouvelId(), titre: titre.trim(), echeance, rappelMinutes: echeance ? rappel : null, faite: false, creeLe: Date.now() },
    });
    if (echeance && rappel !== null) await demanderAutorisation().catch(() => false);
    router.back();
  };

  return (
    <Feuille>
      <Champ libelle="Titre" valeur={titre} onChange={setTitre} indication="Vérifier le stop argent" erreur={erreurTitre} autoFocus />
      <Choix
        libelle="Échéance"
        valeur={avecEcheance ? 'oui' : 'non'}
        onChange={(v) => setAvecEcheance(v === 'oui')}
        options={[
          { v: 'oui', t: 'Avec échéance' },
          { v: 'non', t: 'Sans échéance' },
        ]}
      />
      {avecEcheance ? (
        <>
          <Choix
            libelle="Jour"
            valeur={date}
            onChange={setDate}
            options={[
              { v: fmt(auj), t: 'Aujourd’hui' },
              { v: fmt(ajouterJours('Europe/Paris', auj, 1)), t: 'Demain' },
            ]}
          />
          <Champ libelle="Date (JJ/MM/AAAA)" valeur={date} onChange={setDate} clavier="numbers-and-punctuation" erreur={erreurDate} />
          <Champ libelle="Heure de Paris (HH:MM)" valeur={heure} onChange={setHeure} clavier="numbers-and-punctuation" erreur={erreurHeure} />
          <Choix
            libelle="Rappel"
            valeur={rappel}
            onChange={setRappel}
            options={[
              { v: null, t: 'Aucun' },
              { v: 0, t: 'À l’heure' },
              { v: 15, t: '15 min avant' },
              { v: 60, t: '1 h avant' },
            ]}
          />
        </>
      ) : null}
      <Bouton libelle="Ajouter la tâche" onPress={enregistrer} />
    </Feuille>
  );
}

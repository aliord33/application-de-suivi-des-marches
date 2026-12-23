import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform } from 'react-native';
import { montant } from '../core/nombres';
import { useMagasin } from '../store/Magasin';
import { demanderAutorisation, rappelsAVenir } from '../store/rappels';
import { Bouton, Carte, Ligne, Section, T } from '../ui/base';
import { confirmer } from '../ui/blocs';
import { Feuille } from '../ui/formulaire';
import { C } from '../ui/theme';

export default function Reglages() {
  const { etat, envoyer } = useMagasin();
  const [message, setMessage] = useState<string | null>(null);
  const r = etat.reglages;

  const exporter = async () => {
    const json = JSON.stringify({ exporteLe: new Date().toISOString(), ...etat }, null, 2);
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'atelier-marches.json';
      a.click();
      return;
    }
    const f = new File(Paths.cache, 'atelier-marches.json');
    f.write(json);
    await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Exporter mes données' });
  };

  return (
    <Feuille>
      <Section titre="Notifications">
        <Carte>
          <Ligne titre="Ne pas déranger" sousTitre="Rappels sans son pendant cette plage" droite={`${r.silenceDebut} – ${r.silenceFin}`} />
          <Ligne titre="Rappels programmés" sousTitre="Tâches et annonces à venir" droite={String(rappelsAVenir(etat, Date.now()).length)} dernier />
        </Carte>
        <Bouton
          discret
          libelle="Autoriser les notifications"
          onPress={async () => {
            const ok = await demanderAutorisation().catch(() => false);
            setMessage(ok ? 'Notifications autorisées.' : Platform.OS === 'web' ? 'Indisponible dans le navigateur.' : 'Refusé. Modifie-le dans Réglages > Notifications.');
          }}
        />
        {message ? <T style={{ color: C.texte2, fontSize: 14 }}>{message}</T> : null}
      </Section>

      <Section titre="Risque">
        <Carte>
          <Ligne titre="Plafond par trade" droite={montant(r.plafondRisqueParTrade, 'EUR')} />
          <Ligne titre="Plafond cumulé" droite={montant(r.plafondRisqueCumule, 'EUR')} dernier />
        </Carte>
      </Section>

      <Section titre="Données">
        <T style={{ color: C.texte2, fontSize: 14 }}>Tes données restent sur ce téléphone. Aucune connexion à un compte de courtage.</T>
        <Bouton libelle="Exporter en JSON" onPress={exporter} />
        <Bouton
          discret
          libelle="Revenir aux données de départ"
          onPress={() => confirmer('Tout réinitialiser ?', 'Tâches, rendez-vous et prix manuels seront remplacés par les données de départ.', 'Réinitialiser', () => envoyer({ type: 'reinitialiser' }))}
        />
      </Section>
      <T style={{ color: C.texte2, fontSize: 12 }}>Prix indicatifs. L’application ne passe aucun ordre et ne donne aucun conseil d’investissement.</T>
    </Feuille>
  );
}

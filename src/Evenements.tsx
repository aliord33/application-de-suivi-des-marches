/** Cartes « Événements de marché » (du jour, heure de Paris) et « Ce qui fait bouger le marché ». */
import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Carte, CHIFFRES, C, Text } from './ui';
import { compteARebours, dateLongueParis, heureParis } from './core/temps';
import { CE_QUI_FAIT_BOUGER, evenementsDuJour, MENTION_INFO } from './evenementsJour';

export function EvenementsMarche({ maintenant }: { maintenant: number }) {
  const { evenements, infos } = evenementsDuJour(maintenant);
  return (<>
    <Carte titre={`ÉVÉNEMENTS DE MARCHÉ · ${dateLongueParis(maintenant).toUpperCase()}`}>
      {evenements.map((e, i) => {
        const passe = e.instant <= maintenant;
        return (
          <View key={e.id} style={[st.ligne, i === 0 && { borderTopWidth: 0 }]}>
            <View style={{ width: 92 }}>
              <Text style={[{ fontSize: 18, fontWeight: '700', color: passe ? C.texte2 : C.texte }, CHIFFRES]}>{heureParis(e.instant)}</Text>
              <Text style={[{ fontSize: 11, color: C.texte2 }, CHIFFRES]}>{e.heureLocale}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Text style={{ fontWeight: '600', color: passe ? C.texte2 : C.texte }}>{e.titre}</Text>
                {e.etiquette ? <View style={st.etiquette}><Text style={{ fontSize: 11, fontWeight: '700', color: C.alerte }}>{e.etiquette}</Text></View> : null}
              </View>
              {e.note ? <Text style={{ fontSize: 12, color: C.texte2 }}>{e.note}</Text> : null}
              <Text style={{ fontSize: 12, fontWeight: '600', color: passe ? C.texte2 : C.texte }}>{passe ? 'passé' : compteARebours(e.instant, maintenant)}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                {e.liens.map((l) => (
                  <Pressable key={l.url} hitSlop={6} onPress={() => Linking.openURL(l.url).catch(() => undefined)} style={[st.lien, l.officiel && st.officiel]}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: l.officiel ? C.texte : C.texte2 }}>{l.libelle} ↗</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        );
      })}
      {infos.map((t) => <Text key={t} style={{ fontSize: 13, color: C.texte2, lineHeight: 18 }}>{t}</Text>)}
      <Text style={st.petit}>Heures de Paris, avec l’heure locale de la place à côté. Changements d’heure compris. Liens : sources officielles en clair, actualité en gris (sites externes, parfois payants).</Text>
    </Carte>

    <Carte titre="CE QUI FAIT BOUGER LE MARCHÉ">
      {CE_QUI_FAIT_BOUGER.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: C.texte2, lineHeight: 20 }}>•</Text>
          <Text style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{t}</Text>
        </View>
      ))}
      <Text style={[st.petit, { color: C.alerte }]}>{MENTION_INFO}</Text>
    </Carte>
  </>);
}

const st = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: 10, paddingTop: 12, marginTop: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.sep },
  etiquette: { backgroundColor: C.alerteFond, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  lien: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: C.neutreFond },
  officiel: { backgroundColor: '#2b2c33', borderWidth: StyleSheet.hairlineWidth, borderColor: '#4a4c55' },
  petit: { fontSize: 12, color: C.texte2, lineHeight: 17, marginTop: 4 },
});

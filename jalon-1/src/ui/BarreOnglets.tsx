import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { SFSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icone } from './Icone';
import { T, vibrer } from './base';
import { C, POLICE } from './theme';

const ONGLETS: Record<string, { libelle: string; icone: SFSymbol }> = {
  index: { libelle: 'Accueil', icone: 'house.fill' },
  actions: { libelle: 'Actions', icone: 'chart.line.uptrend.xyaxis' },
  matieres: { libelle: 'Matières', icone: 'cube.fill' },
  cryptos: { libelle: 'Cryptos', icone: 'bitcoinsign.circle.fill' },
  agenda: { libelle: 'Agenda', icone: 'calendar' },
};

/** Barre d'onglets flottante en pilule (section 17 C / 18). */
export function BarreOnglets({ state, navigateToTab }: BottomTabBarProps) {
  const ins = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.conteneur, { bottom: Math.max(ins.bottom, 12) }]}>
      <View style={styles.pilule}>
        {state.routes.map((route, i) => {
          const o = ONGLETS[route.name];
          if (!o) return null;
          const actif = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: actif }}
              accessibilityLabel={o.libelle}
              onPress={() => {
                if (!actif) {
                  vibrer();
                  navigateToTab(route.key);
                }
              }}
              style={[styles.onglet, actif && styles.ongletActif]}
            >
              <Icone nom={o.icone} taille={18} couleur={actif ? C.actifTexte : C.texte2} />
              <T style={[styles.libelle, { color: actif ? C.actifTexte : C.texte2 }]} nb={1}>
                {o.libelle}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pilule: {
    flexDirection: 'row',
    backgroundColor: C.barre,
    borderRadius: 32,
    padding: 5,
    gap: 2,
    marginHorizontal: 10,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  onglet: { alignItems: 'center', justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 9, borderRadius: 26, gap: 2, minWidth: 62 },
  ongletActif: { backgroundColor: C.actifFond },
  libelle: { fontFamily: POLICE.moyen, fontSize: 11 },
});

import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'expo-symbols';
import { C, CHIFFRES, DEGRADES, MARGE, POLICE, RAYON, type Segment } from './theme';
import { Icone } from './Icone';

export const vibrer = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export function T({ style, children, nb, ...p }: { style?: TextStyle | TextStyle[]; children: ReactNode; nb?: number; selectable?: boolean }) {
  return (
    <Text style={[styles.texte, style as TextStyle]} numberOfLines={nb} {...p}>
      {children}
    </Text>
  );
}

/** Écran d'un segment : en-tête en dégradé avec grand titre, puis contenu défilant. */
export function Ecran({
  segment,
  titre,
  sousTitre,
  droite,
  enTete,
  children,
}: {
  segment: Segment;
  titre: string;
  sousTitre?: string;
  droite?: ReactNode;
  enTete?: ReactNode;
  children: ReactNode;
}) {
  const ins = useSafeAreaInsets();
  const [c1, c2] = DEGRADES[segment];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.fond }}
      contentContainerStyle={{ paddingBottom: ins.bottom + 110 }}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient colors={[c1, c2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: ins.top + 12 }}>
        <View style={styles.enTeteLigne}>
          <View style={{ flex: 1 }}>
            <T style={styles.grandTitre}>{titre}</T>
            {sousTitre ? <T style={styles.sousTitre}>{sousTitre}</T> : null}
          </View>
          {droite}
        </View>
        {enTete}
        {/* fondu vers le fond de page */}
        <LinearGradient colors={['rgba(12,12,15,0)', C.fond]} style={{ height: 36 }} />
      </LinearGradient>
      <View style={{ paddingHorizontal: MARGE, gap: 22 }}>{children}</View>
    </ScrollView>
  );
}

export function BoutonRond({ icone, onPress, libelle }: { icone: SFSymbol; onPress: () => void; libelle: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      onPress={() => {
        vibrer();
        onPress();
      }}
      style={({ pressed }) => [styles.boutonRond, pressed && { opacity: 0.6 }]}
    >
      <Icone nom={icone} taille={18} couleur={C.texte} />
    </Pressable>
  );
}

export function Section({ titre, action, children }: { titre: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.sectionTitre}>
        <T style={styles.titreSection}>{titre}</T>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Carte({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.carte, style]}>{children}</View>;
}

export function Ligne({
  titre,
  sousTitre,
  droite,
  droite2,
  gauche,
  onPress,
  onLongPress,
  dernier,
  attenue,
}: {
  titre: string;
  sousTitre?: string;
  droite?: string;
  droite2?: string;
  gauche?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  dernier?: boolean;
  attenue?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={({ pressed }) => [styles.ligne, pressed && { backgroundColor: '#23242a' }]}
    >
      {gauche}
      <View style={[styles.ligneCorps, !dernier && styles.ligneSep]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={[styles.ligneTitre, attenue ? { color: C.texte2, textDecorationLine: 'line-through' } : {}]} nb={2}>
            {titre}
          </T>
          {sousTitre ? <T style={styles.ligneSous} nb={2}>{sousTitre}</T> : null}
        </View>
        {droite || droite2 ? (
          <View style={{ alignItems: 'flex-end', gap: 2, maxWidth: '45%' }}>
            {droite ? <T style={[styles.ligneTitre, CHIFFRES]}>{droite}</T> : null}
            {droite2 ? <T style={[styles.ligneSous, CHIFFRES]}>{droite2}</T> : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function EtatVide({ texte }: { texte: string }) {
  return (
    <Carte style={{ paddingVertical: 18, paddingHorizontal: 16 }}>
      <T style={{ color: C.texte2, fontSize: 15 }}>{texte}</T>
    </Carte>
  );
}

export type Tendance = 'hausse' | 'baisse' | 'neutre';
export function Pastille({ texte, tendance }: { texte: string; tendance: Tendance }) {
  const coul = { hausse: [C.hausse, C.hausseFond], baisse: [C.baisse, C.baisseFond], neutre: [C.neutre, C.neutreFond] }[tendance];
  return (
    <View style={[styles.pastille, { backgroundColor: coul[1] }]}>
      <T style={[{ color: coul[0], fontFamily: POLICE.moyen, fontSize: 13 }, CHIFFRES]}>{texte}</T>
    </View>
  );
}

/** Bouton principal pleine largeur (verbe d'action). */
export function Bouton({ libelle, onPress, discret, desactive }: { libelle: string; onPress: () => void; discret?: boolean; desactive?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={desactive}
      onPress={() => {
        vibrer();
        onPress();
      }}
      style={({ pressed }) => [
        styles.bouton,
        discret ? { backgroundColor: C.carte } : { backgroundColor: C.actifFond },
        (pressed || desactive) && { opacity: 0.5 },
      ]}
    >
      <T style={{ fontFamily: POLICE.gras, fontSize: 16, color: discret ? C.texte : C.actifTexte }}>{libelle}</T>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  texte: { color: C.texte, fontFamily: POLICE.regulier, fontSize: 16 },
  enTeteLigne: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: MARGE, gap: 12 },
  grandTitre: { fontFamily: POLICE.gras, fontSize: 34, color: '#fff', letterSpacing: -0.5 },
  sousTitre: { fontFamily: POLICE.moyen, fontSize: 15, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  boutonRond: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  sectionTitre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  titreSection: { fontFamily: POLICE.gras, fontSize: 20 },
  carte: { backgroundColor: C.carte, borderRadius: RAYON, overflow: 'hidden' },
  ligne: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 12 },
  ligneCorps: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingRight: 16, gap: 12, minHeight: 56 },
  ligneSep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.separateur },
  ligneTitre: { fontFamily: POLICE.moyen, fontSize: 16 },
  ligneSous: { fontSize: 14, color: C.texte2 },
  pastille: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-end' },
  bouton: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});

import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View, type TextProps } from 'react-native';

export const C = {
  fond: '#0c0c0f', carte: '#1b1c21', sep: '#2b2c33', texte: '#f4f4f6', texte2: '#9b9eab',
  hausse: '#3ddc84', hausseFond: '#12331f', baisse: '#ff6b75', baisseFond: '#3a161a', neutre: '#9b9eab', neutreFond: '#2a2b32',
  alerte: '#ffb547', alerteFond: '#3a2a12',
};
export const CHIFFRES = { fontVariant: ['tabular-nums' as const] };

export const Text = (p: TextProps) => <RNText {...p} style={[{ color: C.texte }, p.style]} />;

export function Carte({ titre, action, children }: { titre: string; action?: { libelle: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={s.carte}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={s.t}>{titre}</Text>
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={10}>
            <Text style={{ color: C.texte, fontWeight: '600', fontSize: 14 }}>{action.libelle}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Ligne({ g, d, d2, couleur }: { g: string; d: string; d2?: string; couleur?: string }) {
  return (
    <View style={s.kv}>
      <Text style={{ color: C.texte2, fontSize: 14, flex: 1 }}>{g}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[{ fontWeight: '700', fontSize: 15, color: couleur ?? C.texte }, CHIFFRES]}>{d}</Text>
        {d2 ? <Text style={{ color: C.texte2, fontSize: 12 }}>{d2}</Text> : null}
      </View>
    </View>
  );
}

export function Bouton({ libelle, onPress, discret }: { libelle: string; onPress: () => void; discret?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, discret && { backgroundColor: '#2a2b32' }, pressed && { opacity: 0.6 }]}>
      <Text style={{ color: discret ? C.texte : '#14151a', fontWeight: '700' }}>{libelle}</Text>
    </Pressable>
  );
}

export function Vide({ texte }: { texte: string }) {
  return <Text style={{ color: C.texte2, fontSize: 14, paddingVertical: 6 }}>{texte}</Text>;
}

/** Feuille qui monte du bas (formulaire). */
export function Feuille({ visible, titre, onFermer, children }: { visible: boolean; titre: string; onFermer: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onFermer}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.carte }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.sep }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>{titre}</Text>
          <Pressable onPress={onFermer} hitSlop={10}><Text style={{ color: C.texte2, fontSize: 16 }}>Annuler</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Champ({ libelle, valeur, onChange, indication, erreur, aide, texte }: { libelle: string; valeur: string; onChange: (v: string) => void; indication?: string; erreur?: string | null; aide?: string; texte?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.texte2, fontSize: 13, fontWeight: '600' }}>{libelle}</Text>
      <TextInput
        value={valeur}
        onChangeText={onChange}
        placeholder={indication}
        placeholderTextColor="#5d606b"
        keyboardType={texte ? 'default' : 'numbers-and-punctuation'}
        keyboardAppearance="dark"
        autoCorrect={!!texte}
        style={[s.in, CHIFFRES, erreur ? { borderColor: C.baisse } : null]}
      />
      {erreur ? <Text style={{ color: C.baisse, fontSize: 13 }}>{erreur}</Text> : aide ? <Text style={{ color: C.texte2, fontSize: 12 }}>{aide}</Text> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  carte: { backgroundColor: C.carte, borderRadius: 20, padding: 16 },
  t: { fontSize: 11, letterSpacing: 1, fontWeight: '700', color: C.texte2 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep, gap: 12 },
  btn: { backgroundColor: '#fff', borderRadius: 999, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  in: { backgroundColor: '#101014', color: C.texte, borderRadius: 12, padding: 12, fontSize: 17, borderWidth: 1, borderColor: 'transparent' },
});

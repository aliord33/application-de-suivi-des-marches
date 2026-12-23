import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T, vibrer } from './base';
import { C, CHIFFRES, POLICE } from './theme';

export function Feuille({ children }: { children: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.carte }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: ins.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Champ({
  libelle,
  valeur,
  onChange,
  indication,
  clavier,
  erreur,
  autoFocus,
}: {
  libelle: string;
  valeur: string;
  onChange: (s: string) => void;
  indication?: string;
  clavier?: KeyboardTypeOptions;
  erreur?: string | null;
  autoFocus?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <T style={{ color: C.texte2, fontSize: 13, fontFamily: POLICE.moyen }}>{libelle}</T>
      <TextInput
        value={valeur}
        onChangeText={onChange}
        placeholder={indication}
        placeholderTextColor="#5d606b"
        keyboardType={clavier}
        autoFocus={autoFocus}
        keyboardAppearance="dark"
        style={[
          {
            backgroundColor: C.fond,
            color: C.texte,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 17,
            fontFamily: POLICE.regulier,
            borderWidth: 1,
            borderColor: erreur ? C.baisse : 'transparent',
          },
          CHIFFRES,
        ]}
      />
      {erreur ? <T style={{ color: C.baisse, fontSize: 13 }}>{erreur}</T> : null}
    </View>
  );
}

export function Choix<V extends string | number | null>({
  libelle,
  options,
  valeur,
  onChange,
}: {
  libelle: string;
  options: { v: V; t: string }[];
  valeur: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <T style={{ color: C.texte2, fontSize: 13, fontFamily: POLICE.moyen }}>{libelle}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const actif = o.v === valeur;
          return (
            <Pressable
              key={String(o.v)}
              accessibilityRole="radio"
              accessibilityState={{ selected: actif }}
              onPress={() => {
                vibrer();
                onChange(o.v);
              }}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: actif ? C.actifFond : C.fond }}
            >
              <T style={{ fontSize: 14, fontFamily: POLICE.moyen, color: actif ? C.actifTexte : C.texte }}>{o.t}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

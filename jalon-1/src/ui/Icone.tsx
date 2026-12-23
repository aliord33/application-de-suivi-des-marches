import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Platform, Text } from 'react-native';

/** Repli texte hors iOS (web de développement, Android). */
const REPLIS: Partial<Record<string, string>> = {
  'house.fill': '⌂',
  'chart.line.uptrend.xyaxis': '↗',
  'cube.fill': '◆',
  'bitcoinsign.circle.fill': '₿',
  'calendar': '▦',
  'plus': '+',
  'gearshape.fill': '⚙',
  'checkmark.circle.fill': '✓',
  'circle': '○',
  'bell.fill': '🔔',
  'clock': '◷',
  'trash': '✕',
  'exclamationmark.triangle.fill': '⚠',
  'chevron.right': '›',
};

export function Icone({ nom, taille = 20, couleur }: { nom: SFSymbol; taille?: number; couleur: string }) {
  const repli = (
    <Text style={{ color: couleur, fontSize: taille * 0.9, lineHeight: taille, width: taille, textAlign: 'center' }}>
      {REPLIS[nom] ?? '•'}
    </Text>
  );
  if (Platform.OS !== 'ios') return repli;
  return <SymbolView name={nom} size={taille} tintColor={couleur} fallback={repli} />;
}

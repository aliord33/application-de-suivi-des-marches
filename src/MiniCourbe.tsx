import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Line, Path, Stop } from 'react-native-svg';
import { tracer, type Point } from './historique';
import { pourcentSigne } from './core/nombres';
import { C, CHIFFRES, Text } from './ui';

export type Tendance = 'hausse' | 'baisse' | 'neutre';
export const tendanceDe = (pct: number | null | undefined): Tendance => (pct == null || Math.abs(pct) < 0.005 ? 'neutre' : pct > 0 ? 'hausse' : 'baisse');
const COUL: Record<Tendance, [string, string]> = { hausse: [C.hausse, C.hausseFond], baisse: [C.baisse, C.baisseFond], neutre: [C.neutre, C.neutreFond] };

/** Mini-courbe en aire dégradée, avec la clôture de la veille en pointillé. */
export function MiniCourbe({ points, reference, tendance, id, l = 64, h = 30 }: { points: Point[]; reference?: number; tendance: Tendance; id: string; l?: number; h?: number }) {
  const t = tracer(points, l, h, reference);
  const [coul] = COUL[tendance];
  if (!t) {
    // Pas assez de mesures : simple trait pointillé, sans inventer de courbe.
    return (
      <Svg width={l} height={h}><Line x1={0} y1={h / 2} x2={l} y2={h / 2} stroke={C.sep} strokeWidth={1} strokeDasharray="2,3" /></Svg>
    );
  }
  const gid = `g-${id.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={l} height={h}>
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={coul} stopOpacity={0.35} />
          <Stop offset="1" stopColor={coul} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={t.aire} fill={`url(#${gid})`} />
      {t.yReference !== null ? <Line x1={0} y1={t.yReference} x2={l} y2={t.yReference} stroke={C.texte2} strokeWidth={1} strokeDasharray="2,3" /> : null}
      <Path d={t.ligne} stroke={coul} strokeWidth={1.6} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

/** Pastille de variation : couleur + signe et flèche (lisible par les daltoniens). */
export function Pastille({ pct }: { pct: number | null | undefined }) {
  const t = tendanceDe(pct);
  const [coul, fond] = COUL[t];
  return (
    <View style={{ backgroundColor: fond, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, minWidth: 78, alignItems: 'flex-end' }}>
      <Text style={[{ color: coul, fontWeight: '700', fontSize: 13 }, CHIFFRES]}>
        {pct == null ? '—' : `${t === 'hausse' ? '▲' : t === 'baisse' ? '▼' : ''} ${pourcentSigne(pct)}`.trim()}
      </Text>
    </View>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text as RNText, TextProps, ScrollView, Pressable, TextInput, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type Seg = 'h' | 'a' | 'm' | 'c' | 'g';
type Asset = { id: string; n: string; s: string; seg: Seg; cur: string; base: number | null; td?: string };
const SEG: Record<Seg, { n: string; c: [string, string] }> = {
  h: { n: 'Accueil', c: ['#5b2bd9', '#8b5cf6'] }, a: { n: 'Actions', c: ['#0b7a8f', '#1fa46c'] },
  m: { n: 'Matières', c: ['#7a5f24', '#c9a24a'] }, c: { n: 'Cryptos', c: ['#2a2790', '#5b57d6'] },
  g: { n: 'Agenda', c: ['#262a31', '#4d535e'] },
};
const ASSETS: Asset[] = [
  { id: 'XAG', n: 'Argent', s: 'XAG/USD · CFD', seg: 'm', cur: '$', base: 42.85 },
  { id: 'XAU', n: 'Or', s: 'XAU/USD', seg: 'm', cur: '$', base: 3690.88, td: 'XAU/USD' },
  { id: 'BTC', n: 'Bitcoin', s: 'BTC/USD', seg: 'c', cur: '$', base: 46800, td: 'BTC/USD' },
  { id: 'SOL', n: 'Solana', s: 'SOL/EUR', seg: 'c', cur: '€', base: 53.12, td: 'SOL/EUR' },
  { id: 'ETH', n: 'Ethereum', s: 'ETH/USD', seg: 'c', cur: '$', base: 1414.6, td: 'ETH/USD' },
  { id: 'NVDA', n: 'Nvidia', s: 'NVDA', seg: 'a', cur: '$', base: 125.57, td: 'NVDA' },
  { id: 'TSM', n: 'TSMC', s: 'TSM', seg: 'a', cur: '$', base: 324.26, td: 'TSM' },
  { id: 'TSLA', n: 'Tesla', s: 'TSLA', seg: 'a', cur: '$', base: 347.87, td: 'TSLA' },
  { id: 'BABA', n: 'Alibaba', s: 'BABA', seg: 'a', cur: '$', base: 85.29, td: 'BABA' },
  { id: 'GOOGL', n: 'Google', s: 'GOOGL', seg: 'a', cur: '$', base: 271.98, td: 'GOOGL' },
  { id: 'LULU', n: 'Lululemon', s: 'LULU', seg: 'a', cur: '$', base: 94.18, td: 'LULU' },
  { id: 'NVO', n: 'Novo Nordisk', s: 'NVO', seg: 'a', cur: '$', base: null, td: 'NVO' },
  { id: 'T', n: 'AT&T', s: 'T', seg: 'a', cur: '$', base: null, td: 'T' },
  { id: 'RIVN', n: 'Rivian', s: 'RIVN', seg: 'a', cur: '$', base: null, td: 'RIVN' },
];
const EVENTS: [string, string][] = [
  ['G20 Miami', '2026-12-14T09:00+01:00'], ['BoE taux', '2026-12-17T13:00+01:00'], ['BCE taux', '2026-12-17T14:15+01:00'],
  ['Emploi US', '2027-01-08T14:30+01:00'], ['CPI US', '2027-01-13T14:30+01:00'], ['Fed taux', '2027-01-27T20:00+01:00'],
];
// Thème sombre unique: fond #0c0c0f, cartes #1b1c21, texte #f4f4f6, secondaire #9b9eab.
const Text = (p: TextProps) => <RNText {...p} style={[{ color: '#f4f4f6' }, p.style]} />;
const fmt = (v: number | null | undefined, d = 2) => v == null ? '—' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

export default function App() {
  return <SafeAreaProvider><Atelier /></SafeAreaProvider>;
}

function Atelier() {
  const [tab, setTab] = useState<Seg>('h');
  const [px, setPx] = useState<Record<string, number>>({});
  const [key, setKey] = useState('');
  const [draft, setDraft] = useState('');
  const [acc, setAcc] = useState({ val: 109.22, ref: 42.85, mar: 35.06, qty: 8, entry: 42.655 });
  useEffect(() => { AsyncStorage.getItem('am.key').then(k => { if (k) { setKey(k); setDraft(k); } }); }, []);
  const saveKey = () => { const k = draft.trim(); setKey(k); AsyncStorage.setItem('am.key', k); };
  // Prix: API REST Twelve Data avec TA clé (saisie dans l'app, jamais dans le code). 3 symboles par appel, 8 crédits/min max.
  const refresh = async () => {
    if (!key) return;
    const list = ASSETS.filter(a => a.td);
    for (let i = 0; i < list.length; i += 3) {
      const g = list.slice(i, i + 3);
      try {
        const r = await fetch(`https://api.twelvedata.com/price?symbol=${g.map(a => a.td).join(',')}&apikey=${key}`);
        const j = await r.json();
        setPx(p => { const n = { ...p }; g.forEach(a => { const o = g.length === 1 ? j : j[a.td!]; if (o?.price) n[a.id] = parseFloat(o.price); }); return n; });
      } catch {}
      if (i + 3 < list.length) await new Promise(r => setTimeout(r, 30000));
    }
  };
  useEffect(() => { refresh(); const t = setInterval(refresh, 180000); return () => clearInterval(t); }, [key]);
  const price = (a: Asset) => px[a.id] ?? a.base;
  const silver = ASSETS[0], pl = ((price(silver) ?? 0) - acc.entry) * acc.qty;
  const liq = (t: number) => acc.ref - (acc.val - t * acc.mar) / acc.qty;
  const grad = SEG[tab].c;
  const list = useMemo(() => ASSETS.filter(a => a.seg === tab), [tab]);
  return (
    <View style={{ flex: 1, backgroundColor: '#0c0c0f' }}>
      <StatusBar style="light" />
      <LinearGradient colors={grad} style={s.hero}>
        <SafeAreaView edges={['top']}>
          <Text style={s.h1}>{SEG[tab].n}</Text>
          <Text style={s.big}>{tab === 'h' ? `${pl >= 0 ? '+' : ''}${fmt(pl)} $` : tab === 'g' ? 'Agenda' : `${list.length} valeurs`}</Text>
          {tab === 'h' && <Text style={s.sub}>Position argent · {acc.qty} CFD · entrée {fmt(acc.entry, 3)} $</Text>}
        </SafeAreaView>
      </LinearGradient>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}>
        {tab === 'h' && (<>
          <View style={s.card}><Text style={s.t}>MARGE</Text>
            {[[80, '1er appel'], [60, '2e appel'], [50, 'Fermeture']].map(([t, l]) => (
              <View key={t as number} style={s.kv}><Text style={s.mute}>{l} · {t} %</Text><Text style={s.b}>{fmt(liq((t as number) / 100))} $</Text></View>))}
            <Text style={s.note}>À confirmer chez le courtier.</Text></View>
          <View style={s.card}><Text style={s.t}>CLÉ TWELVE DATA (prix en direct)</Text>
            <TextInput style={s.in} value={draft} onChangeText={setDraft} placeholder="colle ta clé API" placeholderTextColor="#9b9eab" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <Pressable onPress={saveKey} style={s.btn}><Text style={{ color: '#14151a', fontWeight: '700' }}>Enregistrer la clé</Text></Pressable></View>
          <View style={s.card}><Text style={s.t}>PROCHAINS RENDEZ-VOUS</Text>
            {EVENTS.filter(e => new Date(e[1]).getTime() > Date.now()).slice(0, 4).map(e => (
              <View key={e[0] + e[1]} style={s.kv}><Text>{e[0]}</Text><Text style={s.mute}>{new Date(e[1]).toLocaleDateString('fr-FR')}</Text></View>))}</View>
        </>)}
        {(tab === 'a' || tab === 'm' || tab === 'c') && (
          <View style={s.card}>{list.map(a => (
            <View key={a.id} style={s.row}><View style={{ flex: 1 }}><Text style={s.b}>{a.n}</Text><Text style={s.mute}>{a.s}</Text></View>
              <Text style={s.b}>{price(a) == null ? '—' : `${fmt(price(a), (price(a) ?? 0) > 1000 ? 0 : 2)} ${a.cur}`}</Text></View>))}</View>)}
        {tab === 'g' && (<View style={s.card}>{EVENTS.map(e => (
          <View key={e[0] + e[1]} style={s.kv}><Text>{e[0]}</Text><Text style={s.mute}>{new Date(e[1]).toLocaleString('fr-FR')}</Text></View>))}</View>)}
        <Text style={s.note}>Ce n'est pas un conseil financier.</Text>
      </ScrollView>
      <View style={s.tabs}>{(Object.keys(SEG) as Seg[]).map(k => (
        <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && { backgroundColor: '#fff' }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: tab === k ? '#14151a' : '#c9cbd4' }}>{SEG[k].n}</Text></Pressable>))}</View>
    </View>);
}
const s = StyleSheet.create({
  hero: { paddingHorizontal: 18, paddingBottom: 44, paddingTop: 8 },
  h1: { color: '#fff', opacity: 0.9, fontSize: 15, marginTop: 14 },
  big: { color: '#fff', fontSize: 42, fontWeight: '700', marginTop: 8 },
  sub: { color: '#fff', opacity: 0.9, marginTop: 2 },
  card: { backgroundColor: '#1b1c21', borderRadius: 20, padding: 16, marginTop: -4 },
  t: { fontSize: 11, letterSpacing: 1, fontWeight: '700', color: '#9b9eab', marginBottom: 8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#2b2c33' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#2b2c33' },
  b: { fontWeight: '700', fontSize: 15 }, mute: { color: '#9b9eab', fontSize: 12 }, note: { color: '#9b9eab', fontSize: 12, marginTop: 8 },
  btn: { backgroundColor: '#fff', borderRadius: 999, paddingVertical: 10, alignItems: 'center', marginTop: 10 },
  in: { backgroundColor: '#101014', color: '#f4f4f6', borderRadius: 12, padding: 10 },
  tabs: { position: 'absolute', bottom: 28, alignSelf: 'center', flexDirection: 'row', backgroundColor: 'rgba(38,39,46,.95)', borderRadius: 999, padding: 6 },
  tab: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 },
});

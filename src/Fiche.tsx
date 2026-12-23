/**
 * Fiche d'une valeur : graphique local, données clés, niveaux, prix manuel (argent) et notes.
 * Le graphique n'utilise que les prix reçus par l'app (un toutes les 2 h, app ouverte) : rien n'est inventé.
 */
import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Line, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { espacer, statsPeriode, tracer, type Periode, type Point } from './historique';
import { Pastille, tendanceDe } from './MiniCourbe';
import { erreurAlerte, type Alerte, type Sens } from './alertes';
import type { EtatPermission } from './notifs';
import { lireNombre } from './core/saisie';
import { ajouterNote, GENRES, LONGUEUR_MAX, modifierNote, supprimerNote, trierNotes, type GenreNote, type Note } from './notes';
import { montantSigne, nombreFr, pourcentSigne } from './core/nombres';
import { Bouton, C, Carte, CHIFFRES, Ligne, Text, Vide } from './ui';

export type Niveau = { libelle: string; court: string; prix: number; couleur: string; alerte?: boolean };
export interface DonneesFiche {
  id: string;
  nom: string;
  sous: string;
  devise: string;
  couleurs: [string, string];
  prix: number | null;
  /** Ligne d'heure déjà formatée (« reçu à 10h36 », « prix manuel… »), ou null si indisponible. */
  heure: string | null;
  pct: number | null;
  veille?: number;
  depuisHier?: boolean;
  jourCotation?: string;
  source: string;
  historique: Point[] | undefined;
  niveaux: Niveau[];
  notes: Note[] | undefined;
  alertes: Alerte[];
}

const dateHeure = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()}/${d.getMonth() + 1} à ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
};
const iso = (c: string) => (c === '€' ? 'EUR' : 'USD');
const decimales = (v: number) => (Math.abs(v) >= 1000 ? 0 : Math.abs(v) < 10 ? 3 : 2);

type ActionsAlertes = { permission: EtatPermission; onCreerAlerte: (sens: Sens, seuil: number) => void; onReactiver: (id: string) => void; onSupprimerAlerte: (id: string) => void };

export function Fiche({ d, visible, onFermer, onNotes, onPrixManuel, enfant, ...alertes }: ActionsAlertes & {
  d: DonneesFiche | null; visible: boolean; onFermer: () => void; onNotes: (n: Note[]) => void; onPrixManuel?: () => void;
  /** Feuille ouverte par-dessus la fiche (iOS n'empile pas deux Modal frères). */
  enfant?: React.ReactNode;
}) {
  const [onglet, setOnglet] = useState<'apercu' | 'alertes' | 'notes'>('apercu');
  useEffect(() => { if (visible) setOnglet('apercu'); }, [visible, d?.id]);
  if (!d) return null;
  const ecart = d.prix != null && d.veille != null ? d.prix - d.veille : null;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.fond }}>
        <LinearGradient colors={d.couleurs} style={{ paddingHorizontal: 18, paddingBottom: 20 }}>
          <SafeAreaView edges={['top']}>
            <View style={st.entete}>
              <Pressable onPress={onFermer} hitSlop={12}><Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Fermer</Text></Pressable>
            </View>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700' }} numberOfLines={1}>{d.nom}</Text>
            <Text style={{ color: '#fff', opacity: 0.85, fontSize: 13 }} numberOfLines={2}>{d.sous}</Text>
            <Text style={[st.prix, CHIFFRES]}>{d.prix == null ? 'indisponible' : `${nombreFr(d.prix, decimales(d.prix))} ${d.devise}`}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pastille pct={d.pct} />
              {ecart != null && d.pct != null ? <Text style={[{ color: '#fff', fontWeight: '600' }, CHIFFRES]}>{montantSigne(ecart, iso(d.devise))}{d.depuisHier ? ' depuis hier' : ''}</Text> : null}
            </View>
            <Text style={{ color: '#fff', opacity: 0.85, fontSize: 12, marginTop: 8 }}>{d.heure ?? 'Aucun prix reçu pour le moment'}</Text>
          </SafeAreaView>
        </LinearGradient>

        <View style={st.onglets}>
          {(['apercu', 'alertes', 'notes'] as const).map((o) => (
            <Pressable key={o} onPress={() => setOnglet(o)} style={[st.onglet, onglet === o && { backgroundColor: '#fff' }]}>
              <Text style={{ fontWeight: '700', fontSize: 13, color: onglet === o ? '#14151a' : '#c9cbd4' }}>
                {o === 'apercu' ? 'Aperçu' : o === 'alertes' ? `Alertes${d.alertes.some((a) => a.active) ? ` · ${d.alertes.filter((a) => a.active).length}` : ''}` : `Notes${d.notes?.length ? ` · ${d.notes.length}` : ''}`}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 14 }} keyboardShouldPersistTaps="handled">
          {onglet === 'apercu' ? <Apercu d={d} onPrixManuel={onPrixManuel} /> : onglet === 'alertes' ? <Alertes d={d} {...alertes} /> : <Notes d={d} onNotes={onNotes} />}
          <Text style={{ color: C.texte2, fontSize: 12 }}>Ce n'est pas un conseil financier. Calculs indicatifs, à confirmer chez ton courtier.</Text>
        </ScrollView>
        {enfant}
      </View>
    </Modal>
  );
}

/* ---------- Aperçu ---------- */
function Apercu({ d, onPrixManuel }: { d: DonneesFiche; onPrixManuel?: () => void }) {
  const [periode, setPeriode] = useState<Periode>('1J');
  const s = statsPeriode(d.historique, periode, Date.now());
  const ecart = d.prix != null && d.veille != null ? d.prix - d.veille : null;
  return (<>
    <Carte titre="GRAPHIQUE LOCAL">
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {(['1J', '1S'] as Periode[]).map((p) => (
          <Pressable key={p} onPress={() => setPeriode(p)} style={[st.puce, periode === p && { backgroundColor: '#fff' }]}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: periode === p ? '#14151a' : C.texte }}>{p}</Text>
          </Pressable>
        ))}
      </View>
      <Graphique id={d.id} points={s.points} reference={periode === '1J' ? d.veille : undefined} niveaux={d.niveaux} tendance={tendanceDe(s.variation ?? d.pct)} devise={d.devise} />
      <Ligne g="Plus haut de la période" d={s.haut == null ? '—' : `${nombreFr(s.haut, decimales(s.haut))} ${d.devise}`} />
      <Ligne g="Plus bas de la période" d={s.bas == null ? '—' : `${nombreFr(s.bas, decimales(s.bas))} ${d.devise}`} />
      <Ligne g="Variation sur la période" d={s.variation == null ? '—' : pourcentSigne(s.variation)} couleur={s.variation == null ? undefined : s.variation > 0 ? C.hausse : s.variation < 0 ? C.baisse : undefined} />
      <Text style={st.petit}>{s.points.length} prix reçu{s.points.length > 1 ? 's' : ''} sur la période · un toutes les 2 h quand l'app est ouverte. Les périodes plus longues (1M, 3M) demanderont un historique de la source.</Text>
    </Carte>

    <Carte titre="DONNÉES CLÉS">
      <Ligne g="Dernier prix" d={d.prix == null ? 'indisponible' : `${nombreFr(d.prix, decimales(d.prix))} ${d.devise}`} d2={d.heure ?? undefined} />
      <Ligne g={d.depuisHier ? 'Dernier prix d’hier' : 'Clôture précédente'} d={d.veille == null ? '—' : `${nombreFr(d.veille, decimales(d.veille))} ${d.devise}`} />
      <Ligne g={d.depuisHier ? 'Variation depuis hier' : 'Variation du jour'} d={d.pct == null ? '—' : pourcentSigne(d.pct)} d2={ecart == null || d.pct == null ? undefined : montantSigne(ecart, iso(d.devise))} couleur={d.pct == null ? undefined : d.pct > 0 ? C.hausse : d.pct < 0 ? C.baisse : undefined} />
      {d.jourCotation ? <Ligne g="Jour de cotation" d={`${d.jourCotation.slice(8, 10)}/${d.jourCotation.slice(5, 7)}/${d.jourCotation.slice(0, 4)}`} /> : null}
      <Ligne g="Source" d={d.source} />
    </Carte>

    {d.niveaux.some((n) => !n.alerte) ? (
      <Carte titre="NIVEAUX">
        {d.niveaux.filter((n) => !n.alerte).map((n) => <Ligne key={n.libelle} g={n.libelle} d={`${nombreFr(n.prix, decimales(n.prix))} ${d.devise}`} couleur={n.couleur} />)}
        <Text style={st.petit}>Tracés sur le graphique. Ils viennent de ta position et de l'écran de marge.</Text>
      </Carte>
    ) : null}

    {onPrixManuel ? (
      <Carte titre="PRIX DU COURTIER">
        <Text style={st.petit}>Le spot peut différer du prix de ton courtier. Pour le stop et la marge, saisis le prix lu chez lui.</Text>
        <Bouton discret libelle="Saisir le prix du courtier" onPress={onPrixManuel} />
      </Carte>
    ) : null}
  </>);
}

const COUL = { hausse: C.hausse, baisse: C.baisse, neutre: C.neutre };

function Graphique({ id, points, reference, niveaux, tendance, devise }: { id: string; points: Point[]; reference?: number; niveaux: Niveau[]; tendance: 'hausse' | 'baisse' | 'neutre'; devise: string }) {
  const [l, setL] = useState(0);
  const h = 170;
  const marge = 64; // place à droite pour les étiquettes
  const lc = Math.max(0, l - marge);
  // Un niveau très éloigné écraserait la courbe : seuls ceux à ±15 % du dernier prix sont tracés.
  const dernier = points.length ? points[points.length - 1].v : null;
  const visibles = dernier == null ? [] : niveaux.filter((n) => Math.abs(n.prix - dernier) / dernier <= ECART_TRACE);
  const horsChamp = niveaux.filter((n) => !visibles.includes(n));
  const t = l ? tracer(points, lc, h, reference, visibles.map((n) => n.prix)) : null;
  const etiquettes = t ? espacer([
    ...(t.yReference !== null ? [{ cle: 'ref', texte: 'clôture', couleur: C.texte2, y: t.yReference, gras: false }] : []),
    ...visibles.map((n) => ({ cle: n.libelle, texte: n.court, couleur: n.couleur, y: t.y(n.prix), gras: false })),
    { cle: 'dernier', texte: `${nombreFr(dernier!, decimales(dernier!))}${devise === '€' ? ' €' : ''}`, couleur: COUL[tendance], y: t.y(dernier!), gras: true },
  ], h) : [];
  const coul = COUL[tendance];
  const gid = `f-${id.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View onLayout={(e) => setL(e.nativeEvent.layout.width)} style={{ minHeight: h, marginBottom: 6 }}>
      {!l ? null : !t ? (
        <View style={{ height: h, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: C.sep }}>
          <Text style={{ color: C.texte2, fontSize: 13, textAlign: 'center', paddingHorizontal: 16 }}>
            Pas encore assez de prix reçus ({points.length}/2) pour tracer une courbe.
          </Text>
        </View>
      ) : (
        <Svg width={l} height={h}>
          <Defs>
            <SvgGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={coul} stopOpacity={0.35} />
              <Stop offset="1" stopColor={coul} stopOpacity={0} />
            </SvgGradient>
          </Defs>
          <Path d={t.aire} fill={`url(#${gid})`} />
          {t.yReference !== null ? (<>
            <Line x1={0} y1={t.yReference} x2={lc} y2={t.yReference} stroke={C.texte2} strokeWidth={1} strokeDasharray="3,4" />
          </>) : null}
          {visibles.map((n) => (
            <Line key={n.libelle} x1={0} y1={t.y(n.prix)} x2={lc} y2={t.y(n.prix)} stroke={n.couleur} strokeWidth={1} strokeDasharray="6,4" opacity={0.8} />
          ))}
          {etiquettes.map((e) => <SvgText key={e.cle} x={lc + 6} y={e.yEtiquette + 4} fill={e.couleur} fontSize={10} fontWeight={e.gras ? 'bold' : 'normal'} fontFamily={POLICE}>{e.texte}</SvgText>)}
          <Path d={t.ligne} stroke={coul} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      )}
      {t && horsChamp.length ? (
        <Text style={st.petit}>Hors du graphique : {horsChamp.map((n) => `${n.court} ${nombreFr(n.prix, decimales(n.prix))} ${devise}`).join(' · ')}</Text>
      ) : null}
    </View>
  );
}

const ECART_TRACE = 0.15;
const POLICE = Platform.select({ web: 'system-ui, -apple-system, sans-serif', default: undefined });

/* ---------- Alertes ---------- */
function Alertes({ d, permission, onCreerAlerte, onReactiver, onSupprimerAlerte }: ActionsAlertes & { d: DonneesFiche }) {
  const [sens, setSens] = useState<Sens>('haut');
  const [saisie, setSaisie] = useState('');
  const [essai, setEssai] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  useEffect(() => { setSaisie(''); setEssai(false); setASupprimer(null); }, [d.id]);
  const seuil = lireNombre(saisie);
  const erreur = erreurAlerte(sens, seuil, d.prix);
  const creer = () => { setEssai(true); if (!erreur && seuil != null) { onCreerAlerte(sens, seuil); setSaisie(''); setEssai(false); } };
  const fmt = (v: number) => `${nombreFr(v, decimales(v))} ${d.devise}`;
  const raccourcis = d.niveaux.filter((n) => !n.alerte && n.prix > 0);
  const liste = [...d.alertes].sort((a, b) => Number(b.active) - Number(a.active) || b.creee - a.creee);
  return (<>
    <Carte titre="NOUVELLE ALERTE">
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {(['haut', 'bas'] as Sens[]).map((x) => (
          <Pressable key={x} onPress={() => setSens(x)} style={[st.puce, sens === x && { backgroundColor: '#fff' }]}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: sens === x ? '#14151a' : C.texte }}>{x === 'haut' ? '▲ Au-dessus de' : '▼ En dessous de'}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={saisie}
        onChangeText={setSaisie}
        placeholder={d.prix == null ? 'prix' : `prix actuel ${nombreFr(d.prix, decimales(d.prix))}`}
        placeholderTextColor="#5d606b"
        keyboardType="numbers-and-punctuation"
        keyboardAppearance="dark"
        style={[st.champ, CHIFFRES, essai && erreur ? { borderColor: C.baisse } : null]}
      />
      {essai && erreur ? <Text style={{ color: C.baisse, fontSize: 13, marginTop: 6 }}>{erreur}</Text> : null}
      {raccourcis.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {raccourcis.map((n) => (
            <Pressable key={n.libelle} onPress={() => { setSaisie(String(n.prix).replace('.', ',')); setSens(d.prix != null && n.prix > d.prix ? 'haut' : 'bas'); }} style={st.puce}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: n.couleur }}>{n.court} {nombreFr(n.prix, decimales(n.prix))}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Bouton libelle="Créer l'alerte" onPress={creer} />
      {permission === 'web' ? <Text style={{ color: C.texte2, fontSize: 13, marginTop: 8 }}>Version web : l'alerte s'affiche dans l'app, sans notification. Dans Expo Go, tu reçois une notification.</Text> : null}
      {permission === 'refusee' ? <Text style={{ color: C.alerte, fontSize: 13, marginTop: 8 }}>Notifications refusées : l'alerte restera visible dans l'app. Pour les recevoir, active-les dans Réglages › Expo Go › Notifications.</Text> : null}
      <Text style={st.petit}>
        L'alerte est vérifiée à chaque prix reçu{d.source === 'Alpha Vantage' && d.id === 'XAG' ? ' (cours spot, pas celui de ton courtier)' : ''} : toutes les 2 h, seulement quand l'app est ouverte. Elle sonne une fois, puis tu peux la réactiver.
      </Text>
    </Carte>

    <Carte titre="MES ALERTES">
      {!liste.length ? <Vide texte="Aucune alerte pour cette valeur." /> : liste.map((a) => (
        <View key={a.id} style={st.note}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[{ fontSize: 15, fontWeight: '700', color: a.sens === 'haut' ? C.hausse : C.baisse }, CHIFFRES]}>
              {a.sens === 'haut' ? '▲ Au-dessus de ' : '▼ En dessous de '}{fmt(a.seuil)}
            </Text>
            <View style={[st.genre, a.active && { backgroundColor: '#2e2550' }]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: a.active ? '#a78bfa' : C.texte2 }}>{a.active ? 'Active' : 'Déclenchée'}</Text>
            </View>
          </View>
          {a.declenchee ? <Text style={{ color: C.texte2, fontSize: 12, marginTop: 4 }}>{a.active ? 'Dernier déclenchement' : 'Déclenchée'} le {dateHeure(a.declenchee.t)} à {fmt(a.declenchee.prix)}</Text> : <Text style={{ color: C.texte2, fontSize: 12, marginTop: 4 }}>créée le {dateHeure(a.creee)}</Text>}
          <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>
            {!a.active ? (
              <Pressable hitSlop={8} onPress={() => onReactiver(a.id)}><Text style={{ color: C.texte, fontWeight: '600', fontSize: 13 }}>Réactiver</Text></Pressable>
            ) : null}
            {aSupprimer === a.id ? (<>
              <Pressable hitSlop={8} onPress={() => { onSupprimerAlerte(a.id); setASupprimer(null); }}><Text style={{ color: C.baisse, fontWeight: '700', fontSize: 13 }}>Confirmer la suppression</Text></Pressable>
              <Pressable hitSlop={8} onPress={() => setASupprimer(null)}><Text style={{ color: C.texte2, fontSize: 13 }}>Garder</Text></Pressable>
            </>) : (
              <Pressable hitSlop={8} onPress={() => setASupprimer(a.id)}><Text style={{ color: C.texte2, fontWeight: '600', fontSize: 13 }}>Supprimer</Text></Pressable>
            )}
          </View>
        </View>
      ))}
    </Carte>
  </>);
}

/* ---------- Notes ---------- */
function Notes({ d, onNotes }: { d: DonneesFiche; onNotes: (n: Note[]) => void }) {
  const [genre, setGenre] = useState<GenreNote>('these');
  const [texte, setTexte] = useState('');
  const [edition, setEdition] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  useEffect(() => { setTexte(''); setEdition(null); setASupprimer(null); setGenre('these'); }, [d.id]);

  const valider = () => {
    if (!texte.trim()) return;
    const maintenant = Date.now();
    onNotes(edition ? modifierNote(d.notes, edition, genre, texte, maintenant) : ajouterNote(d.notes, genre, texte, maintenant));
    setTexte(''); setEdition(null);
  };
  const notes = trierNotes(d.notes);
  return (<>
    <Carte titre={edition ? 'MODIFIER LA NOTE' : 'NOUVELLE NOTE'}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {(Object.keys(GENRES) as GenreNote[]).map((g) => (
          <Pressable key={g} onPress={() => setGenre(g)} style={[st.puce, genre === g && { backgroundColor: '#fff' }]}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: genre === g ? '#14151a' : C.texte }}>{GENRES[g]}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={texte}
        onChangeText={setTexte}
        multiline
        maxLength={LONGUEUR_MAX}
        keyboardAppearance="dark"
        placeholder={genre === 'these' ? 'Pourquoi je suis cette valeur…' : genre === 'invalidation' ? 'Ce qui prouverait que je me trompe…' : 'Une remarque…'}
        placeholderTextColor="#5d606b"
        style={st.zone}
      />
      <Bouton libelle={edition ? 'Enregistrer les modifications' : 'Ajouter la note'} onPress={valider} />
      {edition ? <Bouton discret libelle="Annuler la modification" onPress={() => { setEdition(null); setTexte(''); }} /> : null}
    </Carte>

    <Carte titre="MES NOTES">
      {!notes.length ? <Vide texte="Aucune note. Écris ta thèse et ce qui l'invaliderait." /> : notes.map((n) => (
        <View key={n.id} style={st.note}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={[st.genre, n.genre === 'invalidation' && { backgroundColor: C.baisseFond }, n.genre === 'these' && { backgroundColor: C.hausseFond }]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: n.genre === 'invalidation' ? C.baisse : n.genre === 'these' ? C.hausse : C.texte2 }}>{GENRES[n.genre]}</Text>
            </View>
            <Text style={{ color: C.texte2, fontSize: 11 }}>{n.modifiee !== n.creee ? `modifiée le ${dateHeure(n.modifiee)}` : `le ${dateHeure(n.creee)}`}</Text>
          </View>
          <Text style={{ fontSize: 15, lineHeight: 21, marginTop: 6 }}>{n.texte}</Text>
          <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>
            <Pressable hitSlop={8} onPress={() => { setEdition(n.id); setGenre(n.genre); setTexte(n.texte); setASupprimer(null); }}>
              <Text style={{ color: C.texte, fontWeight: '600', fontSize: 13 }}>Modifier</Text>
            </Pressable>
            {aSupprimer === n.id ? (<>
              <Pressable hitSlop={8} onPress={() => { onNotes(supprimerNote(d.notes, n.id)); setASupprimer(null); if (edition === n.id) { setEdition(null); setTexte(''); } }}>
                <Text style={{ color: C.baisse, fontWeight: '700', fontSize: 13 }}>Confirmer la suppression</Text>
              </Pressable>
              <Pressable hitSlop={8} onPress={() => setASupprimer(null)}><Text style={{ color: C.texte2, fontSize: 13 }}>Garder</Text></Pressable>
            </>) : (
              <Pressable hitSlop={8} onPress={() => setASupprimer(n.id)}><Text style={{ color: C.texte2, fontWeight: '600', fontSize: 13 }}>Supprimer</Text></Pressable>
            )}
          </View>
        </View>
      ))}
      <Text style={st.petit}>Tes notes restent sur ce téléphone.</Text>
    </Carte>
  </>);
}

const st = StyleSheet.create({
  entete: { flexDirection: 'row', justifyContent: 'flex-end', paddingVertical: 12 },
  prix: { color: '#fff', fontSize: 36, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  onglets: { flexDirection: 'row', alignSelf: 'center', backgroundColor: '#26272e', borderRadius: 999, padding: 5, marginTop: 14, gap: 4 },
  onglet: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
  puce: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#2a2b32' },
  petit: { color: C.texte2, fontSize: 12, marginTop: 8, lineHeight: 17 },
  champ: { backgroundColor: '#101014', color: C.texte, borderRadius: 12, padding: 12, fontSize: 17, borderWidth: 1, borderColor: 'transparent' },
  zone: { backgroundColor: '#101014', color: C.texte, borderRadius: 12, padding: 12, fontSize: 16, minHeight: 90, textAlignVertical: 'top' },
  note: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  genre: { backgroundColor: C.neutreFond, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
});

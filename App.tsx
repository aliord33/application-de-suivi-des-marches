import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AV_ESPACEMENT_MS, CIBLES_AV, compter, restantAujourdhui } from './src/alphaVantage';
import { syntheseArgent } from './src/argent';
import { ajouterPoint, dernieres24h, variationDepuisHier } from './src/historique';
import { MiniCourbe, Pastille, tendanceDe } from './src/MiniCourbe';
import { lireGroupe } from './src/twelveData';
import { Fiche, type DonneesFiche, type Niveau } from './src/Fiche';
import { creerAlerte, reactiver, supprimerAlerte, verifierAlertes, type Alerte, type Sens } from './src/alertes';
import { demanderPermission, lirePermission, notifier, synchroniserRappels, type EtatPermission } from './src/notifs';
import { CALENDRIER } from './src/calendrier';
import { EcranAgenda, ProchainsRendezVous, rebours, useMaintenant } from './src/Agenda';
import { EvenementsMarche } from './src/Evenements';
import { fusionnerRappels, rappelsAVenir } from './src/rappels';
import { rappelsSessions } from './src/sessions';
import { finEvenement, instantEvenement, trierEvenements } from './src/core/agenda';
import { dateLongueParis, heureParis } from './src/core/temps';
import { montant, montantSigne, nombreFr, pourcentSigne } from './src/core/nombres';
import { lireNombre } from './src/core/saisie';
import { chargerEtat, ETAT_VIDE, sauverEtat, type Etat } from './src/etat';
import { Bouton, C, Carte, Champ, CHIFFRES, Feuille, Ligne, Text, Vide, s as ui } from './src/ui';

type Seg = 'h' | 'a' | 'm' | 'c' | 'g';
type Asset = { id: string; n: string; s: string; seg: Seg; cur: string; td?: string; src?: string };
const SEG: Record<Seg, { n: string; c: [string, string] }> = {
  h: { n: 'Accueil', c: ['#5b2bd9', '#8b5cf6'] }, a: { n: 'Actions', c: ['#0b7a8f', '#1fa46c'] },
  m: { n: 'Matières', c: ['#7a5f24', '#c9a24a'] }, c: { n: 'Cryptos', c: ['#2a2790', '#5b57d6'] },
  g: { n: 'Agenda', c: ['#262a31', '#4d535e'] },
};
const ASSETS: Asset[] = [
  { id: 'XAG', n: 'Argent', s: 'XAG/USD spot · Alpha Vantage', seg: 'm', cur: '$' },
  { id: 'XAU', n: 'Or', s: 'XAU/USD', seg: 'm', cur: '$', td: 'XAU/USD' },
  { id: 'BTC', n: 'Bitcoin', s: 'BTC/USD', seg: 'c', cur: '$', td: 'BTC/USD' },
  { id: 'SOL', n: 'Solana', s: 'SOL/EUR', seg: 'c', cur: '€', td: 'SOL/EUR' },
  { id: 'ETH', n: 'Ethereum', s: 'ETH/USD', seg: 'c', cur: '$', td: 'ETH/USD' },
  { id: 'NVDA', n: 'Nvidia', s: 'NVDA', seg: 'a', cur: '$', td: 'NVDA' },
  { id: 'TSM', n: 'TSMC', s: 'TSM', seg: 'a', cur: '$', td: 'TSM' },
  { id: 'TSLA', n: 'Tesla', s: 'TSLA', seg: 'a', cur: '$', td: 'TSLA' },
  { id: 'BABA', n: 'Alibaba', s: 'BABA', seg: 'a', cur: '$', td: 'BABA' },
  { id: 'GOOGL', n: 'Google', s: 'GOOGL', seg: 'a', cur: '$', td: 'GOOGL' },
  { id: 'LULU', n: 'Lululemon', s: 'LULU', seg: 'a', cur: '$', td: 'LULU' },
  { id: 'NVO', n: 'Novo Nordisk', s: 'NVO', seg: 'a', cur: '$', td: 'NVO' },
  { id: 'T', n: 'AT&T', s: 'T', seg: 'a', cur: '$', td: 'T' },
  { id: 'RIVN', n: 'Rivian', s: 'RIVN', seg: 'a', cur: '$', td: 'RIVN' },
  { id: 'SU', n: 'Schneider Electric', s: 'SU.PAR · Paris · Alpha Vantage', seg: 'a', cur: '€' },
  { id: 'BYD', n: 'BYD', s: 'BYDDY · certificat américain · Alpha Vantage', seg: 'a', cur: '$' },
];
const INTERVALLE = 2 * 60 * 60 * 1000; // une actualisation toutes les 2 h
const hhmm = (t: number) => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
const quand = (t: number) => {
  const d = new Date(t), auj = new Date();
  return d.toDateString() === auj.toDateString() ? `à ${hhmm(t)}` : `le ${d.getDate()}/${d.getMonth() + 1} à ${hhmm(t)}`;
};
const fmt = (v: number | null | undefined, d = 2) => v == null ? '—' : nombreFr(v, d);
const tx = (v: number | null | undefined, d = 2) => (v == null ? '' : String(v).replace('.', ','));

export default function App() {
  return <SafeAreaProvider><Atelier /></SafeAreaProvider>;
}

type Formulaire = null | 'position' | 'compte' | 'paliers' | 'prix';

function Atelier() {
  const [tab, setTab] = useState<Seg>('h');
  const [etat, setEtat] = useState<Etat>(ETAT_VIDE);
  const [charge, setCharge] = useState(false);
  const [statut, setStatut] = useState('');
  const [draft, setDraft] = useState('');
  const [draftAV, setDraftAV] = useState('');
  const [statutAV, setStatutAV] = useState('');
  const enCoursAV = useRef(false);
  const [form, setForm] = useState<Formulaire>(null);
  const [fiche, setFiche] = useState<string | null>(null);
  const [permission, setPermission] = useState<EtatPermission>('inconnue');
  const [nbRappels, setNbRappels] = useState<number | null>(null);
  const enCours = useRef(false);
  const etatRef = useRef(etat);
  etatRef.current = etat;

  // Toute modification passe par maj() : l'état complet est sauvegardé sur le téléphone.
  const maj = (f: (e: Etat) => Etat) => setEtat((e) => { const n = f(e); sauverEtat(n).catch(() => {}); return n; });

  useEffect(() => { lirePermission().then(setPermission).catch(() => {}); }, []);
  // Agenda : calendrier officiel + rendez-vous ajoutés. Les rappels sont reprogrammés à chaque changement.
  const evenements = useMemo(() => [...CALENDRIER, ...etat.agenda.perso], [etat.agenda.perso]);
  useEffect(() => {
    if (!charge) return;
    const t = Date.now();
    synchroniserRappels(fusionnerRappels(rappelsAVenir(evenements, etat.agenda.rappels, t), rappelsSessions(etat.agenda.sessions, t))).then(setNbRappels).catch(() => setNbRappels(null));
  }, [charge, evenements, etat.agenda.rappels, etat.agenda.sessions, permission]);
  const maintenant = useMaintenant();
  const prochain = trierEvenements(evenements).find((e) => finEvenement(e) > maintenant) ?? null;
  useEffect(() => {
    chargerEtat().then((e) => { setEtat(e); setDraft(e.cleTwelveData); setDraftAV(e.cleAlphaVantage); }).catch(() => {}).finally(() => setCharge(true));
  }, []);

  const saveKey = () => maj((e) => ({ ...e, cleTwelveData: draft.trim() }));
  const saveKeyAV = () => maj((e) => ({ ...e, cleAlphaVantage: draftAV.trim() }));

  /**
   * Compare un prix reçu d'une source aux alertes de la valeur. etatRef est mis à jour tout de suite
   * pour qu'une alerte ne sonne pas deux fois ; la notification part hors de maj().
   */
  const controlerAlertes = (id: string, prix: number, t: number) => {
    const r = verifierAlertes(etatRef.current.alertes, id, prix, t);
    if (!r.declenchees.length) return;
    etatRef.current = { ...etatRef.current, alertes: r.liste };
    const ids = new Set(r.declenchees.map((a) => a.id));
    maj((e) => ({ ...e, alertes: e.alertes.map((a) => (ids.has(a.id) && a.active ? { ...a, active: false, declenchee: { t, prix } } : a)) }));
    const a = ASSETS.find((x) => x.id === id);
    if (!a) return;
    r.declenchees.forEach((al) => {
      const d = (v: number) => nombreFr(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) < 10 ? 3 : 2);
      notifier(
        `${a.n} ${al.sens === 'haut' ? 'au-dessus de' : 'en dessous de'} ${d(al.seuil)} ${a.cur}`,
        `Prix reçu : ${d(prix)} ${a.cur} à ${hhmm(t)} (${a.td ? 'Twelve Data' : 'Alpha Vantage'}${a.id === 'XAG' ? ', spot : vérifie le prix de ton courtier' : ''}). Indicatif, ce n'est pas un conseil financier.`,
      ).catch(() => {});
    });
  };
  const creerUneAlerte = async (id: string, sens: Sens, seuil: number) => {
    maj((e) => ({ ...e, alertes: creerAlerte(e.alertes, id, sens, seuil, Date.now()) }));
    if (permission !== 'accordee') setPermission(await demanderPermission().catch(() => 'refusee' as const));
  };

  // Prix : API REST Twelve Data avec TA clé (saisie dans l'app, jamais dans le code).
  // 3 symboles par appel, 30 s entre deux appels, un cycle toutes les 2 h.
  const refresh = async () => {
    const key = etatRef.current.cleTwelveData;
    if (!key || enCours.current) return;
    enCours.current = true;
    const list = ASSETS.filter((a) => a.td);
    let erreurs = 0;
    for (let i = 0; i < list.length; i += 3) {
      const g = list.slice(i, i + 3);
      setStatut(`Actualisation… ${Math.min(i + 3, list.length)}/${list.length}`);
      try {
        const syms = g.map((a) => a.td!);
        const r = await fetch(`https://api.twelvedata.com/quote?symbol=${syms.map(encodeURIComponent).join(',')}&apikey=${encodeURIComponent(key)}`);
        const lectures = lireGroupe(await r.json(), syms);
        const t = Date.now();
        // Comptage hors de maj() : React peut exécuter la mise à jour d'état plus tard.
        erreurs += g.filter((a) => !lectures[a.td!].ok).length;
        const quota = g.some((a) => { const l = lectures[a.td!]; return !l.ok && l.raison === 'quota'; });
        maj((e) => {
          const prix = { ...e.prix }, historique = { ...e.historique };
          g.forEach((a) => {
            const l = lectures[a.td!];
            if (l.ok) { prix[a.id] = { v: l.prix, t, pct: l.pct, veille: l.veille }; historique[a.id] = ajouterPoint(historique[a.id], { t, v: l.prix }); }
          });
          return { ...e, prix, historique };
        });
        g.forEach((a) => { const l = lectures[a.td!]; if (l.ok) controlerAlertes(a.id, l.prix, t); });
        if (quota) { setStatut('Twelve Data : crédits épuisés. Prix marqués avec leur ancienne heure.'); break; }
      } catch { erreurs += g.length; }
      if (i + 3 < list.length) await new Promise((r) => setTimeout(r, 30000));
    }
    const fin = Date.now();
    etatRef.current = { ...etatRef.current, derniereMaj: fin }; // lu tout de suite par la vérification
    maj((e) => ({ ...e, derniereMaj: fin }));
    setStatut((m) => (m.startsWith('Twelve Data') ? m : erreurs ? `${erreurs} prix non reçus (quota ou clé ?)` : ''));
    enCours.current = false;
  };
  // Vérifie chaque minute (sans appel réseau) si 2 h sont passées, et au retour dans l'app.
  useEffect(() => {
    if (!charge || !etat.cleTwelveData) return;
    const verifier = () => { if (Date.now() - etatRef.current.derniereMaj >= INTERVALLE) refresh(); };
    verifier();
    const t = setInterval(verifier, 60000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') verifier(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [charge, etat.cleTwelveData]);


  // Alpha Vantage : argent, Schneider, BYD. 3 requêtes par cycle, une toutes les 2 s,
  // un cycle toutes les 2 h, et jamais plus de 25 requêtes par jour (offre gratuite).
  const refreshAV = async () => {
    const key = etatRef.current.cleAlphaVantage;
    if (!key || enCoursAV.current) return;
    enCoursAV.current = true;
    let message = '';
    for (const [i, c] of CIBLES_AV.entries()) {
      if (restantAujourdhui(etatRef.current.avCompteur, Date.now()) === 0) { message = 'Quota du jour atteint (25 requêtes) : reprise demain.'; break; }
      setStatutAV(`Actualisation… ${i + 1}/${CIBLES_AV.length}`);
      const compteur = compter(etatRef.current.avCompteur, Date.now());
      etatRef.current = { ...etatRef.current, avCompteur: compteur };
      maj((e) => ({ ...e, avCompteur: compteur }));
      try {
        const r = await fetch(c.url(key));
        const l = c.lire(await r.json());
        if (l.ok) {
          const t = Date.now();
          maj((e) => ({ ...e, prix: { ...e.prix, [c.id]: { v: l.prix, t, pct: l.variationPct, jour: l.jourCotation } }, historique: { ...e.historique, [c.id]: ajouterPoint(e.historique[c.id], { t, v: l.prix }) } }));
          controlerAlertes(c.id, l.prix, t);
        } else if (l.raison === 'quota') { message = 'Alpha Vantage refuse : quota atteint. Prix marqués avec leur ancienne heure.'; break; }
        else if (l.raison === 'cle') { message = 'Clé Alpha Vantage refusée : vérifie-la.'; break; }
        else message = 'Réponse inattendue pour une valeur.';
      } catch { message = 'Alpha Vantage ne répond pas.'; }
      if (i < CIBLES_AV.length - 1) await new Promise((res) => setTimeout(res, AV_ESPACEMENT_MS));
    }
    const fin = Date.now();
    etatRef.current = { ...etatRef.current, avMaj: fin };
    maj((e) => ({ ...e, avMaj: fin }));
    setStatutAV(message);
    enCoursAV.current = false;
  };
  useEffect(() => {
    if (!charge || !etat.cleAlphaVantage) return;
    const verifier = () => { if (Date.now() - etatRef.current.avMaj >= INTERVALLE) refreshAV(); };
    verifier();
    const t = setInterval(verifier, 60000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') verifier(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [charge, etat.cleAlphaVantage]);

  const price = (a: Asset) => (a.id === 'XAG' ? argent?.px?.v : etat.prix[a.id]?.v) ?? null;
  const heure = (a: Asset) => {
    if (a.id === 'XAG') return argent?.px ? `${argent.px.source === 'manuel' ? 'prix manuel ' : 'spot reçu '}${quand(argent.px.t)}` : null;
    const px = etat.prix[a.id];
    if (!px) return null;
    const cloture = px.jour ? `clôture du ${px.jour.slice(8, 10)}/${px.jour.slice(5, 7)} · ` : '';
    return `${cloture}reçu ${quand(px.t)}`;
  };
  const argent = useMemo(() => syntheseArgent(etat), [etat]);
  /** Variation du jour : donnée par la source, sinon « depuis hier » d'après l'historique (argent spot). */
  const variation = (a: Asset): { pct: number | null; veille?: number; depuisHier?: boolean } => {
    const px = etat.prix[a.id];
    if (!px) return { pct: null };
    if (px.pct != null) return { pct: px.pct, veille: px.veille };
    const v = variationDepuisHier(etat.historique[a.id], { t: px.t, v: px.v });
    return v ? { pct: v.pct, veille: v.veille, depuisHier: true } : { pct: null };
  };
  const pl = argent?.resultat ?? null;
  const donneesFiche = (id: string | null): DonneesFiche | null => {
    const a = ASSETS.find((x) => x.id === id);
    if (!a) return null;
    const v = variation(a);
    const manuel = a.id === 'XAG' && argent?.px?.source === 'manuel';
    const niveaux: Niveau[] = [];
    if (a.id === 'XAG' && etat.position) {
      niveaux.push({ libelle: 'Entrée', court: 'Entrée', prix: etat.position.entree, couleur: '#c9cbd4' });
      if (etat.position.stop !== null) niveaux.push({ libelle: 'Stop', court: 'Stop', prix: etat.position.stop, couleur: C.baisse });
      etat.position.objectifs.forEach((o, i) => niveaux.push({ libelle: `Objectif ${i + 1}`, court: `Obj. ${i + 1}`, prix: o, couleur: C.hausse }));
      if (argent?.marge) niveaux.push({ libelle: 'Fermeture estimée (marge)', court: 'Ferm.', prix: argent.marge.prixFermeture, couleur: C.alerte });
    }
    etat.alertes.filter((x) => x.actif === a.id && x.active).forEach((x) => niveaux.push({ libelle: `Alerte ${x.id}`, court: x.sens === 'haut' ? 'Alerte ▲' : 'Alerte ▼', prix: x.seuil, couleur: '#a78bfa', alerte: true }));
    return {
      id: a.id, nom: a.n, sous: a.s, devise: a.cur, couleurs: SEG[a.seg].c,
      prix: price(a), heure: heure(a), pct: manuel ? null : v.pct, veille: manuel ? undefined : v.veille, depuisHier: v.depuisHier,
      jourCotation: etat.prix[a.id]?.jour, source: a.td ? 'Twelve Data' : 'Alpha Vantage',
      historique: etat.historique[a.id], niveaux, notes: etat.notes[a.id], alertes: etat.alertes.filter((x) => x.actif === a.id),
    };
  };
  const list = useMemo(() => ASSETS.filter((a) => a.seg === tab), [tab]);
  const tendance = pl == null ? C.texte : pl > 0 ? C.hausse : pl < 0 ? C.baisse : C.texte;

  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <StatusBar style="light" />
      <LinearGradient colors={SEG[tab].c} style={st.hero}>
        <SafeAreaView edges={['top']}>
          <Text style={st.h1}>{SEG[tab].n}</Text>
          <Text style={[st.big, CHIFFRES]}>{tab === 'h' ? (pl == null ? '—' : montantSigne(pl, 'USD')) : tab === 'g' ? (prochain ? rebours(prochain, maintenant) : '—') : `${list.length} valeurs`}</Text>
          {tab === 'g' && prochain && (
            <Text style={st.sub}>{prochain.titre} · {dateLongueParis(instantEvenement(prochain))}{prochain.journeeEntiere ? '' : ` à ${heureParis(instantEvenement(prochain))} (Paris)`}</Text>
          )}
          {tab === 'h' && (
            <Text style={st.sub}>
              {!etat.position ? 'Aucune position argent saisie' : argent?.px ? `Position argent · ${etat.position.unites} CFD · prix ${argent.px.source === 'manuel' ? 'manuel ' : ''}${nombreFr(argent.px.v, 3)} $ ${quand(argent.px.t)}` : 'Position argent · prix indisponible'}
            </Text>
          )}
        </SafeAreaView>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}>
        {tab === 'h' && (<>
          <Carte titre="POSITION ARGENT" action={{ libelle: etat.position ? 'Modifier' : 'Ajouter', onPress: () => setForm('position') }}>
            {!etat.position || !argent ? <Vide texte="Aucune position. Ajoute-la pour suivre ton résultat." /> : (<>
              <Ligne g={`${(etat.position.sens ?? 'achat') === 'vente' ? 'Vente' : 'Achat'} · ${etat.position.unites} unités · levier x${etat.position.levier}`} d={`${nombreFr(etat.position.entree, 3)} $`} d2="prix d'entrée" />
              <Ligne g="Résultat latent" d={pl == null ? 'indisponible' : montantSigne(pl, 'USD')} d2={pl == null || !argent.px ? 'saisis le prix de ton courtier' : pourcentSigne(((argent.px.v - etat.position.entree) / etat.position.entree) * 100 * (argent.sens === 'vente' ? -1 : 1))} couleur={tendance} />
              {etat.position.stop !== null && <Ligne g={`Stop ${nombreFr(etat.position.stop, 2)} $`} d={montantSigne(-(argent.perteAuStop ?? 0), 'USD')} d2="si le stop est touché" couleur={C.baisse} />}
              {argent.objectifs.map((o, i) => (
                <Ligne key={i} g={`Objectif ${i + 1} · ${nombreFr(o.niveau, 2)} $`} d={montantSigne(o.gain, 'USD')} d2={o.gainRisque == null ? undefined : `gain/risque ${nombreFr(o.gainRisque, 2)}`} couleur={C.hausse} />
              ))}
            </>)}
            <Bouton discret libelle="Saisir le prix du courtier" onPress={() => setForm('prix')} />
          </Carte>

          <EcranMarge etat={etat} argent={argent} onCompte={() => setForm('compte')} onPaliers={() => setForm('paliers')} />

          <CarteAlertes alertes={etat.alertes} permission={permission} onOuvrir={setFiche} />

          <Carte titre="CLÉ TWELVE DATA (prix en direct)">
            <TextInput style={ui.in} value={draft} onChangeText={setDraft} placeholder="colle ta clé API" placeholderTextColor="#9b9eab" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <Bouton libelle="Enregistrer la clé" onPress={saveKey} />
            <Text style={st.note}>{statut || (etat.derniereMaj ? `Dernière actualisation ${quand(etat.derniereMaj)} · prochaine vers ${hhmm(etat.derniereMaj + INTERVALLE)} (app ouverte)` : 'Actualisation toutes les 2 h')}</Text>
          </Carte>

          <Carte titre="CLÉ ALPHA VANTAGE (argent, Schneider, BYD)">
            <TextInput style={ui.in} value={draftAV} onChangeText={setDraftAV} placeholder="colle ta clé API" placeholderTextColor="#9b9eab" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <Bouton libelle="Enregistrer la clé" onPress={saveKeyAV} />
            <Text style={st.note}>{statutAV || (etat.avMaj ? `Dernière actualisation ${quand(etat.avMaj)} · prochaine vers ${hhmm(etat.avMaj + INTERVALLE)} (app ouverte)` : 'Actualisation toutes les 2 h')} · {restantAujourdhui(etat.avCompteur, Date.now())}/25 requêtes restantes aujourd'hui</Text>
            <Text style={st.note}>Le cours spot de l'argent peut différer de celui de ton courtier : pour le stop, c'est le prix du courtier qui compte.</Text>
          </Carte>

          <ProchainsRendezVous evenements={evenements} onOuvrir={() => setTab('g')} />
        </>)}

        {(tab === 'a' || tab === 'm' || tab === 'c') && (
          <View style={ui.carte}>{list.map((a) => {
            const v = variation(a);
            const pts = dernieres24h(etat.historique[a.id], Date.now());
            return (
              <Pressable key={a.id} onPress={() => setFiche(a.id)} style={({ pressed }) => [st.row, pressed && { opacity: 0.6 }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.b} numberOfLines={1}>{a.n}</Text>
                  <Text style={st.mute} numberOfLines={1}>{a.s}</Text>
                  <Text style={st.mute} numberOfLines={1}>{heure(a) ?? 'indisponible'}{v.depuisHier ? ' · variation depuis hier' : ''}</Text>
                  {etat.alertes.some((x) => x.actif === a.id && x.active) ? <Text style={[st.mute, { color: '#a78bfa' }]} numberOfLines={1}>{etat.alertes.filter((x) => x.actif === a.id && x.active).length} alerte(s) active(s)</Text> : null}
                </View>
                <View style={{ marginHorizontal: 8 }}><MiniCourbe id={a.id} points={pts} reference={v.veille} tendance={tendanceDe(v.pct)} /></View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[st.b, CHIFFRES]}>{price(a) == null ? '—' : `${fmt(price(a), (price(a) ?? 0) > 1000 ? 0 : 2)} ${a.cur}`}</Text>
                  <Pastille pct={a.id === 'XAG' && argent?.px?.source === 'manuel' ? null : v.pct} />
                </View>
              </Pressable>);
          })}
          </View>)}
        {tab === 'm' && <EcranMarge etat={etat} argent={argent} onCompte={() => setForm('compte')} onPaliers={() => setForm('paliers')} />}

        {tab === 'g' && <EvenementsMarche maintenant={maintenant} />}
        {tab === 'g' && (
          <EcranAgenda
            evenements={evenements} choix={etat.agenda.rappels} sessions={etat.agenda.sessions} permission={permission} nbRappels={nbRappels}
            onSession={(id, suivi) => maj((e) => ({ ...e, agenda: { ...e.agenda, sessions: { ...e.agenda.sessions, [id]: suivi } } }))}
            onRappel={(id, minutes) => maj((e) => ({ ...e, agenda: { ...e.agenda, rappels: { ...e.agenda.rappels, [id]: minutes } } }))}
            onActiver={async () => setPermission(await demanderPermission().catch(() => 'refusee' as const))}
            onAjouter={(ev) => maj((e) => ({ ...e, agenda: { ...e.agenda, perso: [...e.agenda.perso, ev] } }))}
            onSupprimer={(id) => maj((e) => ({ ...e, agenda: { ...e.agenda, perso: e.agenda.perso.filter((x) => x.id !== id) } }))}
            onImporter={(liste, places) => maj((e) => ({ ...e, agenda: { ...e.agenda, perso: [...e.agenda.perso.filter((x) => !liste.some((n) => n.id === x.id)), ...liste], sessions: { ...e.agenda.sessions, ...Object.fromEntries(places.map((id) => [id, { active: true, rappel: 15 }])) } } }))}
          />)}
        <Text style={st.note}>Ce n'est pas un conseil financier. Calculs indicatifs, à confirmer chez ton courtier.</Text>
      </ScrollView>

      <View style={st.tabs}>{(Object.keys(SEG) as Seg[]).map((k) => (
        <Pressable key={k} onPress={() => setTab(k)} style={[st.tab, tab === k && { backgroundColor: '#fff' }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: tab === k ? '#14151a' : '#c9cbd4' }}>{SEG[k].n}</Text></Pressable>))}</View>

      <FormPosition visible={form === 'position'} etat={etat} onFermer={() => setForm(null)} onValider={(position) => { maj((e) => ({ ...e, position })); setForm(null); }} onSupprimer={() => { maj((e) => ({ ...e, position: null })); setForm(null); }} />
      <FormCompte visible={form === 'compte'} etat={etat} onFermer={() => setForm(null)} onValider={(compte) => { maj((e) => ({ ...e, compte })); setForm(null); }} />
      <FormPaliers visible={form === 'paliers'} etat={etat} onFermer={() => setForm(null)} onValider={(paliers) => { maj((e) => ({ ...e, paliers })); setForm(null); }} />
      <Fiche d={donneesFiche(fiche)} visible={fiche !== null} onFermer={() => setFiche(null)}
        onNotes={(n) => maj((e) => ({ ...e, notes: { ...e.notes, [fiche!]: n } }))}
        onPrixManuel={fiche === 'XAG' ? () => setForm('prix') : undefined}
        permission={permission}
        onCreerAlerte={(sens, seuil) => creerUneAlerte(fiche!, sens, seuil)}
        onReactiver={(id) => { etatRef.current = { ...etatRef.current, alertes: reactiver(etatRef.current.alertes, id) }; maj((e) => ({ ...e, alertes: reactiver(e.alertes, id) })); }}
        onSupprimerAlerte={(id) => { etatRef.current = { ...etatRef.current, alertes: supprimerAlerte(etatRef.current.alertes, id) }; maj((e) => ({ ...e, alertes: supprimerAlerte(e.alertes, id) })); }}
        enfant={<FormPrix visible={form === 'prix' && fiche !== null} etat={etat} onFermer={() => setForm(null)} onValider={(v) => { maj((e) => ({ ...e, prixManuels: { ...e.prixManuels, XAG: { v, t: Date.now() } } })); setForm(null); }} />} />
      <FormPrix visible={form === 'prix' && fiche === null} etat={etat} onFermer={() => setForm(null)} onValider={(v) => { maj((e) => ({ ...e, prixManuels: { ...e.prixManuels, XAG: { v, t: Date.now() } } })); setForm(null); }} />
    </View>);
}

/* ---------- Alertes (Accueil) ---------- */
function CarteAlertes({ alertes, permission, onOuvrir }: { alertes: Alerte[]; permission: EtatPermission; onOuvrir: (id: string) => void }) {
  const semaine = Date.now() - 7 * 24 * 3600_000;
  const recentes = alertes.filter((a) => a.declenchee && a.declenchee.t >= semaine).sort((a, b) => b.declenchee!.t - a.declenchee!.t);
  const actives = alertes.filter((a) => a.active);
  const nom = (id: string) => ASSETS.find((x) => x.id === id);
  const d = (v: number) => nombreFr(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) < 10 ? 3 : 2);
  return (
    <Carte titre="ALERTES DE PRIX">
      {!alertes.length ? <Vide texte="Aucune alerte. Ouvre une valeur puis l’onglet Alertes." /> : null}
      {recentes.map((a) => (
        <Pressable key={a.id + 'd'} onPress={() => onOuvrir(a.actif)}>
          <Ligne g={`${nom(a.actif)?.n ?? a.actif} ${a.sens === 'haut' ? '▲ au-dessus de' : '▼ en dessous de'} ${d(a.seuil)} ${nom(a.actif)?.cur ?? ''}`} d={`${d(a.declenchee!.prix)} ${nom(a.actif)?.cur ?? ''}`} d2={`déclenchée ${quand(a.declenchee!.t)}`} couleur={a.sens === 'haut' ? C.hausse : C.baisse} />
        </Pressable>
      ))}
      {actives.map((a) => (
        <Pressable key={a.id} onPress={() => onOuvrir(a.actif)}>
          <Ligne g={`${nom(a.actif)?.n ?? a.actif} ${a.sens === 'haut' ? '▲ au-dessus de' : '▼ en dessous de'}`} d={`${d(a.seuil)} ${nom(a.actif)?.cur ?? ''}`} d2="active" />
        </Pressable>
      ))}
      {alertes.length ? <Text style={st.note}>Vérifiées à chaque prix reçu : toutes les 2 h, seulement quand l'app est ouverte.{permission === 'refusee' ? ' Notifications refusées : active-les dans Réglages › Expo Go › Notifications.' : ''}</Text> : null}
    </Carte>
  );
}

/* ---------- Écran Marge (section 17) ---------- */
function EcranMarge({ etat, argent, onCompte, onPaliers }: { etat: Etat; argent: ReturnType<typeof syntheseArgent>; onCompte: () => void; onPaliers: () => void }) {
  const m = argent?.marge;
  const c = etat.compte;
  return (
    <Carte titre="MARGE DE MAINTENANCE" action={{ libelle: c ? 'Modifier' : 'Saisir', onPress: onCompte }}>
      {!etat.position ? <Vide texte="Ajoute d'abord ta position argent." /> : !c || !m ? <Vide texte="Saisis la valeur du compte et la marge réservée, lues chez ton courtier." /> : (<>
        <Jauge ratio={m.ratio * 100} paliers={etat.paliers} />
        <Ligne g="Valeur du compte" d={montant(c.valeur, 'USD')} d2={`saisie ${quand(c.le)}`} />
        <Ligne g="Marge réservée" d={montant(c.margeReservee, 'USD')} />
        <Ligne g={`1er appel de marge · ${Math.round(etat.paliers.premierAppel * 100)} %`} d={montant(m.seuilPremierAppel, 'USD')} />
        <Ligne g={`2e appel de marge · ${Math.round(etat.paliers.deuxiemeAppel * 100)} %`} d={montant(m.seuilDeuxiemeAppel, 'USD')} />
        <Ligne g={`Fermeture des positions · ${Math.round(etat.paliers.fermeture * 100)} %`} d={montant(m.seuilFermeture, 'USD')} couleur={C.baisse} />
        <Ligne g="Perte supportable avant fermeture" d={montant(m.perteSupportable, 'USD')} />
        <Text style={{ marginTop: 10, fontSize: 15, lineHeight: 21 }}>
          Estimation : la fermeture automatique se déclencherait si l'argent {argent?.sens === 'vente' ? 'montait' : 'descendait'} vers <Text style={{ fontWeight: '700', color: C.baisse }}>{nombreFr(m.prixFermeture, 2)} $</Text>
          {argent?.referenceMarge === 'entree' ? ' (calculé depuis le prix d’entrée, faute de prix actuel).' : '.'}
        </Text>
      </>)}
      <Bouton discret libelle="Régler les paliers du courtier" onPress={onPaliers} />
    </Carte>
  );
}

function Jauge({ ratio, paliers }: { ratio: number; paliers: Etat['paliers'] }) {
  const max = Math.max(400, ratio * 1.1);
  const pos = (v: number) => `${Math.min(100, (v / max) * 100)}%` as const;
  const couleur = ratio <= paliers.fermeture * 100 ? C.baisse : ratio <= paliers.premierAppel * 100 ? C.alerte : C.hausse;
  return (
    <View style={{ marginVertical: 8 }}>
      <Text style={[{ fontSize: 28, fontWeight: '700', color: couleur }, CHIFFRES]}>{nombreFr(ratio, 0)} %</Text>
      <Text style={{ color: C.texte2, fontSize: 12, marginBottom: 8 }}>valeur du compte ÷ marge réservée</Text>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: '#2a2b32', overflow: 'hidden' }}>
        <View style={{ width: pos(ratio), height: 10, backgroundColor: couleur }} />
      </View>
      <View style={{ height: 18 }}>
        {[paliers.fermeture, paliers.deuxiemeAppel, paliers.premierAppel].map((p) => (
          <View key={p} style={{ position: 'absolute', left: pos(p * 100), top: -12, alignItems: 'center' }}>
            <View style={{ width: 2, height: 14, backgroundColor: '#fff' }} />
          </View>
        ))}
        <Text style={{ position: 'absolute', left: 0, top: 4, color: C.texte2, fontSize: 11 }}>repères : {Math.round(paliers.fermeture * 100)} · {Math.round(paliers.deuxiemeAppel * 100)} · {Math.round(paliers.premierAppel * 100)} %</Text>
      </View>
    </View>
  );
}

/* ---------- Formulaires ---------- */
function FormPosition({ visible, etat, onFermer, onValider, onSupprimer }: { visible: boolean; etat: Etat; onFermer: () => void; onValider: (p: NonNullable<Etat['position']>) => void; onSupprimer: () => void }) {
  const p = etat.position;
  const [v, setV] = useState({ unites: '', entree: '', stop: '', objectifs: '', levier: '' });
  const [sens, setSens] = useState<'achat' | 'vente'>('achat');
  const [essai, setEssai] = useState(false);
  useEffect(() => {
    if (visible) { setEssai(false); setSens(p?.sens ?? 'achat'); setV({ unites: tx(p?.unites), entree: tx(p?.entree), stop: tx(p?.stop), objectifs: p?.objectifs.map((o) => tx(o)).join(' ; ') ?? '', levier: tx(p?.levier ?? 10) }); }
  }, [visible]);
  const unites = lireNombre(v.unites), entree = lireNombre(v.entree), levier = lireNombre(v.levier);
  const stop = v.stop.trim() ? lireNombre(v.stop) : null;
  const objs = v.objectifs.split(';').map((o) => o.trim()).filter(Boolean).map(lireNombre);
  const err = {
    unites: !unites || unites <= 0 ? 'Nombre d’unités positif.' : null,
    entree: !entree || entree <= 0 ? 'Prix d’entrée positif, par exemple 42,655.' : null,
    stop: v.stop.trim() && (stop === null || (entree !== null && (sens === 'achat' ? stop >= entree : stop <= entree))) ? (sens === 'achat' ? 'Pour un achat, le stop est sous le prix d’entrée.' : 'Pour une vente, le stop est au-dessus du prix d’entrée.') : null,
    objectifs: objs.some((o) => o === null) ? 'Sépare les objectifs par « ; », par exemple 44,60 ; 47.' : null,
    levier: !levier || levier < 1 ? 'Levier d’au moins 1.' : null,
  };
  const valider = () => {
    setEssai(true);
    if (Object.values(err).some(Boolean)) return;
    onValider({ sens, unites: unites!, entree: entree!, stop, objectifs: objs as number[], levier: levier! });
  };
  return (
    <Feuille visible={visible} titre="Position argent" onFermer={onFermer}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {(['achat', 'vente'] as const).map((x) => (
          <Pressable key={x} onPress={() => setSens(x)} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: sens === x ? '#fff' : 'rgba(255,255,255,.08)' }}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: sens === x ? '#14151a' : C.texte }}>{x === 'achat' ? '▲ Achat' : '▼ Vente'}</Text>
          </Pressable>
        ))}
      </View>
      <Champ libelle="Unités" valeur={v.unites} onChange={(x) => setV({ ...v, unites: x })} indication="8" erreur={essai ? err.unites : null} />
      <Champ libelle="Prix d'entrée ($)" valeur={v.entree} onChange={(x) => setV({ ...v, entree: x })} indication="42,655" erreur={essai ? err.entree : null} />
      <Champ libelle="Stop ($), facultatif" valeur={v.stop} onChange={(x) => setV({ ...v, stop: x })} indication={sens === 'achat' ? '41,60' : '44,60'} erreur={essai ? err.stop : null} />
      <Champ libelle="Objectifs ($), séparés par ;" valeur={v.objectifs} onChange={(x) => setV({ ...v, objectifs: x })} indication={sens === 'achat' ? '44,60 ; 47' : '42,50 ; 41'} erreur={essai ? err.objectifs : null} />
      <Champ libelle="Levier" valeur={v.levier} onChange={(x) => setV({ ...v, levier: x })} indication="10" erreur={essai ? err.levier : null} />
      <Bouton libelle="Enregistrer la position" onPress={valider} />
      {p ? <Bouton discret libelle="Supprimer la position" onPress={onSupprimer} /> : null}
    </Feuille>
  );
}

function FormCompte({ visible, etat, onFermer, onValider }: { visible: boolean; etat: Etat; onFermer: () => void; onValider: (c: NonNullable<Etat['compte']>) => void }) {
  const [v, setV] = useState({ valeur: '', marge: '' });
  const [essai, setEssai] = useState(false);
  useEffect(() => { if (visible) { setEssai(false); setV({ valeur: tx(etat.compte?.valeur), marge: tx(etat.compte?.margeReservee) }); } }, [visible]);
  const valeur = lireNombre(v.valeur), marge = lireNombre(v.marge);
  const e1 = valeur === null || valeur < 0 ? 'Montant en dollars, par exemple 109,22.' : null;
  const e2 = !marge || marge <= 0 ? 'Montant positif, par exemple 35,06.' : null;
  return (
    <Feuille visible={visible} titre="Compte chez le courtier" onFermer={onFermer}>
      <Champ libelle="Valeur du compte ($)" valeur={v.valeur} onChange={(x) => setV({ ...v, valeur: x })} indication="109,22" erreur={essai ? e1 : null} aide="Lue dans l'app de ton courtier. L'heure de saisie est enregistrée." />
      <Champ libelle="Marge réservée ($)" valeur={v.marge} onChange={(x) => setV({ ...v, marge: x })} indication="35,06" erreur={essai ? e2 : null} />
      <Bouton libelle="Enregistrer" onPress={() => { setEssai(true); if (!e1 && !e2) onValider({ valeur: valeur!, margeReservee: marge!, le: Date.now() }); }} />
    </Feuille>
  );
}

function FormPaliers({ visible, etat, onFermer, onValider }: { visible: boolean; etat: Etat; onFermer: () => void; onValider: (p: Etat['paliers']) => void }) {
  const [v, setV] = useState({ a: '', b: '', f: '' });
  const [essai, setEssai] = useState(false);
  useEffect(() => { if (visible) { setEssai(false); const p = etat.paliers; setV({ a: tx(p.premierAppel * 100), b: tx(p.deuxiemeAppel * 100), f: tx(p.fermeture * 100) }); } }, [visible]);
  const a = lireNombre(v.a), b = lireNombre(v.b), f = lireNombre(v.f);
  const err = a === null || b === null || f === null || !(a > b && b > f && f > 0 && a <= 100) ? 'Il faut 100 ≥ 1er appel > 2e appel > fermeture > 0.' : null;
  return (
    <Feuille visible={visible} titre="Paliers du courtier (%)" onFermer={onFermer}>
      <Champ libelle="1er appel de marge (%)" valeur={v.a} onChange={(x) => setV({ ...v, a: x })} indication="80" />
      <Champ libelle="2e appel de marge (%)" valeur={v.b} onChange={(x) => setV({ ...v, b: x })} indication="60" />
      <Champ libelle="Fermeture des positions (%)" valeur={v.f} onChange={(x) => setV({ ...v, f: x })} indication="50" erreur={essai ? err : null} />
      <Bouton libelle="Enregistrer" onPress={() => { setEssai(true); if (!err) onValider({ premierAppel: a! / 100, deuxiemeAppel: b! / 100, fermeture: f! / 100 }); }} />
      <Bouton discret libelle="Revenir à 80 / 60 / 50 %" onPress={() => onValider({ premierAppel: 0.8, deuxiemeAppel: 0.6, fermeture: 0.5 })} />
    </Feuille>
  );
}

function FormPrix({ visible, etat, onFermer, onValider }: { visible: boolean; etat: Etat; onFermer: () => void; onValider: (v: number) => void }) {
  const [v, setV] = useState('');
  const [essai, setEssai] = useState(false);
  useEffect(() => { if (visible) { setEssai(false); setV(tx(etat.prixManuels['XAG']?.v)); } }, [visible]);
  const p = lireNombre(v);
  return (
    <Feuille visible={visible} titre="Prix de l'argent" onFermer={onFermer}>
      <Text style={{ color: C.texte2, fontSize: 14 }}>Saisis le prix affiché par ton courtier : c'est lui qui compte pour ton stop. Il reste marqué « manuel » avec son heure.</Text>
      <Champ libelle="Prix (XAG/USD, $)" valeur={v} onChange={setV} indication="43,82" erreur={essai && (!p || p <= 0) ? 'Prix positif, par exemple 43,82.' : null} />
      <Bouton libelle="Enregistrer le prix" onPress={() => { setEssai(true); if (p && p > 0) onValider(p); }} />
    </Feuille>
  );
}

const st = StyleSheet.create({
  hero: { paddingHorizontal: 18, paddingBottom: 30, paddingTop: 8 },
  h1: { color: '#fff', opacity: 0.9, fontSize: 15, marginTop: 14 },
  big: { color: '#fff', fontSize: 42, fontWeight: '700', marginTop: 8 },
  sub: { color: '#fff', opacity: 0.9, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  b: { fontWeight: '700', fontSize: 15 }, mute: { color: C.texte2, fontSize: 12 }, note: { color: C.texte2, fontSize: 12, marginTop: 8 },
  tabs: { position: 'absolute', bottom: 28, alignSelf: 'center', flexDirection: 'row', backgroundColor: 'rgba(38,39,46,.95)', borderRadius: 999, padding: 6 },
  tab: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 999 },
});

/**
 * Écran Agenda : annonces en heure de Paris, compte à rebours et rappels (notifications programmées).
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { finEvenement, instantEvenement, LIBELLE_CATEGORIE, trierEvenements, type Categorie, type Evenement } from './core/agenda';
import { compteARebours, dateCourteParis, debutJourParis, heureParis } from './core/temps';
import { delaiRappel, lireDateHeure, moisParis, rappelSuivant } from './rappels';
import { SOURCES_CALENDRIER } from './calendrier';
import type { EtatPermission } from './notifs';
import { lireCalendrierIphone } from './calendrierIphone';
import { candidatsImport, candidatsSessions, versEvenement, type Candidat, type CandidatSession } from './importAgenda';
import { ouvertures, SESSIONS_APP, SUIVI_DEFAUT, type SuiviSession } from './sessions';
import { Bouton, C, Carte, Champ, CHIFFRES, Feuille, Text, Vide } from './ui';

export const COULEUR_CATEGORIE: Record<Categorie, string> = {
  fed: '#60a5fa', bce: '#fbbf24', boe: '#f472b6', boj: '#f87171', emploi_us: '#34d399', inflation_us: '#a78bfa', g20: '#9b9eab', autre: '#c9cbd4',
};

/** Heure courante, rafraîchie chaque minute (comptes à rebours). */
export function useMaintenant() {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), 60_000); return () => clearInterval(i); }, []);
  return t;
}

/** Compte à rebours ; en jours calendaires (Paris) pour un événement sur la journée. */
export function rebours(e: Evenement, maintenant: number): string {
  const debut = instantEvenement(e);
  if (debut <= maintenant) return 'en cours';
  if (!e.journeeEntiere) return compteARebours(debut, maintenant);
  const n = Math.round((debutJourParis(debut) - debutJourParis(maintenant)) / 86_400_000);
  return n <= 1 ? 'demain' : `dans ${n} j`;
}

const horaire = (e: Evenement) => (e.journeeEntiere ? (e.duree && e.duree > 1 ? `${e.duree} jours` : 'journée') : `${e.heureApprox ? 'vers ' : ''}${heureParis(instantEvenement(e))}`);

function Puce({ c }: { c: Categorie }) {
  return (
    <View style={[st.puce, { borderColor: COULEUR_CATEGORIE[c] }]}>
      <Text style={{ color: COULEUR_CATEGORIE[c], fontSize: 11, fontWeight: '700' }}>{LIBELLE_CATEGORIE[c]}</Text>
    </View>
  );
}

/** Carte de l'Accueil : 4 prochains rendez-vous. */
export function ProchainsRendezVous({ evenements, onOuvrir }: { evenements: Evenement[]; onOuvrir: () => void }) {
  const maintenant = useMaintenant();
  const liste = trierEvenements(evenements).filter((e) => finEvenement(e) > maintenant).slice(0, 4);
  return (
    <Carte titre="PROCHAINS RENDEZ-VOUS" action={{ libelle: 'Agenda', onPress: onOuvrir }}>
      {!liste.length ? <Vide texte="Aucun rendez-vous à venir." /> : liste.map((e) => (
        <Pressable key={e.id} onPress={onOuvrir} style={st.ligne}>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Puce c={e.categorie} /><Text style={{ fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>{e.titre}</Text></View>
            <Text style={{ color: C.texte2, fontSize: 12 }}>{rebours(e, maintenant)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[{ fontWeight: '700' }, CHIFFRES]}>{horaire(e)}</Text>
            <Text style={{ color: C.texte2, fontSize: 12 }}>{dateCourteParis(instantEvenement(e))}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={{ color: C.texte2, fontSize: 12, marginTop: 8 }}>Heures de Paris.</Text>
    </Carte>
  );
}

export function EcranAgenda({ evenements, choix, sessions, permission, nbRappels, onRappel, onSession, onActiver, onAjouter, onImporter, onSupprimer }: {
  evenements: Evenement[]; choix: Record<string, number | null>; sessions: Record<string, SuiviSession>; permission: EtatPermission; nbRappels: number | null;
  onRappel: (id: string, minutes: number | null) => void; onSession: (id: string, s: SuiviSession) => void; onActiver: () => void; onAjouter: (e: Evenement) => void;
  onImporter: (e: Evenement[], sessions: string[]) => void; onSupprimer: (id: string) => void;
}) {
  const maintenant = useMaintenant();
  const [form, setForm] = useState(false);
  const [importer, setImporter] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const liste = trierEvenements(evenements).filter((e) => finEvenement(e) > maintenant);
  const groupes: { mois: string; evs: Evenement[] }[] = [];
  for (const e of liste) {
    const m = moisParis(instantEvenement(e));
    if (groupes[groupes.length - 1]?.mois !== m) groupes.push({ mois: m, evs: [] });
    groupes[groupes.length - 1].evs.push(e);
  }
  return (<>
    <Carte titre="RAPPELS">
      {permission === 'accordee' ? (
        <Text style={{ fontSize: 14, lineHeight: 20 }}>{nbRappels ?? 0} rappel{(nbRappels ?? 0) > 1 ? 's' : ''} programmé{(nbRappels ?? 0) > 1 ? 's' : ''} sur le téléphone. Ils sonnent même app fermée.</Text>
      ) : permission === 'web' ? (
        <Text style={{ fontSize: 14, lineHeight: 20, color: C.texte2 }}>Version web : les rappels ne peuvent pas sonner ici. Ouvre l'app dans Expo Go pour les recevoir.</Text>
      ) : permission === 'refusee' ? (
        <Text style={{ fontSize: 14, lineHeight: 20, color: C.alerte }}>Notifications refusées : active-les dans Réglages › Expo Go › Notifications pour recevoir les rappels.</Text>
      ) : (<>
        <Text style={{ fontSize: 14, lineHeight: 20 }}>Autorise les notifications pour être prévenu avant chaque annonce.</Text>
        <Bouton libelle="Activer les rappels" onPress={onActiver} />
      </>)}
      <Text style={st.petit}>Touche le délai d'une annonce pour le changer : 15 min, 30 min, 1 h ou aucun.</Text>
    </Carte>

    <Ouvertures sessions={sessions} maintenant={maintenant} onSession={onSession} />

    {groupes.map((g) => (
      <View key={g.mois} style={{ gap: 8 }}>
        <Text style={st.mois}>{g.mois}</Text>
        <View style={st.carte}>
          {g.evs.map((e, i) => {
            const debut = instantEvenement(e);
            const delai = delaiRappel(e, choix);
            const proche = debut - maintenant < 7 * 24 * 3600_000;
            return (
              <View key={e.id} style={[st.ev, i === 0 && { borderTopWidth: 0 }]}>
                <View style={{ width: 62 }}>
                  <Text style={{ color: C.texte2, fontSize: 12 }}>{dateCourteParis(debut).split(' ')[0]}</Text>
                  <Text style={[{ fontSize: 20, fontWeight: '700' }, CHIFFRES]}>{dateCourteParis(debut).split(' ')[1]}</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Puce c={e.categorie} /><Text style={[{ fontWeight: '700' }, CHIFFRES]}>{horaire(e)}</Text></View>
                  <Text style={{ fontSize: 15, fontWeight: '600' }}>{e.titre}{e.lieu ? ` · ${e.lieu}` : ''}</Text>
                  {e.note ? <Text style={{ color: C.texte2, fontSize: 12 }}>{e.note}</Text> : null}
                  {proche ? <Text style={{ color: C.texte, fontSize: 12, fontWeight: '600' }}>{rebours(e, maintenant)}</Text> : null}
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 2, alignItems: 'center' }}>
                    {!e.journeeEntiere ? (
                      <Pressable hitSlop={8} onPress={() => onRappel(e.id, rappelSuivant(delai))} style={[st.rappel, delai != null && { backgroundColor: '#2e2550' }]}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: delai != null ? '#a78bfa' : C.texte2 }}>{delai == null ? 'Pas de rappel' : `Rappel ${delai >= 60 ? '1 h' : `${delai} min`} avant`}</Text>
                      </Pressable>
                    ) : null}
                    {e.id.startsWith('perso-') ? (aSupprimer === e.id ? (<>
                      <Pressable hitSlop={8} onPress={() => { onSupprimer(e.id); setASupprimer(null); }}><Text style={{ color: C.baisse, fontWeight: '700', fontSize: 12 }}>Confirmer</Text></Pressable>
                      <Pressable hitSlop={8} onPress={() => setASupprimer(null)}><Text style={{ color: C.texte2, fontSize: 12 }}>Garder</Text></Pressable>
                    </>) : (
                      <Pressable hitSlop={8} onPress={() => setASupprimer(e.id)}><Text style={{ color: C.texte2, fontWeight: '600', fontSize: 12 }}>Supprimer</Text></Pressable>
                    )) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    ))}

    <Bouton libelle="Ajouter un rendez-vous" onPress={() => setForm(true)} />
    {permission !== 'web' ? <Bouton discret libelle="Importer depuis le Calendrier de l'iPhone" onPress={() => setImporter(true)} /> : null}
    <Text style={st.petit}>{SOURCES_CALENDRIER} Heures affichées en heure de Paris, changements d'heure compris.</Text>
    <FormImport visible={importer} existants={evenements} sessions={sessions} onFermer={() => setImporter(false)} onValider={(l, ss) => { onImporter(l, ss); setImporter(false); }} />
    <FormRendezVous visible={form} onFermer={() => setForm(false)} onValider={(e) => { onAjouter(e); setForm(false); }} />
  </>);
}

type EtatImport = { etape: 'lecture' } | { etape: 'refuse'; detail: string } | { etape: 'indisponible'; detail: string } | { etape: 'erreur'; detail: string } | { etape: 'liste'; candidats: Candidat[]; places: CandidatSession[]; lus: number; calendriers: number };

/** Carte des ouvertures de marché suivies : prochaine ouverture en heure de Paris, rappel réglable. */
function Ouvertures({ sessions, maintenant, onSession }: { sessions: Record<string, SuiviSession>; maintenant: number; onSession: (id: string, s: SuiviSession) => void }) {
  return (
    <Carte titre="OUVERTURES DES MARCHÉS">
      {SESSIONS_APP.map((s, i) => {
        const suivi = sessions[s.id] ?? SUIVI_DEFAUT;
        const prochaine = ouvertures([s.id], maintenant, 7)[0];
        return (
          <View key={s.id} style={[st.ligne, i === 0 && { borderTopWidth: 0 }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontWeight: '600', color: suivi.active ? C.texte : C.texte2 }}>{s.nom}</Text>
              <Text style={[{ color: C.texte2, fontSize: 12 }, CHIFFRES]}>{prochaine ? `${dateCourteParis(prochaine.instant)} à ${heureParis(prochaine.instant)} · ${compteARebours(prochaine.instant, maintenant)}` : '—'}</Text>
              {suivi.active ? (
                <Pressable hitSlop={8} onPress={() => onSession(s.id, { ...suivi, rappel: rappelSuivant(suivi.rappel) })} style={[st.rappel, { alignSelf: 'flex-start' }, suivi.rappel != null && { backgroundColor: '#2e2550' }]}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: suivi.rappel != null ? '#a78bfa' : C.texte2 }}>{suivi.rappel == null ? 'Pas de rappel' : `Rappel ${suivi.rappel >= 60 ? '1 h' : `${suivi.rappel} min`} avant`}</Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable hitSlop={8} onPress={() => onSession(s.id, { ...suivi, active: !suivi.active })} style={[st.suivre, suivi.active && { backgroundColor: '#fff' }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: suivi.active ? '#14151a' : C.texte }}>{suivi.active ? 'Suivie' : 'Suivre'}</Text>
            </Pressable>
          </View>
        );
      })}
      <Text style={st.petit}>Heures de Paris calculées chaque jour depuis l'heure locale de chaque place, changements d'heure compris. Jours fériés non pris en compte.</Text>
    </Carte>
  );
}

/** Lit le Calendrier de l'iPhone, propose les annonces emploi et inflation US trouvées jusqu'à fin 2027. */
function FormImport({ visible, existants, sessions, onFermer, onValider }: { visible: boolean; existants: Evenement[]; sessions: Record<string, SuiviSession>; onFermer: () => void; onValider: (e: Evenement[], sessions: string[]) => void }) {
  const [etat, setEtat] = useState<EtatImport>({ etape: 'lecture' });
  const [coches, setCoches] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!visible) return;
    setEtat({ etape: 'lecture' });
    const maintenant = Date.now();
    lireCalendrierIphone(new Date(maintenant), new Date(2028, 0, 1)).then((r) => {
      if (!r.ok) { setEtat({ etape: r.raison, detail: r.detail }); return; }
      const candidats = candidatsImport(r.evenements, existants, maintenant);
      const places = candidatsSessions(r.evenements, sessions, maintenant);
      setCoches(new Set([...candidats.filter((c) => !c.deja).map((c) => c.ext.id), ...places.filter((p) => !p.deja).map((p) => `session:${p.id}`)]));
      setEtat({ etape: 'liste', candidats, places, lus: r.evenements.length, calendriers: r.calendriers });
    }).catch((e) => setEtat({ etape: 'erreur', detail: String(e) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const choisis = etat.etape === 'liste' ? etat.candidats.filter((c) => !c.deja && coches.has(c.ext.id)) : [];
  const placesChoisies = etat.etape === 'liste' ? etat.places.filter((p) => !p.deja && coches.has(`session:${p.id}`)).map((p) => p.id) : [];
  const basculer = (cle: string) => setCoches((s) => { const n = new Set(s); if (n.has(cle)) n.delete(cle); else n.add(cle); return n; });
  const total = choisis.length + placesChoisies.length;
  return (
    <Feuille visible={visible} titre="Importer du Calendrier" onFermer={onFermer}>
      {etat.etape === 'lecture' ? <View style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}><ActivityIndicator color={C.texte} /><Text style={{ color: C.texte2 }}>Lecture du Calendrier…</Text></View>
        : etat.etape === 'refuse' ? (<>
          <Text style={{ color: C.alerte, lineHeight: 20 }}>Accès au Calendrier refusé ({etat.detail}).</Text>
          <Text style={{ lineHeight: 20 }}>Dans Réglages › Expo Go › Calendriers, choisis « Accès complet » (pas « Ajouter des événements seulement »), puis reviens ici et réessaie.</Text>
          <Bouton libelle="Ouvrir les Réglages d'Expo Go" onPress={() => Linking.openSettings().catch(() => {})} />
        </>)
        : etat.etape === 'indisponible' ? <Text style={{ color: C.texte2, lineHeight: 20 }}>Le Calendrier n'est lisible que sur l'iPhone ({etat.detail}).</Text>
        : etat.etape === 'erreur' ? (<>
          <Text style={{ color: C.baisse, lineHeight: 20 }}>Lecture du Calendrier impossible.</Text>
          <Text style={{ color: C.texte2, fontSize: 13, lineHeight: 19 }}>Détail à me transmettre : {etat.detail}</Text>
        </>)
        : (<>
          <Text style={{ color: C.texte2, fontSize: 13, lineHeight: 19 }}>
            {etat.lus} rendez-vous lus dans {etat.calendriers} calendrier{etat.calendriers > 1 ? 's' : ''} jusqu'à fin 2027. Seuls les « Ouverture … » (Wall Street, Tokyo, Asie, Londres, Paris) et les annonces emploi et inflation US sont proposés ; le reste de ton agenda n'est pas gardé.
          </Text>
          {etat.places.length ? (<>
            <Text style={st.mois}>Ouvertures des marchés</Text>
            <View style={st.carte}>{etat.places.map((p, i) => {
              const coche = !p.deja && coches.has(`session:${p.id}`);
              const ecart = p.heureApp && p.heureApp !== p.heureCalendrier;
              return (
                <Pressable key={p.id} disabled={p.deja} onPress={() => basculer(`session:${p.id}`)} style={[st.ev, i === 0 && { borderTopWidth: 0 }, { alignItems: 'center' }, p.deja && { opacity: 0.45 }]}>
                  <View style={[st.case, coche && { backgroundColor: '#fff', borderColor: '#fff' }]}>{coche ? <Text style={{ color: '#14151a', fontWeight: '800', fontSize: 13 }}>✓</Text> : null}</View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ fontWeight: '700' }}>Ouverture {p.nom}</Text>
                    <Text style={[{ color: C.texte2, fontSize: 12 }, CHIFFRES]}>{p.nombre} date{p.nombre > 1 ? 's' : ''} dans ton Calendrier · prochaine à {p.heureCalendrier}</Text>
                    {ecart ? <Text style={{ color: C.alerte, fontSize: 12 }}>Heure réelle de la prochaine ouverture : {p.heureApp} (l'app suit les changements d'heure).</Text> : null}
                    {p.deja ? <Text style={{ color: C.texte2, fontSize: 12 }}>déjà suivie</Text> : null}
                  </View>
                </Pressable>
              );
            })}</View>
            <Text style={st.petit}>L'app ne copie pas chaque date : elle suit la place et calcule toutes les ouvertures. Rappel 15 min avant, modifiable dans l'Agenda.</Text>
          </>) : null}
          {etat.candidats.length ? <Text style={st.mois}>Annonces</Text> : null}
          {!etat.candidats.length && !etat.places.length ? <Vide texte="Aucune ouverture de marché ni annonce emploi ou inflation US trouvée." /> : !etat.candidats.length ? null : (
            <View style={st.carte}>{etat.candidats.map((c, i) => {
              const e = versEvenement(c);
              const coche = !c.deja && coches.has(c.ext.id);
              return (
                <Pressable key={c.ext.id} disabled={c.deja} onPress={() => basculer(c.ext.id)} style={[st.ev, i === 0 && { borderTopWidth: 0 }, { alignItems: 'center' }, c.deja && { opacity: 0.45 }]}>
                  <View style={[st.case, coche && { backgroundColor: '#fff', borderColor: '#fff' }]}>{coche ? <Text style={{ color: '#14151a', fontWeight: '800', fontSize: 13 }}>✓</Text> : null}</View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Puce c={c.categorie} /><Text style={[{ fontWeight: '700' }, CHIFFRES]}>{dateCourteParis(instantEvenement(e))} · {horaire(e)}</Text></View>
                    <Text style={{ fontSize: 14 }} numberOfLines={1}>{c.ext.titre}</Text>
                    {c.deja ? <Text style={{ color: C.texte2, fontSize: 12 }}>déjà dans l'agenda</Text> : null}
                  </View>
                </Pressable>
              );
            })}</View>
          )}
          <Bouton libelle={total ? `Importer ${total} élément${total > 1 ? 's' : ''}` : 'Rien à importer'} onPress={() => { if (total) onValider(choisis.map(versEvenement), placesChoisies); else onFermer(); }} />
          {etat.candidats.length ? <Text style={st.petit}>Annonces : heures converties en heure de Paris, rappel 30 min avant, modifiable ensuite.</Text> : null}
        </>)}
    </Feuille>
  );
}

const CATEGORIES_PERSO: Categorie[] = ['emploi_us', 'inflation_us', 'fed', 'bce', 'autre'];

function FormRendezVous({ visible, onFermer, onValider }: { visible: boolean; onFermer: () => void; onValider: (e: Evenement) => void }) {
  const [titre, setTitre] = useState('');
  const [date, setDate] = useState('');
  const [heure, setHeure] = useState('');
  const [cat, setCat] = useState<Categorie>('emploi_us');
  const [essai, setEssai] = useState(false);
  useEffect(() => { if (visible) { setTitre(LIBELLE_CATEGORIE.emploi_us); setDate(''); setHeure(''); setEssai(false); setCat('emploi_us'); } }, [visible]);
  const lu = lireDateHeure(date, heure, Date.now());
  const erreurTitre = titre.trim() ? null : 'Donne un titre.';
  const valider = () => {
    setEssai(true);
    if (erreurTitre || !lu.ok) return;
    onValider({
      id: `perso-${Date.now().toString(36)}`, titre: titre.trim().slice(0, 80), categorie: cat, zone: 'Europe/Paris', local: lu.local,
      journeeEntiere: lu.journee, rappelMinutes: lu.journee ? null : 30,
    });
  };
  return (
    <Feuille visible={visible} titre="Nouveau rendez-vous" onFermer={onFermer}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES_PERSO.map((c) => (
          <Pressable key={c} onPress={() => { setCat(c); if (!titre || CATEGORIES_PERSO.some((x) => titre === LIBELLE_CATEGORIE[x])) setTitre(LIBELLE_CATEGORIE[c]); }} style={[st.choix, cat === c && { backgroundColor: '#fff' }]}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: cat === c ? '#14151a' : C.texte }}>{LIBELLE_CATEGORIE[c]}</Text>
          </Pressable>
        ))}
      </View>
      <Champ libelle="Titre" valeur={titre} onChange={setTitre} indication="ex. Emploi US (février)" erreur={essai ? erreurTitre : null} texte />
      <Champ libelle="Date (JJ/MM/AAAA)" valeur={date} onChange={setDate} indication="05/02/2027" erreur={essai && !lu.ok && !/Heure/.test(lu.erreur) ? lu.erreur : null} />
      <Champ libelle="Heure de Paris (facultatif)" valeur={heure} onChange={setHeure} indication="14:30" aide="Vide = toute la journée, sans rappel. Emploi et inflation US : 14h30 à Paris en général (13h30 pendant les semaines de décalage)." erreur={essai && !lu.ok && /Heure/.test(lu.erreur) ? lu.erreur : null} />
      <Bouton libelle="Ajouter" onPress={valider} />
    </Feuille>
  );
}

const st = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep, gap: 12 },
  puce: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  petit: { color: C.texte2, fontSize: 12, marginTop: 8, lineHeight: 17 },
  mois: { color: C.texte2, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: 6, marginLeft: 4 },
  carte: { backgroundColor: C.carte, borderRadius: 20, paddingHorizontal: 16 },
  ev: { flexDirection: 'row', paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep, gap: 10 },
  rappel: { backgroundColor: '#2a2b32', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  suivre: { borderWidth: 1, borderColor: C.texte2, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  case: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.texte2, alignItems: 'center', justifyContent: 'center' },
  choix: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#2a2b32' },
});

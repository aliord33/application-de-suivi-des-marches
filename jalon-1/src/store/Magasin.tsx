import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { ETAT_INITIAL, migrer, reducteur, type Action, type Etat } from './etat';
import { synchroniserRappels } from './rappels';

/** Données personnelles stockées uniquement sur l'appareil. */
const CLE = 'atelier-marches:etat';

const Ctx = createContext<{ etat: Etat; envoyer: Dispatch<Action>; pret: boolean } | null>(null);

export function Magasin({ children }: { children: ReactNode }) {
  const [etat, envoyer] = useReducer(reducteur, ETAT_INITIAL);
  const [pret, setPret] = useState(false);
  const charge = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((brut) => {
        if (brut) envoyer({ type: 'charger', etat: migrer(JSON.parse(brut)) });
      })
      .catch(() => {})
      .finally(() => {
        charge.current = true;
        setPret(true);
      });
  }, []);

  useEffect(() => {
    if (!charge.current) return;
    AsyncStorage.setItem(CLE, JSON.stringify(etat)).catch(() => {});
    synchroniserRappels(etat).catch(() => {});
  }, [etat]);

  return <Ctx.Provider value={{ etat, envoyer, pret }}>{children}</Ctx.Provider>;
}

export function useMagasin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMagasin hors du <Magasin>');
  return v;
}

/** Horloge qui se rafraîchit (comptes à rebours). */
export function useMaintenant(periodeMs = 30_000) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), periodeMs);
    return () => clearInterval(id);
  }, [periodeMs]);
  return t;
}

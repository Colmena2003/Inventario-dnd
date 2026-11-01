// Contexto de las bolsas abiertas (las ventanas viven en Bolsas.tsx). Cualquier casilla puede abrir o cerrar una.

import { createContext, useContext } from 'react';

export type ApiBolsas = {
  /** Ids de las bolsas abiertas, la última encima. */
  abiertas: string[];
  abrir: (id: string) => void;
  cerrar: (id: string) => void;
  alternar: (id: string) => void;
  /** Pone una ya abierta encima de las demás. */
  traerDelante: (id: string) => void;
};

export const CtxBolsas = createContext<ApiBolsas>({ abiertas: [], abrir: () => {}, cerrar: () => {}, alternar: () => {}, traerDelante: () => {} });
export const useBolsas = () => useContext(CtxBolsas);

// Quien puede cambiar el homebrew de un personaje (el creador, la subida de nivel, la ventana de homebrew) lo ofrece por aquí,
// y los pasos de dentro solo piden que se abra el taller.

import { createContext, useContext } from 'react';

export interface ApiHomebrew {
  /** Abre el taller: una nueva, o la de ese id; `nivel`, por el nivel que se abre. */
  clase: (id?: string, nivel?: number) => void;
  /** Una subclase de una clase del manual (su nombre en inglés). */
  subclase: (deClase: string, id?: string) => void;
  /** Traer una de otro personaje o pegarla. */
  traer: (deClase?: string) => void;
}
export const CtxHomebrew = createContext<ApiHomebrew | null>(null);
export const useHomebrew = () => useContext(CtxHomebrew);

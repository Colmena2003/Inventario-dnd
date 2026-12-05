// Contexto para abrir el editor de objetos desde cualquier pantalla (el editor vive en EditorObjeto.tsx).

import { createContext, useContext } from 'react';
import type { Objeto, Propietario, TipoObjeto } from '../domain/tipos';

export type ApiEditor = {
  nuevo: (p?: { propietario?: Propietario; tipo?: TipoObjeto; dentroDe?: string; contenedor?: boolean }) => void;
  editar: (o: Objeto) => void;
  /** Crear, duplicar o cambiar una ficha de la biblioteca (desde la tienda): `o`, el borrador del que se parte. */
  ficha: (p: PeticionFicha, o?: Objeto) => void;
};

/** Lo que pide quien abre el editor sobre una ficha (EditorObjeto.tsx, Peticion.ficha). */
export type PeticionFicha = { titulo: string; boton: string; cantidad?: string | null; alGuardar: (o: Objeto) => string | null };

export const CtxEditor = createContext<ApiEditor>({ nuevo: () => {}, editar: () => {}, ficha: () => {} });
export const useEditor = () => useContext(CtxEditor);

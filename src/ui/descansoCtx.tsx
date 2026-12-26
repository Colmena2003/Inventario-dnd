// El descanso que se abre desde cualquier pantalla (la ficha, la hoguera de la barra de retratos, la despensa): el
// contexto y el icono van con la app; el diálogo (Descanso.tsx) se carga al abrirlo (A5.2, peso de la web).

import { createContext, Suspense, useCallback, useContext, useState, type ReactNode } from 'react';
import type { Descanso } from '../domain/descanso';
import { ventanaDiferida } from './pantallaDiferida';

const DialogoDescanso = ventanaDiferida('el descanso', () => import('./Descanso').then((m) => m.DialogoDescanso));

type Abrir = (opciones?: { tipo?: Descanso; ids?: string[] }) => void;

const Ctx = createContext<Abrir>(() => {});

/** Abre el diálogo de descanso; sin `ids`, para toda la party. */
export const useDescanso = () => useContext(Ctx);

/** Hoguera (llama sobre dos troncos cruzados): descansar. */
export const HOGUERA = 'M256 24c30 68 116 112 116 222 0 66-52 114-116 114s-116-48-116-114c0-60 36-96 58-126 6 40 20 62 38 72-6-64 4-120 20-168zm6 146c-14 44-52 66-52 114 0 30 22 50 48 50s46-20 46-48c0-42-30-66-42-116zM104.8 378.5l312 70-9.6 43-312-70zM416.8 421.5l-312 70-9.6-43 312-70z';

export function DescansoProvider({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState<{ tipo: Descanso; ids?: string[] } | null>(null);
  const abrir = useCallback<Abrir>((o = {}) => setAbierto({ tipo: o.tipo ?? 'corto', ids: o.ids }), []);
  const cerrar = useCallback(() => setAbierto(null), []);
  return (
    <Ctx.Provider value={abrir}>
      {children}
      <Suspense fallback={null}>{abierto && <DialogoDescanso inicial={abierto} onCerrar={cerrar} />}</Suspense>
    </Ctx.Provider>
  );
}


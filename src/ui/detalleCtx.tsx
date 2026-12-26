// El detalle de un objeto o de una ficha de la biblioteca, desde cualquier pantalla: el contexto va con la app; la
// ventana (DetalleObjeto.tsx) se carga al abrirla (A5.2, peso de la web).

import { createContext, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { FichaObjeto, Objeto } from '../domain/tipos';
import { ventanaDiferida } from './pantallaDiferida';

const Detalle = ventanaDiferida('el detalle del objeto', () => import('./DetalleObjeto').then((m) => m.Detalle));

type Abierto = { objetoId: string } | { fichaId: string };
type Api = { verObjeto: (o: Objeto) => void; verFicha: (f: FichaObjeto) => void };
const Ctx = createContext<Api>({ verObjeto: () => {}, verFicha: () => {} });
export const useDetalle = () => useContext(Ctx);

export function DetalleProvider({ onAviso, children }: { onAviso: (t: string, error?: boolean) => void; children: ReactNode }) {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const api = useMemo<Api>(() => ({ verObjeto: (o) => setAbierto({ objetoId: o.id }), verFicha: (f) => setAbierto({ fichaId: f.id }) }), []);
  const cerrar = useCallback(() => setAbierto(null), []);
  return (
    <Ctx.Provider value={api}>
      {children}
      <Suspense fallback={null}>{abierto && <Detalle abierto={abierto} onCerrar={cerrar} onAviso={onAviso} />}</Suspense>
    </Ctx.Provider>
  );
}



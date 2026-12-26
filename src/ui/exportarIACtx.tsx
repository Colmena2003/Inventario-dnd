// Sacar un personaje, o el grupo entero, en un texto para una IA, desde cualquier pantalla. Aquí solo va el contexto y
// quién puede: la ventana y lo que escribe el texto (ExportarIA.tsx, domain/exportarIA.ts) se cargan al abrirla.

import { createContext, Suspense, useContext, useMemo, useState, type ReactNode } from 'react';
import { motivoSinPermiso } from '../domain/roles';
import { useCofre } from '../store/cofre';
import { ventanaDiferida } from './pantallaDiferida';

const ExportarIA = ventanaDiferida('la exportación', () => import('./ExportarIA').then((m) => m.ExportarIA));

/** De quién: un personaje, o todos con su poder delante (solo el Máster). */
export type QueExportar = { personajeId: string } | 'grupo';

const Ctx = createContext<(q: QueExportar) => void>(() => {});

/** Abre la ventana, y si quien mira puede: cada jugador saca su personaje; el Máster, cualquiera y el grupo. */
export function useExportarIA() {
  const abrir = useContext(Ctx);
  const { estado, rol } = useCofre();
  return {
    abrir,
    puede: (q: QueExportar) => (q === 'grupo' ? rol?.tipo === 'dm' && estado.personajes.length > 0 : !motivoSinPermiso(estado, rol, q)),
  };
}

/** Bajar un documento (lucide file-down). */
export const DOCUMENTO = 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z M14 2v4a2 2 0 0 0 2 2h4 M12 18v-6 M9 15l3 3 3-3';

export function ExportarIAProvider({ onAviso, children }: { onAviso: (texto: string, error?: boolean) => void; children: ReactNode }) {
  const [que, setQue] = useState<QueExportar | null>(null);
  const abrir = useMemo(() => (q: QueExportar) => setQue(q), []);
  return (
    <Ctx.Provider value={abrir}>
      {children}
      {que && <Suspense fallback={null}><ExportarIA que={que} onCerrar={() => setQue(null)} onAviso={onAviso} /></Suspense>}
    </Ctx.Provider>
  );
}

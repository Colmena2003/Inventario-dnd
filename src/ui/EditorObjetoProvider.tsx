// Cualquier pantalla puede abrir el editor de objetos (useEditor). El editor en sí pesa mucho y solo se abre a ratos:
// se carga la primera vez que se abre (EditorObjeto.tsx; A5.2, peso de la web).

import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { CtxEditor, type ApiEditor } from './editorCtx';
import type { Peticion } from './EditorObjeto';

const Editor = lazy(() => import('./EditorObjeto').then((m) => ({ default: m.Editor })));

export function EditorProvider({ onAviso, children }: { onAviso: (texto: string, error?: boolean) => void; children: ReactNode }) {
  const [peticion, setPeticion] = useState<Peticion | null>(null);
  const api = useMemo<ApiEditor>(() => ({
    nuevo: (p) => setPeticion({ propietario: p?.propietario, tipo: p?.tipo, dentroDe: p?.dentroDe, contenedor: p?.contenedor }),
    editar: (o) => setPeticion({ objeto: o }),
    ficha: (ficha, o) => setPeticion({ ficha, ...(o ? { objeto: o } : {}) }),
  }), []);
  return (
    <CtxEditor.Provider value={api}>
      {children}
      {peticion && (
        <Suspense fallback={null}>
          <Editor key={`${peticion.ficha ? 'ficha:' : ''}${peticion.objeto?.id ?? 'nuevo'}`} peticion={peticion} onCerrar={() => setPeticion(null)} onAviso={onAviso} />
        </Suspense>
      )}
    </CtxEditor.Provider>
  );
}

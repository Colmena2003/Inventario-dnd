// Contexto para enseñar un aviso en el pie desde cualquier pantalla (lo pinta App).

import { createContext, useContext, useEffect, useRef } from 'react';
import type { Conexion } from '../store/sincro';

export type Avisar = (texto: string, error?: boolean) => void;

export const CtxAvisar = createContext<Avisar>(() => {});
export const useAvisar = () => useContext(CtxAvisar);

/** Avisa del resultado de usar un objeto; si tira dados, cuando se paran (antes destriparía el número). */
export function avisarUso(avisar: Avisar, r: { ok: true; texto: string; tras?: Promise<void> } | { ok: false; motivo: string }) {
  if (!r.ok) avisar(r.motivo, true);
  // Si al pararse los dados no se pudo, su motivo ya se ha avisado: no se pisa con el texto de «hecho»
  else if (r.tras) void r.tras.then(() => avisar(r.texto), () => {});
  else avisar(r.texto);
}

/** Lo que tarda un corte en contarse: los que se arreglan solos en un momento no molestan. */
const CORTE_MS = 4000;

/** Avisa al quedarse sin conexión y al recuperarla: en el tablero, el punto rojo de arriba no lo veía nadie. */
export function useAvisoConexion(conexion: Conexion, avisar: Avisar) {
  const avisado = useRef(false);
  useEffect(() => {
    if (conexion === 'sin-conexion' && !avisado.current) {
      const t = setTimeout(() => {
        avisado.current = true;
        avisar('Sin conexión: los demás no ven lo que haces. Se guarda aquí y se enviará al volver', true);
      }, CORTE_MS);
      return () => clearTimeout(t);
    }
    if (conexion === 'sincronizado' && avisado.current) {
      avisado.current = false;
      avisar('Conexión recuperada');
    }
  }, [conexion, avisar]);
}

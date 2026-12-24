// «¿Seguro?» desde cualquier sitio, en lugar del confirm del navegador: `if (!(await preguntar({ … }))) return;`. La
// ventana es siempre la misma (Confirmar.tsx) y la pinta <Preguntas/>, puesta una sola vez en App.

import { useEffect, useState, type ReactNode } from 'react';
import { Confirmar } from './Confirmar';

export interface Pregunta {
  titulo: string;
  /** Qué pasa si se confirma (y qué no se pierde). */
  texto: ReactNode;
  confirmar: string;
  cancelar?: string;
  /** Sin vuelta atrás fácil: el botón va en rojo. */
  peligro?: boolean;
}

interface Abierta { pregunta: Pregunta; responder: (si: boolean) => void }

let pintar: ((a: Abierta | null) => void) | null = null;
let abierta: Abierta | null = null;

/** Abre la pregunta y espera la respuesta. Si ya había otra abierta, esa se da por cancelada. */
export function preguntar(pregunta: Pregunta): Promise<boolean> {
  return new Promise((listo) => {
    if (!pintar) { listo(false); return; }
    abierta?.responder(false);
    const yo: Abierta = {
      pregunta,
      responder: (si) => {
        if (abierta !== yo) return;
        abierta = null;
        pintar?.(null);
        listo(si);
      },
    };
    abierta = yo;
    pintar(yo);
  });
}

export function Preguntas() {
  const [a, setA] = useState<Abierta | null>(null);
  useEffect(() => {
    pintar = setA;
    return () => { abierta?.responder(false); pintar = null; };
  }, []);
  if (!a) return null;
  const { titulo, texto, confirmar, cancelar, peligro } = a.pregunta;
  return (
    <Confirmar titulo={titulo} confirmar={confirmar} cancelar={cancelar} peligro={peligro} onConfirmar={() => a.responder(true)} onCancelar={() => a.responder(false)}>
      <p>{texto}</p>
    </Confirmar>
  );
}

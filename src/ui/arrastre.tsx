// Arrastrar y soltar con eventos de puntero. Los destinos se marcan con data-drop:
//   "alijo" · "pj:<id>" (inventario) · "pj:<id>:<ranura>:<indice>" (ranura de equipo)
//   "alijo#<celda>" · "pj:<id>#<celda>" (una celda concreta de la rejilla) · "comer:<id>" (darle de comer)
//   "bolsa:<id>" · "bolsa:<id>#<celda>" (dentro de una bolsa; su dueño lo pone el dominio, resolverDestino)
// Pulsar y soltar sin mover es un clic: llama a `alTocar`.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent as RPE } from 'react';
import { createPortal } from 'react-dom';
import type { Destino } from '../domain/reglas';
import type { Objeto, TipoRanura } from '../domain/tipos';
import { Ranura } from './piezas';

/** Dónde se suelta: un destino de movimiento o, en la despensa, el personaje que se lo come. */
export type Objetivo = { clave: string; destino: Destino | null; comer?: string };

export interface Arrastre {
  objeto: Objeto;
  x: number;
  y: number;
  shift: boolean;
  objetivo: Objetivo | null;
  /** Elemento bajo el puntero */
  celda: Element | null;
}

interface Ctx {
  arrastre: Arrastre | null;
  empezar: (e: RPE, objeto: Objeto, alTocar?: () => void) => void;
}

const C = createContext<Ctx>({ arrastre: null, empezar: () => {} });
export const useArrastre = () => useContext(C);

export function parsearDestino(clave: string): Destino | null {
  const [base, celda] = clave.split('#');
  const posicion = celda !== undefined && celda !== '' ? Number(celda) : undefined;
  if (base === 'alijo') return { propietario: { tipo: 'alijo' }, posicion };
  const [t, id, ranura, indice] = base.split(':');
  if (t === 'bolsa' && id) return { propietario: { tipo: 'alijo' }, dentroDe: id, posicion };
  if (t !== 'pj' || !id) return null;
  return {
    propietario: { tipo: 'personaje', id },
    equipar: ranura ? { ranura: ranura as TipoRanura, indice: Number(indice) } : undefined,
    posicion: ranura ? undefined : posicion,
  };
}

/** Dueño de una clave de destino sin la celda: "pj:<id>#3" → "pj:<id>". */
export const baseDe = (clave: string) => clave.split('#')[0];
export const celdaDe = (clave: string) => { const c = clave.split('#')[1]; return c === undefined ? undefined : Number(c); };

function objetivoEn(x: number, y: number): { objetivo: Objetivo | null; celda: Element | null } {
  const el = document.elementFromPoint(x, y);
  const zona = el?.closest('[data-drop]');
  const clave = zona?.getAttribute('data-drop');
  if (clave?.startsWith('comer:')) return { objetivo: { clave, destino: null, comer: clave.slice(6) }, celda: el };
  const destino = clave ? parsearDestino(clave) : null;
  return { objetivo: clave && destino ? { clave, destino } : null, celda: el };
}

export function ArrastreProvider({ escala, onSoltar, soloClic = false, children }: {
  escala: number;
  onSoltar: (objeto: Objeto, objetivo: Objetivo, dividir: boolean) => void;
  /** Espectadores: se puede pulsar (ver fichas, abrir bolsas) pero no arrastrar. */
  soloClic?: boolean;
  children: ReactNode;
}) {
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const ref = useRef<Arrastre | null>(null);
  const soltarRef = useRef(onSoltar);
  soltarRef.current = onSoltar;
  const soloRef = useRef(soloClic);
  soloRef.current = soloClic;
  const lado = 44 * escala;
  const ladoRef = useRef(lado);
  ladoRef.current = lado;
  /** Quita los escuchadores del arrastre en curso (al acabar, al cancelar o al desmontar). */
  const limpiarRef = useRef<(() => void) | null>(null);

  const fijar = (a: Arrastre | null) => {
    ref.current = a;
    setArrastre(a);
  };

  const empezar = useCallback((e: RPE, objeto: Objeto, alTocar?: () => void) => {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let activo = false;

    const mover = (ev: PointerEvent) => {
      if (soloRef.current) return;
      if (!activo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      activo = true;
      const destino = objetivoEn(ev.clientX, ev.clientY);
      const a = ref.current;
      // Si solo se ha movido el puntero, basta con mover el fantasma: sin esto, cada píxel repintaba cada pantalla
      if (a && a.celda === destino.celda && a.shift === ev.shiftKey && a.objetivo?.clave === destino.objetivo?.clave) {
        ref.current = { ...a, x: ev.clientX, y: ev.clientY };
        const fantasma = document.querySelector<HTMLElement>('.slot.dragging');
        if (fantasma) {
          fantasma.style.left = `${ev.clientX - ladoRef.current / 2}px`;
          fantasma.style.top = `${ev.clientY - ladoRef.current / 2}px`;
        }
        return;
      }
      fijar({ objeto, x: ev.clientX, y: ev.clientY, shift: ev.shiftKey, ...destino });
    };
    const fin = (ev: PointerEvent) => {
      limpiar();
      const a = ref.current;
      fijar(null);
      if (activo && a?.objetivo) soltarRef.current(a.objeto, a.objetivo, ev.shiftKey);
      else if (!activo) alTocar?.();
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        limpiar();
        fijar(null);
      } else if (ev.key === 'Shift' && ref.current) {
        fijar({ ...ref.current, shift: ev.type === 'keydown' });
      }
    };
    // Un gesto cancelado (táctil, menú del sistema, la ventana pierde el foco) no deja el fantasma colgado
    const cancelar = () => { limpiar(); fijar(null); };
    const limpiar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('blur', cancelar);
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', tecla);
      limpiarRef.current = null;
    };
    limpiarRef.current?.();
    limpiarRef.current = limpiar;
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', cancelar);
    window.addEventListener('blur', cancelar);
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', tecla);
  }, []);
  useEffect(() => () => limpiarRef.current?.(), []);

  useEffect(() => {
    document.body.style.cursor = arrastre ? 'grabbing' : '';
  }, [arrastre]);

  const valor = useMemo(() => ({ arrastre, empezar }), [arrastre, empezar]);
  return (
    <C.Provider value={valor}>
      {children}
      {arrastre &&
        createPortal(
          <Ranura
            objeto={arrastre.objeto}
            extra="dragging"
            aria-hidden="true"
            style={{ left: arrastre.x - lado / 2, top: arrastre.y - lado / 2, width: lado, height: lado }}
          />,
          document.body,
        )}
    </C.Provider>
  );
}

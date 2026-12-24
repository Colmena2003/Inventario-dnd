// Lo que se abre desde la tira de la izquierda de la Mesa (cajones de escenas, criaturas y botín, el bloque de una
// criatura, «Preparar la partida», los ajustes del mapa, el diario, la música y las paletas de niebla, muros y figuras)
// sale en el mismo sitio, al lado de la tira: solo puede haber uno abierto. Esta es la única cuenta de cuál es; abrir
// uno cierra el que hubiera. Los desplegables pequeños se cierran además con Escape y con un clic fuera (useCerrarFuera).

import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { hayDialogoAbierto } from '../Dialogos';

export type IdMenuMesa =
  | 'escenas' | 'criaturas' | 'botin' | 'bloque'
  | 'preparar' | 'ajustes' | 'diario' | 'musica' | 'paleta';

let actual: IdMenuMesa | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

/** El menú abierto ahora (o ninguno). */
export const menuAbierto = () => actual;
/** Abre `id` y, con ello, cierra el que hubiera. */
export function abrirMenu(id: IdMenuMesa) { if (actual !== id) { actual = id; avisar(); } }
/** Cierra `id` si es el abierto; si ya se había abierto otro, no lo toca. */
export function cerrarMenu(id: IdMenuMesa) { if (actual === id) { actual = null; avisar(); } }
export function alternarMenu(id: IdMenuMesa) { if (actual === id) cerrarMenu(id); else abrirMenu(id); }
export function suscribirMenu(f: () => void) { oyentes.add(f); return () => { oyentes.delete(f); }; }

/** El menú abierto, para quien pinta varios (los cajones de EsqueletoMesa). */
export const useMenuAbierto = () => useSyncExternalStore(suscribirMenu, menuAbierto, menuAbierto);

/** Un menú de la tira: si está abierto y cómo abrirlo, cerrarlo o alternarlo. */
export function useMenuMesa(id: IdMenuMesa) {
  const abierto = useMenuAbierto() === id;
  // Si el botón desaparece (otra escena, otra pantalla), su menú no se queda «abierto» sin nadie que lo pinte
  useEffect(() => () => cerrarMenu(id), [id]);
  return {
    abierto,
    abrir: useCallback(() => abrirMenu(id), [id]),
    cerrar: useCallback(() => cerrarMenu(id), [id]),
    alternar: useCallback(() => alternarMenu(id), [id]),
  };
}

/**
 * Para lo que ya lleva su propio estado (la herramienta del mapa con su paleta, el bloque de la criatura elegida): se
 * apunta como abierto mientras `abiertoFuera` y, si se abre otro menú encima, `cerrarFuera` lo apaga.
 */
export function useMenuLigado(id: IdMenuMesa, abiertoFuera: boolean, cerrarFuera: () => void) {
  const abierto = useMenuAbierto() === id;
  const cerrarVivo = useRef(cerrarFuera);
  cerrarVivo.current = cerrarFuera;
  // Antes de pintar: sin un instante con los dos abiertos
  useLayoutEffect(() => { if (abiertoFuera) abrirMenu(id); else cerrarMenu(id); }, [id, abiertoFuera]);
  const antes = useRef(abierto);
  useLayoutEffect(() => {
    if (antes.current && !abierto && abiertoFuera) cerrarVivo.current();
    antes.current = abierto;
  }, [abierto, abiertoFuera]);
  useEffect(() => () => cerrarMenu(id), [id]);
}

/**
 * Un desplegable pequeño se cierra con Escape (si no hay una ventana encima que lo use antes) y con un clic fuera de
 * `ancla`. Escape se escucha antes que los atajos del mapa (que sueltan lo elegido) y se queda aquí: el primero cierra
 * el menú y el siguiente ya suelta. Dentro de un campo de texto, Escape es del campo.
 */
export function useCerrarFuera(abierto: boolean, ancla: RefObject<HTMLElement | null>, cerrar: () => void) {
  const cerrarVivo = useRef(cerrar);
  cerrarVivo.current = cerrar;
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!ancla.current?.contains(e.target as Node)) cerrarVivo.current(); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hayDialogoAbierto() || esCampo(e.target)) return;
      e.preventDefault();
      cerrarVivo.current();
    };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc, true); };
  }, [abierto, ancla]);
}

const esCampo = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

// Clic derecho sobre un arma o un objeto de la barra del tablero: su tarjeta entera (la misma de la vista previa del
// cofre y de «Ver ficha», TarjetaObjeto.tsx), fija junto a la casilla, con sus acciones abajo: atacar (normal, con
// ventaja o con desventaja) o usarlo, abrir «Ver ficha» y editarlo. Se cierra con Esc, con la ✕ o pulsando fuera.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCofre } from '../../store/cofre';
import { useDetalle } from '../detalleCtx';
import { useEscape } from '../Dialogos';
import { useEditor } from '../editorCtx';
import { UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Icono } from '../piezas';
import { TarjetaObjeto } from '../TarjetaObjeto';

type Abierta = { objetoId: string; x: number; y: number; w: number; h: number; acciones?: (cerrar: () => void) => ReactNode };

/** Abre la tarjeta de un objeto junto a la casilla pulsada; `nodo` va pintado donde sea (se lleva al lienzo). */
export function useVistaObjeto() {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const { escala } = useLienzo();
  const abrir = useCallback((objetoId: string, el: Element, acciones?: Abierta['acciones']) => {
    const lienzo = document.querySelector('.lienzo');
    if (!lienzo) return;
    const b = lienzo.getBoundingClientRect(), r = el.getBoundingClientRect();
    setAbierta({ objetoId, x: (r.left - b.left) / escala, y: (r.top - b.top) / escala, w: r.width / escala, h: r.height / escala, acciones });
  }, [escala]);
  const cerrar = useCallback(() => setAbierta(null), []);
  return { abrir, nodo: abierta ? <VistaObjetoMesa a={abierta} onCerrar={cerrar} /> : null };
}

const ANCHO = 400, M = 10, G = 12;

function VistaObjetoMesa({ a, onCerrar }: { a: Abierta; onCerrar: () => void }) {
  const { estado, sinPermiso } = useCofre();
  const detalle = useDetalle();
  const editor = useEditor();
  const { ancho, alto } = useLienzo();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useEscape(onCerrar);
  const o = estado.objetos.find((x) => x.id === a.objetoId);

  // Encima de la casilla (la barra está abajo); si no cabe, debajo. Nunca más alta que el hueco que tiene.
  const arriba = a.y - G - M;
  const maxAlto = Math.max(320, Math.max(arriba, alto - (a.y + a.h + G) - M));
  useLayoutEffect(() => {
    const H = ref.current?.offsetHeight ?? 0;
    const top = H <= arriba ? a.y - G - H : a.y + a.h + G;
    setPos({ left: Math.max(M, Math.min(a.x + a.w / 2 - ANCHO / 2, ancho - ANCHO - M)), top: Math.max(M, Math.min(top, alto - H - M)) });
  }, [a, ancho, alto, arriba, o]);

  // Pulsar fuera la cierra (el clic derecho en otra casilla abre la suya)
  useEffect(() => {
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onCerrar(); };
    window.addEventListener('pointerdown', fuera, true);
    return () => window.removeEventListener('pointerdown', fuera, true);
  }, [onCerrar]);

  if (!o) return null;
  const puedeEditar = !sinPermiso({ objeto: o });
  const cuerpo = (
    <TarjetaObjeto
      raizRef={ref} role="dialog" aria-label={o.nombre} objeto={o} className="panel to-flotante to-mesa"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, maxHeight: maxAlto, visibility: pos ? 'visible' : 'hidden' }}
      onContextMenu={(e) => e.preventDefault()}
      acciones={(
        <>
          {a.acciones?.(onCerrar)}
          <button type="button" className="btn sec" onClick={() => { onCerrar(); detalle.verObjeto(o); }}><Icono d={UI.ojo} size={15} />Ver ficha</button>
          {puedeEditar && <button type="button" className="btn sec" onClick={() => { onCerrar(); editor.editar(o); }}><Icono d={UI.lapiz} size={15} />Editar</button>}
          <button type="button" className="ibtn to-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </>
      )}
    />
  );
  const lienzo = document.querySelector('.lienzo');
  return lienzo ? createPortal(cuerpo, lienzo) : cuerpo;
}

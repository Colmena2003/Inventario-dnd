// Etiqueta de una condición de D&D en la ficha: al pulsarla abre una ventanita con su icono grande y lo que hace
// con las reglas de la edición de la party. Se cierra al pulsar fuera, con Escape o volviendo a pulsarla.

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { defCondicion, reglaDe, type IdCondicion } from '../domain/condiciones';
import { nombreEdicion, type Edicion } from '../domain/ediciones';
import { IconoCondicion } from './IconoCondicion';
import { IconoLinea, LINEA } from './iconosFicha';
import { ALTO, useLienzo } from './lienzo';

const ANCHO = 340;

export function ChipCondicion({ id, edicion, inmune, onQuitar }: { id: IdCondicion; edicion: Edicion; inmune: boolean; /** Sin él (un espectador), solo se mira. */ onQuitar?: () => void }) {
  const { escala, ancho } = useLienzo();
  const [pos, setPos] = useState<{ left: number; top: number; arriba: boolean } | null>(null);
  const ancla = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const nombre = defCondicion(id).nombre;
  const lienzo = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.lienzo') : null;

  const cerrar = useCallback(() => setPos(null), []);
  // Se cierra al pulsar fuera de la ventanita y de la etiqueta (pulsar la etiqueta ya la cierra su botón) o con Escape
  useEffect(() => {
    if (!pos) return;
    const fuera = (e: PointerEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !ancla.current?.contains(n)) cerrar(); };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', tecla);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [pos, cerrar]);

  const abrir = () => {
    if (pos) { cerrar(); return; }
    const el = ancla.current;
    if (!el || !lienzo) return;
    const base = lienzo.getBoundingClientRect(), r = el.getBoundingClientRect();
    const x = (r.left - base.left) / escala, y = (r.top - base.top) / escala, alto = r.height / escala;
    const arriba = y + alto + 320 > ALTO;
    setPos({ left: Math.max(8, Math.min(x, ancho - ANCHO - 8)), top: arriba ? y - 8 : y + alto + 8, arriba });
  };

  return (
    <span ref={ancla} className={`fx-chip fx-cond ${inmune ? 'inmune' : ''} ${pos ? 'abierta' : ''}`}>
      <button type="button" className="fx-cond-abrir" aria-expanded={!!pos} aria-haspopup="dialog" title={`${nombre}: pulsa para ver qué hace`} onClick={abrir}>
        <IconoCondicion id={id} tam={26} className="fx-chip-ic" /><span className="fx-cond-n">{nombre}{inmune ? ' (inmune)' : ''}</span>
      </button>
      {onQuitar && <button type="button" className="fx-chip-btn" aria-label={`Quitar ${nombre}`} onClick={onQuitar}><IconoLinea d={LINEA.cruz} size={12} /></button>}
      {pos && lienzo && createPortal(
        <div ref={pop} className={`panel cond-pop ${pos.arriba ? 'arriba' : ''}`} role="dialog" aria-label={nombre} style={{ left: pos.left, top: pos.top, width: ANCHO }}>
          <div className="cond-pop-cab">
            <IconoCondicion id={id} tam={72} />
            <div>
              <b>{nombre}</b>
              <span className="etq-edicion" title={`Reglas de ${nombreEdicion(edicion)}`}>{edicion}</span>
              {inmune && <span className="cond-pop-inmune">No le afecta: es inmune</span>}
            </div>
          </div>
          <ul>{reglaDe(id, edicion).texto.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>,
        lienzo,
      )}
    </span>
  );
}

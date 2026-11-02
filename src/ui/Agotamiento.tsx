// Ventanilla del agotamiento: al pasar el ratón (o enfocar) explica los seis niveles con las reglas de la
// edición de la party, marca en cuál está el personaje y cómo se quita.

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AGOTAMIENTO_MAX, REGLA_DESCANSO_AGOTAMIENTO, textoAgotamiento } from '../domain/condiciones';
import type { Edicion } from '../domain/ediciones';
import { ALTO, useLienzo } from './lienzo';

const ANCHO = 330;

/** Lo que añade cada nivel: en 2014 se acumulan (cada uno suma una cosa); en 2024 cada nivel resta más. */
const pasoDe = (n: number, ed: Edicion) => (n >= AGOTAMIENTO_MAX ? 'Muerte' : ed === '2014' ? textoAgotamiento(n, ed)[n - 1] : `−${2 * n} a las tiradas d20 · −${5 * n} pies`);

/** `sinFoco`: dentro de otro botón (el retrato) solo se abre con el ratón, para no anidar controles. */
export function AyudaAgotamiento({ nivel, edicion, children, className = '', sinFoco }: { nivel: number; edicion: Edicion; children: ReactNode; className?: string; sinFoco?: boolean }) {
  const { escala, ancho } = useLienzo();
  const [pos, setPos] = useState<{ left: number; top: number; arriba: boolean } | null>(null);
  const lienzo = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.lienzo') : null;

  const mostrar = (el: HTMLElement) => {
    if (!lienzo) return;
    const base = lienzo.getBoundingClientRect(), r = el.getBoundingClientRect();
    const x = (r.left - base.left) / escala, y = (r.top - base.top) / escala, alto = r.height / escala;
    const arriba = y + alto + 380 > ALTO;
    setPos({ left: Math.max(8, Math.min(x, ancho - ANCHO - 8)), top: arriba ? y - 8 : y + alto + 8, arriba });
  };
  const ocultar = () => setPos(null);

  return (
    <span
      className={`agot-ancla ${className}`} tabIndex={sinFoco ? undefined : 0} aria-label={`Agotamiento ${nivel} de ${AGOTAMIENTO_MAX}`}
      onMouseEnter={(e) => mostrar(e.currentTarget)} onMouseLeave={ocultar} onFocus={(e) => mostrar(e.currentTarget)} onBlur={ocultar}
    >
      {children}
      {pos && lienzo && createPortal(
        <div className={`panel agot-pop ${pos.arriba ? 'arriba' : ''}`} role="tooltip" style={{ left: pos.left, top: pos.top, width: ANCHO }}>
          <div className="agot-pop-cab">
            <span>Agotamiento</span>
            <span className="etq-edicion">{edicion}</span>
            <b className={nivel ? 'con' : ''}>{nivel}<small>/{AGOTAMIENTO_MAX}</small></b>
          </div>
          <ol className="agot-escalera">
            {Array.from({ length: AGOTAMIENTO_MAX }, (_, i) => {
              const n = i + 1;
              return (
                <li key={n} className={`${n < nivel ? 'pasado' : ''} ${n === nivel ? 'actual' : ''} ${n === AGOTAMIENTO_MAX ? 'muerte' : ''}`}>
                  <i>{n}</i><span>{pasoDe(n, edicion)}</span>{n === nivel && <em>Estás aquí</em>}
                </li>
              );
            })}
          </ol>
          {edicion === '2014' && <p className="agot-nota">Los efectos se acumulan: cada nivel suma el suyo a los anteriores.</p>}
          <div className="agot-quitar">
            <b>Cómo quitarlo</b>
            <span>{REGLA_DESCANSO_AGOTAMIENTO[edicion]} Restablecimiento mayor también quita uno.</span>
          </div>
        </div>,
        lienzo,
      )}
    </span>
  );
}

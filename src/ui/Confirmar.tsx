// Una confirmación propia de la web, en lugar de la ventanita del navegador (window.confirm): con el estilo de la página,
// el texto de qué pasa y qué no, y dos botones claros. Escape o el velo cancelan; el foco empieza en «Cancelar» (lo
// seguro), no sale del diálogo con Tab y vuelve a donde estaba al cerrarlo (useEscape).

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { Esquinas } from './piezas';

export function Confirmar({ titulo, children, confirmar, cancelar = 'Cancelar', peligro, ocupado, onConfirmar, onCancelar }: {
  titulo: string;
  /** Qué pasa si se confirma (y qué no se pierde). */
  children: ReactNode;
  confirmar: string;
  cancelar?: string;
  /** La acción no tiene vuelta atrás fácil: el botón va en rojo. */
  peligro?: boolean;
  /** Mientras se hace: los botones se apagan y el de confirmar lo dice. */
  ocupado?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const seguro = useRef<HTMLButtonElement>(null);
  useEscape(() => { if (!ocupado) onCancelar(); });
  useEffect(() => { seguro.current?.focus(); }, []);
  // Tab no sale del diálogo
  const atrapar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'Tab' || !caja.current) return;
    const focos = [...caja.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea')];
    if (!focos.length) return;
    const primero = focos[0], ultimo = focos[focos.length - 1];
    if (ev.shiftKey && document.activeElement === primero) { ev.preventDefault(); ultimo.focus(); }
    else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primero.focus(); }
  };
  return (
    <Capa>
      <div className="velo confirmar-velo" onClick={() => { if (!ocupado) onCancelar(); }} />
      <div ref={caja} role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}
        className="panel dialogo confirmar-dialogo" onKeyDown={atrapar}>
        <Esquinas />
        <header><h2 id={`${id}-t`}>{titulo}</h2></header>
        <div id={`${id}-d`} className="confirmar-texto">{children}</div>
        <div className="acciones">
          <button ref={seguro} type="button" className="btn sec" disabled={ocupado} onClick={onCancelar}>{cancelar}</button>
          <button type="button" className={`btn ${peligro ? 'peligro' : 'pri'}`} disabled={ocupado} aria-busy={ocupado || undefined} onClick={onConfirmar}>
            {ocupado ? 'Un momento…' : confirmar}
          </button>
        </div>
      </div>
    </Capa>
  );
}

// Cambiar cuántas unidades hay de un objeto sin abrir el editor: un contador − / número / + (Mayús: de 10 en
// 10) para el menú del clic derecho y la ficha, y el atajo + / − con el ratón encima de la casilla.

import { useEffect, useState } from 'react';
import { CANTIDAD_MAX } from '../domain/objetos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { UI } from './iconos';
import { Icono } from './piezas';
import { EntradaNumero } from './EntradaNumero';

export function Contador({ objetoId, etiqueta = true }: { objetoId: string; etiqueta?: boolean }) {
  const { estado, cantidad } = useCofre();
  const avisar = useAvisar();
  const o = estado.objetos.find((x) => x.id === objetoId);
  const [texto, setTexto] = useState(String(o?.cantidad ?? 1));
  // Si cambia por otra vía (otro jugador, el atajo), se pone al día
  useEffect(() => { setTexto(String(o?.cantidad ?? 1)); }, [o?.cantidad]);
  if (!o) return null;

  const fijar = (n: number) => {
    const m = cantidad(o.id, n);
    if (m) { avisar(m, true); setTexto(String(o.cantidad)); }
  };
  const paso = (e: React.MouseEvent, signo: 1 | -1) => fijar(o.cantidad + signo * (e.shiftKey ? 10 : 1));

  return (
    <div className="contador" onClick={(e) => e.stopPropagation()} title="Mayús + clic: de 10 en 10 · con el ratón encima del objeto: teclas + y −">
      {etiqueta && <span className="contador-k">Cantidad</span>}
      <button type="button" className="ibtn" aria-label="Una menos" disabled={o.cantidad <= 1} onClick={(e) => paso(e, -1)}><Icono d={UI.menos} /></button>
      <EntradaNumero
        min={1} max={CANTIDAD_MAX} inputMode="numeric" aria-label={`Cantidad de ${o.nombre}`} value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          // Un campo vacío (se borró para escribir otro número) o un 0 no dejan la pila en 1: vuelve a lo que había
          // (auditoría 2026-12-26: vaciar el campo y salir convertía 20 flechas en 1)
          const t = texto.trim(), n = Math.floor(Number(t));
          if (t !== '' && Number.isFinite(n) && n >= 1) { if (n !== o.cantidad) fijar(n); else setTexto(String(o.cantidad)); return; }
          if (t !== '') avisar('La cantidad mínima es 1: para quitarlo del todo, «Eliminar objeto»', true);
          setTexto(String(o.cantidad));
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); e.stopPropagation(); }}
      />
      <button type="button" className="ibtn" aria-label="Una más" onClick={(e) => paso(e, 1)}><Icono d={UI.mas} /></button>
    </div>
  );
}

/** El objeto que hay bajo el ratón (lo apunta useInteraccion), para el atajo + / −. */
/** El objeto bajo el ratón y su casilla: si la casilla ya no está en pantalla (se cambió de pestaña), no cuenta. */
export const bajoRaton = { id: null as string | null, el: null as Element | null };

/** Atajo de teclado: con el ratón encima de un objeto, + suma una unidad y − la quita (con Mayús, 10). */
export function AtajosCantidad() {
  const { estado, cantidad } = useCofre();
  const avisar = useAvisar();
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!bajoRaton.id || e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, [contenteditable]')) return;
      // La casilla ya no se ve, o hay un diálogo encima: no se toca un objeto que no se tiene delante
      if (!bajoRaton.el?.isConnected || document.querySelector('[aria-modal="true"]')) return;
      // En el teclado español Mayús + «+» da «*»; el del teclado numérico vale igual
      const signo = ['+', '*'].includes(e.key) ? 1 : ['-', '_'].includes(e.key) ? -1 : 0;
      if (!signo) return;
      const o = estado.objetos.find((x) => x.id === bajoRaton.id);
      if (!o || o.contenedor) return;
      e.preventDefault();
      const n = Math.max(1, o.cantidad + signo * (e.shiftKey ? 10 : 1));
      if (n === o.cantidad) { avisar(`${o.nombre}: mínimo 1 (para quitarlo, elimínalo con el clic derecho)`, true); return; }
      const m = cantidad(o.id, n);
      avisar(m ?? `${o.nombre}: ×${n}`, !!m);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [estado, cantidad, avisar]);
  return null;
}

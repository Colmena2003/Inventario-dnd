// Deshacer y rehacer lo propio (store/historial.ts, A5.5): los dos botones de la barra, en el cofre y en la Mesa, y sus
// atajos (Ctrl+Z; Ctrl+Y o Ctrl+Mayús+Z). Mientras se escribe en un campo, Ctrl+Z es el del campo, no este.

import { useEffect } from 'react';
import { useCofre } from '../store/cofre';

/** Flecha curva hacia la izquierda; la de rehacer es la misma en espejo. */
function Flecha({ espejo }: { espejo?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style={espejo ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M9 5 4 10l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 10H14a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const escribiendo = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"]');

/**
 * Los atajos de deshacer y rehacer. Van aparte de los botones porque en el tablero los botones viven en la pestaña de
 * navegación, que se pliega: el atajo tiene que valer igual con ella cerrada (la Mesa lo pone una vez, siempre).
 */
export function useAtajosDeshacer() {
  const { historial: h } = useCofre();
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || escribiendo(e.target) || document.querySelector('[aria-modal="true"]')) return;
      const k = e.key.toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      // Dejarla pulsada deshace un solo paso (antes, la repetición de la tecla se llevaba decenas)
      if (e.repeat) { e.preventDefault(); return; }
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); if (h.porDeshacer) h.deshacer(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); if (h.porRehacer) h.rehacer(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [h]);
}

/** Los dos botones. `atajos`: si ponen también Ctrl+Z y Ctrl+Y (en la Mesa no: ya los pone ella con useAtajosDeshacer). */
export function BotonesDeshacer({ atajos = true }: { atajos?: boolean }) {
  const { historial: h, rol } = useCofre();
  return <BotonesSinAtajo h={h} rol={rol} conAtajos={atajos} />;
}

function AtajosDeshacer() { useAtajosDeshacer(); return null; }

function BotonesSinAtajo({ h, rol, conAtajos }: { h: ReturnType<typeof useCofre>['historial']; rol: ReturnType<typeof useCofre>['rol']; conAtajos: boolean }) {
  // Un espectador no cambia nada: no hay nada que deshacer
  if (!rol || rol.tipo === 'espectador') return null;
  const titulo = (que: 'Deshacer' | 'Rehacer', paso: typeof h.porDeshacer, motivo: string | null, tecla: string) =>
    !paso ? `${que}: no hay nada (${tecla})` : `${que}: ${paso.nombre}${motivo ? ` · ${motivo}` : ''} (${tecla})`;
  const tDes = titulo('Deshacer', h.porDeshacer, h.motivoDeshacer, 'Ctrl+Z');
  const tRe = titulo('Rehacer', h.porRehacer, h.motivoRehacer, 'Ctrl+Y');
  return (
    <div className="deshacer" role="group" aria-label="Deshacer y rehacer">
      {conAtajos && <AtajosDeshacer />}
      <button type="button" className="deshacer-btn" disabled={!h.porDeshacer} onClick={() => h.deshacer()} title={tDes} aria-label={tDes}>
        <Flecha />
      </button>
      <button type="button" className="deshacer-btn" disabled={!h.porRehacer} onClick={() => h.rehacer()} title={tRe} aria-label={tRe}>
        <Flecha espejo />
      </button>
    </div>
  );
}

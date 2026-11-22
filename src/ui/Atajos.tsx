// Atajos de teclado (docs/vtt/ANALISIS.md, A5.4) y la ventana que los enseña (tecla ?). Sin modificadores, para no
// pisar los que ya hay (+/− en un objeto, Mayús al soltar, Ctrl+clic). No hacen nada mientras se escribe en un campo
// o con un diálogo abierto (ahí Escape ya cierra).

import { useEffect, useState } from 'react';
import { herramientasDe } from '../domain/herramientas';
import { useCofre } from '../store/cofre';
import { useChat } from './chatCtx';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { PESTANAS, pestanaDisponible, type Pestana } from './Marco';
import { Esquinas } from './piezas';

/** Lo que enseña la ventana: los atajos nuevos y los que ya había repartidos por la app. */
const LISTA: { grupo: string; teclas: [string, string][] }[] = [
  { grupo: 'En cualquier sitio', teclas: [['1 … 9', 'Ir a la pestaña de ese número'], ['R', 'Abrir o cerrar el registro de partida'], ['?', 'Esta ventana'], ['Esc', 'Cerrar el diálogo o el menú abierto']] },
  { grupo: 'En combate', teclas: [['Espacio', 'DM: pasar al siguiente turno · Jugador: terminar tu turno']] },
  {
    grupo: 'Con los objetos',
    teclas: [['+ / −', 'Con el ratón sobre un objeto: una unidad más o menos (Mayús: 10)'], ['Mayús al soltar', 'Dividir la pila al arrastrarla'], ['Ctrl + clic', 'Sacar de la bolsa, o meter en la última bolsa abierta'], ['Doble clic', 'Usar el objeto (o sintonizarlo)']],
  },
  { grupo: 'En la ficha', teclas: [['← / →', 'Cambiar de apartado de la ficha'], ['↑ / ↓', 'Mover el rasgo elegido en la lista']] },
];

/** ¿Está escribiendo o con un diálogo encima? Entonces los atajos se callan. */
function ocupado(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  const t = e.target;
  if (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]')) return true;
  return !!document.querySelector('[aria-modal="true"]');
}

export function Atajos({ irAPestana }: { irAPestana: (p: Pestana) => void }) {
  const { estado, rol, pasarTurno, terminarTurno } = useCofre();
  const chat = useChat();
  const [ayuda, setAyuda] = useState(false);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Una tecla mantenida repite el evento: un atajo, una sola vez
      if (e.repeat || ocupado(e)) return;
      const sel = herramientasDe(estado);
      if (/^[1-9]$/.test(e.key)) {
        const p = PESTANAS.filter((x) => pestanaDisponible(sel, x.id))[Number(e.key) - 1];
        if (p) { e.preventDefault(); irAPestana(p.id); }
        return;
      }
      if (e.key === 'r' || e.key === 'R') { if (sel.registro) { e.preventDefault(); chat.alternar(); } return; }
      if (e.key === '?') { e.preventDefault(); setAyuda(true); return; }
      // Espacio sobre un botón, una casilla o un enlace es suyo (pulsarlo): solo pasa el turno si no hay nada enfocado
      const enfocado = e.target instanceof Element && e.target.closest('button, a, label, [role="button"], [role="checkbox"], [role="radio"], [role="tab"]');
      if (e.key === ' ' && !enfocado && estado.encuentro?.activo) {
        const turno = estado.encuentro.turno;
        if (rol?.tipo === 'dm') { e.preventDefault(); pasarTurno(1); }
        else if (rol?.tipo === 'jugador' && turno === rol.personajeId) { e.preventDefault(); terminarTurno(turno); }
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [estado, rol, chat, irAPestana, pasarTurno, terminarTurno]);
  return ayuda ? <VentanaAtajos onCerrar={() => setAyuda(false)} /> : null;
}

export function VentanaAtajos({ onCerrar }: { onCerrar: () => void }) {
  useEscape(onCerrar);
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="at-t" className="panel dialogo at-dialogo">
        <Esquinas />
        <header><h2 id="at-t">Atajos de teclado</h2><p>No hacen nada mientras escribes en un campo.</p></header>
        {LISTA.map((g) => (
          <section key={g.grupo} className="at-grupo">
            <h3 className="est-sec">{g.grupo}</h3>
            <dl>
              {g.teclas.map(([k, t]) => <div key={k}><dt>{k.split(' ').map((x, i) => (/^[…/+]$/.test(x) ? <span key={i}> {x} </span> : <kbd key={i}>{x}</kbd>))}</dt><dd>{t}</dd></div>)}
            </dl>
          </section>
        ))}
        <div className="acciones"><button type="button" className="btn pri" onClick={onCerrar}>Entendido</button></div>
      </section>
    </Capa>
  );
}

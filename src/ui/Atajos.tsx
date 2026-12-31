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
  { grupo: 'En cualquier sitio', teclas: [['1 … 9', 'En el cofre: ir a la sección de ese número (el que sale en el menú)'], ['Ctrl + K', 'Buscar o tirar lo que sea: «sigilo», «2d6+3», una ficha, un objeto, un conjuro… (Mayús + Intro: con ventaja; Alt + Intro: con desventaja)'], ['E', 'Escribir en el registro: un mensaje o una tirada (↑ recupera lo último que escribiste; Esc, volver)'], ['R', 'Abrir o cerrar el registro de partida'], ['?', 'Esta ventana'], ['Esc', 'Cerrar el diálogo o el menú abierto'], ['Ctrl + Z', 'Deshacer lo último que has hecho'], ['Ctrl + Y', 'Rehacer lo deshecho (también Ctrl + Mayús + Z)']] },
  {
    grupo: 'Con los objetos',
    teclas: [['+ / −', 'Con el ratón sobre un objeto: una unidad más o menos (Mayús: 10)'], ['Mayús al soltar', 'Dividir la pila al arrastrarla'], ['Ctrl + clic', 'Sacar de la bolsa, o meter en la última bolsa abierta'], ['Doble clic', 'Usar el objeto; si no se gasta, equiparlo o quitárselo (o sintonizarlo)']],
  },
  { grupo: 'En la ficha', teclas: [['← / →', 'Cambiar de apartado de la ficha'], ['↑ / ↓', 'Mover el rasgo elegido en la lista']] },
  { grupo: 'En la Mesa: mover y medir', teclas: [['Mayús + clic en una ficha', 'Editarla: tamaño, giro y su barra (combate, altura…); con más Mayús + clic, se añaden otras'], ['Clic derecho / P', 'Al arrastrar una ficha o medir: dejar un punto intermedio'], ['Retroceso', 'Al arrastrar: quitar el último punto intermedio'], ['Esc', 'Al arrastrar: dejar la ficha donde estaba; con Medir o un pincel del Máster, soltarlos (vuelve Elegir y mover fichas)'], ['V', 'Mover el mapa: arrastrarlo con el botón izquierdo (sin esta herramienta, con la rueda pulsada o Espacio)'], ['M', 'Medir: encenderlo o apagarlo'], ['Clic derecho / Esc', 'Con una herramienta del mapa y nada a medias: soltarla'], ['Mayús', 'Con Terreno difícil o Pintar la sombra (Máster): borrar']] },
  { grupo: 'En la Mesa: la barra de mano', teclas: [['1 … 0', 'Usar esa casilla de la fila de arriba (los objetos, dos veces)'], ['Mayús + 1', 'Atacar con la primera arma; con 2, 3… las siguientes (si solo tienes un enemigo al alcance, va a él)'], ['D', 'Hacer lo que sale encima de la barra: tirar el daño, aplicarlo, la salvación…']] },
  { grupo: 'En la Mesa: las fichas', teclas: [['Clic derecho', 'Vida, condiciones, altura…: escribe 7 e Intro para hacer daño, +7 para curar'], ['Alt + clic', 'Señalar un punto del mapa a todos (Máster, con Mayús: llevarlos ahí)'], ['← ↑ → ↓', 'Mover lo elegido una casilla (Mayús: cinco); en combate gasta movimiento, como al arrastrar'], ['Espacio', 'Mantenido, arrastrar el mapa (también con el botón de en medio)'], ['Ctrl + A', 'Elegir todas las fichas (la tuya, si juegas)'], ['Alt + arrastrar', 'Duplicar una criatura o un objeto del mapa (Máster)'], ['Mayús', 'Con un objeto del mapa (Máster): al moverlo, centrarlo en su casilla; al estirarlo, sin guardar la proporción; al girarlo, de 45 en 45'], ['H', 'Esconder o enseñar a los jugadores lo elegido (Máster)'], ['Supr', 'Quitar del mapa lo elegido (Máster)'], ['N / W / G', 'Pinceles del Máster: Niebla, Muros y luces o Figuras'], ['Mayús + Z', 'Con el ratón sobre un token (o una ficha elegida): enseñárselo en grande a los jugadores (Máster)']] },
  { grupo: 'En la Mesa: preparar el mapa (Máster)', teclas: [['[ / ]', 'Con la niebla: pincel más pequeño o más grande'], ['Intro / Retroceso', 'Con la niebla en polígono: cerrarlo / quitar el último punto'], ['← ↑ → ↓', 'Al alinear la cuadrícula: mover el recuadro (Mayús: de 10 en 10)'], ['Alt + flechas', 'Al alinear la cuadrícula: cambiar su tamaño'], ['Intro', 'Al alinear la cuadrícula: añadir la referencia'], ['Clic derecho', 'Al alinear la cuadrícula: borrar el recuadro y marcarlo otra vez'], ['Esc', 'Al alinear la cuadrícula: dejarlo'], ['0 … 9 e Intro', 'Al poner criaturas: cuántas (también + / − o ↑ / ↓); Esc, dejarlo']] },
  { grupo: 'En la Mesa: combate', teclas: [['T', 'Con el ratón sobre una ficha: marcarla como tu objetivo (o quitarla); fuera de las fichas, quitar los objetivos'], ['Mayús + T', 'Añadir otra ficha a tus objetivos'], ['Esc / clic derecho', 'Al elegir a quién atacas: dejarlo'], ['C', 'Con fichas elegidas (Máster): meterlas en el combate'],['Intro', 'Terminar tu turno; el Máster pasa al siguiente'], ['Mayús + Intro', 'Volver al turno anterior (Máster)'], ['F', 'Centrar la vista en quien actúa; sin combate, en tu personaje (Máster: en la ficha elegida)']] },
];

/** ¿Está escribiendo o con un diálogo encima? Entonces los atajos se callan. */
function ocupado(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  const t = e.target;
  if (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]')) return true;
  return !!document.querySelector('[aria-modal="true"]');
}

export function Atajos({ irAPestana, numeros = true }: { irAPestana: (p: Pestana) => void; /** En la Mesa los números no llevan a las pantallas del cofre. */ numeros?: boolean }) {
  const { estado } = useCofre();
  const chat = useChat();
  const [ayuda, setAyuda] = useState(false);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Una tecla mantenida repite el evento: un atajo, una sola vez
      if (e.repeat || ocupado(e)) return;
      const sel = herramientasDe(estado);
      if (numeros && /^[1-9]$/.test(e.key)) {
        const p = PESTANAS.filter((x) => pestanaDisponible(sel, x.id))[Number(e.key) - 1];
        if (p) { e.preventDefault(); irAPestana(p.id); }
        return;
      }
      if (e.key === 'r' || e.key === 'R') { if (sel.registro) { e.preventDefault(); chat.alternar(); } return; }
      if (e.key === 'e' || e.key === 'E') { if (sel.registro) { e.preventDefault(); chat.escribir(); } return; }
      if (e.key === '?') { e.preventDefault(); setAyuda(true); return; }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [estado, chat, irAPestana, numeros]);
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

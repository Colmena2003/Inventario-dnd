// Las piezas con las que se miran y se eligen conjuros en el creador, en la subida de nivel y en la ficha: la tarjeta con
// sus datos, la ficha entera del que se abre y los filtros. Así elegir un conjuro es igual en los tres sitios.

import { useState, type ReactNode } from 'react';
import { cambiaAlSubir } from '../../domain/cambiosNivel';
import type { EntradaConjuro } from '../../domain/compendio';
import type { ModoConjuros } from '../../domain/progresion';
import { sinAcentos as normal } from '../../domain/texto';
import { partirRasgos, Rasgo } from './piezasCreador';
import { Imagen } from '../Imagen';

export const nivelTexto = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);
const tiempo = (x: EntradaConjuro) => x.coste.split(' · ')[0] || '—';
const resumen = (t: string, n = 150) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
const MODOS: Record<ModoConjuros, string> = {
  preparados: 'Conjuros preparados: salen ya preparados en la ficha y se pueden cambiar tras un descanso largo.',
  conocidos: 'Conjuros conocidos: siempre están listos; solo se cambian al subir de nivel.',
  libro: 'Libro de conjuros: aquí se escriben; cada día se preparan algunos de ellos.',
  lista: 'Se prepara cada día de toda la lista de la clase: añade los que quieras tener a mano.',
};
/** Cómo funcionan los conjuros de esa clase, en una frase. */
export const textoModo = (modo: ModoConjuros, claseId: string) => (modo === 'preparados' && cambiaAlSubir(claseId) ? 'Conjuros preparados: siempre están listos y se cambian de uno en uno al subir de nivel.' : MODOS[modo]);

function componentes(x: EntradaConjuro) {
  const c = x.conjuro.componentes;
  return c ? [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ') || '—' : '—';
}

/** La tarjeta de un conjuro del compendio; `accion` y `clase` cambian su botón y su aspecto (la ficha marca lo que ya tiene). */
export function Tarjeta({ x, on, bloqueo, abierta, onAbrir, onAlternar, accion, clase }: { x: EntradaConjuro; on: boolean; bloqueo: string | null; abierta: boolean; onAbrir: () => void; onAlternar: () => void; accion?: string; clase?: string }) {
  // El dado que se enseña es el del daño o la cura; la tirada de ataque (1d20) solo dice «Ataque»
  const tirada = x.tiradas?.find((t) => t.tipo !== 'ataque'), ataca = x.tiradas?.some((t) => t.tipo === 'ataque');
  return (
    <article className={`cw-c2 ${on ? 'on' : ''} ${abierta ? 'abierta' : ''} ${bloqueo && !on ? 'cerrada' : ''} ${clase ?? ''}`}>
      <button type="button" className="cw-c2-abrir" onClick={onAbrir} aria-label={`Ver ${x.nombre}`}>
        <header>
          <Imagen src={x.iconoUrl} alt="" siFalla={<span className="cw-carta-ic" aria-hidden>{x.nombre.charAt(0)}</span>} />
          <div><b>{x.nombre}</b><small>{nivelTexto(x.conjuro.nivel)} · {x.conjuro.escuela ?? '—'}</small></div>
        </header>
        <dl>
          <div><dt>Lanzamiento</dt><dd>{tiempo(x)}</dd></div>
          <div><dt>Alcance</dt><dd>{x.alcance ?? '—'}</dd></div>
          <div><dt>Componentes</dt><dd>{componentes(x)}</dd></div>
          <div><dt>Duración</dt><dd>{x.duracionTexto ?? '—'}</dd></div>
        </dl>
        <p>{resumen(x.descripcion)}</p>
        <footer>
          {x.conjuro.concentracion && <i className="conc">Concentración</i>}
          {x.conjuro.ritual && <i className="rit">Ritual</i>}
          {ataca && <i>Ataque</i>}
          {tirada && <i>{tirada.formula}{tirada.etiqueta ? ` ${tirada.etiqueta}` : ''}</i>}
          {x.salvacion && <i>Salv. {x.salvacion.car.toUpperCase()}</i>}
        </footer>
      </button>
      <button type="button" className={`cw-c2-accion ${on ? 'quitar' : ''}`} disabled={!on && !!bloqueo} title={bloqueo && !on ? bloqueo : undefined} onClick={onAlternar}>
        {accion ?? (on ? '✓ Elegido · Quitar' : '+ Elegir')}
      </button>
    </article>
  );
}

/** La ficha completa del conjuro abierto. `fijo`: el botón no hace nada, solo dice cómo está. */
export function FichaConjuro({ x, conjuros, on, bloqueo, fijo, accion, onVolver, onAlternar }: {
  x: EntradaConjuro; conjuros: EntradaConjuro[]; on: boolean; bloqueo: string | null; fijo?: boolean; accion: string; onVolver: () => void; onAlternar: () => void;
}) {
  const datos: [string, string][] = [
    ['Lanzamiento', tiempo(x)], ['Alcance', x.alcance ?? '—'], ['Componentes', `${componentes(x)}${x.conjuro.componentes?.material ? ` (${x.conjuro.componentes.material})` : ''}`],
    ['Duración', `${x.conjuro.concentracion ? 'Concentración, ' : ''}${x.duracionTexto ?? '—'}`], ...(x.conjuro.ritual ? [['Ritual', 'Sí'] as [string, string]] : []), ['Clases', x.clases.join(', ') || '—'],
  ];
  return (
    <article className="cw-conj2-ficha">
      <button type="button" className="enlace" onClick={onVolver}>← Volver a la lista</button>
      <header>{x.iconoUrl && <img src={x.iconoUrl} alt="" />}<div><h3>{x.nombre}</h3><p className="cw-ficha-sub">{nivelTexto(x.conjuro.nivel)} · {x.conjuro.escuela} · {x.libro ?? x.fuente}</p></div></header>
      <dl className="cw-conj2-datos">{datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="cw-rasgos">{partirRasgos(x.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} conjuros={conjuros} />)}</div>
      {!!bloqueo && !on && <p className="cw-conj2-motivo">{bloqueo}</p>}
      <button type="button" className={`btn ${on ? 'sec' : 'pri'}`} disabled={fijo || (!on && !!bloqueo)} title={bloqueo ?? undefined} onClick={onAlternar}>{accion}</button>
    </article>
  );
}

export const escuelasDe = (l: EntradaConjuro[]) => [...new Set(l.map((x) => x.conjuro.escuela).filter((e): e is string => !!e))].sort((a, b) => a.localeCompare(b, 'es'));

/** Lo que se busca. Con algo escrito se mira en todos los niveles: quien busca un conjuro no sabe siempre de cuál es. */
export function useFiltroConjuros() {
  const [texto, setTexto] = useState('');
  const [escuela, setEscuela] = useState('');
  const [concentracion, setConcentracion] = useState(false);
  const [ritual, setRitual] = useState(false);
  const q = normal(texto.trim());
  const pasa = (x: EntradaConjuro, nivel: number) => (q ? normal(`${x.nombre} ${x.conjuro.escuela ?? ''}`).includes(q) : x.conjuro.nivel === nivel)
    && (!escuela || x.conjuro.escuela === escuela) && (!concentracion || !!x.conjuro.concentracion) && (!ritual || !!x.conjuro.ritual);
  return { texto, setTexto, escuela, setEscuela, concentracion, setConcentracion, ritual, setRitual, pasa, buscando: !!q };
}

/** El buscador, la escuela, concentración y ritual; `children`, los botones de qué enseñar. */
export function FiltrosConjuros({ f, escuelas, children }: { f: ReturnType<typeof useFiltroConjuros>; escuelas: string[]; children?: ReactNode }) {
  return (
    <div className="cw-conj2-filtros">
      <input type="search" value={f.texto} placeholder="Buscar en todos los niveles…" aria-label="Buscar un conjuro" onChange={(e) => f.setTexto(e.target.value)} />
      <select value={f.escuela} aria-label="Escuela de magia" onChange={(e) => f.setEscuela(e.target.value)}>
        <option value="">Todas las escuelas</option>
        {escuelas.map((e) => <option key={e} value={e}>{e}</option>)}
      </select>
      <button type="button" className={`chip ${f.concentracion ? 'on' : ''}`} aria-pressed={f.concentracion} onClick={() => f.setConcentracion(!f.concentracion)}>Concentración</button>
      <button type="button" className={`chip ${f.ritual ? 'on' : ''}`} aria-pressed={f.ritual} onClick={() => f.setRitual(!f.ritual)}>Ritual</button>
      <div className="chips" role="group" aria-label="Qué mostrar">{children}</div>
    </div>
  );
}

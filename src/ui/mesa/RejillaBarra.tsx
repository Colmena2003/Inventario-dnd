// La rejilla de la barra de mano, la misma para todos: un personaje y una criatura del Máster ven la misma barra (la
// cresta con acción, adicional, reacción, espacios y recursos; la franja de lo que le afecta; la rejilla libre de
// acciones | conjuros | objetos, editable con el candado; y la cápsula de controles). Lo único que cambia es de dónde
// salen sus casillas: la ficha del personaje (BarraMano.tsx) o la de la criatura (criatura/BarraCriatura.tsx).
//
// Con el candado abierto la rejilla se edita como el inventario: cada icono se arrastra a cualquier casilla (encima de
// otro, se cambian), los separadores se arrastran entre columnas, la × aparta el icono a la bandeja de quitados y desde
// ella se devuelve arrastrándolo a una casilla (o con su +).

import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { Actor } from '../../domain/actor';
import {
  cambiarFilas, colocarBarra, columnasValidas, devolverEntrada, FILAS_MAX, FILAS_MIN, GRUPOS_BARRA, moverACasilla, moverDivisor, quitarEntrada, zonaDe,
  type Casilla, type Colocacion, type DisposicionBarra, type GrupoBarra,
} from '../../domain/barraMano';
import { sinPagar, type CosteBarra } from '../../domain/costesBarra';
import { useAvisar } from '../avisos';
import { useLienzo } from '../lienzo';
import { EconomiaActor } from './CombateMesa';
import { CostesIcono, textoCostes } from './CostesIcono';
import { IconoComun, type ComunBarra } from './MovimientoBarra';
import { useInfoHud, type FichaInfo } from './InfoHud';
import { FilaInsignias } from './Insignias';
import { teclaDeColumna } from './teclasBarra';

/** La ficha de un botón del HUD (sin daño ni costes): su nombre y lo que hace. */
export const fichaBoton = (nombre: string, descripcion?: string, ayuda?: string): FichaInfo => ({ nombre, tono: 'neutro', ...(descripcion ? { descripcion } : {}), ...(ayuda ? { ayuda } : {}) });

/** Lo que ocupa todo lo que no es la rejilla en una pantalla de 1920 (token, armas, cápsula, botones y márgenes). */
const RESTO_ANCHO = 860;
const PASO = 48;
/** Lo que se espera el segundo toque de un objeto. */
const SEGUNDO_TOQUE_MS = 3000;

/** Las columnas que caben de verdad en la barra, medidas en pantalla (null hasta medirlas): el tope de las previstas. */
export const CtxColumnas = createContext<number | null>(null);
/** Lo que la rejilla ocupa además de sus columnas: el marco (5 + 1 por lado) y los dos separadores (12 + 4 cada uno), menos el último hueco. */
const MARCO_REJILLA = 12 + 2 * 16 - 4;

/** Las columnas de la rejilla que caben en este lienzo (en tableta, las mínimas, y se desplaza). */
export function useColumnasBarra() {
  const { ancho, compacto } = useLienzo();
  const medidas = useContext(CtxColumnas);
  if (compacto) return columnasValidas(0);
  const previstas = (ancho - RESTO_ANCHO) / PASO;
  // Las previstas para el diseño, salvo que no quepan: entonces las que caben
  return columnasValidas(medidas === null ? previstas : Math.min(previstas, medidas));
}

/**
 * Mide cuántas columnas caben en la barra: su ancho menos lo que ocupa todo lo demás (token, armas, movimiento,
 * controles, Pasar turno, márgenes). Con la constante de 1920 la rejilla se salía por debajo del aro de Pasar turno en
 * cuanto lo de alrededor era más ancho de lo previsto (más armas, el movimiento en combate…).
 */
export function useMedirColumnas(activo: boolean) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const [columnas, setColumnas] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = cuerpo.current;
    if (!activo || !el) { setColumnas(null); return; }
    const medir = () => {
      const cs = getComputedStyle(el);
      const hijos = [...el.children].filter((h): h is HTMLElement => h instanceof HTMLElement && getComputedStyle(h).position !== 'absolute');
      if (!hijos.some((h) => h.classList.contains('bm-centro'))) return;
      const otros = hijos.filter((h) => !h.classList.contains('bm-centro')).reduce((s, h) => s + h.offsetWidth, 0);
      const hueco = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (parseFloat(cs.columnGap) || 0) * (hijos.length - 1) - otros;
      const n = Math.floor((hueco - MARCO_REJILLA) / PASO);
      setColumnas((c) => (c === n ? c : n));
    };
    const ro = new ResizeObserver(medir);
    const observar = () => {
      ro.disconnect();
      ro.observe(el);
      for (const h of el.children) if (!h.classList.contains('bm-centro')) ro.observe(h);
    };
    observar();
    const mo = new MutationObserver(() => { observar(); medir(); });
    mo.observe(el, { childList: true });
    medir();
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [activo]);
  return [cuerpo, columnas] as const;
}

/**
 * Una casilla de la rejilla. `doble`: se usa con doble clic (los objetos, que se gastan), no con un clic ni con el botón
 * derecho; con el teclado, Intro. `derecho`: el clic derecho, si no repite la acción (un conjuro: leerlo entero).
 * `on`: encendida (una pasiva manual de criatura, una acción común ya activa).
 */
export type Celda = {
  id: string; nombre: string; icono: ReactNode; pista: string; agotado: boolean; costes: CosteBarra[];
  numeral?: string; cuenta?: string; tinte?: string; doble?: boolean; on?: boolean;
  accion: (e: MouseEvent) => void; derecho?: (e: MouseEvent) => void; ficha: () => FichaInfo;
};
export type CeldaEnGrupo = { celda: Celda; grupo: GrupoBarra };

function Candado({ abierto }: { abierto: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={abierto ? 'M8 10V7a4 4 0 0 1 7.6-1.7' : 'M8 10V7a4 4 0 0 1 8 0v3'} />
      <rect x="5.5" y="10" width="13" height="10" rx="1.5" />
      <path d="M12 14v2.5" />
    </svg>
  );
}

/** Un botón más de la cápsula (los de la criatura: su ficha, anunciar un conjuro, reponer). */
export type BotonControl = { id: string; nombre: string; descripcion: string; icono: ReactNode; onClick: (e: MouseEvent) => void };

/** La cápsula de la derecha: el candado de edición, una fila más o menos y, si los hay, los botones de quien la lleva. */
function Controles({ editando, onEditar, filas, onFilas, extra = [] }: { editando: boolean; onEditar: () => void; filas: number; onFilas: (delta: number) => void; extra?: BotonControl[] }) {
  const info = useInfoHud();
  return (
    <div className="bm-controles" role="group" aria-label="Colocar la barra">
      <button type="button" className={`bm-ctl ${editando ? 'on' : ''}`} aria-pressed={editando} onClick={onEditar}
        aria-label={editando ? 'Bloquear la barra' : 'Desbloquear la barra'}
        {...info(() => (editando ? fichaBoton('Bloquear la barra', 'Deja los iconos donde están.') : fichaBoton('Desbloquear la barra', 'Mover iconos y separadores, quitar y devolver.')), 'izquierda')}>
        <Candado abierto={editando} />
      </button>
      <button type="button" className="bm-ctl" onClick={() => onFilas(1)} disabled={filas >= FILAS_MAX} aria-label="Una fila más" {...info(() => fichaBoton('Una fila más', `Tiene ${filas} de ${FILAS_MAX}.`), 'izquierda')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
      </button>
      <button type="button" className="bm-ctl" onClick={() => onFilas(-1)} disabled={filas <= FILAS_MIN} aria-label="Una fila menos" {...info(() => fichaBoton('Una fila menos', `Tiene ${filas} de ${FILAS_MAX}.`), 'izquierda')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
      </button>
      {extra.map((b) => (
        <button key={b.id} type="button" className="bm-ctl" onClick={b.onClick} aria-label={b.nombre} {...info(() => fichaBoton(b.nombre, b.descripcion), 'izquierda')}>
          {b.icono}
        </button>
      ))}
    </div>
  );
}

/** Una acción común en una casilla (de las armas): clic, con la acción; clic derecho, con la adicional si un rasgo lo deja. */
export function CasillaComun({ x }: { x: ComunBarra }) {
  const info = useInfoHud();
  return (
    <button type="button" className={`bm-casilla bm-ic comun ${x.on ? 'on' : ''} ${sinPagar(x.costes) ? 'agotado' : ''}`} aria-label={[x.c.nombre, textoCostes(x.costes)].filter(Boolean).join(' · ')}
      {...info(x.ficha, 'arriba')} onClick={() => x.hacer(false)}
      onContextMenu={(e) => { e.preventDefault(); if (x.conAdicional) x.hacer(true); }}>
      <IconoComun c={x.c} tam={30} />
      <CostesIcono costes={x.costes} />
    </button>
  );
}

/** Las pistas de la rejilla: una de 44 por columna y una estrecha delante de cada separador. */
function pistas(c: Colocacion) {
  const tpl: string[] = [];
  const pistaDe: number[] = [];
  const divisorEn: number[] = [];
  for (let col = 0; col < c.columnas; col++) {
    if (c.divisores.includes(col)) { divisorEn.push(tpl.length + 1); tpl.push('12px'); }
    pistaDe.push(tpl.length + 1);
    tpl.push('44px');
  }
  return { plantilla: tpl.join(' '), pistaDe, divisorEn };
}

/**
 * El fondo de cada zona de la rejilla (acciones | conjuros | objetos), de separador a separador, con su nombre grabado
 * arriba: así se ve cuánto sitio tiene cada grupo y cambia en cuanto se mueve un separador.
 */
function Zonas({ c, pistaDe }: { c: Colocacion; pistaDe: number[] }) {
  return (
    <>
      {GRUPOS_BARRA.map((g) => {
        const [ini, fin] = zonaDe(g.id, c.divisores, c.columnas);
        if (fin <= ini) return null;
        return <span key={g.id} className={`bm-zona z-${g.id}`} data-n={g.nombre} aria-hidden="true" style={{ gridColumn: `${pistaDe[ini]} / ${pistaDe[fin - 1] + 1}`, gridRow: '1 / -1' }} />;
      })}
    </>
  );
}

interface Props {
  /** De quién es (su economía y lo que le afecta); sin nadie, la bandeja vacía. */
  a?: Actor;
  todas: CeldaEnGrupo[];
  d: DisposicionBarra;
  onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void;
  /** Lo que va en la cresta detrás de la acción, la adicional y la reacción (espacios, recursos, legendarias). */
  cresta?: ReactNode;
  /** Los botones de quien la lleva, en la cápsula. */
  controles?: BotonControl[];
  /** Los diálogos que abren sus casillas. */
  children?: ReactNode;
}

/** La rejilla libre, con la cresta y los efectos encima y la cápsula de controles a su derecha. */
export function RejillaBarra({ a, todas, d, onD, cresta, controles, children }: Props) {
  const columnas = useColumnasBarra();
  const info = useInfoHud();
  const [editando, setEditando] = useState(false);
  const [sobre, setSobre] = useState<string | null>(null);
  const arrastrado = useRef<string | null>(null);
  const rejilla = useRef<HTMLDivElement>(null);
  const dedo = useRef(false);
  const tocado = useRef<{ id: string; t: number } | null>(null);
  const avisar = useAvisar();
  const porId = new Map(todas.map((x) => [x.celda.id, x.celda]));
  const c = colocarBarra(todas.map((x) => ({ id: x.celda.id, grupo: x.grupo })), d, columnas);
  const { plantilla, pistaDe, divisorEn } = pistas(c);
  const apartados = [...c.quitados, ...c.sinSitio];

  // Arrastrar iconos (desde una casilla o desde la bandeja) a cualquier casilla
  const empezar = (e: DragEvent, id: string) => {
    arrastrado.current = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  const soltarEn = (e: DragEvent, casilla: Casilla) => {
    e.preventDefault();
    setSobre(null);
    const id = arrastrado.current;
    arrastrado.current = null;
    if (id) onD((x) => moverACasilla(x, c, id, casilla));
  };
  const soltarEnBandeja = (e: DragEvent) => {
    e.preventDefault();
    const id = arrastrado.current;
    arrastrado.current = null;
    if (id && !c.quitados.includes(id)) onD((x) => quitarEntrada(x, c, id));
  };

  // Arrastrar un separador: cae en el borde de columna más cercano al puntero
  const arrastrarDivisor = (e: PointerEvent, cual: 0 | 1) => {
    if (!editando) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const mover = (ev: globalThis.PointerEvent) => {
      const celdas = [...(rejilla.current?.querySelectorAll<HTMLElement>('[data-fila="0"]') ?? [])];
      const borde = celdas.filter((x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2 < ev.clientX; }).length;
      onD((x) => moverDivisor(x, c, cual, borde));
    };
    const fin = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', fin); el.removeEventListener('pointercancel', fin); };
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
  };

  // Con el dedo no hay ficha al pasar por encima que diga que un objeto se usa con doble clic, y Safari no siempre manda
  // el `dblclick`: el primer toque lo dice y el segundo lo usa
  const tocar = (e: MouseEvent, x: Celda) => {
    const otraVez = tocado.current?.id === x.id && e.timeStamp - tocado.current.t < SEGUNDO_TOQUE_MS;
    tocado.current = otraVez ? null : { id: x.id, t: e.timeStamp };
    if (otraVez) x.accion(e);
    else avisar(`Toca otra vez para usar: ${x.nombre}`);
  };

  return (
    <>
      <div className={`bm-centro ${editando ? 'editando' : ''}`}>
        {a && (
          <div className="bm-cresta">
            <EconomiaActor actorId={a.id} tam={34} />
            {cresta}
          </div>
        )}
        {a && <div className="bm-ins"><FilaInsignias actor={a} tam={32} lado="arriba" sinTono /></div>}
        {editando && (
          <div className="bm-apartados" onDragOver={(e) => { if (arrastrado.current) e.preventDefault(); }} onDrop={soltarEnBandeja} aria-label="Fuera de la barra">
            <span className="bm-apartados-t">{apartados.length ? 'Fuera de la barra' : 'Suelta aquí para quitar'}</span>
            {apartados.map((idE) => {
              const x = porId.get(idE)!;
              return (
                <span key={idE} className="bm-casilla bm-ic fuera" draggable onDragStart={(e) => empezar(e, idE)} style={x.tinte ? { '--t': x.tinte } as CSSProperties : undefined} aria-label={`${x.pista} · arrástralo a una casilla`}>
                  {x.icono}
                  {c.quitados.includes(idE) && (
                    <button type="button" className="bm-quitar devolver" aria-label={`Devolver ${x.nombre} a la barra`} onClick={() => onD((dd) => devolverEntrada(dd, idE))}>+</button>
                  )}
                </span>
              );
            })}
          </div>
        )}
        <div ref={rejilla} className="bm-bandeja" style={{ gridTemplateColumns: plantilla } as CSSProperties}>
          <Zonas c={c} pistaDe={pistaDe} />
          {c.celdas.map((fila, f) => fila.map((idE, col) => {
            const k = `${f}-${col}`;
            const estilo = { gridRow: f + 1, gridColumn: pistaDe[col] } as CSSProperties;
            const destino = {
              'data-fila': f,
              onDragOver: (e: DragEvent) => { if (arrastrado.current) { e.preventDefault(); setSobre(k); } },
              onDragLeave: () => setSobre((s) => (s === k ? null : s)),
              onDrop: (e: DragEvent) => soltarEn(e, [f, col]),
            };
            if (!idE) return <span key={k} className={`bm-casilla vacia ${sobre === k ? 'sobre' : ''}`} style={estilo} {...destino} />;
            const x = porId.get(idE)!;
            return (
              <span key={k} className={`bm-casilla bm-ic ${x.agotado ? 'agotado' : ''} ${x.on ? 'comun-on' : ''} ${sobre === k ? 'sobre' : ''}`} style={{ ...estilo, ...(x.tinte ? { '--t': x.tinte } : {}) } as CSSProperties}
                data-tecla={editando ? undefined : teclaDeColumna(f, col)} draggable={editando} onDragStart={(e) => empezar(e, idE)} onDragEnd={() => { arrastrado.current = null; setSobre(null); }} {...destino}>
                <button type="button" className="bm-ic-btn" data-nombre={x.nombre} data-doble={x.doble ? '' : undefined} aria-keyshortcuts={editando ? undefined : teclaDeColumna(f, col)} aria-label={editando ? `${x.nombre} · arrástralo a otra casilla` : x.pista} aria-pressed={x.on === undefined ? undefined : x.on} tabIndex={editando ? -1 : undefined}
                  {...(editando ? {} : info(x.ficha, 'arriba'))}
                  onPointerDownCapture={(e) => { dedo.current = e.pointerType === 'touch'; }}
                  onClick={(e) => { if (editando) return; if (!x.doble || e.detail === 0) x.accion(e); else if (dedo.current) tocar(e, x); }}
                  onDoubleClick={(e) => { if (!editando && x.doble && !dedo.current) x.accion(e); }}
                  onContextMenu={(e) => { e.preventDefault(); if (editando) return; if (x.derecho) x.derecho(e); else if (!x.doble) x.accion(e); }}>
                  {x.icono}
                  {x.numeral && <i className="bm-numeral">{x.numeral}</i>}
                  {x.cuenta && <b className="bm-cuenta">{x.cuenta}</b>}
                  <CostesIcono costes={x.costes} />
                </button>
                {editando && (
                  <button type="button" className="bm-quitar" aria-label={`Quitar ${x.nombre} de la barra`} onClick={() => onD((dd) => quitarEntrada(dd, c, idE))}>×</button>
                )}
              </span>
            );
          }))}
          {divisorEn.map((pista, i) => (
            <span key={i} className={`bm-divisor ${editando ? 'movil' : ''}`} style={{ gridColumn: pista }} role={editando ? 'separator' : undefined}
              aria-label={editando ? `Separador ${i === 0 ? 'de acciones y conjuros' : 'de conjuros y objetos'}: arrástralo` : undefined}
              onPointerDown={(e) => arrastrarDivisor(e, i as 0 | 1)} />
          ))}
        </div>
        {children}
      </div>
      <Controles editando={editando} onEditar={() => setEditando((v) => !v)} filas={d.filas} onFilas={(n) => onD((x) => cambiarFilas(x, c, n))} extra={controles} />
    </>
  );
}

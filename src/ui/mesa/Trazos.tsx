// Lo que se dibuja encima del mapa al mover y medir (M-3, diseno/Movimiento.dc.html): la ruta de una ficha con su
// coste, lo que se pasa en rojo y los avisos de ataque de oportunidad; la regla; el terreno difícil. Todo va en la capa
// de fichas (píxeles del mapa); lo que debe medir lo mismo en pantalla a cualquier zoom (grosor, puntos, etiquetas) se
// escala con --iz. Y la velocidad con la que se mueve cada uno (la elige en la barra de mano), compartida aquí.

import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { modoHabitual, trazadoZonas, type AvisoOportunidad, type Punto, type Ruta, type ZonaDificil } from '../../domain/movimiento';
import { partirPorNiebla, type Niebla } from '../../domain/niebla';
import type { Estado, Movimiento5e } from '../../domain/tipos';

/** La cuadrícula de la escena: lado de la casilla y desplazamiento, en píxeles del mapa. */
export interface Rejilla { px: number; ox: number; oy: number }

/** El centro de una huella en píxeles del mapa. */
export const centroEn = (g: Rejilla, p: Punto, tam: { ancho: number; alto: number }) =>
  ({ x: g.ox + (p.x + tam.ancho / 2) * g.px, y: g.oy + (p.y + tam.alto / 2) * g.px });

const ORO = '#e0ba62', ROJO = '#c0503f';

/** Un alcance que se dibuja: la huella del enemigo y sus pies. */
export interface AlcanceDibujo { x: number; y: number; ancho: number; alto: number; pies: number }

/**
 * La ruta de una ficha. `alcanzable`: el último paso que llega con lo que le queda (lo de después, en rojo; sin él, toda
 * en oro). `intermedios`: los puntos que marcó (un anillo). `avisos`: dónde sale del alcance de un enemigo (una ✕), y
 * `alcances`, el de cada uno, en rojo latiendo.
 */
export function DibujoRuta({ g, ruta, tam, color = ORO, alcanzable, intermedios = [], avisos = [], alcances = [] }: {
  g: Rejilla; ruta: Ruta; tam: { ancho: number; alto: number }; color?: string; alcanzable?: number; intermedios?: Punto[];
  avisos?: AvisoOportunidad[]; alcances?: AlcanceDibujo[];
}) {
  const pts = [centroEn(g, ruta.puntos[0], tam), ...ruta.pasos.map((p) => centroEn(g, p, tam))];
  const corte = alcanzable === undefined ? pts.length - 1 : Math.max(0, alcanzable + 1);
  const linea = (a: number, b: number) => pts.slice(a, b + 1).map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <svg className="mt-svg" aria-hidden="true">
      {alcances.map((a, i) => {
        const r = (a.pies / 5) * g.px;
        return <rect key={i} className="mt-alcance" x={g.ox + a.x * g.px - r} y={g.oy + a.y * g.px - r} width={a.ancho * g.px + 2 * r} height={a.alto * g.px + 2 * r} />;
      })}
      {corte > 0 && <polyline className="mt-linea" points={linea(0, corte)} style={{ stroke: color }} />}
      {corte < pts.length - 1 && <polyline className="mt-linea mt-pasa" points={linea(corte, pts.length - 1)} style={{ stroke: ROJO }} />}
      {ruta.pasos.slice(0, -1).map((p, i) => {
        const c = pts[i + 1];
        return <circle key={i} className={`mt-punto ${p.dificil ? 'dificil' : ''}`} cx={c.x} cy={c.y} style={{ fill: i + 1 > corte ? ROJO : color }} />;
      })}
      {intermedios.map((p, i) => { const c = centroEn(g, p, tam); return <circle key={`i${i}`} className="mt-intermedio" cx={c.x} cy={c.y} />; })}
      {avisos.map((a) => {
        const c = pts[a.paso + 1];
        return c ? <path key={a.fichaId} className="mt-cruz" style={{ transform: `translate(${c.x}px, ${c.y}px) scale(calc(8 * var(--iz, 1)))` }} d="M-1 -1 1 1 M1 -1 -1 1" /> : null;
      })}
    </svg>
  );
}

/** Una etiqueta pegada a un punto del mapa (encima o debajo), del mismo tamaño en pantalla a cualquier zoom. */
export function Etiqueta({ x, y, tono, abajo, children }: { x: number; y: number; tono?: 'rojo' | 'azul' | 'ao'; abajo?: boolean; children: ReactNode }) {
  return <div className={`mt-etq ${tono ?? ''} ${abajo ? 'abajo' : ''}`} style={{ left: x, top: y }}>{children}</div>;
}

/** La regla: tramos rectos entre los puntos (casillas; se dibuja en su centro), con el color de quien mide. */
export function DibujoRegla({ g, puntos, color }: { g: Rejilla; puntos: Punto[]; color: string }) {
  const pts = puntos.map((p) => ({ x: g.ox + (p.x + 0.5) * g.px, y: g.oy + (p.y + 0.5) * g.px }));
  return (
    <svg className="mt-svg" aria-hidden="true">
      <polyline className="mt-linea" points={pts.map((p) => `${p.x},${p.y}`).join(' ')} style={{ stroke: color }} />
      {pts.map((p, i) => <circle key={i} className="mt-punto grande" cx={p.x} cy={p.y} style={{ fill: color }} />)}
    </svg>
  );
}

/** El terreno difícil: un rayado de latón tenue. La sombra de una escena a pleno sol, uno azulado al revés. */
export function DibujoDificil({ g, zonas: todas, niebla, opaca, sombra }: {
  g: Rejilla; zonas: readonly ZonaDificil[];
  /** La niebla de la escena: lo que tapa no se pinta (`opaca`, un jugador) o se ve apagado (el Máster). */
  niebla?: Niebla | null; opaca?: boolean;
  /** Es la sombra de una escena a pleno sol, no terreno difícil. */
  sombra?: boolean;
}) {
  const { vistas: zonas, tapadas } = useMemo(() => partirPorNiebla(todas, niebla), [todas, niebla]);
  const [vista, tapada] = useMemo(() => [trazadoZonas(zonas, g), trazadoZonas(tapadas, g)], [zonas, tapadas, g]);
  if (!zonas.length && (opaca || !tapadas.length)) return null;
  const id = sombra ? 'mt-sombreado' : 'mt-rayado';
  return (
    <svg className={`mt-svg mt-dificil ${sombra ? 'mt-sombra' : ''}`} aria-hidden="true">
      <defs>
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform={`rotate(${sombra ? 135 : 45})`}>
          {/* Oscurece un poco y raya en gris azulado: se ve en un mapa claro y en uno negro */}
          {sombra && <rect width="12" height="12" fill="rgb(16 18 30 / .26)" />}
          <rect width="3" height="12" fill={sombra ? 'rgb(150 162 200 / .3)' : 'rgb(214 176 98 / .32)'} />
        </pattern>
      </defs>
      <path className="mt-zona" d={vista.relleno} fill={`url(#${id})`} />
      <path className="mt-zona-borde" d={vista.borde} />
      {!opaca && !!tapadas.length && (
        <g className="bajo-niebla">
          <path className="mt-zona" d={tapada.relleno} fill={`url(#${id})`} />
          <path className="mt-zona-borde" d={tapada.borde} />
        </g>
      )}
    </svg>
  );
}

// ── La velocidad con la que se mueve cada uno (Andar, Volar…), elegida en la barra de mano ──

const modos = new Map<string, Movimiento5e>();
const oyentes = new Set<() => void>();
export function elegirModo(actorId: string, m: Movimiento5e) {
  modos.set(actorId, m);
  for (const f of oyentes) f();
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const elegido = (actorId: string | undefined) => (actorId ? modos.get(actorId) : undefined);
export const modoDe = (e: Estado, actorId: string | undefined): Movimiento5e => elegido(actorId) ?? modoHabitual(e, actorId);
export function useModoMovimiento(e: Estado, actorId: string | undefined): Movimiento5e {
  return useSyncExternalStore(suscribir, () => elegido(actorId)) ?? modoHabitual(e, actorId);
}

// La herramienta de niebla del Máster (M-5, diseno/Niebla.dc.html; el dominio, domain/niebla.ts). Su paleta (tapar o
// destapar, la forma, el tamaño del pincel, tapar o destapar todo) va junto al botón de la columna del mapa; el dibujo,
// en la capa de fichas (CapaFichas.tsx le pasa el ratón cuando la herramienta está encendida). Cada trazo es una
// acción que llega a todos al soltar.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as PE, type ReactNode } from 'react';
import { PINCEL_MAX, PINCEL_MIN, trozosPincel, type TrazoNiebla } from '../../domain/niebla';
import { useCofre } from '../../store/cofre';
import type { Rejilla } from './Trazos';
import { preguntar } from '../preguntar';

export type FormaPincel = 'rect' | 'poligono' | 'circulo' | 'pincel';

/** Lo elegido en la paleta: se queda mientras dure la sesión (compartido entre la paleta y el dibujo). */
export interface OpcionesNiebla { quita: boolean; forma: FormaPincel; r: number }
let opciones: OpcionesNiebla = { quita: false, forma: 'rect', r: 1.5 };
const oyentes = new Set<() => void>();
export function cambiarNiebla(c: Partial<OpcionesNiebla>) {
  opciones = { ...opciones, ...c };
  if (c.r !== undefined) opciones.r = Math.max(PINCEL_MIN, Math.min(PINCEL_MAX, Math.round(c.r * 4) / 4));
  for (const f of oyentes) f();
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useOpcionesNiebla = () => useSyncExternalStore(suscribir, () => opciones);

type P = { x: number; y: number };
/** Lo que se está dibujando, en casillas (con decimales). */
interface Dibujo { forma: FormaPincel; quita: boolean; puntos: P[]; puntero: number | null; cursor?: P }

const ORO = '#e0ba62', AZUL = '#8fb3c9';
/** Lo más largo que crece un trazo de pincel (se guarda en varios trozos si hace falta). */
const PINCEL_PUNTOS_MAX = 2000;

/** El dibujo de la niebla sobre el mapa. `aCasilla` pasa un punto de la pantalla a casillas (con decimales). */
export function useDibujoNiebla({ escenaId, g, aCasilla, activa }: {
  escenaId: string | undefined; g: Rejilla; aCasilla: (e: { clientX: number; clientY: number }) => P | null; activa: boolean;
}) {
  const { hacerMesa } = useCofre();
  const o = useOpcionesNiebla();
  const alTerminar = useCallback((trazo: TrazoNiebla) => { if (escenaId) hacerMesa({ tipo: 'niebla-trazo', escenaId, trazo }); }, [escenaId, hacerMesa]);
  return useDibujoForma({ escenaId, g, aCasilla, activa, o, alTerminar, cambiarR: (r) => cambiarNiebla({ r }) });
}

/** El color de lo que se está dibujando: el de la figura o, en la niebla, oro (tapar) y azul (destapar). */
export interface ColorDibujo { color: string; opacidad: number }

/**
 * Dibujar una forma (rectángulo, polígono, círculo o pincel) sobre el mapa: la niebla y las figuras de color
 * (FigurasMesa.tsx). Al soltar, `alTerminar` recibe la forma en casillas. Con `color`, la vista previa sale de ese
 * color y Mayús no hace nada (en la niebla, Mayús hace lo contrario de lo elegido).
 */
export function useDibujoForma({ escenaId, g, aCasilla, activa, o, alTerminar, cambiarR, color: colorFigura }: {
  escenaId: string | undefined; g: Rejilla; aCasilla: (e: { clientX: number; clientY: number }) => P | null; activa: boolean;
  o: { quita: boolean; forma: FormaPincel; r: number }; alTerminar: (t: TrazoNiebla) => void; cambiarR: (r: number) => void; color?: ColorDibujo;
}) {
  const [dibujo, setDibujo] = useState<Dibujo | null>(null);
  const vivo = useRef(dibujo);
  vivo.current = dibujo;
  /** Dónde está el ratón (para el aro del pincel). */
  const [cursor, setCursor] = useState<P | null>(null);
  useEffect(() => { setDibujo(null); setCursor(null); }, [activa, escenaId]);

  const terminar = useCallback((d: Dibujo) => {
    setDibujo(null);
    if (!escenaId) return;
    const q = d.quita ? { quita: true as const } : {};
    const [a, b] = [d.puntos[0], d.puntos[d.puntos.length - 1]];
    let trazo: TrazoNiebla | null = null;
    if (d.forma === 'rect' && Math.abs(b.x - a.x) > 0.05 && Math.abs(b.y - a.y) > 0.05) trazo = { f: 'rect', x: a.x, y: a.y, ancho: b.x - a.x, alto: b.y - a.y, ...q };
    else if (d.forma === 'circulo' && Math.hypot(b.x - a.x, b.y - a.y) > 0.05) trazo = { f: 'circulo', x: a.x, y: a.y, r: Math.hypot(b.x - a.x, b.y - a.y), ...q };
    else if (d.forma === 'poligono' && d.puntos.length >= 3) trazo = { f: 'poligono', p: d.puntos.flatMap((p) => [p.x, p.y]), ...q };
    else if (d.forma === 'pincel') {
      // Un trazo largo se guarda en varios trozos seguidos: nunca se pierde lo dibujado
      for (const p of trozosPincel(d.puntos.slice(0, PINCEL_PUNTOS_MAX).flatMap((p) => [p.x, p.y]), o.r)) alTerminar({ f: 'pincel', p, r: o.r, ...q });
      return;
    }
    if (trazo) alTerminar(trazo);
  }, [escenaId, alTerminar, o.r]);

  // Teclas: Intro cierra el polígono, Retroceso quita su último punto, Esc lo deja; [ y ] cambian el pincel
  useEffect(() => {
    if (!activa) return;
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const d = vivo.current;
      if (d?.forma === 'poligono') {
        if (e.key === 'Enter') { e.preventDefault(); terminar(d); return; }
        if (e.key === 'Backspace') { e.preventDefault(); setDibujo(d.puntos.length > 1 ? { ...d, puntos: d.puntos.slice(0, -1) } : null); return; }
        // Esc deja el polígono antes de apagar la herramienta
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setDibujo(null); return; }
      }
      if (e.key === '[' || e.key === ']') { e.preventDefault(); cambiarR(o.r + (e.key === ']' ? 0.5 : -0.5)); }
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [activa, terminar, cambiarR, o.r]);

  const punto = (e: PE<HTMLElement>): P | null => {
    const c = aCasilla(e);
    if (!c) return null;
    return e.ctrlKey || e.metaKey ? { x: Math.round(c.x), y: Math.round(c.y) } : c;
  };

  const bajar = (e: PE<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const c = punto(e);
    if (!c) return;
    e.stopPropagation();
    // Mayús hace lo contrario de lo elegido
    const quita = colorFigura ? false : o.quita !== e.shiftKey;
    if (o.forma === 'poligono') {
      const d = vivo.current;
      if (!d) { setDibujo({ forma: 'poligono', quita, puntos: [c], puntero: null, cursor: c }); return; }
      // Doble clic o clic en la primera esquina lo cierran
      const p0 = d.puntos[0];
      if (d.puntos.length >= 3 && (e.detail >= 2 || Math.hypot(c.x - p0.x, c.y - p0.y) * g.px < 12)) { terminar(d); return; }
      setDibujo({ ...d, puntos: [...d.puntos, c].slice(0, 400) });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDibujo({ forma: o.forma, quita, puntos: o.forma === 'pincel' ? [c] : [c, c], puntero: e.pointerId });
  };
  const mover = (e: PE<HTMLDivElement>) => {
    const c = punto(e);
    if (!c) return;
    setCursor(c);
    const d = vivo.current;
    if (!d) return;
    if (d.forma === 'poligono') { setDibujo({ ...d, cursor: c }); return; }
    if (e.pointerId !== d.puntero) return;
    if (d.forma === 'pincel') {
      const u = d.puntos[d.puntos.length - 1];
      // Pasado el tope, el trazo deja de crecer (lo que se ve es lo que se guarda)
      if (d.puntos.length >= PINCEL_PUNTOS_MAX || Math.hypot(c.x - u.x, c.y - u.y) < o.r / 4) return;
      setDibujo({ ...d, puntos: [...d.puntos, c] });
    } else setDibujo({ ...d, puntos: [d.puntos[0], c] });
  };
  const subir = (e: PE<HTMLDivElement>) => {
    const d = vivo.current;
    if (d && d.forma !== 'poligono' && e.pointerId === d.puntero) terminar(d);
  };
  const cancelar = () => { if (vivo.current?.forma !== 'poligono') setDibujo(null); };

  let vista: ReactNode = null;
  if (activa) {
    const X = (x: number) => g.ox + x * g.px, Y = (y: number) => g.oy + y * g.px;
    const d = dibujo;
    const color = colorFigura?.color ?? (d?.quita ? AZUL : ORO);
    const relleno = colorFigura ? colorFigura.color : d?.quita ? 'rgb(143 179 201 / .14)' : 'rgb(224 186 98 / .12)';
    const estilo = { fill: relleno, fillOpacity: colorFigura?.opacidad, stroke: color, strokeWidth: 'calc(1.6px * var(--iz, 1))', strokeDasharray: '6 5' };
    const formas: ReactNode[] = [];
    if (d && (d.forma === 'rect' || d.forma === 'circulo')) {
      const [a, b] = d.puntos;
      formas.push(d.forma === 'rect'
        ? <rect key="r" x={X(Math.min(a.x, b.x))} y={Y(Math.min(a.y, b.y))} width={Math.abs(b.x - a.x) * g.px} height={Math.abs(b.y - a.y) * g.px} style={estilo} />
        : <circle key="c" cx={X(a.x)} cy={Y(a.y)} r={Math.hypot(b.x - a.x, b.y - a.y) * g.px} style={estilo} />);
    }
    if (d?.forma === 'poligono') {
      const pts = [...d.puntos, ...(d.cursor ? [d.cursor] : [])].map((p) => `${X(p.x)},${Y(p.y)}`).join(' ');
      formas.push(<polygon key="p" points={pts} style={estilo} />);
      d.puntos.forEach((p, i) => formas.push(<circle key={`v${i}`} className="mn-vertice" cx={X(p.x)} cy={Y(p.y)} />));
    }
    if (d?.forma === 'pincel') {
      formas.push(<polyline key="b" points={d.puntos.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} fill="none"
        stroke={colorFigura?.color ?? (d.quita ? 'rgb(143 179 201 / .3)' : 'rgb(224 186 98 / .25)')} strokeOpacity={colorFigura?.opacidad} strokeWidth={2 * o.r * g.px} strokeLinecap="round" strokeLinejoin="round" />);
    }
    if (o.forma === 'pincel' && cursor) {
      formas.push(<circle key="aro" cx={X(cursor.x)} cy={Y(cursor.y)} r={o.r * g.px} fill="none" stroke={colorFigura?.color ?? (o.quita ? AZUL : ORO)} style={{ strokeWidth: 'calc(1.5px * var(--iz, 1))' }} />);
    }
    vista = <svg className="mt-svg mn-niebla" aria-hidden="true">{formas}</svg>;
  }

  /** Deja lo que se esté dibujando. false si no había nada (el clic derecho suelta entonces la herramienta). */
  const dejar = () => { if (!vivo.current) return false; setDibujo(null); return true; };

  return { bajar, mover, subir, cancelar, dejar, vista };
}

const ICONOS: Record<FormaPincel, ReactNode> = {
  rect: <rect x="4" y="6" width="16" height="12" />,
  poligono: <path d="M4 18l3-12 9 2 4 8-8 4z" />,
  circulo: <circle cx="12" cy="12" r="8" />,
  pincel: <path d="M4 20c3 0 4-2 4-4l9-11 2 2-11 9c-2 0-4 1-4 4z" />,
};
const NOMBRES: Record<FormaPincel, string> = { rect: 'Rectángulo', poligono: 'Polígono', circulo: 'Círculo', pincel: 'Pincel' };
const AYUDA: Record<FormaPincel, string> = {
  rect: 'Arrastra. Con Ctrl, pegado a la cuadrícula.',
  poligono: 'Un clic por esquina; doble clic, Intro o la primera esquina lo cierran. Retroceso quita la última.',
  circulo: 'Arrastra del centro al borde.',
  pincel: 'Arrastra. [ y ] cambian el tamaño.',
};

/** 1,5 → «1½». */
export function cuartos(n: number): string {
  const e = Math.floor(n), f = n - e;
  const fr = f === 0.25 ? '¼' : f === 0.5 ? '½' : f === 0.75 ? '¾' : '';
  return e === 0 && fr ? fr : `${e}${fr}`;
}

/** La paleta de la niebla, junto a su botón. */
export function PaletaNiebla({ escenaId, comoJugador, onComoJugador }: { escenaId: string; comoJugador: boolean; onComoJugador: () => void }) {
  const { hacerMesa } = useCofre();
  const o = useOpcionesNiebla();
  const todo = async (tapada: boolean) => {
    const que = tapada ? 'Tapar todo' : 'Destapar todo';
    if (!(await preguntar({ titulo: `¿${que} el mapa?`, texto: 'Se pierde la niebla pintada. Con Ctrl+Z se recupera.', confirmar: que }))) return;
    hacerMesa({ tipo: 'niebla-entera', escenaId, tapada });
  };
  return (
    <div className="mn-paleta" role="group" aria-label="Niebla">
      <div className="mn-t">Niebla</div>
      <div className="mn-fila" role="radiogroup" aria-label="Tapar o destapar">
        <button type="button" role="radio" aria-checked={!o.quita} className={`mn-o ${!o.quita ? 'on' : ''}`} onClick={() => cambiarNiebla({ quita: false })}>Tapar</button>
        <button type="button" role="radio" aria-checked={o.quita} className={`mn-o ${o.quita ? 'on' : ''}`} onClick={() => cambiarNiebla({ quita: true })}>Destapar</button>
      </div>
      <div className="mn-fila" role="radiogroup" aria-label="Forma">
        {(Object.keys(ICONOS) as FormaPincel[]).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={o.forma === f} aria-label={NOMBRES[f]} title={NOMBRES[f]}
            className={`mn-o ${o.forma === f ? 'on' : ''}`} onClick={() => cambiarNiebla({ forma: f })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[f]}</svg>
          </button>
        ))}
      </div>
      {o.forma === 'pincel' && (
        <label className="mn-rango">Pincel
          <input type="range" min={PINCEL_MIN} max={PINCEL_MAX} step={0.25} value={o.r} onChange={(e) => cambiarNiebla({ r: Number(e.target.value) })} />
          <span className="mn-num">{cuartos(o.r)}</span> {o.r === 1 ? 'casilla' : 'casillas'}
        </label>
      )}
      <p className="mn-ayuda">{AYUDA[o.forma]} Mayús: lo contrario.</p>
      <hr />
      <div className="mn-fila">
        <button type="button" className="mn-o" onClick={() => todo(true)}>Tapar todo</button>
        <button type="button" className="mn-o" onClick={() => todo(false)}>Destapar todo</button>
      </div>
      <div className="mn-fila">
        <button type="button" className={`mn-o ${comoJugador ? 'on' : ''}`} aria-pressed={comoJugador} onClick={onComoJugador}>Ver como jugador</button>
      </div>
    </div>
  );
}

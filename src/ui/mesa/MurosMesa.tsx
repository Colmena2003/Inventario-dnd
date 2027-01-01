// Muros, puertas y luces del Máster en el tablero (M-7, diseno/Vision.dc.html §1, §2 y §6; el dominio, domain/muros.ts
// y domain/vision.ts). La paleta va junto al botón de la columna del mapa (como la de la niebla); el dibujo, en la capa
// de fichas (CapaFichas.tsx le pasa el ratón cuando la herramienta está encendida). Cada muro, puerta o luz es una
// acción que llega a todos y se deshace con Ctrl+Z. Los medallones de las puertas los ven todos (PuertasMesa).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as PE, type ReactNode } from 'react';
import { encenderVision, type Escena } from '../../domain/escenas';
import { abierta, bloqueado, centroMuro, imantar, muroCerca, TIPOS_MURO, type Muro, type Punto, type TipoMuro } from '../../domain/muros';
import { nuevoId } from '../../domain/reglas';
import { AMBIENTES, conLuzHecha, LUCES_HECHAS, luzHecha, RADIO_LUZ_MAX, type Campo, type LuzEscena } from '../../domain/vision';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import type { Rejilla } from './Trazos';

/** Lo elegido en la paleta: un tipo de muro, una puerta, la goma o poner luces. */
export type ModoMuros =
  | { clase: 'muro'; tipo: TipoMuro }
  | { clase: 'puerta'; puerta: 'puerta' | 'llave' | 'secreta' }
  | { clase: 'goma' }
  | { clase: 'luz'; hecha: string; color: string };
let modo: ModoMuros = { clase: 'muro', tipo: 'normal' };
/** Lo último elegido en cada pestaña de la paleta: al volver a ella sigue igual. */
const ultimos: Record<ModoMuros['clase'], ModoMuros> = {
  muro: modo, puerta: { clase: 'puerta', puerta: 'puerta' }, goma: { clase: 'goma' }, luz: { clase: 'luz', hecha: 'antorcha', color: '#ffb45a' },
};
const oyentes = new Set<() => void>();
export function cambiarModoMuros(m: ModoMuros) {
  modo = m;
  ultimos[m.clase] = m;
  for (const f of oyentes) f();
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useModoMuros = () => useSyncExternalStore(suscribir, () => modo);

/** El color de cada tipo de muro mientras se dibuja (solo lo ve el Máster). */
const COLOR_TIPO: Record<TipoMuro, string> = { normal: '#e0ba62', terreno: '#8fd18a', invisible: '#e8e4da', etereo: '#c4a8e8', ventana: '#8fb3c9' };
const RAYAS_TIPO: Partial<Record<TipoMuro, string>> = { terreno: '6 4', invisible: '1 5', etereo: '5 6' };
const COLOR_PUERTA = '#e2a15a';

/** Colores de las luces: cálida (antorcha, hoguera), fría (luna, magia blanca) y mágica. */
export const COLORES_LUZ: { id: string; texto: string; color: string }[] = [
  { id: 'calida', texto: 'Cálida', color: '#ffb45a' },
  { id: 'fria', texto: 'Fría', color: '#9fc4ff' },
  { id: 'magica', texto: 'Mágica', color: '#c49bff' },
];
const COLOR_LUZ = COLORES_LUZ[0].color;
/** Cuánto hay que mover el ratón (en píxeles de pantalla) para que sea arrastrar y no un clic. */
const ARRASTRA_PX = 5;

function baseDe(m: ModoMuros): Omit<Muro, 'id' | 'p'> {
  if (m.clase === 'muro') return m.tipo === 'normal' ? {} : { tipo: m.tipo };
  if (m.clase === 'puerta') return m.puerta === 'secreta' ? { puerta: 'puerta', secreta: true } : { puerta: m.puerta };
  return {};
}

/** Dónde queda una luz: donde se suelta, o con Mayús imantada a los medios de casilla (su centro incluido). */
const sitioLuz = (p: Punto, iman: boolean): Punto => (iman ? imantar(p, true) : { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });

/** El dibujo de muros y luces sobre el mapa. `aCasilla` pasa un punto de la pantalla a casillas (con decimales). */
export function useDibujoMuros({ escena, g, aCasilla, activa, enMano, onEnMano }: {
  escena: Escena | undefined; g: Rejilla; aCasilla: (e: { clientX: number; clientY: number }) => Punto | null; activa: boolean;
  /** La luz que se arrastra y dónde va: la guarda la capa de fichas, que ya la alumbra ahí. */
  enMano: { id: string; p: Punto } | null; onEnMano: (l: { id: string; p: Punto } | null) => void;
}) {
  const { hacerMesa } = useCofre();
  const avisar = useAvisar();
  const m = useModoMuros();
  const escenaId = escena?.id;
  const muros = escena?.muros ?? [];
  const luces = escena?.luces ?? [];
  /** La cadena que se está dibujando (sus esquinas ya puestas) y dónde está el ratón. */
  const [cadena, setCadena] = useState<Punto[] | null>(null);
  const [cursor, setCursor] = useState<Punto | null>(null);
  /** La luz elegida (su panel) y la que está debajo del ratón. */
  const [luzId, setLuzId] = useState<string | null>(null);
  const [sobreLuz, setSobreLuz] = useState(false);
  /** El botón izquierdo pulsado sobre una luz (para moverla, desde donde se agarró) o trazando un muro. */
  const agarre = useRef<{ id: string; dx: number; dy: number; puntero: number; x: number; y: number; movida: boolean } | null>(null);
  const trazo = useRef<{ puntero: number; x: number; y: number; girado?: boolean } | null>(null);
  const vivo = useRef(cadena);
  vivo.current = cadena;
  const cambiarCadena = (c: Punto[] | null) => { vivo.current = c; setCadena(c); };
  const soltarTodo = useRef(() => {});
  soltarTodo.current = () => { agarre.current = null; trazo.current = null; cambiarCadena(null); if (enMano) onEnMano(null); };
  useEffect(() => { soltarTodo.current(); setCursor(null); setSobreLuz(false); if (!activa) setLuzId(null); }, [activa, escenaId]);
  useEffect(() => { soltarTodo.current(); setLuzId(null); }, [m.clase]);
  // Si la luz elegida ya no está (quitada, Ctrl+Z), se cierra su panel
  useEffect(() => { if (luzId && !luces.some((l) => l.id === luzId)) setLuzId(null); }, [luces, luzId]);

  // Esc acaba la cadena, deja la luz donde estaba o cierra su panel, antes de apagar la herramienta
  useEffect(() => {
    if (!activa) return;
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (vivo.current || agarre.current) { e.preventDefault(); e.stopImmediatePropagation(); soltarTodo.current(); return; }
      if (luzId) { e.preventDefault(); e.stopImmediatePropagation(); setLuzId(null); }
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [activa, luzId]);

  /** La luz más cercana a este punto de la pantalla, a menos de `px` píxeles: igual de fácil de agarrar a cualquier zoom. */
  const luzCerca = (e: { clientX: number; clientY: number }, px = 18): LuzEscena | undefined => {
    const c = aCasilla(e), alLado = aCasilla({ clientX: e.clientX + px, clientY: e.clientY });
    if (!c || !alLado) return undefined;
    let mejor: LuzEscena | undefined, d = Math.abs(alLado.x - c.x);
    for (const l of luces) {
      const x = Math.hypot(l.x - c.x, l.y - c.y);
      if (x <= d) { d = x; mejor = l; }
    }
    return mejor;
  };
  // Con los muros, solo justo encima de la luz: una esquina puede ir al lado
  const agarrable = (e: { clientX: number; clientY: number }) => (m.clase === 'goma' || vivo.current ? undefined : luzCerca(e, m.clase === 'luz' ? 18 : 9));

  /** Pone el trozo de muro hasta `p`. Devuelve si se puede seguir desde ahí. */
  const ponerTramo = (p: Punto): boolean => {
    const d = vivo.current;
    if (!d || !escenaId) return false;
    const u = d[d.length - 1];
    if (u.x === p.x && u.y === p.y) return false;
    const muro: Muro = { id: nuevoId('muro'), p: [u.x, u.y, p.x, p.y], ...baseDe(m) };
    const error = hacerMesa({ tipo: 'poner-muros', escenaId, muros: [muro] });
    if (error) avisar(error, true);
    // Una puerta es un solo trozo; los muros siguen en cadena
    if (error || m.clase === 'puerta') return false;
    cambiarCadena([...d, p].slice(-200));
    return true;
  };

  const bajar = (e: PE<HTMLDivElement>) => {
    const c = aCasilla(e);
    if (!c || !escenaId) return;
    e.stopPropagation();
    // El clic derecho llega por `derecho` (contextmenu): con el izquierdo pulsado no hay otro pointerdown
    if (e.button !== 0) return;
    const l = agarrable(e);
    if (l) {
      e.currentTarget.setPointerCapture(e.pointerId);
      agarre.current = { id: l.id, dx: l.x - c.x, dy: l.y - c.y, puntero: e.pointerId, x: e.clientX, y: e.clientY, movida: false };
      return;
    }
    // Con los ajustes de una luz abiertos, un clic fuera solo los cierra
    if (luzId) { setLuzId(null); return; }
    if (m.clase === 'goma') {
      const q = luzCerca(e);
      if (q) { hacerMesa({ tipo: 'quitar-luces', escenaId, luzIds: [q.id] }); return; }
      const w = muroCerca(muros, c, 0.35);
      if (w) hacerMesa({ tipo: 'quitar-muros', escenaId, muroIds: [w.id] });
      return;
    }
    if (m.clase === 'luz') {
      const p = sitioLuz(c, e.shiftKey);
      const base: LuzEscena = { id: nuevoId('luz'), x: p.x, y: p.y, brillante: 20, tenue: 40, color: m.color };
      const hecha = LUCES_HECHAS.find((h) => h.id === m.hecha);
      const error = hacerMesa({ tipo: 'poner-luces', escenaId, luces: [hecha ? conLuzHecha(base, hecha.luz) : base] });
      if (error) avisar(error, true);
      return;
    }
    const p = imantar(c, e.shiftKey);
    const d = vivo.current;
    // Una puerta sobre un muro ya puesto (sin cadena empezada): lo vuelve puerta, o vuelve a muro si ya lo era igual
    if (!d && m.clase === 'puerta') {
      const w = muroCerca(muros, c, 0.25);
      if (w) {
        const base = baseDe(m);
        const igual = w.puerta === base.puerta && !!w.secreta === !!base.secreta;
        const { puerta: _p, secreta: _s, ...resto } = w;
        hacerMesa({ tipo: 'poner-muros', escenaId, muros: [igual ? resto : { ...resto, ...base }] });
        return;
      }
    }
    // Se puede dibujar a clics (uno por esquina) o arrastrando (al soltar, acaba)
    if (d) {
      // Doble clic, o clic en la misma esquina: acaba
      if (e.detail >= 2 || !ponerTramo(p)) { cambiarCadena(null); return; }
    } else cambiarCadena([p]);
    setCursor(p);
    e.currentTarget.setPointerCapture(e.pointerId);
    trazo.current = { puntero: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const mover = (e: PE<HTMLDivElement>) => {
    const c = aCasilla(e);
    if (!c) return;
    const a = agarre.current;
    if (a) {
      if (e.pointerId !== a.puntero) return;
      if (!a.movida && Math.hypot(e.clientX - a.x, e.clientY - a.y) < ARRASTRA_PX) return;
      a.movida = true;
      onEnMano({ id: a.id, p: sitioLuz({ x: c.x + a.dx, y: c.y + a.dy }, e.shiftKey) });
      return;
    }
    setSobreLuz(!!agarrable(e));
    setCursor(m.clase === 'luz' || m.clase === 'goma' ? c : imantar(c, e.shiftKey));
  };
  const subir = (e: PE<HTMLDivElement>) => {
    const a = agarre.current;
    if (a) {
      if (e.pointerId !== a.puntero || !escenaId) return;
      agarre.current = null;
      const l = luces.find((x) => x.id === a.id);
      // Sin moverla es un clic: abre sus ajustes (o los cierra)
      if (!a.movida) { setLuzId((id) => (id === a.id ? null : a.id)); return; }
      const p = enMano?.p;
      if (l && p && (l.x !== p.x || l.y !== p.y)) hacerMesa({ tipo: 'poner-luces', escenaId, luces: [{ ...l, x: p.x, y: p.y }] });
      onEnMano(null);
      return;
    }
    const t = trazo.current;
    if (!t || e.pointerId !== t.puntero) return;
    trazo.current = null;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < ARRASTRA_PX) return;
    const c = aCasilla(e);
    const u = vivo.current?.[vivo.current.length - 1];
    // Un arrastre tan corto que no sale de la esquina es un clic con el pulso movido: se sigue a clics
    if (c && u && !t.girado) {
      const p = imantar(c, e.shiftKey);
      if (p.x === u.x && p.y === u.y) return;
    }
    if (c) ponerTramo(imantar(c, e.shiftKey));
    cambiarCadena(null);
  };
  /**
   * El clic derecho. Trazando un muro (a clics o arrastrando) deja ahí una esquina y sigue, para cambiar de dirección;
   * en la misma esquina, acaba. Sobre una luz, sus ajustes. false: no había nada que hacer (se suelta la herramienta).
   */
  const derecho = (e: { clientX: number; clientY: number; shiftKey: boolean }): boolean => {
    if (agarre.current) return true;
    if (vivo.current) {
      const c = aCasilla(e);
      if (trazo.current) trazo.current.girado = true;
      if (!c || (!ponerTramo(imantar(c, e.shiftKey)) && !trazo.current)) cambiarCadena(null);
      else if (m.clase === 'puerta') { trazo.current = null; cambiarCadena(null); }
      return true;
    }
    if (luzId) { setLuzId(null); return true; }
    const l = luzCerca(e);
    if (l) setLuzId(l.id);
    return !!l;
  };
  const cancelar = () => { if (agarre.current || trazo.current) soltarTodo.current(); };

  const luz = luzId ? luces.find((l) => l.id === luzId) : undefined;
  const cambiarLuz = useCallback((l: LuzEscena) => {
    if (escenaId) hacerMesa({ tipo: 'poner-luces', escenaId, luces: [l] });
  }, [escenaId, hacerMesa]);
  const quitarLuz = useCallback((id: string) => {
    if (escenaId) hacerMesa({ tipo: 'quitar-luces', escenaId, luzIds: [id] });
    setLuzId(null);
  }, [escenaId, hacerMesa]);

  let vista: ReactNode = null;
  if (activa) {
    const X = (x: number) => g.ox + x * g.px, Y = (y: number) => g.oy + y * g.px;
    const ancho = 'calc(3px * var(--iz, 1))';
    const formas: ReactNode[] = [];
    for (const w of muros) {
      const color = w.puerta ? (w.secreta ? '#b08ad8' : COLOR_PUERTA) : COLOR_TIPO[w.tipo ?? 'normal'];
      const rayas = w.puerta ? undefined : RAYAS_TIPO[w.tipo ?? 'normal'];
      formas.push(<line key={w.id} x1={X(w.p[0])} y1={Y(w.p[1])} x2={X(w.p[2])} y2={Y(w.p[3])} stroke={color} strokeLinecap="round"
        style={{ strokeWidth: w.puerta ? 'calc(5px * var(--iz, 1))' : ancho, ...(rayas ? { strokeDasharray: rayas.split(' ').map((n) => `calc(${n}px * var(--iz, 1))`).join(' ') } : {}) }} />);
      formas.push(<circle key={`${w.id}a`} className="mm-esquina" cx={X(w.p[0])} cy={Y(w.p[1])} />, <circle key={`${w.id}b`} className="mm-esquina" cx={X(w.p[2])} cy={Y(w.p[3])} />);
    }
    if (cadena && cursor) {
      const u = cadena[cadena.length - 1];
      const color = m.clase === 'puerta' ? COLOR_PUERTA : m.clase === 'muro' ? COLOR_TIPO[m.tipo] : '#e0ba62';
      formas.push(<polyline key="cadena" points={cadena.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} fill="none" stroke={color} style={{ strokeWidth: ancho }} />);
      formas.push(<line key="sigue" x1={X(u.x)} y1={Y(u.y)} x2={X(cursor.x)} y2={Y(cursor.y)} stroke={color} style={{ strokeWidth: ancho, strokeDasharray: 'calc(6px * var(--iz, 1)) calc(5px * var(--iz, 1))' }} />);
    }
    if (!cadena && cursor && (m.clase === 'muro' || m.clase === 'puerta')) formas.push(<circle key="cursor" className="mm-cursor" cx={X(cursor.x)} cy={Y(cursor.y)} />);
    for (const l of luces) {
      const p = enMano?.id === l.id ? enMano.p : l;
      const color = l.color ?? COLOR_LUZ;
      formas.push(
        <g key={l.id} className={`mm-luz ${l.apagada ? 'apagada' : ''} ${luzId === l.id || enMano?.id === l.id ? 'on' : ''}`}>
          <circle cx={X(p.x)} cy={Y(p.y)} r={(l.tenue / 5) * g.px} fill="none" stroke={color} className="mm-luz-tenue" />
          {l.brillante > 0 && <circle cx={X(p.x)} cy={Y(p.y)} r={(l.brillante / 5) * g.px} fill="none" stroke={color} className="mm-luz-brillante" />}
          <circle cx={X(p.x)} cy={Y(p.y)} className="mm-luz-foco" style={{ fill: color }} />
          {l.apagada && <line x1={X(p.x) - 8} y1={Y(p.y) - 8} x2={X(p.x) + 8} y2={Y(p.y) + 8} className="mm-luz-tachada" />}
        </g>,
      );
    }
    vista = <svg className="mt-svg mm-muros" aria-hidden="true">{formas}</svg>;
  }

  return { bajar, mover, subir, derecho, cancelar, cursor: enMano ? 'lleva' : sobreLuz ? 'agarra' : '', vista, luz, cambiarLuz, quitarLuz, cerrarLuz: () => setLuzId(null) };
}

const ICONO_PUERTA = <path d="M7 21V4h10v17M7 21h10M14 12.5v.01" />;
const ICONO_LLAVE = <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" />;
const ICONO_SECRETA = <path d="M7 21V4h10v17M7 21h10M10 8h4M10 11h4M10 14h4" />;
const ICONO_GOMA = <path d="M4 18h9M8 18l-4-4 9-9 6 6-7 7" />;
const ICONO_LUZ = <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>;

const ICONO_MURO = <path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6" />;
const Dibujo = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;

const PESTANAS: { clase: ModoMuros['clase']; texto: string; icono: ReactNode }[] = [
  { clase: 'muro', texto: 'Muros', icono: ICONO_MURO },
  { clase: 'puerta', texto: 'Puertas', icono: ICONO_PUERTA },
  { clase: 'luz', texto: 'Luces', icono: ICONO_LUZ },
  { clase: 'goma', texto: 'Goma', icono: ICONO_GOMA },
];
const PUERTAS: { id: 'puerta' | 'llave' | 'secreta'; texto: string; ayuda: string; icono: ReactNode }[] = [
  { id: 'puerta', texto: 'Normal', ayuda: 'los jugadores la abren y la cierran', icono: ICONO_PUERTA },
  { id: 'llave', texto: 'Con llave', ayuda: 'solo la abres tú', icono: ICONO_LLAVE },
  { id: 'secreta', texto: 'Secreta', ayuda: 'para los jugadores es un muro', icono: ICONO_SECRETA },
];
/** Qué hace el ratón en cada pestaña: tecla o botón, y para qué. */
const RATON: Record<ModoMuros['clase'], [string, string][]> = {
  muro: [['Clic o arrastrar', 'traza el muro'], ['Clic derecho', 'deja una esquina y sigue'], ['Doble clic o Esc', 'acaba'], ['Mayús', 'medias casillas']],
  puerta: [['Clic en un muro', 'lo vuelve puerta, o al revés'], ['Arrastrar', 'puerta nueva']],
  goma: [['Clic', 'quita un muro, una puerta o una luz']],
  luz: [['Clic', 'pone una luz'], ['Arrastrarla', 'la mueve (Mayús: al centro o al borde)'], ['Clic en ella', 'sus ajustes']],
};

/** Los tres colores de siempre y otro cualquiera. */
function ElegirColorLuz({ valor, onElegir, onProbar }: { valor: string; onElegir: (c: string) => void; onProbar?: (c: string) => void }) {
  const deSiempre = COLORES_LUZ.some((c) => c.color === valor);
  return (
    <div className="mn-fila" role="radiogroup" aria-label="Color">
      {COLORES_LUZ.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={c.color === valor} aria-label={c.texto} title={c.texto}
          className={`mn-o mm-tono ${c.color === valor ? 'on' : ''}`} onClick={() => onElegir(c.color)}><i style={{ background: c.color }} /></button>
      ))}
      <label className={`mn-o mm-color mm-tono ${deSiempre ? '' : 'on'}`} title="Otro color">
        {deSiempre ? 'Otro' : <i style={{ background: valor }} />}
        <input type="color" aria-label="Otro color" value={valor} onChange={(e) => (onProbar ?? onElegir)(e.target.value)} onBlur={(e) => { if (e.target.value !== valor || onProbar) onElegir(e.target.value); }} />
      </label>
    </div>
  );
}

/** Las luces hechas, como cartas: su nombre y sus radios (brillante / tenue). */
function ElegirLuzHecha({ elegida, onElegir }: { elegida: string | undefined; onElegir: (id: string) => void }) {
  return (
    <div className="mm-rejilla mm-luces" role="radiogroup" aria-label="Qué luz">
      {LUCES_HECHAS.map((h) => (
        <button key={h.id} type="button" role="radio" aria-checked={elegida === h.id} className={`mn-o ${elegida === h.id ? 'on' : ''}`}
          title={`${h.texto}: brillante hasta ${h.luz.brillante} pies y tenue hasta ${h.luz.tenue}${h.luz.angulo ? ', en cono' : ''}`} onClick={() => onElegir(h.id)}>
          <span>{h.texto}</span><small>{h.luz.brillante} / {h.luz.tenue}</small>
        </button>
      ))}
    </div>
  );
}

/** La paleta de muros y luces, junto a su botón: una pestaña por cosa, y dentro solo lo suyo. */
export function PaletaMuros({ escena }: { escena: Escena }) {
  const { hacerMesa } = useCofre();
  const avisar = useAvisar();
  const m = useModoMuros();
  const quitarTodos = () => {
    const n = escena.muros?.length ?? 0;
    if (!n) return;
    const error = hacerMesa({ tipo: 'quitar-muros', escenaId: escena.id, muroIds: [], todos: true });
    avisar(error ?? `Quitados los ${n} muros y puertas: Ctrl + Z los recupera`, !!error);
  };
  return (
    <div className="mn-paleta mm-paleta" role="group" aria-label="Muros y luces">
      <div className="mm-pestanas" role="radiogroup" aria-label="Qué poner">
        {PESTANAS.map((p) => (
          <button key={p.clase} type="button" role="radio" aria-checked={m.clase === p.clase} className={`mn-o ${m.clase === p.clase ? 'on' : ''}`}
            onClick={() => cambiarModoMuros(ultimos[p.clase])}><Dibujo>{p.icono}</Dibujo>{p.texto}</button>
        ))}
      </div>
      {m.clase === 'muro' && (
        <div className="mm-lista" role="radiogroup" aria-label="Tipo de muro">
          {TIPOS_MURO.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={m.tipo === t.id} aria-label={`${t.texto}: ${t.ayuda}`} className={`mn-o ${m.tipo === t.id ? 'on' : ''}`}
              onClick={() => cambiarModoMuros({ clase: 'muro', tipo: t.id })}>
              <svg className="mm-muestra" viewBox="0 0 30 8" aria-hidden="true"><line x1="2" y1="4" x2="28" y2="4" stroke={COLOR_TIPO[t.id]} strokeDasharray={RAYAS_TIPO[t.id]} /></svg>
              <span>{t.texto}<small>{t.ayuda}</small></span>
            </button>
          ))}
        </div>
      )}
      {m.clase === 'puerta' && (
        <div className="mm-lista" role="radiogroup" aria-label="Tipo de puerta">
          {PUERTAS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={m.puerta === p.id} aria-label={`Puerta ${p.texto.toLowerCase()}: ${p.ayuda}`} className={`mn-o ${m.puerta === p.id ? 'on' : ''}`}
              onClick={() => cambiarModoMuros({ clase: 'puerta', puerta: p.id })}><Dibujo>{p.icono}</Dibujo><span>{p.texto}<small>{p.ayuda}</small></span></button>
          ))}
        </div>
      )}
      {m.clase === 'luz' && (
        <>
          <ElegirLuzHecha elegida={m.hecha} onElegir={(hecha) => cambiarModoMuros({ ...m, hecha })} />
          <ElegirColorLuz valor={m.color} onElegir={(color) => cambiarModoMuros({ ...m, color })} />
        </>
      )}
      <dl className="mm-raton">{RATON[m.clase].map(([que, hace]) => <div key={que}><dt>{que}</dt><dd>{hace}</dd></div>)}</dl>
      {(m.clase === 'goma' || m.clase === 'muro') && !!escena.muros?.length && (
        <button type="button" className="mn-o" onClick={quitarTodos}>Quitar todos los muros</button>
      )}
      {!escena.vision && (
        // D-1: se enciende ya con la luz elegida, en un clic: nada de explorar el mapa a pleno día mientras se baja la luz
        <div className="mm-lista mm-encender" role="group" aria-label="Encender «Visión y luz» con esta luz">
          <p className="mm-encender-txt">Encender «Visión y luz» con…<small>Ahora los muros paran el paso, pero no tapan la vista ni se ven las luces</small></p>
          {AMBIENTES.map((a) => (
            <button key={a.id} type="button" className="mn-o" title={a.ayuda}
              onClick={() => hacerMesa({ tipo: 'editar-escena', escenaId: escena.id, cambios: encenderVision(a.id) })}>
              <span>{a.texto}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** El panel de una luz del Máster: sus radios, su color, alrededor o en cono, apagarla o quitarla. */
export function PanelLuz({ luz, onCambiar, onQuitar, onCerrar, pos }: {
  luz: LuzEscena; onCambiar: (l: LuzEscena) => void; onQuitar: (id: string) => void; onCerrar: () => void; pos: { left: number; top: number };
}) {
  // Los deslizadores se ven al momento y se guardan al soltarlos (una acción, no una por píxel)
  const [borrador, setBorrador] = useState<LuzEscena>(luz);
  useEffect(() => { setBorrador(luz); }, [luz]);
  const vivo = useRef(borrador);
  vivo.current = borrador;
  const guardar = (l: LuzEscena = vivo.current) => { if (JSON.stringify(l) !== JSON.stringify(luz)) onCambiar(l); };
  const poner = (c: Partial<LuzEscena>) => { const l = { ...vivo.current, ...c }; vivo.current = l; setBorrador(l); return l; };
  const deslizador = (texto: string, valor: number, min: number, max: number, cambiar: (v: number) => void, unidad: ReactNode) => (
    <label className="mn-rango mm-rango">{texto}
      <input type="range" min={min} max={max} step={5} value={valor} onChange={(e) => cambiar(Number(e.target.value))}
        onPointerUp={() => guardar()} onKeyUp={() => guardar()} onBlur={() => guardar()} />
      <span className="mn-num">{valor}</span>{unidad}
    </label>
  );
  const maximo = Math.min(RADIO_LUZ_MAX, 240);
  return (
    <div className="mm-panel-luz" role="dialog" aria-label="Luz" style={{ left: pos.left, top: pos.top }}
      onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <div className="mm-panel-cab"><span className="mn-t">Luz</span><button type="button" className="mm-cerrar" aria-label="Cerrar" onClick={onCerrar}>×</button></div>
      <ElegirLuzHecha elegida={luzHecha(borrador)?.id} onElegir={(id) => {
        const l = conLuzHecha(vivo.current, LUCES_HECHAS.find((h) => h.id === id)!.luz);
        vivo.current = l; setBorrador(l); guardar(l);
      }} />
      {deslizador('Brillante', borrador.brillante, 0, maximo, (v) => poner({ brillante: v, tenue: Math.max(v, vivo.current.tenue) }), ' pies')}
      {deslizador('Tenue hasta', borrador.tenue, 5, maximo, (v) => poner({ tenue: Math.max(v, vivo.current.brillante) }), ' pies')}
      <ElegirColorLuz valor={borrador.color ?? COLOR_LUZ} onElegir={(color) => guardar(poner({ color }))} onProbar={(color) => poner({ color })} />
      <div className="mn-fila" role="radiogroup" aria-label="Forma">
        <button type="button" role="radio" aria-checked={!borrador.angulo} className={`mn-o ${!borrador.angulo ? 'on' : ''}`}
          onClick={() => { const { angulo: _a, giro: _g, ...resto } = vivo.current; vivo.current = resto; setBorrador(resto); guardar(resto); }}>Alrededor</button>
        <button type="button" role="radio" aria-checked={!!borrador.angulo} className={`mn-o ${borrador.angulo ? 'on' : ''}`}
          onClick={() => guardar(poner({ angulo: vivo.current.angulo ?? 60, giro: vivo.current.giro ?? 0 }))}>En cono</button>
      </div>
      {!!borrador.angulo && (
        <>
          {deslizador('Abertura', borrador.angulo, 10, 180, (v) => poner({ angulo: v }), '°')}
          {deslizador('Hacia', borrador.giro ?? 0, 0, 355, (v) => poner({ giro: v }), '°')}
        </>
      )}
      <div className="mn-fila">
        <button type="button" className="mn-o" onClick={() => {
          const { apagada: _x, ...resto } = vivo.current;
          guardar(vivo.current.apagada ? resto : { ...vivo.current, apagada: true });
        }}>{borrador.apagada ? 'Encender' : 'Apagar'}</button>
        <button type="button" className="mn-o" onClick={() => onQuitar(luz.id)}>Quitar</button>
      </div>
    </div>
  );
}

/**
 * Los medallones de las puertas, para todos (§2): un clic abre o cierra. Los jugadores no ven las secretas ni, con la
 * visión encendida, las que no ven sus fichas; la que tiene llave les dice que está cerrada. El Máster, con clic
 * derecho, pone o quita la llave.
 */
export function PuertasMesa({ escena, g, esDm, campo }: { escena: Escena | undefined; g: Rejilla; esDm: boolean; campo: Campo | null }) {
  const { hacerMesa } = useCofre();
  const avisar = useAvisar();
  const muros = escena?.muros ?? [];
  const puertas = muros.filter((w) => w.puerta && (esDm || !w.secreta));
  if (!escena || !puertas.length) return null;
  const X = (x: number) => g.ox + x * g.px, Y = (y: number) => g.oy + y * g.px;
  // Con la visión encendida, un jugador ve la puerta si alguno de sus ojos llega a ella sin otro muro en medio
  const vista = (w: Muro) => {
    if (esDm || !campo) return true;
    const c = centroMuro(w);
    const otros = muros.filter((x) => x.id !== w.id);
    return campo.ojos.some((o) => !bloqueado(o.o, c, otros, 'vista', escena.abiertas));
  };
  return (
    <>
      {puertas.filter(vista).map((w) => {
        const c = centroMuro(w);
        const ab = abierta(w, escena.abiertas);
        // La de llave también dice si está abierta: el Máster la abre con un clic y antes no se notaba
        const clase = w.secreta ? 'secreta' : w.puerta === 'llave' ? (ab ? 'llave abierta' : 'llave') : ab ? 'abierta' : 'cerrada';
        const titulo = w.secreta ? `Puerta secreta (${ab ? 'abierta' : 'cerrada'})` : w.puerta === 'llave' ? `Puerta con llave (${ab ? 'abierta' : 'cerrada'})` : ab ? 'Cerrar la puerta' : 'Abrir la puerta';
        return (
          <button key={w.id} type="button" className={`mm-puerta ${clase}`} style={{ left: X(c.x), top: Y(c.y) }} title={titulo} aria-label={titulo}
            data-puerta={w.id} onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (!esDm && w.puerta === 'llave') { avisar(ab ? 'Tiene llave: solo el Máster la cierra' : 'Está cerrada con llave'); return; }
              const error = hacerMesa({ tipo: 'puerta', escenaId: escena.id, muroId: w.id, abierta: !ab });
              if (error) avisar(error, true);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!esDm) return;
              // Clic derecho del Máster: pone o quita la llave (la secreta sigue secreta)
              hacerMesa({ tipo: 'poner-muros', escenaId: escena.id, muros: [{ ...w, puerta: w.puerta === 'llave' ? 'puerta' : 'llave' }] });
            }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{w.secreta ? ICONO_SECRETA : w.puerta === 'llave' && !ab ? ICONO_LLAVE : ab ? <path d="M7 21V4l7 2v17zM14 6h3v15h-3" /> : ICONO_PUERTA}</svg>
          </button>
        );
      })}
    </>
  );
}

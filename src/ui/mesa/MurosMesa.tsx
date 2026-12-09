// Muros, puertas y luces del Máster en el tablero (M-7, diseno/Vision.dc.html §1, §2 y §6; el dominio, domain/muros.ts
// y domain/vision.ts). La paleta va junto al botón de la columna del mapa (como la de la niebla); el dibujo, en la capa
// de fichas (CapaFichas.tsx le pasa el ratón cuando la herramienta está encendida). Cada muro, puerta o luz es una
// acción que llega a todos y se deshace con Ctrl+Z. Los medallones de las puertas los ven todos (PuertasMesa).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as PE, type ReactNode } from 'react';
import type { Escena } from '../../domain/escenas';
import { abierta, bloqueado, centroMuro, imantar, muroCerca, TIPOS_MURO, type Muro, type Punto, type TipoMuro } from '../../domain/muros';
import { nuevoId } from '../../domain/reglas';
import { RADIO_LUZ_MAX, type Campo, type LuzEscena } from '../../domain/vision';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import type { Rejilla } from './Trazos';

/** Lo elegido en la paleta: un tipo de muro, una puerta, la goma o poner luces. */
export type ModoMuros =
  | { clase: 'muro'; tipo: TipoMuro }
  | { clase: 'puerta'; puerta: 'puerta' | 'llave' | 'secreta' }
  | { clase: 'goma' }
  | { clase: 'luz' };
let modo: ModoMuros = { clase: 'muro', tipo: 'normal' };
const oyentes = new Set<() => void>();
export function cambiarModoMuros(m: ModoMuros) {
  modo = m;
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
const LUZ_NUEVA = { brillante: 20, tenue: 40, color: '#ffb45a' };

function baseDe(m: ModoMuros): Omit<Muro, 'id' | 'p'> {
  if (m.clase === 'muro') return m.tipo === 'normal' ? {} : { tipo: m.tipo };
  if (m.clase === 'puerta') return m.puerta === 'secreta' ? { puerta: 'puerta', secreta: true } : { puerta: m.puerta };
  return {};
}

/** El dibujo de muros y luces sobre el mapa. `aCasilla` pasa un punto de la pantalla a casillas (con decimales). */
export function useDibujoMuros({ escena, g, aCasilla, activa }: {
  escena: Escena | undefined; g: Rejilla; aCasilla: (e: { clientX: number; clientY: number }) => Punto | null; activa: boolean;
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
  /** La luz elegida (su panel) y la que se arrastra. */
  const [luzId, setLuzId] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState<{ id: string; p: Punto; puntero: number; movida: boolean } | null>(null);
  const vivo = useRef(cadena);
  vivo.current = cadena;
  useEffect(() => { setCadena(null); setCursor(null); setArrastrando(null); if (!activa) setLuzId(null); }, [activa, escenaId]);
  useEffect(() => { setCadena(null); }, [m]);
  // Si la luz elegida ya no está (quitada, Ctrl+Z), se cierra su panel
  useEffect(() => { if (luzId && !luces.some((l) => l.id === luzId)) setLuzId(null); }, [luces, luzId]);

  // Esc acaba la cadena (o cierra el panel de la luz) antes de apagar la herramienta
  useEffect(() => {
    if (!activa) return;
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (vivo.current) { e.preventDefault(); e.stopImmediatePropagation(); setCadena(null); return; }
      if (luzId) { e.preventDefault(); e.stopImmediatePropagation(); setLuzId(null); }
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [activa, luzId]);

  const luzCerca = (p: Punto) => luces.find((l) => Math.hypot(l.x - p.x, l.y - p.y) <= 0.5);

  const bajar = (e: PE<HTMLDivElement>) => {
    const c = aCasilla(e);
    if (!c || !escenaId) return;
    e.stopPropagation();
    // Clic derecho: acaba la cadena; sobre una luz, abre su panel
    if (e.button === 2) {
      if (vivo.current) { setCadena(null); return; }
      const l = luzCerca(c);
      if (l) setLuzId(l.id);
      return;
    }
    if (e.button !== 0) return;
    if (m.clase === 'goma') {
      const l = luzCerca(c);
      if (l) { hacerMesa({ tipo: 'quitar-luces', escenaId, luzIds: [l.id] }); return; }
      const w = muroCerca(muros, c, 0.35);
      if (w) hacerMesa({ tipo: 'quitar-muros', escenaId, muroIds: [w.id] });
      return;
    }
    if (m.clase === 'luz') {
      const l = luzCerca(c);
      if (l) {
        setLuzId(l.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        setArrastrando({ id: l.id, p: { x: l.x, y: l.y }, puntero: e.pointerId, movida: false });
        return;
      }
      const p = imantar(c, true);
      const nueva: LuzEscena = { id: nuevoId('luz'), x: p.x, y: p.y, ...LUZ_NUEVA };
      if (!hacerMesa({ tipo: 'poner-luces', escenaId, luces: [nueva] })) setLuzId(nueva.id);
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
    if (!d) { setCadena([p]); setCursor(p); return; }
    const u = d[d.length - 1];
    // Doble clic, o clic en la misma esquina: acaba
    if (e.detail >= 2 || (u.x === p.x && u.y === p.y)) { setCadena(null); return; }
    const muro: Muro = { id: nuevoId('muro'), p: [u.x, u.y, p.x, p.y], ...baseDe(m) };
    const error = hacerMesa({ tipo: 'poner-muros', escenaId, muros: [muro] });
    if (error) { avisar(error, true); setCadena(null); return; }
    // Una puerta es un solo trozo; los muros siguen en cadena
    setCadena(m.clase === 'puerta' ? null : [...d, p].slice(-200));
  };
  const mover = (e: PE<HTMLDivElement>) => {
    const c = aCasilla(e);
    if (!c) return;
    const a = arrastrando;
    if (a && e.pointerId === a.puntero) {
      const p = imantar(c, !e.shiftKey);
      if (p.x !== a.p.x || p.y !== a.p.y) setArrastrando({ ...a, p, movida: true });
      return;
    }
    setCursor(m.clase === 'luz' || m.clase === 'goma' ? c : imantar(c, e.shiftKey));
  };
  const subir = (e: PE<HTMLDivElement>) => {
    const a = arrastrando;
    if (!a || e.pointerId !== a.puntero || !escenaId) return;
    setArrastrando(null);
    const l = luces.find((x) => x.id === a.id);
    if (l && a.movida && (l.x !== a.p.x || l.y !== a.p.y)) hacerMesa({ tipo: 'poner-luces', escenaId, luces: [{ ...l, x: a.p.x, y: a.p.y }] });
  };
  const cancelar = () => setArrastrando(null);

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
      const p = arrastrando?.id === l.id ? arrastrando.p : l;
      const color = l.color ?? LUZ_NUEVA.color;
      formas.push(
        <g key={l.id} className={`mm-luz ${l.apagada ? 'apagada' : ''} ${luzId === l.id ? 'on' : ''}`}>
          <circle cx={X(p.x)} cy={Y(p.y)} r={(l.tenue / 5) * g.px} fill="none" stroke={color} className="mm-luz-tenue" />
          {l.brillante > 0 && <circle cx={X(p.x)} cy={Y(p.y)} r={(l.brillante / 5) * g.px} fill="none" stroke={color} className="mm-luz-brillante" />}
          <circle cx={X(p.x)} cy={Y(p.y)} className="mm-luz-foco" style={{ fill: color }} />
          {l.apagada && <line x1={X(p.x) - 8} y1={Y(p.y) - 8} x2={X(p.x) + 8} y2={Y(p.y) + 8} className="mm-luz-tachada" />}
        </g>,
      );
    }
    vista = <svg className="mt-svg mm-muros" aria-hidden="true">{formas}</svg>;
  }

  return { bajar, mover, subir, cancelar, vista, luz, cambiarLuz, quitarLuz, cerrarLuz: () => setLuzId(null) };
}

const ICONO_PUERTA = <path d="M7 21V4h10v17M7 21h10M14 12.5v.01" />;
const ICONO_LLAVE = <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" />;
const ICONO_SECRETA = <path d="M7 21V4h10v17M7 21h10M10 8h4M10 11h4M10 14h4" />;
const ICONO_GOMA = <path d="M4 18h9M8 18l-4-4 9-9 6 6-7 7" />;
const ICONO_LUZ = <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>;

const AYUDA: Record<ModoMuros['clase'], string> = {
  muro: 'Un clic por esquina; doble clic, clic derecho o Esc acaban. Se imanta a las esquinas de las casillas (Mayús: también a los medios).',
  puerta: 'Pinta el trozo de la puerta, o haz clic en un muro ya puesto para volverlo puerta (otra vez: vuelve a muro).',
  goma: 'Clic sobre un muro, una puerta o una luz para quitarlo.',
  luz: 'Clic en el mapa pone una luz; arrástrala para moverla; clic derecho (o clic) abre sus ajustes.',
};

/** La paleta de muros y luces, junto a su botón. */
export function PaletaMuros({ escena }: { escena: Escena }) {
  const { hacerMesa } = useCofre();
  const m = useModoMuros();
  const quitarTodos = () => {
    const n = escena.muros?.length ?? 0;
    if (!n || !window.confirm(`¿Quitar los ${n} muros y puertas de esta escena? (Ctrl+Z los recupera)`)) return;
    hacerMesa({ tipo: 'quitar-muros', escenaId: escena.id, muroIds: [], todos: true });
  };
  const es = (x: ModoMuros) => m.clase === x.clase && (x.clase === 'muro' ? m.clase === 'muro' && m.tipo === x.tipo : x.clase === 'puerta' ? m.clase === 'puerta' && m.puerta === x.puerta : true);
  const boton = (x: ModoMuros, contenido: ReactNode, titulo: string) => (
    <button type="button" role="radio" aria-checked={es(x)} title={titulo} aria-label={titulo} className={`mn-o ${es(x) ? 'on' : ''}`} onClick={() => cambiarModoMuros(x)}>{contenido}</button>
  );
  return (
    <div className="mn-paleta mm-paleta" role="group" aria-label="Muros y luces">
      <div className="mn-t">Muros</div>
      <div className="mm-rejilla" role="radiogroup" aria-label="Tipo de muro">
        {TIPOS_MURO.map((t) => <span key={t.id} className="mm-celda">{boton({ clase: 'muro', tipo: t.id }, t.texto, `${t.texto}: ${t.ayuda}`)}</span>)}
      </div>
      <div className="mn-t">Puertas</div>
      <div className="mn-fila" role="radiogroup" aria-label="Puertas">
        {boton({ clase: 'puerta', puerta: 'puerta' }, <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO_PUERTA}</svg>, 'Puerta: los jugadores la abren y la cierran')}
        {boton({ clase: 'puerta', puerta: 'llave' }, <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO_LLAVE}</svg>, 'Puerta con llave: solo la abres tú')}
        {boton({ clase: 'puerta', puerta: 'secreta' }, <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO_SECRETA}</svg>, 'Puerta secreta: para los jugadores es un muro')}
      </div>
      <hr />
      <div className="mn-fila">
        {boton({ clase: 'goma' }, <><svg viewBox="0 0 24 24" aria-hidden="true">{ICONO_GOMA}</svg>Goma</>, 'Goma: quita un muro, una puerta o una luz')}
        {boton({ clase: 'luz' }, <><svg viewBox="0 0 24 24" aria-hidden="true">{ICONO_LUZ}</svg>Luz</>, 'Luz: hogueras, braseros y lámparas')}
      </div>
      <p className="mn-ayuda">{AYUDA[m.clase]}</p>
      <div className="mn-fila">
        <button type="button" className="mn-o" onClick={quitarTodos} disabled={!escena.muros?.length}>Quitar todos los muros</button>
      </div>
      {!escena.vision && <p className="mn-ayuda">Los muros ya paran a los jugadores. Para que tapen la vista y se vea la luz, enciende «Visión y luz» en los ajustes del mapa.</p>}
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
  const delColor = COLORES_LUZ.find((c) => c.color === (borrador.color ?? LUZ_NUEVA.color));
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
      {deslizador('Brillante', borrador.brillante, 0, maximo, (v) => poner({ brillante: v, tenue: Math.max(v, vivo.current.tenue) }), ' pies')}
      {deslizador('Tenue hasta', borrador.tenue, 5, maximo, (v) => poner({ tenue: Math.max(v, vivo.current.brillante) }), ' pies')}
      <div className="mn-fila" role="radiogroup" aria-label="Color">
        {COLORES_LUZ.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={delColor?.id === c.id} className={`mn-o ${delColor?.id === c.id ? 'on' : ''}`}
            onClick={() => guardar(poner({ color: c.color }))}>{c.texto}</button>
        ))}
        <label className={`mn-o mm-color ${!delColor ? 'on' : ''}`} title="Otro color">
          Color…
          <input type="color" value={borrador.color ?? LUZ_NUEVA.color} onChange={(e) => poner({ color: e.target.value })} onBlur={() => guardar()} />
        </label>
      </div>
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
        const clase = w.secreta ? 'secreta' : w.puerta === 'llave' ? 'llave' : ab ? 'abierta' : 'cerrada';
        const titulo = w.secreta ? `Puerta secreta (${ab ? 'abierta' : 'cerrada'})` : w.puerta === 'llave' ? 'Puerta con llave' : ab ? 'Cerrar la puerta' : 'Abrir la puerta';
        return (
          <button key={w.id} type="button" className={`mm-puerta ${clase}`} style={{ left: X(c.x), top: Y(c.y) }} title={titulo} aria-label={titulo}
            data-puerta={w.id} onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (!esDm && w.puerta === 'llave') { avisar('Está cerrada con llave'); return; }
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
            <svg viewBox="0 0 24 24" aria-hidden="true">{w.secreta ? ICONO_SECRETA : w.puerta === 'llave' ? ICONO_LLAVE : ab ? <path d="M7 21V4l7 2v17zM14 6h3v15h-3" /> : ICONO_PUERTA}</svg>
          </button>
        );
      })}
    </>
  );
}

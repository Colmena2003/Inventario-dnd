// Poner un área en el mapa (B5): al lanzar un conjuro de área desde la barra de mano, el diálogo pide la plantilla y el
// tablero deja colocarla con el ratón. El cono, la línea y el cubo «personal» salen de quien lanza y giran hacia el
// puntero; la esfera y el cubo a distancia siguen al puntero (sin pasar de su alcance). Mientras se coloca, las fichas
// que pilla brillan con el color del conjuro y las demás se apagan; un clic la fija y devuelve quién está dentro, Esc o
// el clic derecho la deshacen. La geometría y quién queda dentro, en domain/areasMesa.ts.
//
// Las áreas que duran (Rayo de luna, Plaga de insectos, Nube apestosa…) se quedan dibujadas (AreasFijas) mientras dure
// el efecto de quien las lanzó. Quien la lanzó y el Máster la arrastran por su asa o, desde su menú, la vuelven a poner
// con el ratón, la repiten sobre quien esté dentro o acaban el conjuro.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent as PE, type ReactNode } from 'react';
import type { Area } from '../../domain/alcances';
import {
  actoresEnPlantilla, areasEnEscena, asaDe, dentroDeArea, desplazar, plantillaDe, plantillaViva, sinLosSuyos,
  type AreaPuesta, type Plantilla, type Punto,
} from '../../domain/areasMesa';
import { casillasDe, fichaALaVista, fichaDeActor, fichasVivas } from '../../domain/fichas';
import { tipoDano } from '../../domain/actor';
import type { TarjetaLanzamiento } from '../../domain/tipos';
import { destinoDe } from '../../domain/teletransporte';
import { ponerTeletransporte } from '../../store/teletransporte';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { colorPropioConjuro, DANO, IconoRasgo } from '../glifos';
import { useAnimaciones } from '../preferencias';
import type { ControlTablero } from './TableroLienzo';
import type { Rejilla } from './Trazos';
import { ColorAlCerrar } from './FigurasMesa';
import { COLORES_FIGURA } from '../../domain/figuras';
import { mandoMesa } from './mandoMesa';

/** Los colores a mano para un área: el ámbar de siempre y los de las figuras. */
const COLORES_AREA = ['#e9a64a', ...COLORES_FIGURA.filter((c) => c !== '#14110f')];

export interface PedidoArea {
  nombre: string;
  area: Area;
  /** El área sale de quien lanza (Manos ardientes, Ola atronadora…). */
  personal: boolean;
  /** Hasta dónde se puede poner, en pies (Bola de fuego: 150). */
  alcancePies?: number;
  lanzadorId: string;
  color?: string;
  /** Quien lo lanza deja fuera a los suyos (Guardianes espirituales): ni se iluminan ni cuentan como dentro. */
  soloContrarios?: boolean;
  /** No es un área: la casilla a la que se teletransporta esa ficha (teletransporte.ts). */
  destino?: string;
  /** A esa casilla va andando o de un salto, no aparece. */
  andando?: boolean;
  /** Se aborta si quien la pidió ya no está (se ha abierto otro conjuro): el área se quita del mapa. */
  senal?: AbortSignal;
}

/** Lo que devuelve: quién ha quedado dentro y dónde está la plantilla (en casillas de `escenaId`). */
export interface AreaColocada { ids: string[]; plantilla: Plantilla; escenaId: string }

interface Colocando extends PedidoArea { resolver: (r: AreaColocada | null) => void }

/**
 * A cuántos de `ids` ve quien mira: la criatura escondida, en la niebla o a oscuras también recibe el área, pero al
 * jugador no se le cuenta (no sabe que está ahí). El Máster las ve todas.
 */
function cuantosVe(ids: Iterable<string>): number {
  const vistas = mandoMesa()?.fichas();
  const lista = [...ids];
  if (!vistas) return lista.length;
  const ve = new Set(vistas.map((v) => v.ficha.actorId));
  return lista.filter((id) => ve.has(id)).length;
}

interface Vivo { plantilla: Plantilla; dentro: Set<string>; color: string; fuera: boolean; nombre: string; /** La casilla de destino: a cuántos pies y si está ocupada. */ destino?: { pies: number; ocupada: boolean }; /** Un área ya puesta bajo el ratón: ilumina a los de dentro, sin dibujarla otra vez. */ resalte?: boolean }

interface ValorCtx {
  pedir: (p: PedidoArea) => Promise<AreaColocada | null>;
  vivo: Vivo | null;
  /** Ilumina a los que están dentro de un área ya puesta (al pasar por su asa), o deja de hacerlo. */
  resaltar: (v: Vivo | null) => void;
  control: MutableRefObject<ControlTablero | null>;
  escenaId?: string;
}

const Ctx = createContext<ValorCtx | null>(null);

/** Para pedir un área desde un diálogo; null fuera del tablero (en el cofre no hay mapa). */
export const usePedirArea = () => useContext(Ctx)?.pedir ?? null;
/** El área que se está colocando ahora (para que las fichas se iluminen o se apaguen). */
export const useAreaViva = () => useContext(Ctx)?.vivo ?? null;
/** Ilumina a quien queda dentro de un área que solo se mira (la de Medir, MedirArea.tsx), o deja de hacerlo. */
export function useResaltarArea() {
  const r = useContext(Ctx)?.resaltar;
  return useCallback((plantilla: Plantilla | null, dentro: string[], color: string) => {
    r?.(plantilla ? { plantilla, dentro: new Set(dentro), color, fuera: false, nombre: '', resalte: true } : null);
  }, [r]);
}

export function AreaMesaProvider({ children, control, escenaId, g }: {
  children: ReactNode; control: MutableRefObject<ControlTablero | null>; escenaId?: string; g: Rejilla;
}) {
  const { estado, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const [pedido, setPedido] = useState<Colocando | null>(null);
  const [puntero, setPuntero] = useState<Punto | null>(null);
  /** Un muro (una línea a distancia): dónde empieza, tras el primer clic. */
  const [ancla, setAncla] = useState<Punto | null>(null);
  const esMuro = !!pedido && !pedido.personal && pedido.area.forma === 'linea';
  const [resaltado, resaltar] = useState<Vivo | null>(null);
  const regla = reglasMesaDe(estado).plantillas;

  const pedir = useCallback((p: PedidoArea) => new Promise<AreaColocada | null>((resolver) => {
    setPedido((anterior) => { anterior?.resolver(null); return { ...p, resolver }; });
    p.senal?.addEventListener('abort', () => { resolver(null); setPedido((x) => (x?.resolver === resolver ? null : x)); }, { once: true });
    setPuntero(null);
    setAncla(null);
  }), []);

  // Dónde está quien lanza en esta escena (centro y medio tamaño, en casillas)
  const origen = useMemo(() => {
    if (!pedido || !escenaId) return null;
    const f = fichaDeActor(estado, escenaId, pedido.lanzadorId);
    if (!f) return null;
    const t = casillasDe(estado, f);
    return { c: { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 }, radio: Math.min(t.ancho, t.alto) / 2 };
  }, [pedido, escenaId, estado]);

  const vivo = useMemo((): Vivo | null => {
    if (!pedido) return null;
    const c = control.current?.centro();
    const p = puntero ?? (origen ? { x: origen.c.x + 2, y: origen.c.y } : c ? { x: (c.x - g.ox) / g.px, y: (c.y - g.oy) / g.px } : { x: 0, y: 0 });
    const suya = pedido.destino && escenaId ? fichaDeActor(estado, escenaId, pedido.destino) : undefined;
    if (suya && escenaId) {
      const t = casillasDe(estado, suya);
      const x = Math.round(p.x - t.ancho / 2), y = Math.round(p.y - t.alto / 2);
      const destino = destinoDe(estado, escenaId, suya.actorId, x, y)!;
      return {
        plantilla: { forma: 'cuadrado', c: { x: x + t.ancho / 2, y: y + t.alto / 2 }, lado: Math.max(t.ancho, t.alto) }, dentro: new Set([suya.actorId]), color: pedido.color ?? '#8f7bf0',
        fuera: destino.ocupada || !destino.pies || (pedido.alcancePies != null && destino.pies > pedido.alcancePies), nombre: pedido.nombre, destino,
      };
    }
    const personal = pedido.personal && !!origen;
    const largo = ancla ? Math.min(pedido.area.pies, Math.max(5, Math.round(Math.hypot(p.x - ancla.x, p.y - ancla.y)) * 5)) : 5;
    const plantilla = !esMuro ? plantillaDe(pedido.area, personal, origen?.c ?? null, p, origen?.radio ?? 0.5)
      : ancla ? plantillaDe({ ...pedido.area, pies: largo }, false, ancla, p, 0) : plantillaDe({ forma: 'cuadrado', pies: 5 }, false, null, p);
    // A distancia: no más lejos que su alcance (de centro a centro, en pies)
    const fuera = !(esMuro && ancla) && !personal && !!origen && pedido.alcancePies != null && Math.hypot(p.x - origen.c.x, p.y - origen.c.y) * 5 > pedido.alcancePies + 2.5;
    // Lo que sale de uno mismo no le pilla: ni un cono ni un estallido a su alrededor (Thunderclap: «other than you»)
    const excluir = personal ? pedido.lanzadorId : undefined;
    const todos = actoresEnPlantilla(estado, escenaId, plantilla, regla, (f) => casillasDe(estado, f), excluir);
    const ids = pedido.soloContrarios ? sinLosSuyos(estado, pedido.lanzadorId, todos) : todos;
    return { plantilla, dentro: new Set(ids), color: pedido.color ?? '#e9a64a', fuera, nombre: pedido.nombre };
  }, [pedido, puntero, ancla, esMuro, origen, estado, escenaId, regla, control, g]);
  const vivoRef = useRef(vivo);
  vivoRef.current = vivo;

  // Mientras se coloca: el puntero mueve la plantilla; un clic en el mapa la fija; Esc o el clic derecho la deshacen.
  // Se escucha en captura para que el mapa no empiece a arrastrar ni a elegir fichas por debajo
  useEffect(() => {
    if (!pedido) return;
    const enMapa = (t: EventTarget | null) => t instanceof Element && !!t.closest('.mesa-tv-mapa') && !t.closest('.ih, .menu, .area-cartel');
    const mover = (ev: PointerEvent) => {
      const c = control.current;
      if (!c || !enMapa(ev.target)) return;
      const m = c.aMundo(ev.clientX, ev.clientY);
      setPuntero({ x: (m.x - g.ox) / g.px, y: (m.y - g.oy) / g.px });
    };
    const acabar = (r: AreaColocada | null) => { pedido.resolver(r); setPedido(null); setPuntero(null); setAncla(null); };
    const pulsar = (ev: PointerEvent) => {
      // La rueda pulsada sigue moviendo el mapa mientras se coloca
      if (!enMapa(ev.target) || ev.button === 1) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.button === 2) { acabar(null); return; }
      if (ev.button !== 0) return;
      mover(ev);
      // El clic fija donde está el puntero ahora (tras pintar su última posición)
      requestAnimationFrame(() => {
        const v = vivoRef.current;
        if (v && !v.fuera && esMuro && !ancla && v.plantilla.forma === 'cuadrado') { setAncla(v.plantilla.c); return; }
        if (v && !v.fuera && escenaId) acabar({ ids: [...v.dentro], plantilla: v.plantilla, escenaId });
      });
    };
    const menu = (ev: MouseEvent) => { if (enMapa(ev.target)) { ev.preventDefault(); ev.stopPropagation(); } };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); acabar(null); } };
    window.addEventListener('pointermove', mover, true);
    window.addEventListener('pointerdown', pulsar, true);
    window.addEventListener('contextmenu', menu, true);
    window.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('pointermove', mover, true);
      window.removeEventListener('pointerdown', pulsar, true);
      window.removeEventListener('contextmenu', menu, true);
      window.removeEventListener('keydown', tecla, true);
    };
  }, [pedido, control, g, escenaId, ancla, esMuro]);

  const cual = useRef({ estado, escenaId, hacerMesa });
  cual.current = { estado, escenaId, hacerMesa };
  useEffect(() => ponerTeletransporte(({ actorId, nombre, pies, andando, alAcabar }) => {
    const { estado: e, escenaId: esc } = cual.current;
    if (!esc || !fichaDeActor(e, esc, actorId)) { avisar('Su ficha no está en este mapa', true); alAcabar?.(false); return; }
    void pedir({ nombre, area: { forma: 'cuadrado', pies: 5 }, personal: false, alcancePies: pies, lanzadorId: actorId, destino: actorId, ...(andando ? { andando } : {}) }).then((r) => {
      const f = r && fichaDeActor(cual.current.estado, r.escenaId, actorId);
      if (!f || r.plantilla.forma !== 'cuadrado') { alAcabar?.(false); return; }
      const t = casillasDe(cual.current.estado, f);
      const m = cual.current.hacerMesa({ tipo: 'mover-fichas', ...(andando ? {} : { teleporta: true as const }), movs: [{ fichaId: f.id, x: r.plantilla.c.x - t.ancho / 2, y: r.plantilla.c.y - t.alto / 2 }] });
      if (m) avisar(m, true);
      alAcabar?.(!m);
    });
  }), [pedir, avisar]);

  // Mientras se coloca una plantilla manda ella; si no, la de un área puesta bajo el ratón
  const valor = useMemo(() => ({ pedir, vivo: vivo ?? resaltado, resaltar, control, escenaId }), [pedir, vivo, resaltado, control, escenaId]);
  return (
    <Ctx.Provider value={valor}>
      {children}
      {vivo && (
        <div className={`area-cartel ${vivo.fuera ? 'fuera' : ''}`} role="status" style={{ '--ac': vivo.color } as CSSProperties}>
          <b>{vivo.nombre}</b>
          <span>{vivo.destino ? (vivo.destino.ocupada ? 'Ocupada' : `A ${vivo.destino.pies} pies${pedido?.alcancePies ? ` de ${pedido.alcancePies}` : ''}`) : vivo.fuera ? 'Fuera de alcance' : ((n) => `${n} ${n === 1 ? 'criatura dentro' : 'criaturas dentro'}`)(cuantosVe(vivo.dentro))}</span>
          <small>{esMuro ? (ancla ? 'Clic: hasta aquí' : 'Clic: empieza aquí') : vivo.destino ? pedido?.andando ? 'Clic: ir aquí' : 'Clic: aparecer aquí' : 'Clic: fijar'} · Esc o clic derecho: cancelar</small>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** La forma de una plantilla en SVG, en píxeles del mapa. */
export function FormaSvg({ p, g }: { p: Plantilla; g: Rejilla }) {
  const P = (x: number, y: number) => `${g.ox + x * g.px},${g.oy + y * g.px}`;
  if (p.forma === 'circulo') return <circle cx={g.ox + p.c.x * g.px} cy={g.oy + p.c.y * g.px} r={p.r * g.px} />;
  if (p.forma === 'cuadrado') return <rect x={g.ox + (p.c.x - p.lado / 2) * g.px} y={g.oy + (p.c.y - p.lado / 2) * g.px} width={p.lado * g.px} height={p.lado * g.px} />;
  const n = { x: -p.d.y, y: p.d.x };
  const fin = { x: p.o.x + p.d.x * p.largo, y: p.o.y + p.d.y * p.largo };
  const media = p.forma === 'cono' ? p.largo / 2 : p.ancho / 2;
  const ini = p.forma === 'cono' ? 0 : p.ancho / 2;
  return (
    <polygon points={[
      P(p.o.x + n.x * ini, p.o.y + n.y * ini), P(fin.x + n.x * media, fin.y + n.y * media),
      P(fin.x - n.x * media, fin.y - n.y * media), P(p.o.x - n.x * ini, p.o.y - n.y * ini),
    ].join(' ')} />
  );
}

/** La plantilla que se está colocando, en el mapa (dentro de la capa que sigue la cámara, en píxeles del mapa). */
export function DibujoArea({ g }: { g: Rejilla }) {
  const vivo = useAreaViva();
  if (!vivo || vivo.resalte) return null;
  return (
    <svg className={`mt-svg area-plantilla ${vivo.fuera ? 'fuera' : ''}`} aria-hidden="true" style={{ '--ac': vivo.color } as CSSProperties}>
      <FormaSvg p={vivo.plantilla} g={g} />
    </svg>
  );
}

/** Las áreas que se quedan en el mapa mientras dura su conjuro, con su asa para moverlas. */
export function AreasFijas({ g }: { g: Rejilla }) {
  const ctx = useContext(Ctx);
  const { estado } = useCofre();
  const areas = useMemo(() => areasEnEscena(estado, ctx?.escenaId), [estado, ctx?.escenaId]);
  if (!ctx || !areas.length) return null;
  return <>{areas.map((a) => <AreaFija key={`${a.actorId}:${a.efecto.id}`} a={a} g={g} ctx={ctx} />)}</>;
}

function AreaFija({ a, g, ctx }: { a: AreaPuesta; g: Rejilla; ctx: ValorCtx }) {
  const { estado, rol, moverArea, colorArea, repetirArea, quitarEfecto } = useCofre();
  const avisar = useAvisar();
  const [arrastre, setArrastre] = useState<{ x0: number; y0: number; dx: number; dy: number } | null>(null);
  const [menu, setMenu] = useState(false);
  const [ocupada, setOcupada] = useState(false);
  const refMenu = useRef<HTMLDivElement>(null);
  const puede = rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === a.actorId);
  const quien = estado.personajes.find((x) => x.id === a.actorId)?.nombre.split(' ')[0]
    ?? estado.instancias?.find((x) => x.id === a.actorId)?.nombre ?? '';
  const base = plantillaViva(estado, a.actorId, a.area);
  const p = arrastre ? desplazar(base, arrastre.dx, arrastre.dy) : base;
  const asa = asaDe(p, a.area.sigue);
  const repetible = !!a.area.salvacion || !!a.area.dano || !!a.area.tabla;
  // Al pasar por su asa: quién está dentro ahora (se iluminan) y cuántos
  const [dentro, setDentro] = useState<number | null>(null);
  const encima = () => {
    const ids = dentroDeArea(estado, a.actorId, a.area, reglasMesaDe(estado).plantillas);
    setDentro(cuantosVe(ids));
    ctx.resaltar({ plantilla: p, dentro: new Set(ids), color: a.area.color, fuera: false, nombre: a.efecto.nombre, resalte: true });
  };
  const fuera = () => { setDentro(null); ctx.resaltar(null); };
  useEffect(() => () => ctx.resaltar(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // El menú se cierra al pulsar fuera o con Esc
  useEffect(() => {
    if (!menu) return;
    const fuera = (e: PointerEvent) => { if (!refMenu.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, [menu]);

  const aCasilla = (e: PE) => {
    const m = ctx.control.current?.aMundo(e.clientX, e.clientY);
    return m ? { x: (m.x - g.ox) / g.px, y: (m.y - g.oy) / g.px } : null;
  };
  const bajar = (e: PE<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.button !== 0 || !puede) return;
    const c = aCasilla(e);
    if (!c) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastre({ x0: c.x, y0: c.y, dx: 0, dy: 0 });
  };
  const moverPuntero = (e: PE<HTMLButtonElement>) => {
    if (!arrastre || a.area.sigue) return;
    const c = aCasilla(e);
    // De media en media casilla, el centro o una esquina; un cuadrado, de una en una, para que sus lados sigan en las líneas
    const paso = a.area.plantilla.forma === 'cuadrado' ? 1 : 2;
    if (c) setArrastre({ ...arrastre, dx: Math.round((c.x - arrastre.x0) * paso) / paso, dy: Math.round((c.y - arrastre.y0) * paso) / paso });
  };
  const subir = () => {
    if (!arrastre) return;
    const { dx, dy } = arrastre;
    setArrastre(null);
    if (dx || dy) {
      const m = moverArea(a.actorId, a.efecto.id, desplazar(a.area.plantilla, dx, dy));
      if (m) avisar(m, true);
    } else setMenu((x) => !x);
  };

  const recolocar = async () => {
    setMenu(false);
    // Con el mismo alcance que al lanzarlo (Rayo de luna: a 120 pies de quien lo lanzó)
    const r = await ctx.pedir({ nombre: a.efecto.nombre, area: a.area.forma, personal: !!a.area.personal, lanzadorId: a.actorId, color: a.area.color, ...(a.area.excluyeAliados ? { soloContrarios: true } : {}), ...(a.area.alcancePies ? { alcancePies: a.area.alcancePies } : {}) });
    if (!r) return;
    const m = moverArea(a.actorId, a.efecto.id, r.plantilla);
    if (m) avisar(m, true);
  };
  const repetir = async () => {
    setMenu(false);
    setOcupada(true);
    const m = await repetirArea(a.actorId, a.efecto.id);
    setOcupada(false);
    if (m) avisar(m, true);
  };
  const acabar = () => { setMenu(false); quitarEfecto(a.actorId, a.efecto.id); };
  const pintar = (color: string) => {
    if (color.toLowerCase() === a.area.color.toLowerCase()) return;
    const m = colorArea(a.actorId, a.efecto.id, color);
    if (m) avisar(m, true);
  };

  const estilo = { '--ac': a.area.color } as CSSProperties;
  const ayuda = `${a.efecto.nombre}${quien ? ` · de ${quien}` : ''}${puede ? (a.area.sigue ? '\nVa con quien lo lanzó · clic: opciones' : '\nArrastra para moverla · clic: opciones') : ''}`;
  return (
    <>
      <svg className={`mt-svg area-fija ${arrastre ? 'moviendo' : ''}`} aria-hidden="true" style={estilo}>
        <FormaSvg p={p} g={g} />
      </svg>
      {/* El relleno que respira, en una capa aparte que solo cambia de transparencia: no obliga a redibujar el área */}
      {!arrastre && (
        <svg className="mt-svg area-fija-respira" aria-hidden="true" style={estilo}>
          <FormaSvg p={p} g={g} />
        </svg>
      )}
      <div className={`area-asa ${puede ? 'mia' : ''} ${menu ? 'abierta' : ''}`} style={{ ...estilo, left: g.ox + asa.x * g.px, top: g.oy + asa.y * g.px }}>
        <button type="button" className="area-asa-boton" disabled={ocupada} title={ayuda}
          aria-label={`Área de ${a.efecto.nombre}`} aria-haspopup={puede ? 'menu' : undefined} aria-expanded={puede ? menu : undefined}
          onPointerDown={(e) => { fuera(); bajar(e); }} onPointerMove={moverPuntero} onPointerUp={subir} onPointerCancel={() => setArrastre(null)}
          onPointerEnter={() => { if (!arrastre) encima(); }} onPointerLeave={fuera} onFocus={encima} onBlur={fuera}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (puede) setMenu(true); }}
          onKeyDown={(e) => { if (puede && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setMenu((x) => !x); } }}>
          <IconoRasgo h={{ nombre: a.efecto.nombre, iconoUrl: a.efecto.iconoUrl, tipo: 'conjuro' }} tam={18} />
        </button>
        <span className="area-asa-nombre">{a.efecto.nombre}{dentro !== null && <small> · {dentro === 0 ? 'nadie dentro' : `${dentro} dentro`}</small>}</span>
        {menu && (
          <div ref={refMenu} className="mf-flotante mf-menu area-menu" role="menu" aria-label={a.efecto.nombre} onPointerDown={(e) => e.stopPropagation()}>
            {!a.area.sigue && <button type="button" role="menuitem" onClick={() => void recolocar()}>Mover a otro sitio<small>acción o adicional</small></button>}
            {repetible && <button type="button" role="menuitem" onClick={() => void repetir()}>Tirar para los de dentro<small>al entrar o en su turno</small></button>}
            <hr />
            <div className="area-colores" role="group" aria-label="Color del área">
              {COLORES_AREA.map((c) => (
                <button key={c} type="button" className={`fg-color ${a.area.color.toLowerCase() === c ? 'on' : ''}`} style={{ background: c }}
                  aria-label={`Color ${c}`} aria-pressed={a.area.color.toLowerCase() === c} onClick={() => pintar(c)} />
              ))}
              <label className="fg-color otro" title="Otro color"><ColorAlCerrar valor={a.area.color} etiqueta="Otro color del área" onCambio={pintar} /></label>
            </div>
            <hr />
            <button type="button" role="menuitem" onClick={acabar}>Acabar el conjuro</button>
          </div>
        )}
      </div>
    </>
  );
}

/** Cuánto dura en pantalla el estallido de un área instantánea (lo mismo que su animación en mesa.css). */
const ESTALLIDO_MS = 1400;

/**
 * El estallido de las áreas instantáneas (Bola de fuego, Relámpago, Rociada de color…): cuando entra en el registro una
 * tarjeta de lanzamiento con `estallido` en esta escena, su forma destella y se desvanece en el tablero de todos. Las
 * tarjetas que ya estaban al abrir el tablero no estallan. Se apaga con las animaciones de Ajustes.
 */
export function EstallidosArea({ g }: { g: Rejilla }) {
  const ctx = useContext(Ctx);
  const { estado } = useCofre();
  const animaciones = useAnimaciones();
  const vistos = useRef<Set<string> | null>(null);
  const [vivos, setVivos] = useState<{ id: string; plantilla: Plantilla; color: string }[]>([]);
  const registro = estado.registro;

  useEffect(() => {
    const conEstallido = (registro ?? []).flatMap((r) => (r.tipo === 'lanzamiento' && r.lanzamiento.estallido ? [{ r, x: r.lanzamiento.estallido }] : []));
    // La primera vez, lo que ya estaba no estalla
    if (!vistos.current) { vistos.current = new Set(conEstallido.map(({ r }) => r.id)); return; }
    const nuevos = conEstallido.filter(({ r }) => !vistos.current!.has(r.id));
    nuevos.forEach(({ r }) => vistos.current!.add(r.id));
    const aqui = nuevos.filter(({ x }) => x.escenaId === ctx?.escenaId);
    if (!animaciones || !aqui.length) return;
    setVivos((v) => [...v, ...aqui.map(({ r, x }) => ({ id: r.id, plantilla: x.plantilla, color: x.color }))]);
    const ids = aqui.map(({ r }) => r.id);
    setTimeout(() => setVivos((v) => v.filter((x) => !ids.includes(x.id))), ESTALLIDO_MS);
  }, [registro, ctx?.escenaId, animaciones]);

  return (
    <>
      {vivos.map((x) => (
        <svg key={x.id} className="mt-svg area-estallido" aria-hidden="true" style={{ '--ac': x.color } as CSSProperties}>
          <FormaSvg p={x.plantilla} g={g} />
        </svg>
      ))}
    </>
  );
}

/** Cuánto dura en pantalla el haz de un conjuro (lo mismo que su animación en mesa.css). */
const HAZ_MS = 1100;

/** El color de un conjuro para su haz: el del estallido, el de su daño, verde si cura y dorado si no. */
function colorDeTarjeta(t: TarjetaLanzamiento): string {
  if (t.estallido) return t.estallido.color;
  const propio = colorPropioConjuro(t.nombre);
  if (propio) return propio;
  const dano = t.tiradas.find((x) => x.tipo === 'dano')?.etiqueta;
  const c = dano ? DANO[tipoDano(dano) ?? '']?.color : undefined;
  if (c) return c;
  if (t.tipo === 'curacion' || t.tiradas.some((x) => x.tipo === 'curacion')) return '#5fd17a';
  return '#e0ba62';
}

/**
 * El haz de un conjuro, como los proyectiles de BG3: cuando entra en el registro una tarjeta de lanzamiento, una raya de
 * luz del color del conjuro sale de la ficha de quien lo lanza hacia cada objetivo de esta escena (o hacia el centro de
 * su área, si estalla). Solo hacia las fichas que quien mira ve. Lo de antes de abrir el tablero no sale.
 */
export function HacesConjuro({ g }: { g: Rejilla }) {
  const ctx = useContext(Ctx);
  const { estado, rol } = useCofre();
  const animaciones = useAnimaciones();
  const vistos = useRef<Set<string> | null>(null);
  const [haces, setHaces] = useState<{ id: string; color: string; x1: number; y1: number; x2: number; y2: number }[]>([]);
  const registro = estado.registro;

  useEffect(() => {
    const lista = registro ?? [];
    if (!vistos.current) { vistos.current = new Set(lista.map((r) => r.id)); return; }
    const nuevas = lista.filter((r) => !vistos.current!.has(r.id));
    nuevas.forEach((r) => vistos.current!.add(r.id));
    if (!animaciones || !ctx?.escenaId) return;
    const esDm = rol?.tipo === 'dm';
    const fichas = fichasVivas(estado, ctx.escenaId).filter((f) => esDm || fichaALaVista(estado, f));
    const centro = (actorId: string) => {
      const f = fichas.find((x) => x.actorId === actorId);
      if (!f) return null;
      const t = casillasDe(estado, f);
      return { x: g.ox + (f.x + t.ancho / 2) * g.px, y: g.oy + (f.y + t.alto / 2) * g.px };
    };
    const nuevos: typeof haces = [];
    for (const r of nuevas) {
      if (r.tipo !== 'lanzamiento' || r.lanzamiento.repeticion) continue;
      const t = r.lanzamiento;
      const desde = centro(t.criatura ?? r.quien ?? '');
      if (!desde) continue;
      const color = colorDeTarjeta(t);
      const destinos = t.estallido
        ? (t.estallido.escenaId === ctx.escenaId ? [centroPlantilla(t.estallido.plantilla, g)] : [])
        : t.objetivos.map((o) => o.personajeId).filter((id) => id !== (t.criatura ?? r.quien)).map(centro).filter((x): x is { x: number; y: number } => !!x);
      destinos.forEach((d, i) => nuevos.push({ id: `${r.id}-${i}`, color, x1: desde.x, y1: desde.y, x2: d.x, y2: d.y }));
    }
    if (!nuevos.length) return;
    setHaces((h) => [...h, ...nuevos]);
    const ids = nuevos.map((x) => x.id);
    setTimeout(() => setHaces((h) => h.filter((x) => !ids.includes(x.id))), HAZ_MS);
  }, [registro]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!haces.length) return null;
  return (
    <svg className="mt-svg haces-conjuro" aria-hidden="true">
      {haces.map((x) => (
        <g key={x.id} style={{ '--ac': x.color } as CSSProperties}>
          <line className="haz-halo" x1={x.x1} y1={x.y1} x2={x.x2} y2={x.y2} pathLength={1} />
          <line className="haz" x1={x.x1} y1={x.y1} x2={x.x2} y2={x.y2} pathLength={1} />
          <circle className="haz-punta" cx={x.x2} cy={x.y2} r={g.px * 0.35} />
        </g>
      ))}
    </svg>
  );
}

/** El centro de una plantilla en píxeles del mapa (el de un círculo o un cuadrado; el final de un cono o una línea). */
function centroPlantilla(p: Plantilla, g: Rejilla) {
  const c = p.forma === 'circulo' || p.forma === 'cuadrado' ? p.c : { x: p.o.x + p.d.x * p.largo / 2, y: p.o.y + p.d.y * p.largo / 2 };
  return { x: g.ox + c.x * g.px, y: g.oy + c.y * g.px };
}

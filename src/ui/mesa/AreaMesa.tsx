// Poner un área en el mapa (B5): al lanzar un conjuro de área desde la barra de mano, el diálogo pide la plantilla y el
// tablero deja colocarla con el ratón. El cono, la línea y el cubo «personal» salen de quien lanza y giran hacia el
// puntero; la esfera y el cubo a distancia siguen al puntero (sin pasar de su alcance). Mientras se coloca, las fichas
// que pilla brillan con el color del conjuro y las demás se apagan; un clic la fija y devuelve quién está dentro, Esc o
// el clic derecho la deshacen. La geometría y quién queda dentro, en domain/areasMesa.ts.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react';
import type { Area } from '../../domain/alcances';
import { actoresEnPlantilla, plantillaDe, saleDeQuienLanza, type Plantilla, type Punto } from '../../domain/areasMesa';
import { casillasDe, fichaDeActor } from '../../domain/fichas';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { useCofre } from '../../store/cofre';
import type { ControlTablero } from './TableroLienzo';
import type { Rejilla } from './Trazos';

export interface PedidoArea {
  nombre: string;
  area: Area;
  /** El área sale de quien lanza (Manos ardientes, Ola atronadora…). */
  personal: boolean;
  /** Hasta dónde se puede poner, en pies (Bola de fuego: 150). */
  alcancePies?: number;
  lanzadorId: string;
  color?: string;
}

interface Colocando extends PedidoArea { resolver: (ids: string[] | null) => void }

interface Vivo { plantilla: Plantilla; dentro: Set<string>; color: string; fuera: boolean; nombre: string }

const Ctx = createContext<{ pedir: (p: PedidoArea) => Promise<string[] | null>; vivo: Vivo | null } | null>(null);

/** Para pedir un área desde un diálogo; null fuera del tablero (en el cofre no hay mapa). */
export const usePedirArea = () => useContext(Ctx)?.pedir ?? null;
/** El área que se está colocando ahora (para que las fichas se iluminen o se apaguen). */
export const useAreaViva = () => useContext(Ctx)?.vivo ?? null;

export function AreaMesaProvider({ children, control, escenaId, g }: {
  children: ReactNode; control: MutableRefObject<ControlTablero | null>; escenaId?: string; g: Rejilla;
}) {
  const { estado } = useCofre();
  const [pedido, setPedido] = useState<Colocando | null>(null);
  const [puntero, setPuntero] = useState<Punto | null>(null);
  const regla = reglasMesaDe(estado).plantillas;

  const pedir = useCallback((p: PedidoArea) => new Promise<string[] | null>((resolver) => {
    setPedido((anterior) => { anterior?.resolver(null); return { ...p, resolver }; });
    setPuntero(null);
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
    const personal = pedido.personal && !!origen;
    const plantilla = plantillaDe(pedido.area, personal, origen?.c ?? null, p, origen?.radio ?? 0.5);
    // A distancia: no más lejos que su alcance (de centro a centro, en pies)
    const fuera = !personal && !!origen && pedido.alcancePies != null && Math.hypot(p.x - origen.c.x, p.y - origen.c.y) * 5 > pedido.alcancePies + 2.5;
    const excluir = personal && saleDeQuienLanza(pedido.area, true) ? pedido.lanzadorId : undefined;
    const ids = actoresEnPlantilla(estado, escenaId, plantilla, regla, (f) => casillasDe(estado, f), excluir);
    return { plantilla, dentro: new Set(ids), color: pedido.color ?? '#e9a64a', fuera, nombre: pedido.nombre };
  }, [pedido, puntero, origen, estado, escenaId, regla, control, g]);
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
    const acabar = (ids: string[] | null) => { pedido.resolver(ids); setPedido(null); setPuntero(null); };
    const pulsar = (ev: PointerEvent) => {
      if (!enMapa(ev.target)) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.button === 2) { acabar(null); return; }
      if (ev.button !== 0) return;
      mover(ev);
      // El clic fija donde está el puntero ahora (tras pintar su última posición)
      requestAnimationFrame(() => { const v = vivoRef.current; if (v && !v.fuera) acabar([...v.dentro]); });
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
  }, [pedido, control, g]);

  const valor = useMemo(() => ({ pedir, vivo }), [pedir, vivo]);
  return (
    <Ctx.Provider value={valor}>
      {children}
      {vivo && (
        <div className={`area-cartel ${vivo.fuera ? 'fuera' : ''}`} role="status" style={{ '--ac': vivo.color } as CSSProperties}>
          <b>{vivo.nombre}</b>
          <span>{vivo.fuera ? 'Fuera de alcance' : `${vivo.dentro.size} ${vivo.dentro.size === 1 ? 'criatura dentro' : 'criaturas dentro'}`}</span>
          <small>Clic: fijar · Esc o clic derecho: cancelar</small>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** La plantilla dibujada en el mapa (dentro de la capa que sigue la cámara, en píxeles del mapa). */
export function DibujoArea({ g }: { g: Rejilla }) {
  const vivo = useAreaViva();
  if (!vivo) return null;
  const P = (x: number, y: number) => `${g.ox + x * g.px},${g.oy + y * g.px}`;
  const p = vivo.plantilla;
  let forma: ReactNode;
  if (p.forma === 'circulo') forma = <circle cx={g.ox + p.c.x * g.px} cy={g.oy + p.c.y * g.px} r={p.r * g.px} />;
  else if (p.forma === 'cuadrado') forma = <rect x={g.ox + (p.c.x - p.lado / 2) * g.px} y={g.oy + (p.c.y - p.lado / 2) * g.px} width={p.lado * g.px} height={p.lado * g.px} />;
  else {
    const n = { x: -p.d.y, y: p.d.x };
    const fin = { x: p.o.x + p.d.x * p.largo, y: p.o.y + p.d.y * p.largo };
    const media = p.forma === 'cono' ? p.largo / 2 : p.ancho / 2;
    const ini = p.forma === 'cono' ? 0 : p.ancho / 2;
    forma = (
      <polygon points={[
        P(p.o.x + n.x * ini, p.o.y + n.y * ini), P(fin.x + n.x * media, fin.y + n.y * media),
        P(fin.x - n.x * media, fin.y - n.y * media), P(p.o.x - n.x * ini, p.o.y - n.y * ini),
      ].join(' ')} />
    );
  }
  return (
    <svg className={`mt-svg area-plantilla ${vivo.fuera ? 'fuera' : ''}`} aria-hidden="true" style={{ '--ac': vivo.color } as CSSProperties}>
      {forma}
    </svg>
  );
}

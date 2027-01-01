// Menús: el de clic derecho (flotante, donde está el puntero) y el de un botón (anclado debajo de él).

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Icono } from './piezas';
import { useLienzo } from './lienzo';

export type OpcionMenu =
  | { texto: string; icono?: string; onClick: () => void; peligro?: boolean; desactivada?: boolean }
  | { titulo: string }
  /** Un control que vive dentro del menú (el contador de cantidad): pulsarlo no cierra el menú. */
  | { nodo: ReactNode }
  | 'separador';

/** Cierra un desplegable al pulsar fuera de `ref` o con Escape. */
/** `excepto`: un botón que abre y cierra lo mismo; pulsarlo no cuenta como «fuera» (si no, lo cerraría y lo volvería a abrir). */
export function useCerrarFuera(ref: RefObject<HTMLElement>, abierto: boolean, onCerrar: () => void, excepto?: RefObject<HTMLElement>) {
  // Lo que tenía el foco al abrirse con el teclado, mirado antes de pintar: un campo de dentro con autoFocus ya se lo habría
  // llevado. Con el ratón no cuenta: en la Mesa, Intro tiene que seguir pasando el turno
  const desde = useRef<HTMLElement | null>(null), estaba = useRef(false);
  if (abierto !== estaba.current) {
    estaba.current = abierto;
    const a = abierto ? document.activeElement : null;
    desde.current = a instanceof HTMLElement && a.matches(':focus-visible') ? a : null;
  }
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !excepto?.current?.contains(e.target as Node)) onCerrar(); };
    // Con Escape desde dentro, el foco vuelve al botón que lo abrió (si no, se quedaba en la nada)
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const dentro = !!ref.current?.contains(document.activeElement);
      onCerrar();
      if (!dentro) return;
      if (excepto?.current) excepto.current.focus();
      else if (desde.current?.isConnected) desde.current.focus();
    };
    // Se espera un ciclo para que el mismo clic que lo abre no lo cierre
    const t = setTimeout(() => window.addEventListener('pointerdown', fuera));
    window.addEventListener('keydown', tecla);
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [ref, abierto, onCerrar, excepto]);
}

/** `boton`: el que abre el menú; pulsarlo no cuenta como «fuera» y recibe el foco al cerrar con Escape. */
function ListaMenu({ opciones, onCerrar, className = '', style, boton }: { opciones: OpcionMenu[]; onCerrar: () => void; className?: string; style?: CSSProperties; boton?: RefObject<HTMLElement> }) {
  const ref = useRef<HTMLDivElement>(null);
  useCerrarFuera(ref, true, onCerrar, boton);
  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    // Dentro de algo que se desplaza (la hoja en el móvil), baja lo justo para verse entero: tocar fuera lo cierra
    for (let a: HTMLElement | null = el?.parentElement ?? null; el && a; a = a?.parentElement ?? null) {
      if (a.scrollHeight <= a.clientHeight || !/auto|scroll/.test(getComputedStyle(a).overflowY)) continue;
      const falta = el.getBoundingClientRect().bottom + 8 - a.getBoundingClientRect().bottom;
      if (falta > 0) a.scrollTop += falta * (a.offsetHeight / a.getBoundingClientRect().height);
      break;
    }
  }, []);
  // El flotante se coloca con una estimación de su alto y un ancho mínimo; con textos largos se salía por un borde. Ya
  // pintado, se mide y se corre lo justo para que quepa en la ventana (en px del lienzo, que está escalado)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.translate = '';
    const r = el.getBoundingClientRect();
    if (!r.width || !el.offsetWidth) return;
    const M = 8, vw = window.innerWidth, vh = window.innerHeight;
    const flota = className.includes('flotante');
    const dx = r.right > vw - M ? Math.max(vw - M - r.right, M - r.left) : !flota && r.left < M ? M - r.left : 0;
    // El de un botón se desplaza con lo que tiene alrededor: solo se corre a los lados
    const dy = flota && r.bottom > vh - M ? Math.max(vh - M - r.bottom, M - r.top) : 0;
    if (!dx && !dy) return;
    const k = el.offsetWidth / r.width;
    el.style.translate = `${dx * k}px ${dy * k}px`;
  });
  return (
    <div ref={ref} role="menu" className={`panel menu ${className}`} style={style}>
      {opciones.map((o, i) => (o === 'separador' ? <hr key={i} />
        : 'titulo' in o ? <span key={i} className="menu-titulo">{o.titulo}</span>
        : 'nodo' in o ? <div key={i} className="menu-nodo">{o.nodo}</div>
        : (
          <button key={i} type="button" role="menuitem" className={o.peligro ? 'peligro' : ''} disabled={o.desactivada} onClick={() => { onCerrar(); o.onClick(); }}>
            {o.icono ? <Icono d={o.icono} /> : <span className="menu-hueco" />}{o.texto}
          </button>
        )))}
    </div>
  );
}

/** Botón que abre un menú debajo. */
export function BotonMenu({ etiqueta, opciones, children, className, lado = 'izq' }: {
  etiqueta: string; opciones: OpcionMenu[]; children: ReactNode; className?: string; lado?: 'izq' | 'dcha';
}) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);
  const boton = useRef<HTMLButtonElement>(null);
  return (
    <span className="menu-ancla">
      <button ref={boton} type="button" className={className} aria-label={etiqueta} title={etiqueta} aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((x) => !x)}>
        {children}
      </button>
      {abierto && <ListaMenu opciones={opciones} onCerrar={cerrar} className={lado === 'dcha' ? 'a-dcha' : ''} boton={boton} />}
    </span>
  );
}

// ── Menú de clic derecho ───────────────────────────────────────────

type Abierto = { opciones: OpcionMenu[]; left: number; top: number };
const Ctx = createContext<(e: { clientX: number; clientY: number }, opciones: OpcionMenu[]) => void>(() => {});

/** Abre un menú en la posición del puntero. */
export const useMenuContextual = () => useContext(Ctx);

const ANCHO = 260;

export function MenuProvider({ lienzo, escala, children }: { lienzo: RefObject<HTMLDivElement>; escala: number; children: ReactNode }) {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const { ancho: anchoLienzo, alto: altoLienzo } = useLienzo();
  const abrir = useCallback((e: { clientX: number; clientY: number }, opciones: OpcionMenu[]) => {
    const base = lienzo.current?.getBoundingClientRect();
    if (!base) return;
    const x = (e.clientX - base.left) / escala, y = (e.clientY - base.top) / escala;
    // Que no se salga del lienzo
    const alto = opciones.reduce((s, o) => s + (o === 'separador' ? 11 : 'titulo' in (o as object) ? 30 : 36), 12);
    setAbierto({ opciones, left: Math.min(x, anchoLienzo - ANCHO - 8), top: Math.min(y, altoLienzo - alto - 8) });
  }, [lienzo, escala, anchoLienzo, altoLienzo]);
  const cerrar = useCallback(() => setAbierto(null), []);
  return (
    <Ctx.Provider value={abrir}>
      {children}
      {abierto && <ListaMenu opciones={abierto.opciones} onCerrar={cerrar} className="flotante" style={{ left: abierto.left, top: abierto.top, minWidth: ANCHO }} />}
    </Ctx.Provider>
  );
}

// La vista previa de un objeto al pasar el ratón por su ranura (Individual, Grupo, bolsas): la tarjeta común de los
// objetos (TarjetaObjeto.tsx), con lo que lleva dentro si es una bolsa y las indicaciones de ratón aparte, al final.
// Nunca es más alta que el lienzo: el cuerpo se desplaza dentro. Se puede pasar el ratón de la ranura a la tarjeta sin
// que se cierre, para leerla entera con la rueda. Si el objeto se equipa, al lado sale la tarjeta de lo que ya llevas en
// ese hueco, con el rótulo «Equipado» (compararEquipo.ts), como en Baldur's Gate 3.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { equipadosAComparar, huecoAlEquipar } from '../domain/compararEquipo';
import { nombreReservado, puedeVerContenido } from '../domain/contenedores';
import { contenidoDe, fmtKg, pesoContenidoCargaKg, pesoContenidoKg } from '../domain/reglas';
import type { Objeto } from '../domain/tipos';
import { usable } from '../domain/uso';
import { usa } from '../domain/herramientas';
import { useCofre } from '../store/cofre';
import { useArrastre } from './arrastre';
import { useLienzo } from './lienzo';
import { CANDADO, Icono, Ranura } from './piezas';
import { TarjetaObjeto } from './TarjetaObjeto';

/** `ayuda` y `extra`: para quien enseña un objeto que no es del inventario (el escaparate de una tienda: su precio).
 *  `enVenta`: es de una tienda, no de nadie: sin «Alijo de la party» ni «Sin equipar». */
type Extra = { ayuda?: string; extra?: ReactNode; enVenta?: boolean };
type Pos = { objeto: Objeto; x: number; y: number; w: number } & Extra;

/** `salir`: el ratón deja la ranura; se cierra casi al momento (la tarjeta no atrapa el ratón: 2026-12-21). */
const C = createContext<{ mostrar: (o: Objeto, el: Element, x?: Extra) => void; ocultar: () => void; salir: () => void }>({ mostrar: () => {}, ocultar: () => {}, salir: () => {} });
export const useTooltip = () => useContext(C);

const ANCHO = 392;
/** Lo que ocupa arriba la barra de pestañas: la tarjeta no la tapa. */
const ARRIBA = 84;
const MARGEN = 14;
/** Lo que espera a cerrarse al dejar la ranura: lo justo para no parpadear al pasar a la ranura de al lado (que la
 *  vuelve a abrir). Antes eran 200 ms y la tarjeta atrapaba el ratón: al apartarlo hacia ella se quedaba abierta y
 *  tapaba las ranuras vecinas. Ahora no atrapa el ratón y lo largo se lee con la rueda (ver VistaPrevia). */
const GRACIA = 60;
/** Separación entre la tarjeta del objeto y la de lo equipado. */
const HUECO = 10;
/** Lo que ocupa el rótulo «Equipado» encima de su tarjeta. */
const ROTULO = 26;

export function TooltipProvider({ lienzo, escala, children }: { lienzo: RefObject<HTMLDivElement>; escala: number; children: ReactNode }) {
  const [pos, setPos] = useState<Pos | null>(null);
  const { arrastre } = useArrastre();
  const espera = useRef<number | undefined>(undefined);
  /** La ranura que la abrió: si desaparece bajo el ratón (se cierra la tienda, se mueve el objeto), la tarjeta se va. */
  const origen = useRef<Element | null>(null);
  useEffect(() => {
    if (!pos) return;
    const t = window.setInterval(() => { if (origen.current && !origen.current.isConnected) setPos(null); }, 300);
    return () => window.clearInterval(t);
  }, [pos]);

  const mostrar = useCallback((objeto: Objeto, el: Element, x?: Extra) => {
    const base = lienzo.current?.getBoundingClientRect();
    if (!base) return;
    origen.current = el;
    window.clearTimeout(espera.current);
    const r = el.getBoundingClientRect();
    setPos({ objeto, x: (r.left - base.left) / escala, y: (r.top - base.top) / escala, w: r.width / escala, ...x });
  }, [lienzo, escala]);

  const ocultar = useCallback(() => { window.clearTimeout(espera.current); setPos(null); }, []);
  const salir = useCallback(() => { window.clearTimeout(espera.current); espera.current = window.setTimeout(() => setPos(null), GRACIA); }, []);
  const api = useMemo(() => ({ mostrar, ocultar, salir }), [mostrar, ocultar, salir]);

  return (
    <C.Provider value={api}>
      {children}
      {pos && !arrastre && <VistaPrevia pos={pos} />}
    </C.Provider>
  );
}

/** Lo que se puede hacer con el ratón, en una línea corta y apartada de los datos. */
function ayudaDe(o: Objeto, seEquipa: boolean): string {
  const sintonizarlo = o.requiereSintonizacion && !o.sintonizado && o.propietario.tipo === 'personaje';
  return [
    o.contenedor ? 'Clic: abrir' : 'Clic: ficha',
    o.equipadoEn && !usable(o) ? 'Doble clic: quitar'
      : seEquipa && !usable(o) ? `Doble clic: equipar${sintonizarlo ? ' y sintonizar' : ''}`
      : o.requiereSintonizacion && (!o.sintonizado || !usable(o)) ? `Doble clic: ${o.sintonizado ? 'desintonizar' : 'sintonizar'}`
      : usable(o) ? `Doble clic: ${o.categoria === 'Comida' ? 'comer' : o.cargasMax ? 'usar (1 carga)' : 'usar'}` : '',
    'Clic derecho: opciones',
    o.dentroDe ? 'Ctrl+clic: sacar' : !o.contenedor ? 'Ctrl+clic: a la bolsa abierta' : '',
    !o.contenedor ? '+/−: cantidad' : '',
  ].filter(Boolean).join(' · ');
}

function VistaPrevia({ pos }: { pos: Pos }) {
  const { ancho, alto } = useLienzo();
  const { estado, actor, rol } = useCofre();
  const ref = useRef<HTMLDivElement>(null);
  const o = estado.objetos.find((x) => x.id === pos.objeto.id) ?? pos.objeto;
  const puestos = equipadosAComparar(estado, o, rol?.tipo === 'jugador' ? rol.personajeId : null);
  // Todas juntas a la derecha de la ranura (la del objeto, la más cerca); si no caben, a la izquierda
  const total = ANCHO * (1 + puestos.length) + HUECO * puestos.length;
  const derecha = pos.x + pos.w + 12;
  const aDerecha = derecha + total <= ancho - 20 || pos.x - 12 - total < MARGEN;
  const left = aDerecha ? Math.max(MARGEN, Math.min(derecha, ancho - 20 - total)) : pos.x - 12 - total;
  const [top, setTop] = useState(() => Math.max(ARRIBA, pos.y - 20));
  // Ya pintada se sabe su alto: sube lo justo para caber entera hasta abajo
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    setTop(Math.max(ARRIBA, Math.min(pos.y - 20, alto - MARGEN - h)));
  }, [pos.y, alto, o, puestos.length]);

  // La tarjeta no atrapa el ratón: si no cabe entera, la rueda sobre la ranura la desplaza a ella y no a la lista
  useEffect(() => {
    const rueda = (e: WheelEvent) => {
      const cuerpo = [...(ref.current?.querySelectorAll<HTMLElement>('.to-cuerpo') ?? [])].find((c) => c.scrollHeight > c.clientHeight + 1);
      if (!cuerpo) return;
      const fin = e.deltaY > 0 ? cuerpo.scrollTop + cuerpo.clientHeight >= cuerpo.scrollHeight - 1 : cuerpo.scrollTop <= 0;
      if (fin) return;
      e.preventDefault();
      cuerpo.scrollTop += e.deltaY;
    };
    window.addEventListener('wheel', rueda, { passive: false });
    return () => window.removeEventListener('wheel', rueda);
  }, []);

  const maxHeight = alto - ARRIBA - MARGEN;
  const tarjeta = (
    <TarjetaObjeto
      key={o.id} role="tooltip" {...(pos.enVenta ? { datos: o } : { objeto: o })} className={`panel to-flotante${puestos.length ? ' to-grupo' : ''}`}
      style={puestos.length ? { maxHeight: maxHeight - ROTULO, marginTop: ROTULO } : { maxHeight }}
      pesoKg={o.pesoKg * o.cantidad + (o.contenedor ? pesoContenidoCargaKg(estado, o) : 0)}
      extra={pos.extra ?? (o.contenedor ? <ContenidoBolsa bolsa={o} ve={puedeVerContenido(estado, actor, o)} /> : undefined)}
      ayuda={pos.ayuda ?? ayudaDe(o, !!huecoAlEquipar(estado, o, rol?.tipo === 'jugador' ? rol.personajeId : null))}
    />
  );
  if (!puestos.length) {
    return <div ref={ref} className="tt-grupo" style={{ left, top }}>{tarjeta}</div>;
  }
  const equipados = puestos.map((x) => (
    <div key={x.id} className="tt-equipado" aria-label={`Equipado ahora: ${x.nombre}`}>
      <span className="tt-rotulo">Equipado</span>
      <TarjetaObjeto objeto={x} className="panel to-flotante to-grupo" style={{ maxHeight: maxHeight - ROTULO }} pesoKg={x.pesoKg * x.cantidad} />
    </div>
  ));
  return (
    <div ref={ref} className="tt-grupo" style={{ left, top, gap: HUECO }}>
      {aDerecha ? <>{tarjeta}{equipados}</> : <>{equipados.reverse()}{tarjeta}</>}
    </div>
  );
}

/** Vista previa de lo que lleva una bolsa: sus casillas en pequeño, cuántos objetos y cuánto pesan. */
function ContenidoBolsa({ bolsa, ve }: { bolsa: Objeto; ve: boolean }) {
  const { estado } = useCofre();
  const c = bolsa.contenedor!;
  if (!ve) {
    return <div className="tt-bolsa privada"><Icono d={CANDADO} size={16} />Privada: solo {nombreReservado(estado, bolsa.privadaPara)} ve lo que lleva</div>;
  }
  const dentro = contenidoDe(estado, bolsa.id);
  const real = pesoContenidoKg(estado, bolsa.id);
  return (
    <div className="tt-bolsa">
      <div className="tt-fila">
        <span>{dentro.length ? `${dentro.length}${c.capacidad ? ` / ${c.capacidad}` : ''} dentro` : 'Vacía'}</span>
        {usa(estado, 'peso') && <span>{fmtKg(real)} kg{c.magica ? ` · cuenta ${fmtKg(pesoContenidoCargaKg(estado, bolsa))} kg (mágica)` : ''}</span>}
      </div>
      {dentro.length > 0 && (
        <div className="tt-bolsa-rejilla">
          {dentro.slice(0, 18).map((x) => <Ranura key={x.id} objeto={x} aria-hidden="true" />)}
          {dentro.length > 18 && <span className="tt-mas">+{dentro.length - 18}</span>}
        </div>
      )}
    </div>
  );
}

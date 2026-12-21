// La vista previa de un objeto al pasar el ratón por su ranura (Individual, Grupo, bolsas): la tarjeta común de los
// objetos (TarjetaObjeto.tsx), con lo que lleva dentro si es una bolsa y las indicaciones de ratón aparte, al final.
// Nunca es más alta que el lienzo: el cuerpo se desplaza dentro. Se puede pasar el ratón de la ranura a la tarjeta sin
// que se cierre, para leerla entera con la rueda. Si el objeto se equipa, al lado sale la tarjeta de lo que ya llevas en
// ese hueco, con el rótulo «Equipado» (compararEquipo.ts), como en Baldur's Gate 3.

import { createContext, forwardRef, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { equipadosAComparar, huecoAlEquipar } from '../domain/compararEquipo';
import { nombreReservado, puedeVerContenido } from '../domain/contenedores';
import { contenidoDe, fmtKg, pesoContenidoCargaKg, pesoContenidoKg } from '../domain/reglas';
import type { Objeto } from '../domain/tipos';
import { usable } from '../domain/uso';
import { useCofre } from '../store/cofre';
import { useArrastre } from './arrastre';
import { useLienzo } from './lienzo';
import { CANDADO, Icono, Ranura } from './piezas';
import { TarjetaObjeto } from './TarjetaObjeto';

/** `ayuda` y `extra`: para quien enseña un objeto que no es del inventario (el escaparate de una tienda: su precio). */
type Extra = { ayuda?: string; extra?: ReactNode };
type Pos = { objeto: Objeto; x: number; y: number; w: number } & Extra;

/** Lo que hace falta del evento al salir de la ranura: dónde estaba el ratón y la ranura. */
type Salida = { clientX: number; clientY: number; currentTarget: EventTarget | null };
/**
 * `salir`: el ratón deja la ranura. Si sale hacia la tarjeta, espera un momento para dejarle cruzar; si sale hacia
 * cualquier otro lado (o al salir de la tarjeta), se cierra al instante.
 */
const C = createContext<{ mostrar: (o: Objeto, el: Element, x?: Extra) => void; ocultar: () => void; salir: (e?: Salida) => void }>({ mostrar: () => {}, ocultar: () => {}, salir: () => {} });
export const useTooltip = () => useContext(C);

const ANCHO = 392;
/** Lo que ocupa arriba la barra de pestañas: la tarjeta no la tapa. */
const ARRIBA = 84;
const MARGEN = 14;
/** Tiempo para cruzar de la ranura a la tarjeta (solo si el ratón sale hacia ella). */
const GRACIA = 160;
/** Separación entre la tarjeta del objeto y la de lo equipado. */
const HUECO = 10;
/** Lo que ocupa el rótulo «Equipado» encima de su tarjeta. */
const ROTULO = 26;

export function TooltipProvider({ lienzo, escala, children }: { lienzo: RefObject<HTMLDivElement>; escala: number; children: ReactNode }) {
  const [pos, setPos] = useState<Pos | null>(null);
  const { arrastre } = useArrastre();
  const espera = useRef<number | undefined>(undefined);
  const tarjeta = useRef<HTMLDivElement>(null);

  const mostrar = useCallback((objeto: Objeto, el: Element, x?: Extra) => {
    const base = lienzo.current?.getBoundingClientRect();
    if (!base) return;
    window.clearTimeout(espera.current);
    const r = el.getBoundingClientRect();
    setPos({ objeto, x: (r.left - base.left) / escala, y: (r.top - base.top) / escala, w: r.width / escala, ...x });
  }, [lienzo, escala]);

  const ocultar = useCallback(() => { window.clearTimeout(espera.current); setPos(null); }, []);
  const salir = useCallback((e?: Salida) => {
    window.clearTimeout(espera.current);
    if (!e || haciaLaTarjeta(e, tarjeta.current)) espera.current = window.setTimeout(() => setPos(null), GRACIA);
    else setPos(null);
  }, []);
  const salirDeTarjeta = useCallback(() => { window.clearTimeout(espera.current); setPos(null); }, []);
  const quedarse = useCallback(() => window.clearTimeout(espera.current), []);
  const api = useMemo(() => ({ mostrar, ocultar, salir }), [mostrar, ocultar, salir]);

  return (
    <C.Provider value={api}>
      {children}
      {pos && !arrastre && <VistaPrevia ref={tarjeta} pos={pos} onEntrar={quedarse} onSalir={salirDeTarjeta} />}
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

/**
 * Si el ratón ha salido de la ranura por el lado de la tarjeta y a su altura: va a leerla, así que hay que dejarle
 * cruzar el hueco. Si sale por otro lado, la tarjeta sobra ya.
 */
function haciaLaTarjeta(e: Salida, t: HTMLElement | null): boolean {
  const el = e.currentTarget instanceof Element ? e.currentTarget : null;
  if (!t || !el) return false;
  const r = el.getBoundingClientRect();
  const c = t.getBoundingClientRect();
  if (e.clientY < c.top || e.clientY > c.bottom) return false;
  return c.left >= r.right - 1 ? e.clientX >= r.right - 2 : c.right <= r.left + 1 ? e.clientX <= r.left + 2 : true;
}

const VistaPrevia = forwardRef<HTMLDivElement, { pos: Pos; onEntrar: () => void; onSalir: () => void }>(function VistaPrevia({ pos, onEntrar, onSalir }, ref) {
  const { ancho, alto } = useLienzo();
  const { estado, actor, rol } = useCofre();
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
    const h = ref && typeof ref === 'object' ? ref.current?.offsetHeight ?? 0 : 0;
    setTop(Math.max(ARRIBA, Math.min(pos.y - 20, alto - MARGEN - h)));
  }, [pos.y, alto, o, puestos.length]);

  const maxHeight = alto - ARRIBA - MARGEN;
  const tarjeta = (
    <TarjetaObjeto
      key={o.id} role="tooltip" objeto={o} className={`panel to-flotante${puestos.length ? ' to-grupo' : ''}`}
      style={puestos.length ? { maxHeight: maxHeight - ROTULO, marginTop: ROTULO } : { maxHeight }}
      pesoKg={o.pesoKg * o.cantidad + (o.contenedor ? pesoContenidoCargaKg(estado, o) : 0)}
      extra={pos.extra ?? (o.contenedor ? <ContenidoBolsa bolsa={o} ve={puedeVerContenido(estado, actor, o)} /> : undefined)}
      ayuda={pos.ayuda ?? ayudaDe(o, !!huecoAlEquipar(estado, o, rol?.tipo === 'jugador' ? rol.personajeId : null))}
    />
  );
  if (!puestos.length) {
    return <div ref={ref} className="tt-grupo" style={{ left, top }} onPointerEnter={onEntrar} onPointerLeave={onSalir}>{tarjeta}</div>;
  }
  const equipados = puestos.map((x) => (
    <div key={x.id} className="tt-equipado" aria-label={`Equipado ahora: ${x.nombre}`}>
      <span className="tt-rotulo">Equipado</span>
      <TarjetaObjeto objeto={x} className="panel to-flotante to-grupo" style={{ maxHeight: maxHeight - ROTULO }} pesoKg={x.pesoKg * x.cantidad} />
    </div>
  ));
  return (
    <div ref={ref} className="tt-grupo" style={{ left, top, gap: HUECO }} onPointerEnter={onEntrar} onPointerLeave={onSalir}>
      {aDerecha ? <>{tarjeta}{equipados}</> : <>{equipados.reverse()}{tarjeta}</>}
    </div>
  );
});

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
        <span>{fmtKg(real)} kg{c.magica ? ` · cuenta ${fmtKg(pesoContenidoCargaKg(estado, bolsa))} kg (mágica)` : ''}</span>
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

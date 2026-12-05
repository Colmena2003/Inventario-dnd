// Tiendas y trueque (C-7, C5 del Listado C). Decidido con la dueña el 2026-12-02:
//   · una tienda es de un PNJ del registro de la party (o sin vendedor) y vende una lista de objetos de la biblioteca,
//     cada uno con su precio y cuántos quedan; al comprar se crea el objeto en el inventario;
//   · la party solo la ve cuando el Máster la abre;
//   · un jugador junta en su cesta lo que compra y lo que vende (de su inventario), elige con qué paga (sus monedas o el
//     tesoro común) y propone un trato, con otro precio si quiere regatear;
//   · el trato se guarda hasta que el Máster lo ve: lo acepta, lo rechaza o contraoferta; si contraoferta, el jugador
//     acepta, rechaza u ofrece otro precio;
//   · lo que vende un jugador se paga, por defecto, a la mitad de su valor (`ventaPct` de la tienda, editable);
//   · (2026-12-02, segunda vuelta) al vender, el jugador puede no poner precio: lo dice el vendedor; el trato se sigue
//     en directo en una ventanita (ui/TratoEnDirecto.tsx) y toda tienda tiene su vendedor;
//   · al aceptar el último, las monedas, los objetos y las existencias cambian en la misma acción, y con tablas en la
//     misma transacción del servidor (aplicar_accion): un trato se hace entero o no se hace. No se deshace con «Deshacer».
// Todo en piezas de cobre (pc) para no perder céntimos. Puro.

import { aMonedaAlta, CERO, CLAVES, valorPc, VALOR_PC, type Bolsa, type ClaveMoneda } from './monedas';
import type { DatosFicha, Monedas, Objeto } from './tipos';

export interface Articulo {
  id: string;
  /** El objeto que se compra, tal como sale de la biblioteca o del compendio (al comprarlo se crea con esto). */
  datos: DatosFicha;
  /** Precio por unidad, en piezas de oro (puede llevar decimales: 0,5 po = 5 pp). */
  precioPo: number;
  /** Cuántos quedan; sin él, sin límite. */
  quedan?: number;
}

export interface Tienda {
  id: string;
  nombre: string;
  /** El vendedor: una persona del registro de la party (conocidos.ts). Desde 2026-12-02 toda tienda nueva o cambiada
   *  lleva el suyo; las de antes sin él se ven «Sin vendedor» hasta que el Máster se lo ponga. */
  vendedorId?: string;
  /** Solo la ve la party si está abierta. */
  abierta?: boolean;
  /** Lo que paga por lo que le venden, en % de su valor (50 por defecto). */
  ventaPct?: number;
  articulos: Articulo[];
  notas?: string;
  creada: number;
  actualizada: number;
}

export type EstadoTrato = 'propuesto' | 'contraoferta' | 'cerrado' | 'rechazado' | 'cancelado';

export interface Trato {
  id: string;
  tiendaId: string;
  /** El personaje que trata. */
  personajeId: string;
  pagaCon: 'personaje' | 'tesoro';
  compra: { articuloId: string; cantidad: number }[];
  vende: { objetoId: string; cantidad: number }[];
  /** El precio justo y la oferta del jugador, en pc (negativo: la tienda paga). */
  justoPc: number;
  ofertaPc: number;
  /** El jugador no pone precio: espera a que el vendedor (el Máster) diga cuánto da o cuánto pide. */
  sinPrecio?: boolean;
  contraofertaPc?: number;
  /** Lo que sacó en Persuasión al regatear, si tiró. */
  persuasion?: number;
  estado: EstadoTrato;
  /** Lo vendido, tal como se llamaba al cerrar (los objetos ya no están para leer su nombre). */
  vendido?: string[];
  /** Precio final, cuando se cierra. */
  precioPc?: number;
  creada: number;
  actualizada: number;
}

export const VENTA_PCT = 50;
export const ARTICULOS_MAX = 200;
export const TIENDAS_MAX = 100;
export const LINEAS_MAX = 40;
export const pcDePo = (po: number) => Math.round(po * VALOR_PC.po);

/** Lo que paga la tienda por un objeto (por unidad), en pc. */
export const precioVentaPc = (t: Pick<Tienda, 'ventaPct'>, o: Pick<Objeto, 'valorPo'>) => Math.floor((pcDePo(o.valorPo ?? 0) * (t.ventaPct ?? VENTA_PCT)) / 100);

/** El precio justo de un trato, en pc: lo que se compra menos lo que se vende. */
export function precioJusto(t: Tienda, objetos: Objeto[], compra: Trato['compra'], vende: Trato['vende']): number {
  const c = compra.reduce((s, x) => s + pcDePo(t.articulos.find((a) => a.id === x.articuloId)?.precioPo ?? 0) * x.cantidad, 0);
  const v = vende.reduce((s, x) => { const o = objetos.find((y) => y.id === x.objetoId); return s + (o ? precioVentaPc(t, o) * x.cantidad : 0); }, 0);
  return c - v;
}

/** «12 po 5 pp», «7 pc»: un precio en pc, en monedas de oro, plata y cobre. */
export function textoPc(pc: number): string {
  const n = Math.abs(Math.round(pc));
  const po = Math.floor(n / 100); const pp = Math.floor((n % 100) / 10); const c = n % 10;
  const t = [po ? `${po} po` : '', pp ? `${pp} pp` : '', c ? `${c} pc` : ''].filter(Boolean).join(' ') || '0 po';
  return pc < 0 ? `-${t}` : t;
}

/** La bolsa con la que paga un trato. */
export const bolsaDe = (t: Pick<Trato, 'pagaCon' | 'personajeId'>): Bolsa => (t.pagaCon === 'tesoro' ? 'tesoro' : { personajeId: t.personajeId });

/**
 * Monedas para entregar `pc` (la vuelta, o lo que paga la tienda): oro, plata y cobre, pero solo las que usa la campaña
 * (decidido por la dueña el 2026-12-05). Lo que no llega a la más pequeña se lo queda la tienda, como un mercader que no
 * tiene monedas más pequeñas: antes llegaba en plata o cobre que no se veían en ninguna parte.
 */
export function cobroEn(pc: number, activas: ClaveMoneda[] = CLAVES): Monedas {
  const comunes = activas.filter((k) => k === 'po' || k === 'pp' || k === 'pc');
  return aMonedaAlta(pc, comunes.length ? comunes : activas);
}

/**
 * Cómo cambia una bolsa al pagar `pc`: se gasta de la moneda más baja a la más alta hasta cubrirlo y la vuelta entra en
 * oro, plata y cobre (las que use la campaña). Con `pc` negativo (paga la tienda) entra lo que toca. null si no llega.
 */
export function deltaPago(bolsa: Monedas, pc: number, activas: ClaveMoneda[] = CLAVES): Monedas | null {
  if (pc < 0) return cobroEn(-pc, activas);
  if (pc === 0) return { ...CERO };
  if (valorPc(bolsa) < pc) return null;
  const sale: Monedas = { ...CERO };
  let pagado = 0;
  for (const k of ['pc', 'pp', 'pe', 'po', 'ppt'] as (keyof Monedas)[]) {
    const n = Math.min(bolsa[k], Math.ceil((pc - pagado) / VALOR_PC[k]));
    sale[k] = n;
    pagado += n * VALOR_PC[k];
    if (pagado >= pc) break;
  }
  const vuelta = cobroEn(pagado - pc, activas);
  return Object.fromEntries((Object.keys(CERO) as (keyof Monedas)[]).map((k) => [k, vuelta[k] - sale[k]])) as Monedas;
}

/** La tienda tal como la ve un jugador (null si está cerrada): el Máster las ve todas. */
export const tiendaPara = (t: Tienda, esDm: boolean) => (esDm || t.abierta ? t : null);

/** Los tratos que ve cada uno: el Máster todos; un jugador, los de su personaje. */
export const tratoPara = (t: Trato, esDm: boolean, personajes: string[]) => esDm || personajes.includes(t.personajeId);

/** Las columnas de lectura de sus filas (A1.3): la tienda cerrada solo la ve el Máster; el trato, él y quien trata. */
export const columnasTienda = (t: Pick<Tienda, 'abierta'>) => ({ acceso: t.abierta ? 'observador' : 'ninguno' });
export const columnasTrato = (t: Pick<Trato, 'personajeId'>) => ({ acceso: 'ninguno', para: t.personajeId });

/** Lo que espera respuesta de quién: el Máster contesta a lo propuesto; el jugador, a la contraoferta. */
export const esperaA = (t: Pick<Trato, 'estado'>): 'dm' | 'jugador' | null => (t.estado === 'propuesto' ? 'dm' : t.estado === 'contraoferta' ? 'jugador' : null);

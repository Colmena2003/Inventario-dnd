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

import { norm } from './texto';
import { aMonedaAlta, CERO, CLAVES, valorPc, VALOR_PC, type Bolsa, type ClaveMoneda } from './monedas';
import type { SitioMapa } from './cosasMapa';
import type { DatosFicha, Estado, Monedas, Objeto } from './tipos';
import type { EfectoTirada, HechaTirada, SecretoTirada, TiradaHecha, TiradaTienda } from './tiradasTienda';

export interface Articulo {
  id: string;
  /** El objeto que se compra, tal como sale de la biblioteca o del compendio (al comprarlo se crea con esto). */
  datos: DatosFicha;
  /** Precio por unidad, en piezas de oro (puede llevar decimales: 0,5 po = 5 pp). */
  precioPo: number;
  /** Cuántos quedan; sin él, sin límite. */
  quedan?: number;
  /** La ficha de la biblioteca de la que sale (escaparate, 2026-12-12): si es secreta, solo va a la trastienda. */
  fichaId?: string;
  /** Reposición (2026-12-21): cada día nuevo del reloj de la campaña vuelve a haber al menos tantos. */
  repone?: number;
}

/** El vendedor escrito en la propia tienda (escaparate, 2026-12-12): nombre, oficio, imagen. La party lo apunta en
 *  «Personajes conocidos» con un botón (sin duplicar); hasta entonces no está en el registro. */
export interface Vendedor {
  nombre: string;
  oficio?: string;
  imagenUrl?: string;
}

/** Los tres diseños del escaparate (diseno/Tiendas.dc.html): mismas zonas, distinto aspecto. */
export const DISENOS = ['taller', 'mercado', 'torre'] as const;
export type DisenoTienda = (typeof DISENOS)[number];
export const NOMBRE_DISENO: Record<DisenoTienda, string> = { taller: 'Taller de piedra', mercado: 'Puesto de mercado', torre: 'Torre arcana' };

/** Reputación de la party en una ciudad: la comparten todas sus tiendas. */
export const NIVELES_REPUTACION = ['hostil', 'neutral', 'amistosa', 'venerada'] as const;
export type NivelReputacion = (typeof NIVELES_REPUTACION)[number];
export const NOMBRE_REPUTACION: Record<NivelReputacion, string> = { hostil: 'Hostil', neutral: 'Neutral', amistosa: 'Amistosa', venerada: 'Venerada' };
/** Regla de mesa por defecto (encargo de la dueña, 2026-12-11): recargo (+) o descuento (−) en lo que se compra. */
export const PCT_REPUTACION: Record<NivelReputacion, number> = { hostil: 25, neutral: 0, amistosa: -10, venerada: -20 };

/** Las reglas de las tiendas de la campaña (en `party.reglas.tiendas`): los porcentajes y la reputación por ciudad. */
export interface ReglasTiendas {
  pct?: Partial<Record<NivelReputacion, number>>;
  ciudades?: Record<string, NivelReputacion>;
}

/**
 * Qué hace falta para entrar en la trastienda: una reputación mínima o superar una tirada. La CD solo va en la fila de la
 * trastienda, que no llega a los jugadores mientras está cerrada: en la tienda queda el requisito sin ella (lo que ve el
 * jugador en la puerta). Las tiendas guardadas antes del 2026-12-17 la llevan aún en la tienda hasta que se guarden.
 */
export type RequisitoTrastienda =
  | { tipo: 'reputacion'; nivel: NivelReputacion }
  | { tipo: 'tirada'; habilidad: string; cd?: number };

/** Lo que se contrata en una tienda además de comprar (2026-12-21). Curación e identificar se hacen solos al aceptarlos
 *  el Máster; los demás («un mensajero», «una noche en la posada») los resuelve el Máster a mano. */
export const TIPOS_SERVICIO = ['curacion', 'identificar', 'otro'] as const;
export type TipoServicio = (typeof TIPOS_SERVICIO)[number];
export const NOMBRE_TIPO_SERVICIO: Record<TipoServicio, string> = { curacion: 'Curación', identificar: 'Identificar un objeto', otro: 'Otro' };
export const SERVICIOS_MAX = 30;

export interface Servicio {
  id: string;
  nombre: string;
  tipo: TipoServicio;
  /** Precio, en piezas de oro (puede llevar decimales). */
  precioPo: number;
  descripcion?: string;
}

/** Una rebaja de la tienda (2026-12-21): un descuento en % que se suma al de la reputación. Sin categoría vale para
 *  todo (servicios incluidos); sin personaje, para toda la party. */
export interface Rebaja {
  id: string;
  /** Descuento, de 1 a 90. */
  pct: number;
  categoria?: CategoriaTienda;
  personajeId?: string;
}
export const REBAJAS_MAX = 20;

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
  /** Lo que se contrata aquí (curación, identificar…). */
  servicios?: Servicio[];
  /** Rebajas (por categoría, por personaje o de todo). En la trastienda valen las de su tienda. */
  rebajas?: Rebaja[];
  /** El último día del reloj en que se repusieron los artículos con `repone`. */
  repuestaDia?: number;
  notas?: string;
  // ── Escaparate (2026-12-12) ──
  /** Ciudad: la reputación de la party es la de su ciudad. */
  ciudad?: string;
  diseno?: DisenoTienda;
  /** Lo que dice el vendedor al entrar. */
  frase?: string;
  /** Imagen de fondo del escaparate y del trueque (2026-12-25): la pone el Máster y la ven todos. */
  fondoUrl?: string;
  /** El vendedor escrito aquí (las tiendas de antes lo tienen en `vendedorId`). */
  vendedor?: Vendedor;
  /** Tiene trastienda (lo pone la acción al guardar): el jugador ve la puerta aunque no le llegue lo de dentro. */
  conTrastienda?: boolean;
  /** Requisito de la trastienda (si tiene). */
  requisito?: RequisitoTrastienda;
  /** Los trueques en marcha aquí (quién trata), para que los compañeros puedan ayudar (fase 5). Lo apunta la app del
   *  Máster (sincronizar-trueques): los compañeros no ven el trueque, que es solo del que trata. */
  truecan?: { truequeId: string; personajeId: string }[];
  /** Si es la trastienda de otra tienda: su id. Va en otra fila para que lo de dentro no llegue a los jugadores
   *  mientras esté cerrada (`abierta`); no sale en la lista de tiendas. */
  de?: string;
  /** Su vendedor, puesto en el mapa (cosasMapa.ts): un clic en él abre la tienda. */
  mapa?: SitioMapa;
  /** O la lleva una criatura del mapa (el id de la instancia): su ficha es la vendedora y la tienda va con ella. */
  enCriatura?: string;
  // ── Tiradas de habilidad (2026-12-25, tiradasTienda.ts) ──
  /** Las tiradas que el Máster pone en la tienda, lo público (la CD y lo que pasa van en la fila secreta). Solo las cambian
   *  sus acciones: guardar la tienda desde el editor las deja como estaban. */
  tiradas?: TiradaTienda[];
  /** Descuentos o recargos ganados con esas tiradas, por personaje (los cuenta `pctPara`). */
  efectos?: EfectoTirada[];
  /** Solo en la fila secreta de las tiradas (`idSecretoTiradas`): la CD o el %, lo que pasa, y las ya resueltas. */
  secretoTiradas?: SecretoTirada[];
  hechas?: HechaTirada[];
  creada: number;
  actualizada: number;
}

/** Un trueque sin nada en ninguna de las dos ofertas: no hay trato que aceptar. */
export const truequeVacio = (x: Pick<Trato, 'compra' | 'vende' | 'trueque'>): boolean =>
  !x.compra.length && !x.vende.length && !x.trueque?.pcDm && !x.trueque?.pcJug && !x.trueque?.ayudas?.length;

/** El trueque que un jugador deja sin haber puesto nada: se cierra al salir de la tienda y no se cuenta como un trato. */
export const truequeSinUsar = (x: Pick<Trato, 'estado' | 'compra' | 'vende' | 'trueque'>): boolean => !!x.trueque && x.estado === 'cancelado' && truequeVacio(x);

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
  /** No es un trato: es llamar a la puerta de la trastienda (fase 3). Va como trato porque es lo que el jugador puede
   *  escribir en el servidor sin SQL nuevo. `pide`: espera al Máster; `tirada`: el Máster pide una tirada; `tirado`:
   *  el jugador ya tiró (`total`). Abierta, el trato queda «cerrado»; negada, «rechazado». La CD no va aquí (el jugador
   *  ve su trato): la sabe el Máster por el requisito (`cdDeLlamada`); solo la llevan las llamadas de antes del 2026-12-17. */
  puerta?: { paso: 'pide' | 'tirada' | 'tirado'; habilidad?: string; cd?: number; total?: number };
  /** Trueque (fase 4): la oferta del Máster son `compra` (de las existencias) y `pcDm`; la del jugador, `vende` (de su
   *  inventario) y `pcJug`. Se cierra cuando aceptan los dos; cualquier cambio de oferta quita las dos aceptaciones. */
  trueque?: { pcDm: number; pcJug: number; aceptaDm?: boolean; aceptaJug?: boolean; ayudas?: Ayudado[] };
  /** Ayuda de un compañero a un trueque (fase 5): fila propia del compañero (`personajeId`), que el servidor le deja
   *  escribir. La app del Máster copia sus líneas al trueque (`trueque.ayudas`) y las cierra con él. */
  ayuda?: { truequeId: string; lineas: LineaAyuda[] };
  /** Un servicio contratado (no se compra ni se vende nada): `objetoId`, el objeto que se identifica. El nombre y el
   *  tipo se copian al contratarlo, por si el Máster lo cambia o lo quita de la tienda. */
  servicio?: { servicioId: string; nombre: string; tipo: TipoServicio; objetoId?: string };
  /** Compra al precio marcado desde el escaparate (sin regatear): se cierra en el acto. */
  alPrecio?: boolean;
  /** El jugador no pone precio: espera a que el vendedor (el Máster) diga cuánto da o cuánto pide. */
  sinPrecio?: boolean;
  contraofertaPc?: number;
  /** Lo que sacó en Persuasión al regatear, si tiró. */
  persuasion?: number;
  /** No es un trato: es una tirada de habilidad en la tienda (tiradasTienda.ts). La escribe el jugador en su fila y la
   *  resuelve la app del Máster (`resultado`); propuesto = esperando al Máster, cerrado = resuelta, rechazado = no cuenta. */
  tiradaTienda?: TiradaHecha;
  estado: EstadoTrato;
  /** Lo vendido, tal como se llamaba al cerrar (los objetos ya no están para leer su nombre). */
  vendido?: string[];
  /** Lo comprado, tal como se llamaba al cerrar (el artículo puede salir de la tienda después). Los de antes del
   *  2026-12-21 no lo llevan: el historial lo busca en la tienda. */
  comprado?: string[];
  /** Precio final, cuando se cierra. */
  precioPc?: number;
  creada: number;
  actualizada: number;
}

/** Un objeto que pasa un compañero: «Para el trato» (lo cede: cuenta en la oferta del que trata) o «Véndelo por mí»
 *  (la tienda se lo paga a su dueño). Sigue siendo suyo hasta que se cierra el trato. */
export type ModoAyuda = 'trato' | 'vende';
export interface LineaAyuda { objetoId: string; cantidad: number; modo: ModoAyuda }
/** Copia en el trueque de una línea de ayuda, con su dueño y el nombre (el que trata no lee la fila del compañero). */
export interface Ayudado extends LineaAyuda { personajeId: string; nombre: string }

export const VENTA_PCT = 50;
export const ARTICULOS_MAX = 200;
export const TIENDAS_MAX = 100;
export const LINEAS_MAX = 40;
export const pcDePo = (po: number) => Math.round(po * VALOR_PC.po);

/** Lo que paga la tienda por un objeto (por unidad), en pc. */
export const precioVentaPc = (t: Pick<Tienda, 'ventaPct'>, o: Pick<Objeto, 'valorPo'> & Partial<Pick<Objeto, 'rareza' | 'tipo' | 'categoria'>>) =>
  Math.floor((pcDePo(valorDeVentaPo(o)) * (t.ventaPct ?? VENTA_PCT)) / 100);

/**
 * Lo que vale para venderlo, en po: su precio o, si el compendio no lo trae (82 pociones y aceites a 0), el de su rareza, como
 * al ponerlo en una tienda (`precioSugeridoPo`). Lo común que no es poción ni pergamino y no tiene precio sigue sin valer nada.
 */
function valorDeVentaPo(o: Pick<Objeto, 'valorPo'> & Partial<Pick<Objeto, 'rareza' | 'tipo' | 'categoria'>>): number {
  if (o.valorPo && o.valorPo > 0) return o.valorPo;
  const consumible = o.tipo === 'pocion' || o.tipo === 'pergamino' || o.categoria === 'Pociones' || o.categoria === 'Pergaminos';
  return o.rareza && (consumible || o.rareza !== 'común') ? precioSugeridoPo(o) : 0;
}

/** Lo que cuesta un artículo (por unidad, en pc) con el recargo o descuento de la reputación (`pct`). */
export const precioConPct = (precioPo: number, pct = 0) => Math.round((pcDePo(precioPo) * (100 + pct)) / 100);

/** El recargo o descuento: el mismo para todo, o el de cada artículo (con las rebajas: `pctPara`). */
export type Pct = number | ((a: Articulo | undefined) => number);
export const pctDe = (pct: Pct, a: Articulo | undefined) => (typeof pct === 'function' ? pct(a) : pct);
const precioLinea = (t: Tienda, id: string, pct: Pct) => { const a = t.articulos.find((y) => y.id === id); return precioConPct(a?.precioPo ?? 0, pctDe(pct, a)); };

/** El precio justo de un trato, en pc: lo que se compra (con la reputación y las rebajas, `pct`) menos lo que se vende. */
export function precioJusto(t: Tienda, objetos: Objeto[], compra: Trato['compra'], vende: Trato['vende'], pct: Pct = 0): number {
  const c = compra.reduce((s, x) => s + precioLinea(t, x.articuloId, pct) * x.cantidad, 0);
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
export const esperaA = (t: Pick<Trato, 'estado' | 'puerta' | 'trueque' | 'ayuda' | 'tiradaTienda'>): 'dm' | 'jugador' | null => (t.puerta || t.trueque || t.ayuda || t.tiradaTienda ? null : t.estado === 'propuesto' ? 'dm' : t.estado === 'contraoferta' ? 'jugador' : null);

// ── Escaparate (2026-12-12) ──

/** Las reglas de tiendas de la campaña, con los porcentajes por defecto donde falten. */
export function reglasTiendas(e: Pick<Estado, 'party'>): { pct: Record<NivelReputacion, number>; ciudades: Record<string, NivelReputacion> } {
  const r = e.party.reglas?.tiendas;
  return { pct: { ...PCT_REPUTACION, ...(r?.pct ?? {}) }, ciudades: r?.ciudades ?? {} };
}

/** La ciudad como clave: sin espacios de más y sin distinguir mayúsculas («Puerto Ámbar» = «puerto ámbar »). */
export const claveCiudad = (c: string) => c.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

/** La reputación de la party en una ciudad (neutral si no hay nada apuntado o la tienda no tiene ciudad). */
export function reputacionEn(e: Pick<Estado, 'party'>, ciudad: string | undefined): NivelReputacion {
  if (!ciudad?.trim()) return 'neutral';
  return reglasTiendas(e).ciudades[claveCiudad(ciudad)] ?? 'neutral';
}

/** El recargo (+) o descuento (−) en % de una tienda por la reputación en su ciudad. */
export const pctTienda = (e: Pick<Estado, 'party'>, t: Pick<Tienda, 'ciudad'>) => reglasTiendas(e).pct[reputacionEn(e, t.ciudad)];

/** Las rebajas que tocan a un artículo (o, sin artículo, a un servicio) para un personaje: las de su tienda. */
export function rebajasDe(t: Pick<Tienda, 'rebajas'>, a: Pick<Articulo, 'datos'> | undefined, personajeId?: string): Rebaja[] {
  const cat = a ? categoriaTienda(a.datos) : undefined;
  return (t.rebajas ?? []).filter((r) => (!r.categoria || r.categoria === cat) && (!r.personajeId || r.personajeId === personajeId));
}

/** Lo que la app sabe de un objeto mágico: una rareza que no es común, un +1, sintonía o cargas. */
const esMagico = (d: Pick<Articulo['datos'], 'rareza' | 'bonoMagico' | 'requiereSintonizacion'>) => (!!d.rareza && d.rareza !== 'común') || !!d.bonoMagico || !!d.requiereSintonizacion;

/** El % de cada artículo de una tienda para un personaje: la reputación de la ciudad menos sus rebajas (como mucho,
 *  un 90 % de descuento). Las rebajas de una trastienda son las de su tienda. */
export function pctPara(e: Pick<Estado, 'party' | 'tiendas'> & Partial<Pick<Estado, 'personajes'>>, t: Tienda, personajeId?: string): (a: Articulo | undefined) => number {
  const madre = (t.de && (e.tiendas ?? []).find((y) => y.id === t.de)) || t;
  const base = pctTienda(e, madre);
  // [2024] Crafter: «Whenever you buy a nonmagical item, you receive a 20 percent discount on it»
  const artesano = e.personajes?.find((p) => p.id === personajeId)?.habilidades?.some((h) => h.tipo === 'dote' && norm(h.nombre) === 'crafter');
  // Lo ganado (o perdido) con las tiradas de la tienda (tiradasTienda.ts): + descuento, − recargo
  const tiradas = personajeId ? (madre.efectos ?? []).filter((x) => x.personajeId === personajeId).reduce((s, x) => s + x.descuento, 0) : 0;
  return (a) => Math.max(-90, base - rebajasDe(madre, a, personajeId).reduce((s, r) => s + r.pct, 0) - tiradas - (artesano && a && !esMagico(a.datos) ? 20 : 0));
}

/** Repone las tiendas al empezar un día nuevo del reloj: cada artículo con `repone` vuelve a tener al menos tantos.
 *  Devuelve la misma lista si no cambia nada. */
export function reponerTiendas(l: Tienda[], dia: number): Tienda[] {
  let cambia = false;
  const nueva = l.map((t) => {
    if (!t.articulos.some((a) => a.repone != null) || (t.repuestaDia ?? 0) >= dia) return t;
    cambia = true;
    return { ...t, repuestaDia: dia, articulos: t.articulos.map((a) => (a.repone != null && (a.quedan ?? Infinity) < a.repone ? { ...a, quedan: a.repone } : a)) };
  });
  return cambia ? nueva : l;
}

/** Hay algo que reponer ese día. Sin tiendas, nunca: comparar dos listas vacías distintas daba siempre que sí, y la web del
 *  Máster se quedaba repitiendo la acción sin parar. */
export const tocaReponer = (l: Tienda[] | undefined, dia: number) => !!l?.length && reponerTiendas(l, dia) !== l;

/** Las tiendas que salen en la lista: todas menos las trastiendas (van con su tienda). */
export const tiendasDeLista = (l: Tienda[]) => l.filter((t) => !t.de);

/** La trastienda de una tienda, si tiene (el jugador solo la recibe cuando está abierta). La fila secreta de las tiradas
 *  también lleva `de`, pero no es una trastienda. */
export const trastiendaDe = (l: Tienda[], t: Pick<Tienda, 'id'>) => l.find((x) => x.de === t.id && x.id !== `${t.id}~tiradas`);

/** La CD de la trastienda cuando no hay una puesta (y la de pedir tirada con un requisito de reputación). */
export const CD_TRASTIENDA = 15;

/** El requisito entero (con la CD): el de la trastienda o, en las tiendas de antes, el de la tienda. */
export const requisitoCompleto = (l: Tienda[], t: Tienda): RequisitoTrastienda | undefined => trastiendaDe(l, t)?.requisito ?? t.requisito;

/** El requisito tal como lo ve el jugador en la tienda: sin la CD. */
export const requisitoPublico = (r: RequisitoTrastienda | undefined): RequisitoTrastienda | undefined =>
  r?.tipo === 'tirada' ? { tipo: 'tirada', habilidad: r.habilidad } : r;

/** La CD de la tirada de una llamada a la puerta: la que se pidió (llamadas de antes) o la del requisito (solo el Máster). */
export function cdDeLlamada(l: Tienda[], t: Tienda, x: Pick<Trato, 'puerta'>): number {
  if (x.puerta?.cd != null) return x.puerta.cd;
  const r = requisitoCompleto(l, t);
  return r?.tipo === 'tirada' && r.cd != null ? r.cd : CD_TRASTIENDA;
}

/** Id de la fila de la trastienda de una tienda. */
export const idTrastienda = (tiendaId: string) => `${tiendaId}~trastienda`;

/** El nombre de quien atiende: el de la tienda o, en las de antes, el del registro de PNJ. */
export function vendedorDe(e: Pick<Estado, 'conocidos'>, t: Pick<Tienda, 'vendedor' | 'vendedorId'>): Vendedor | undefined {
  if (t.vendedor?.nombre) return t.vendedor;
  const c = (e.conocidos ?? []).find((x) => x.id === t.vendedorId);
  return c ? { nombre: c.nombre, ...(c.cargo ? { oficio: c.cargo } : {}), ...(c.imagenUrl ? { imagenUrl: c.imagenUrl } : {}) } : undefined;
}

/** Las zonas del escaparate: cada una enseña una categoría (la trastienda va aparte, en su puerta). */
export const CATEGORIAS_TIENDA = ['marciales', 'sencillas', 'armaduras', 'pociones', 'equipo'] as const;
export type CategoriaTienda = (typeof CATEGORIAS_TIENDA)[number];
export const NOMBRE_CATEGORIA: Record<CategoriaTienda, string> = { marciales: 'Armas marciales', sencillas: 'Armas sencillas', armaduras: 'Armaduras y escudos', pociones: 'Pociones', equipo: 'Equipo y todo lo demás' };

/** En qué zona del escaparate va un objeto. */
export function categoriaTienda(d: Partial<DatosFicha>): CategoriaTienda {
  const arma = d.tipo === 'arma' || (d.tipo == null && d.categoria === 'Armas');
  if (arma && d.tipoArma === 'marcial') return 'marciales';
  if (arma && d.tipoArma === 'sencilla') return 'sencillas';
  if (arma) return 'sencillas';
  if (d.tipo === 'armadura' || d.tipo === 'escudo' || (d.tipo == null && d.categoria === 'Armaduras') || !!d.armadura || d.bonoCa != null) return 'armaduras';
  if (d.tipo === 'pocion' || (d.tipo == null && d.categoria === 'Pociones')) return 'pociones';
  return 'equipo';
}

/** Precio por defecto al poner un objeto a la venta: su valor o, si no tiene (muchos mágicos), uno por rareza
 *  (a medio camino de las horquillas de la Guía del Máster); pociones y pergaminos, a la mitad (se gastan). */
const POR_RAREZA: Record<string, number> = { 'común': 50, 'poco común': 300, raro: 3000, 'muy raro': 30000, legendario: 100000, artefacto: 0 };
export function precioSugeridoPo(d: Partial<DatosFicha>): number {
  if (d.valorPo && d.valorPo > 0) return d.valorPo;
  const base = POR_RAREZA[d.rareza ?? 'común'] ?? 0;
  return d.tipo === 'pocion' || d.tipo === 'pergamino' || d.categoria === 'Pociones' || d.categoria === 'Pergaminos' ? base / 2 : base;
}

/** Los tratos de verdad (sin las llamadas a la puerta de la trastienda). */
export const esTrato = (t: Trato) => !t.puerta && !t.trueque && !t.ayuda && !t.tiradaTienda;

/** La llamada a la puerta que tiene en marcha un personaje en una tienda (si hay). */
export const llamadaDe = (tratos: Trato[], tiendaId: string, personajeId: string) =>
  tratos.find((t) => t.puerta && t.tiendaId === tiendaId && t.personajeId === personajeId && t.estado === 'propuesto');

/** Si la party cumple el requisito de reputación de una tienda (null si no es de reputación). */
export function cumpleReputacion(e: Pick<Estado, 'party'>, t: Pick<Tienda, 'ciudad' | 'requisito'>): boolean | null {
  if (t.requisito?.tipo !== 'reputacion') return null;
  return NIVELES_REPUTACION.indexOf(reputacionEn(e, t.ciudad)) >= NIVELES_REPUTACION.indexOf(t.requisito.nivel);
}

/** El trueque en marcha de un personaje en una tienda (si hay). */
export const truequeDe = (tratos: Trato[], tiendaId: string, personajeId: string) =>
  tratos.find((t) => t.trueque && t.tiendaId === tiendaId && t.personajeId === personajeId && t.estado === 'propuesto');

/** Lo que vale cada oferta de un trueque, en pc: la del Máster, con la reputación; la del jugador, lo que paga la tienda. */
/**
 * ¿Ha dejado de llevarlo quien lo ofreció en un trueque? (Se lo dio a otro o lo metió en otro trato después de ofrecerlo.)
 * Sigue en la oferta, pero no vale nada y el trato no se cierra hasta quitarlo (auditoría 2026-12-26).
 */
export const sueltoDeOferta = (o: Objeto | undefined, personajeId: string) =>
  !o || o.propietario.tipo !== 'personaje' || o.propietario.id !== personajeId;

export function valorTrueque(t: Tienda, objetos: Objeto[], x: Trato, pct: Pct = 0): { dm: number; jugador: number } {
  const dm = x.compra.reduce((s, c) => s + precioLinea(t, c.articuloId, pct) * c.cantidad, 0) + (x.trueque?.pcDm ?? 0);
  // Lo que ya no lleva quien lo ofreció (lo dio o lo vendió después) no vale nada en la oferta (sueltoDeOferta)
  const vale = (id: string, n: number, de: string) => { const o = objetos.find((y) => y.id === id); return o && !sueltoDeOferta(o, de) ? precioVentaPc(t, o) * n : 0; };
  const jugador = x.vende.reduce((s, v) => s + vale(v.objetoId, v.cantidad, x.personajeId), 0) + (x.trueque?.pcJug ?? 0)
    + (x.trueque?.ayudas ?? []).filter((y) => y.modo === 'trato').reduce((s, y) => s + vale(y.objetoId, y.cantidad, y.personajeId), 0);
  return { dm, jugador };
}

// ── Ayuda de los compañeros (fase 5) ──

/** Id de la fila de ayuda de un compañero a un trueque (una por compañero y trueque). */
export const idAyuda = (truequeId: string, personajeId: string) => `${truequeId}~${personajeId}`;

/** Las ayudas en marcha a un trueque (las filas de los compañeros, que solo ve el Máster entero). */
export const ayudasA = (tratos: Trato[], truequeId: string) =>
  tratos.filter((x) => x.ayuda?.truequeId === truequeId && x.estado === 'propuesto');

/** Lo que debería copiar el trueque de sus ayudas: las líneas de objetos que siguen siendo de quien los pasa. */
export function ayudadosDe(e: Pick<Estado, 'tratos' | 'objetos'>, truequeId: string): Ayudado[] {
  const r: Ayudado[] = [];
  for (const x of ayudasA(e.tratos ?? [], truequeId)) {
    for (const l of x.ayuda!.lineas) {
      const o = e.objetos.find((y) => y.id === l.objetoId);
      if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== x.personajeId) continue;
      r.push({ objetoId: l.objetoId, cantidad: Math.min(l.cantidad, o.cantidad), modo: l.modo, personajeId: x.personajeId, nombre: o.nombre });
    }
  }
  return r;
}

const mismasAyudas = (a: Ayudado[] = [], b: Ayudado[] = []) =>
  a.length === b.length && a.every((x, i) => x.objetoId === b[i].objetoId && x.cantidad === b[i].cantidad && x.modo === b[i].modo && x.personajeId === b[i].personajeId && x.nombre === b[i].nombre);
export { mismasAyudas };

/** Lo que la tienda paga a cada dueño por lo que vende por él, en pc. */
export function pagosAyuda(t: Tienda, objetos: Objeto[], ayudas: Ayudado[] = []): Map<string, number> {
  const m = new Map<string, number>();
  for (const y of ayudas) {
    if (y.modo !== 'vende') continue;
    const o = objetos.find((z) => z.id === y.objetoId);
    if (o) m.set(y.personajeId, (m.get(y.personajeId) ?? 0) + precioVentaPc(t, o) * y.cantidad);
  }
  return m;
}

/** Una línea del historial de compras y ventas: un trato cerrado. */
export interface LineaHistorial {
  id: string;
  fecha: number;
  tiendaId: string;
  tienda: string;
  personajeId: string;
  personaje: string;
  comprado: string[];
  vendido: string[];
  /** El servicio contratado, si lo era. */
  servicio?: string;
  /** Lo que pagó (positivo) o cobró (negativo), en pc. */
  precioPc: number;
}

/**
 * El historial de compras y ventas: los tratos cerrados, del más nuevo al más viejo. Con `personajeId`, solo los suyos
 * (lo que ve un jugador; el Máster los ve todos). No salen las llamadas a la trastienda ni las ayudas sueltas sin nada
 * que contar. Puro.
 */
export function historialTratos(e: Estado, personajeId?: string): LineaHistorial[] {
  const tiendas = new Map((e.tiendas ?? []).map((t) => [t.id, t]));
  const lineas: LineaHistorial[] = [];
  for (const x of e.tratos ?? []) {
    if (x.estado !== 'cerrado' || x.puerta || x.tiradaTienda) continue;
    if (personajeId && x.personajeId !== personajeId) continue;
    const t = tiendas.get(x.tiendaId);
    const comprado = x.comprado ?? x.compra.map((c) => {
      const nombre = t?.articulos.find((y) => y.id === c.articuloId)?.datos.nombre ?? 'un artículo que ya no está';
      return `${c.cantidad > 1 ? `${c.cantidad} × ` : ''}${nombre}`;
    });
    const vendido = x.vendido ?? [];
    if (!comprado.length && !vendido.length && !x.servicio && !x.precioPc) continue;
    const pj = e.personajes.find((p) => p.id === x.personajeId);
    lineas.push({
      id: x.id, fecha: x.actualizada, tiendaId: x.tiendaId, tienda: t?.nombre ?? 'Una tienda que ya no está',
      personajeId: x.personajeId, personaje: pj?.nombre.split(' ')[0] ?? 'Alguien', comprado, vendido, ...(x.servicio ? { servicio: x.servicio.nombre } : {}), precioPc: x.precioPc ?? 0,
    });
  }
  return lineas.sort((a, b) => b.fecha - a.fecha);
}

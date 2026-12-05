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
//
// Rediseño de la tienda (2026-12-05, C-7 tercera vuelta): comprar, vender y negociar como en un RPG.
//   · Comprar al precio de la tienda es directo (`comprar-tienda`): se comprueba el dinero y las existencias y se hace
//     todo de una vez. Vender a un precio establecido (recompra del artículo o % general) también (`vender-tienda`).
//     Lo que no tiene precio, o con otro precio, va como trato y lo decide el Máster.
//   · El trato tiene dos lados: lo que da el jugador (objetos y monedas) y lo que da el comerciante (artículos, objetos
//     que el Máster añade de la biblioteca —`extra`— y monedas). El Máster contraoferta cambiando cualquiera de los dos.
//   · Los precios y existencias son de cada tienda, no de la ficha: el artículo apunta a su ficha maestra de la
//     biblioteca (`fichaId`) y guarda una copia de sus datos para enseñarla (los jugadores no ven lo que el Máster
//     guarda solo para él en la biblioteca).
//   · La mercancía secreta va aparte (`ocultos`, campo del Máster que el servidor no manda a los jugadores).
//   · Servicios (curación, identificar… o lo que pida el Máster) y pedidos especiales: tratos de otro tipo.
// Todo en piezas de cobre (pc) para no perder céntimos. Puro.

import { CERO, valorPc, VALOR_PC, type Bolsa } from './monedas';
import type { Categoria, DatosFicha, Habilidad, Monedas, Objeto, Rareza } from './tipos';

export type TipoTienda = 'general' | 'armeria' | 'herreria' | 'alquimista' | 'magica' | 'ambulante' | 'mercado' | 'clandestino' | 'posada' | 'templo';

export const TIPOS_TIENDA: { id: TipoTienda; nombre: string }[] = [
  { id: 'general', nombre: 'Tienda general' }, { id: 'armeria', nombre: 'Armería' }, { id: 'herreria', nombre: 'Herrería' },
  { id: 'alquimista', nombre: 'Alquimista' }, { id: 'magica', nombre: 'Objetos mágicos' }, { id: 'ambulante', nombre: 'Comerciante ambulante' },
  { id: 'mercado', nombre: 'Mercado' }, { id: 'clandestino', nombre: 'Mercado negro' }, { id: 'posada', nombre: 'Posada' }, { id: 'templo', nombre: 'Templo' },
];

export interface Articulo {
  id: string;
  /** El objeto que se compra, copiado de su ficha de la biblioteca (al comprarlo se crea con esto). */
  datos: DatosFicha;
  /** La ficha maestra de la biblioteca de la que sale. */
  fichaId?: string;
  /** Precio por unidad, en piezas de oro (puede llevar decimales: 0,5 po = 5 pp). */
  precioPo: number;
  /** Cuántos quedan; sin él, sin límite. */
  quedan?: number;
  /** Con cuántos empezó y hasta cuántos repone (la reposición no pasa de `maximo`, o de `inicial` sin él). */
  inicial?: number;
  maximo?: number;
  /** Cuántos repone cada día de la campaña (sin él, no se repone solo). */
  reponer?: number;
  /** Lo que paga la tienda por cada uno de estos que le vendan, en po (sin él, el % general). */
  recompraPo?: number;
  /** Rebaja propia de este artículo, en %. */
  descuentoPct?: number;
  /** false: precio fijo, no se regatea. */
  negociable?: boolean;
  /** Se ve, pero ahora no se vende. */
  pausado?: boolean;
}

export type TipoServicio = 'curacion' | 'identificar' | 'reparar' | 'alojamiento' | 'transporte' | 'entrenamiento' | 'encantamiento' | 'otro';

export const TIPOS_SERVICIO: { id: TipoServicio; nombre: string; auto?: string }[] = [
  { id: 'curacion', nombre: 'Curación', auto: 'Devuelve todos los PV al personaje' },
  { id: 'identificar', nombre: 'Identificar objeto', auto: 'Identifica el objeto elegido' },
  { id: 'reparar', nombre: 'Reparación' }, { id: 'alojamiento', nombre: 'Alojamiento' }, { id: 'transporte', nombre: 'Transporte' },
  { id: 'entrenamiento', nombre: 'Entrenamiento' }, { id: 'encantamiento', nombre: 'Encantamiento' }, { id: 'otro', nombre: 'Otro servicio' },
];

/** Los servicios que necesitan que el jugador elija uno de sus objetos. */
export const SERVICIO_CON_OBJETO: TipoServicio[] = ['identificar', 'reparar', 'encantamiento'];

export interface Servicio {
  id: string;
  tipo: TipoServicio;
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  precioPo: number;
  /** Condiciones que se enseñan al contratarlo («Solo de día», «Una noche, con cena»). */
  condiciones?: string;
  pausado?: boolean;
}

export interface Tienda {
  id: string;
  nombre: string;
  tipo?: TipoTienda;
  /** El vendedor: una persona del registro de la party (conocidos.ts). Desde 2026-12-02 toda tienda nueva o cambiada
   *  lleva el suyo; las de antes sin él se ven «Sin vendedor» hasta que el Máster se lo ponga. */
  vendedorId?: string;
  imagenUrl?: string;
  descripcion?: string;
  /** Dónde está: «Puerta Norte de Neverwinter». */
  lugar?: string;
  /** Solo la ve la party si está abierta. */
  abierta?: boolean;
  /** Abierta solo para estos personajes (sin él, para todos). */
  abiertaPara?: string[];
  /** Lo que paga por lo que le venden, en % de su valor (50 por defecto). */
  ventaPct?: number;
  /** No vende a la party / no compra lo que le vendan. */
  sinCompras?: boolean;
  sinVentas?: boolean;
  /** Lo que se vende a la party se queda en la tienda para revenderlo (por defecto sí). */
  sinReventa?: boolean;
  /** Rebaja general y por personaje, en %. */
  descuentoPct?: number;
  descuentosPj?: Record<string, number>;
  /** Más caro (+) o más barato (−) por categoría, en %. */
  modCategoria?: Partial<Record<Categoria, number>>;
  /** El dinero del comerciante para pagar lo que le vendan, en pc (sin él, sin límite). */
  fondosPc?: number;
  /** Habilidades con las que se puede regatear (sin ellas, no hay tiradas). */
  regateo?: Habilidad[];
  articulos: Articulo[];
  servicios?: Servicio[];
  /** Mercancía secreta: solo la ve el Máster (el servidor la guarda aparte). */
  ocultos?: Articulo[];
  notas?: string;
  /** Notas del Máster (no le llegan a la party). */
  notasDm?: string;
  /** El día de la campaña de la última reposición automática. */
  diaRepuesto?: number;
  creada: number;
  actualizada: number;
}

/** Los campos de la tienda que solo ve el Máster (el servidor los guarda aparte: acceso.ts, CAMPOS_DM). */
export const CAMPOS_DM_TIENDA = ['ocultos', 'notasDm'] as const;

export type EstadoTrato = 'propuesto' | 'contraoferta' | 'cerrado' | 'rechazado' | 'cancelado';
export type TipoTrato = 'trato' | 'compra' | 'venta' | 'servicio' | 'pedido';

/** Un objeto que da el comerciante sin ser de su catálogo: lo añade el Máster desde la biblioteca (o lo crea). */
export interface LineaExtra { fichaId?: string; datos: DatosFicha; cantidad: number }

/** Una vuelta de la negociación, para el historial del trato. */
export interface Ronda { quien: 'dm' | 'jugador'; precioPc?: number; fecha: number; texto?: string }

export interface Trato {
  id: string;
  /** Sin él, un trato (para los de antes). */
  tipo?: TipoTrato;
  tiendaId: string;
  /** El personaje que trata. */
  personajeId: string;
  pagaCon: 'personaje' | 'tesoro';
  compra: { articuloId: string; cantidad: number }[];
  vende: { objetoId: string; cantidad: number }[];
  /** Lo que da el comerciante sin ser del catálogo. */
  extra?: LineaExtra[];
  /** El precio justo y la oferta del jugador, en pc (negativo: la tienda paga). */
  justoPc: number;
  ofertaPc: number;
  /** El jugador no pone precio: espera a que el vendedor (el Máster) diga cuánto da o cuánto pide. */
  sinPrecio?: boolean;
  contraofertaPc?: number;
  /** Lo que sacó en Persuasión al regatear, si tiró (los de antes). */
  persuasion?: number;
  /** La tirada para regatear: con qué habilidad y cuánto sacó. */
  tirada?: { habilidad: Habilidad; total: number };
  /** Lo que dice el jugador y las condiciones que pone el comerciante. */
  mensaje?: string;
  condiciones?: string;
  /** Servicio contratado (y sobre qué objeto, si va con uno). */
  servicio?: { servicioId: string; nombre: string; tipo: TipoServicio; objetoId?: string };
  /** Pedido especial: lo que se pide. */
  pedido?: string;
  rondas?: Ronda[];
  estado: EstadoTrato;
  /** Lo vendido y lo comprado, tal como se llamaba al cerrar (los objetos o artículos pueden no estar ya). */
  vendido?: string[];
  comprado?: string[];
  /** Precio final, cuando se cierra. */
  precioPc?: number;
  creada: number;
  actualizada: number;
}

export const VENTA_PCT = 50;
export const ARTICULOS_MAX = 200;
export const SERVICIOS_MAX = 40;
export const TIENDAS_MAX = 100;
export const LINEAS_MAX = 40;
export const RONDAS_MAX = 30;
export const pcDePo = (po: number) => Math.round(po * VALOR_PC.po);

const pct = (n: number | undefined) => Math.max(-100, Math.min(100, n ?? 0));

/** El precio de un artículo para ese personaje: el de lista y el que paga con las rebajas y el recargo de su categoría. */
export function precioArticulo(t: Pick<Tienda, 'descuentoPct' | 'descuentosPj' | 'modCategoria'>, a: Pick<Articulo, 'precioPo' | 'descuentoPct' | 'datos'>, personajeId?: string): { basePc: number; finalPc: number } {
  const base = pcDePo(a.precioPo);
  const cat = a.datos.categoria ? t.modCategoria?.[a.datos.categoria] : undefined;
  const conCat = Math.round(base * (100 + pct(cat)) / 100);
  const factor = [t.descuentoPct, personajeId ? t.descuentosPj?.[personajeId] : undefined, a.descuentoPct]
    .reduce<number>((f, d) => f * (100 - Math.max(0, pct(d))) / 100, 1);
  return { basePc: conCat, finalPc: Math.max(0, Math.round(conCat * factor)) };
}

/** Lo que paga la tienda por un objeto (por unidad), en pc: la recompra del artículo de su misma ficha o el % general. */
export function precioVentaPc(t: Pick<Tienda, 'ventaPct'> & Partial<Pick<Tienda, 'articulos' | 'ocultos'>>, o: Pick<Objeto, 'valorPo'> & Partial<Pick<Objeto, 'fichaId' | 'nombre'>>): number {
  const art = [...(t.articulos ?? []), ...(t.ocultos ?? [])].find((a) => a.recompraPo != null && (o.fichaId ? a.fichaId === o.fichaId : a.datos.nombre === o.nombre));
  if (art) return pcDePo(art.recompraPo!);
  return Math.floor((pcDePo(o.valorPo ?? 0) * (t.ventaPct ?? VENTA_PCT)) / 100);
}

/** El precio justo de un trato, en pc: lo que se compra (con sus rebajas) y lo extra, menos lo que se vende. */
export function precioJusto(t: Tienda, objetos: Objeto[], compra: Trato['compra'], vende: Trato['vende'], personajeId?: string, extra: LineaExtra[] = []): number {
  const todos = [...t.articulos, ...(t.ocultos ?? [])];
  const c = compra.reduce((s, x) => { const a = todos.find((y) => y.id === x.articuloId); return s + (a ? precioArticulo(t, a, personajeId).finalPc : 0) * x.cantidad; }, 0);
  const x = extra.reduce((s, l) => s + pcDePo(l.datos.valorPo ?? 0) * l.cantidad, 0);
  const v = vende.reduce((s, l) => { const o = objetos.find((y) => y.id === l.objetoId); return s + (o ? precioVentaPc(t, o) * l.cantidad : 0); }, 0);
  return c + x - v;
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

/** Monedas para entregar `pc` (la vuelta, o lo que paga la tienda): oro, plata y cobre. */
export const cobroEn = (pc: number): Monedas => ({ ...CERO, po: Math.floor(pc / 100), pp: Math.floor((pc % 100) / 10), pc: pc % 10 });

/**
 * Cómo cambia una bolsa al pagar `pc`: se gasta de la moneda más baja a la más alta hasta cubrirlo y la vuelta entra en
 * oro, plata y cobre. Con `pc` negativo (paga la tienda) entra lo que toca. null si no llega.
 */
export function deltaPago(bolsa: Monedas, pc: number): Monedas | null {
  if (pc < 0) return cobroEn(-pc);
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
  const vuelta = cobroEn(pagado - pc);
  return Object.fromEntries((Object.keys(CERO) as (keyof Monedas)[]).map((k) => [k, vuelta[k] - sale[k]])) as Monedas;
}

/** ¿Puede ver la tienda este personaje? (el Máster siempre). */
export const abiertaPara = (t: Pick<Tienda, 'abierta' | 'abiertaPara'>, personajes: string[]) =>
  !!t.abierta && (!t.abiertaPara?.length || t.abiertaPara.some((id) => personajes.includes(id)));

/** La tienda tal como la ve un jugador (null si no la ve): sin la mercancía secreta ni las notas del Máster. */
export function tiendaPara(t: Tienda, esDm: boolean, personajes: string[] = []): Tienda | null {
  if (esDm) return t;
  if (!abiertaPara(t, personajes)) return null;
  const { ocultos: _o, notasDm: _n, ...resto } = t;
  return resto;
}

/** Los tratos que ve cada uno: el Máster todos; un jugador, los de su personaje. */
export const tratoPara = (t: Trato, esDm: boolean, personajes: string[]) => esDm || personajes.includes(t.personajeId);

/**
 * Las columnas de lectura de sus filas (A1.3): la tienda cerrada solo la ve el Máster; la abierta para algunos, ellos
 * (`para`); el trato, el Máster y quien trata.
 */
export const columnasTienda = (t: Pick<Tienda, 'abierta' | 'abiertaPara'>) => ({
  acceso: t.abierta && !t.abiertaPara?.length ? 'observador' : 'ninguno',
  para: t.abierta && t.abiertaPara?.length ? t.abiertaPara.join(',') : null,
});
export const columnasTrato = (t: Pick<Trato, 'personajeId'>) => ({ acceso: 'ninguno', para: t.personajeId });

/** Lo que espera respuesta de quién: el Máster contesta a lo propuesto; el jugador, a la contraoferta. */
export const esperaA = (t: Pick<Trato, 'estado'>): 'dm' | 'jugador' | null => (t.estado === 'propuesto' ? 'dm' : t.estado === 'contraoferta' ? 'jugador' : null);

export const tipoTrato = (t: Pick<Trato, 'tipo'>): TipoTrato => t.tipo ?? 'trato';

export const NOMBRE_TIPO_TRATO: Record<TipoTrato, string> = { trato: 'Negociación', compra: 'Compra', venta: 'Venta', servicio: 'Servicio', pedido: 'Pedido especial' };
export const NOMBRE_ESTADO_TRATO: Record<EstadoTrato, string> = { propuesto: 'Pendiente', contraoferta: 'Contraoferta', cerrado: 'Aceptado', rechazado: 'Rechazado', cancelado: 'Cancelado' };

/** El precio que está ahora sobre la mesa. */
export const precioEnMesa = (t: Pick<Trato, 'estado' | 'contraofertaPc' | 'ofertaPc'>) => (t.estado === 'contraoferta' ? t.contraofertaPc ?? t.ofertaPc : t.ofertaPc);

/** Cuántos repone la tienda pasados `dias` días (sin pasar de su máximo). */
export function reponerArticulo(a: Articulo, dias: number): Articulo {
  if (a.quedan == null || !a.reponer || dias <= 0) return a;
  const tope = a.maximo ?? a.inicial ?? a.quedan;
  if (a.quedan >= tope) return a;
  return { ...a, quedan: Math.min(tope, a.quedan + a.reponer * dias) };
}

// ── Comparar con lo equipado ──────────────────────────────────────

const RAREZA_N: Record<Rareza, number> = { 'común': 0, 'poco común': 1, 'raro': 2, 'muy raro': 3, 'legendario': 4, 'artefacto': 5 };
export const ordenRareza = (r?: Rareza) => RAREZA_N[r ?? 'común'] ?? 0;

/** Daño medio de una expresión de dados («1d8», «2d6+1»). */
export function mediaDados(expr?: string): number | null {
  if (!expr) return null;
  let total = 0; let alguno = false;
  for (const m of expr.replace(/\s/g, '').matchAll(/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g)) {
    if (m[3]) { const n = Number(m[2] || 1); total += (m[1] === '-' ? -1 : 1) * n * (Number(m[3]) + 1) / 2; alguno = true; }
    else if (m[5]) { total += (m[4] === '-' ? -1 : 1) * Number(m[5]); alguno = true; }
  }
  return alguno ? total : null;
}

/** La CA que da un objeto por sí mismo (armadura: base + mágico; escudo o anillo: su bono). */
export function caDe(o: Partial<Objeto>): number | null {
  if (o.armadura && o.armadura.tipo !== 'ropa') return o.armadura.caBase + (o.bonoMagico ?? 0);
  if (o.bonoCa) return o.bonoCa + (o.bonoMagico ?? 0);
  return null;
}

export interface FilaComparacion { etiqueta: string; nuevo: number | null; actual: number | null; /** true: más es mejor. */ mas: boolean; unidad?: string }

/** Lo que cambia de lo que lleva equipado a lo que mira en la tienda. */
export function comparar(nuevo: Partial<Objeto>, actual: Partial<Objeto> | undefined): FilaComparacion[] {
  const dano = (o?: Partial<Objeto>) => { const m = mediaDados(o?.dado); return m == null ? null : m + (o?.bonoMagico ?? 0) + (o?.bonoDano ?? 0); };
  const filas: FilaComparacion[] = [];
  if (nuevo.dado || actual?.dado) filas.push({ etiqueta: 'Daño medio', nuevo: dano(nuevo), actual: dano(actual), mas: true });
  if (nuevo.dado || actual?.dado) filas.push({ etiqueta: 'Bono al ataque', nuevo: (nuevo.bonoMagico ?? 0) + (nuevo.bonoAtaque ?? 0), actual: actual ? (actual.bonoMagico ?? 0) + (actual.bonoAtaque ?? 0) : null, mas: true });
  if (caDe(nuevo) != null || (actual && caDe(actual) != null)) filas.push({ etiqueta: 'Clase de armadura', nuevo: caDe(nuevo), actual: actual ? caDe(actual) : null, mas: true });
  const mods = (o?: Partial<Objeto>) => (o ? (o.modificadores?.length ?? 0) : null);
  if (mods(nuevo) || mods(actual)) filas.push({ etiqueta: 'Efectos', nuevo: mods(nuevo), actual: mods(actual), mas: true });
  filas.push({ etiqueta: 'Rareza', nuevo: ordenRareza(nuevo.rareza), actual: actual ? ordenRareza(actual.rareza) : null, mas: true });
  filas.push({ etiqueta: 'Peso', nuevo: nuevo.pesoKg ?? 0, actual: actual ? actual.pesoKg ?? 0 : null, mas: false, unidad: 'kg' });
  return filas;
}

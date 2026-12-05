// Las acciones de tiendas y tratos (tiendas.ts), enchufadas en acciones.ts como las del Atlas. Permisos:
//   · montar, cambiar, abrir, cerrar, reponer y quitar una tienda, y crear o cambiar desde ella fichas de la
//     biblioteca: el Máster;
//   · comprar y vender a precio de la tienda: el jugador por su personaje (o el Máster por cualquiera), en una tienda que
//     tenga a la vista; se hace en el acto y entero (dinero, objetos, existencias y fondos del comerciante);
//   · proponer un trato, un servicio o un pedido especial: el jugador por su personaje, en una tienda a la vista;
//   · responder: el Máster a lo propuesto (aceptar, rechazar, contraofertar cambiando el precio y lo de los dos lados);
//     el jugador a la contraoferta (aceptar, rechazar o volver a proponer) y puede cancelar lo suyo mientras espera;
//   · al aceptar el último se cierra el trato en esta misma acción: monedas, objetos y existencias a la vez.

import { ErrorAccion } from './acciones';
import { curarActor } from './actor';
import { datosFicha, registrarEnBiblioteca } from './biblioteca';
import { aplicarMonedas } from './monedas';
import { CANTIDAD_MAX, cambiarCantidad, crearObjeto, eliminarObjeto, validarObjeto } from './objetos';
import { anotar } from './registro';
import { apilables, atrapado } from './reglas';
import type { Rol } from './roles';
import {
  abiertaPara, ARTICULOS_MAX, bolsaDe, pcDePo, deltaPago, LINEAS_MAX, precioArticulo, precioEnMesa, precioJusto, precioVentaPc, reponerArticulo,
  RONDAS_MAX, SERVICIO_CON_OBJETO, SERVICIOS_MAX, textoPc, TIENDAS_MAX, tipoTrato, TIPOS_SERVICIO, VENTA_PCT,
  type Articulo, type LineaExtra, type Ronda, type Servicio, type Tienda, type TipoTrato, type Trato,
} from './tiendas';
import { DESHACIBLES_TIENDAS, TIPOS_TIENDAS, type NombreAccionTiendas } from './tiposTiendas';
import type { DatosFicha, EntradaRegistro, Estado, FichaObjeto, Habilidad, Objeto } from './tipos';
import { cambiarVisibilidad } from './visibilidad';

export type DatosTienda = Omit<Tienda, 'id' | 'creada' | 'actualizada'>;
type Linea<K extends string> = Record<K, string> & { cantidad: number };

export type CuerpoAccionTiendas =
  | { tipo: 'guardar-tienda'; tiendaId: string; datos: DatosTienda }
  | { tipo: 'borrar-tienda'; tiendaId: string }
  /** Nuevo o, si ya estaba esperando, otra oferta del jugador (vuelve a esperar al Máster). */
  | {
    tipo: 'proponer-trato'; tratoId: string; tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; compra: Trato['compra']; vende: Trato['vende'];
    ofertaPc: number; sinPrecio?: boolean; persuasion?: number;
    clase?: TipoTrato; extra?: LineaExtra[]; mensaje?: string; tirada?: { habilidad: Habilidad; total: number };
    servicio?: { servicioId: string; objetoId?: string }; pedido?: string;
  }
  | {
    tipo: 'responder-trato'; tratoId: string; respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar'; precioPc?: number;
    /** Contraoferta del Máster que cambia también lo que se da: lo que compra, lo que vende y lo extra. */
    compra?: Trato['compra']; vende?: Trato['vende']; extra?: LineaExtra[]; condiciones?: string; texto?: string;
  }
  | { tipo: 'borrar-trato'; tratoId: string }
  /** Comprar al precio de la tienda, en el acto. `totalPc`: lo que el jugador vio en la cesta (si cambió, no se hace). */
  | { tipo: 'comprar-tienda'; tratoId: string; tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; lineas: Linea<'articuloId'>[]; totalPc: number }
  /** Vender a precio establecido, en el acto. */
  | { tipo: 'vender-tienda'; tratoId: string; tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; lineas: Linea<'objetoId'>[]; totalPc: number }
  /** El Máster crea (o duplica) un objeto desde la tienda: va a la biblioteca y al catálogo. */
  | { tipo: 'crear-ficha-tienda'; tiendaId: string; fichaId: string; articuloId: string; datos: DatosFicha; precioPo?: number; quedan?: number; oculto?: boolean }
  /** El Máster cambia la ficha maestra: la biblioteca y los artículos de todas las tiendas que salen de ella. */
  | { tipo: 'editar-ficha-tienda'; fichaId: string; datos: DatosFicha }
  /** Reponer: todo hasta su máximo, o lo que toca por los días pasados (`dia`: el de la campaña). */
  | { tipo: 'reponer-tienda'; tiendaId: string; dia?: number; todo?: boolean };

export type TipoAccionTiendas = CuerpoAccionTiendas['tipo'];
const mismosTipos: [TipoAccionTiendas] extends [NombreAccionTiendas] ? ([NombreAccionTiendas] extends [TipoAccionTiendas] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_TIENDAS, TIPOS_TIENDAS };

export function esAccionTiendas<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionTiendas> {
  return TIPOS_TIENDAS.has(a.tipo);
}

const tienda = (e: Estado, id: string) => (e.tiendas ?? []).find((t) => t.id === id);
const trato = (e: Estado, id: string) => (e.tratos ?? []).find((t) => t.id === id);
const suyo = (rol: Rol, personajeId: string) => rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === personajeId);
const SOLO_DM: TipoAccionTiendas[] = ['guardar-tienda', 'borrar-tienda', 'crear-ficha-tienda', 'editar-ficha-tienda', 'reponer-tienda'];

/** Por qué este rol no puede hacer la acción (null si puede). */
export function motivoAccionTiendas(e: Estado, a: CuerpoAccionTiendas, rol: Rol): string | null {
  const dm = rol.tipo === 'dm';
  if (SOLO_DM.includes(a.tipo)) return dm ? null : 'Las tiendas las monta el Máster';
  const aLaVista = (t: Tienda | undefined, pj: string) => !t || dm || abiertaPara(t, [pj]);
  switch (a.tipo) {
    case 'comprar-tienda': case 'vender-tienda': {
      if (!suyo(rol, a.personajeId)) return 'Solo compras y vendes por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (!aLaVista(t, a.personajeId)) return 'Esa tienda está cerrada';
      if (t && a.tipo === 'comprar-tienda' && t.sinCompras) return 'Esta tienda no vende a la party';
      if (t && a.tipo === 'vender-tienda' && t.sinVentas) return 'Esta tienda no compra nada';
      return null;
    }
    case 'proponer-trato': {
      if (!suyo(rol, a.personajeId)) return 'Solo tratas por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (!aLaVista(t, a.personajeId)) return 'Esa tienda está cerrada';
      const x = trato(e, a.tratoId);
      if (x && x.estado !== 'propuesto' && x.estado !== 'contraoferta') return 'Ese trato ya terminó';
      return null;
    }
    case 'responder-trato': {
      const x = trato(e, a.tratoId);
      if (!x) return null;
      if (!suyo(rol, x.personajeId) && !dm) return 'Ese trato es de otro personaje';
      if (a.respuesta === 'cancelar') return dm || x.estado === 'propuesto' || x.estado === 'contraoferta' ? null : 'Ese trato ya terminó';
      if (x.estado === 'propuesto') {
        if (!dm) return 'Ahora le toca responder al Máster';
        if (a.respuesta === 'contraofertar' && tipoTrato(x) === 'servicio') return 'Un servicio se acepta o se rechaza al precio de la tienda';
        if (a.respuesta === 'aceptar' && x.sinPrecio) return 'Di tú el precio: espera tu oferta';
        if (a.respuesta === 'aceptar' && tipoTrato(x) === 'pedido' && !x.compra.length && !x.extra?.length) return 'Di qué le das: contraoferta con el objeto y su precio';
        return null;
      }
      if (x.estado === 'contraoferta') return a.respuesta === 'contraofertar' && !dm ? 'Para regatear otra vez, propón otro precio' : null;
      return 'Ese trato ya terminó';
    }
    case 'borrar-trato': {
      const x = trato(e, a.tratoId);
      if (!x) return null;
      if (!suyo(rol, x.personajeId)) return 'Ese trato es de otro personaje';
      return x.estado === 'propuesto' || x.estado === 'contraoferta' ? 'Cancélalo antes de quitarlo' : null;
    }
    default:
      return null;
  }
}

const conTiendas = (e: Estado, l: Tienda[]): Estado => { const { tiendas: _f, ...sin } = e; return l.length ? { ...sin, tiendas: l } : sin; };
const conTratos = (e: Estado, l: Trato[]): Estado => { const { tratos: _f, ...sin } = e; return l.length ? { ...sin, tratos: l } : sin; };
const ponerTrato = (e: Estado, t: Trato) => conTratos(e, [...(e.tratos ?? []).filter((x) => x.id !== t.id), t]);
const ponerTienda = (e: Estado, t: Tienda) => conTiendas(e, (e.tiendas ?? []).map((x) => (x.id === t.id ? t : x)));
const entero = (n: unknown, min = 0) => (typeof n === 'number' && Number.isFinite(n) && n >= min ? Math.floor(n) : undefined);
const pctOk = (n: unknown, min = 0) => (typeof n === 'number' && Number.isFinite(n) && n !== 0 ? Math.max(min, Math.min(100, Math.round(n))) : undefined);
const texto = (s: string | undefined, max: number) => (s?.trim() ? s.trim().slice(0, max) : undefined);
const sinVacios = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const rondas = (x: Trato | undefined, r: Ronda) => [...(x?.rondas ?? []), sinVacios(r)].slice(-RONDAS_MAX);

function limpiarArticulo(x: Articulo): Articulo | null {
  if (!x?.id || !x.datos?.nombre?.trim() || !Number.isFinite(x.precioPo) || x.precioPo < 0) return null;
  const quedan = entero(x.quedan);
  return sinVacios({
    id: x.id, datos: datosFicha(x.datos), fichaId: x.fichaId || undefined, precioPo: Math.round(x.precioPo * 100) / 100,
    quedan, inicial: quedan != null ? entero(x.inicial) : undefined, maximo: quedan != null ? entero(x.maximo, 1) : undefined,
    reponer: quedan != null ? entero(x.reponer, 1) : undefined,
    recompraPo: typeof x.recompraPo === 'number' && Number.isFinite(x.recompraPo) && x.recompraPo >= 0 ? Math.round(x.recompraPo * 100) / 100 : undefined,
    descuentoPct: pctOk(x.descuentoPct), negociable: x.negociable === false ? false : undefined, pausado: x.pausado ? true : undefined,
  });
}

function limpiarServicio(s: Servicio): Servicio | null {
  if (!s?.id || !s.nombre?.trim() || !Number.isFinite(s.precioPo) || s.precioPo < 0) return null;
  return sinVacios({
    id: s.id, tipo: TIPOS_SERVICIO.some((t) => t.id === s.tipo) ? s.tipo : 'otro', nombre: s.nombre.trim().slice(0, 80),
    descripcion: texto(s.descripcion, 1000), imagenUrl: s.imagenUrl || undefined, precioPo: Math.round(s.precioPo * 100) / 100,
    condiciones: texto(s.condiciones, 300), pausado: s.pausado ? true : undefined,
  });
}

function limpiarTienda(d: DatosTienda, personajes: string[]): DatosTienda {
  const nombre = d.nombre?.trim().slice(0, 80);
  if (!nombre) throw new ErrorAccion('Ponle un nombre a la tienda');
  if (!d.vendedorId) throw new ErrorAccion('Elige quién atiende la tienda');
  const vistos = new Set<string>();
  const lista = (l: Articulo[] | undefined) => (l ?? []).map(limpiarArticulo).filter((x): x is Articulo => !!x && !vistos.has(x.id) && !!vistos.add(x.id));
  const articulos = lista(d.articulos).slice(0, ARTICULOS_MAX);
  const ocultos = lista(d.ocultos).slice(0, ARTICULOS_MAX);
  const servicios = (d.servicios ?? []).map(limpiarServicio).filter((x): x is Servicio => !!x).slice(0, SERVICIOS_MAX);
  const ventaPct = Math.max(0, Math.min(200, Math.round(d.ventaPct ?? VENTA_PCT)));
  const descuentosPj = Object.fromEntries(Object.entries(d.descuentosPj ?? {}).filter(([id]) => personajes.includes(id)).map(([id, n]) => [id, pctOk(n)]).filter(([, n]) => n != null));
  const modCategoria = Object.fromEntries(Object.entries(d.modCategoria ?? {}).map(([k, n]) => [k, pctOk(n, -100)]).filter(([, n]) => n != null));
  const abiertaPara = (d.abiertaPara ?? []).filter((id) => personajes.includes(id));
  return sinVacios({
    nombre, vendedorId: d.vendedorId, tipo: d.tipo, imagenUrl: d.imagenUrl || undefined, descripcion: texto(d.descripcion, 2000), lugar: texto(d.lugar, 120),
    abierta: d.abierta ? true : undefined, abiertaPara: d.abierta && abiertaPara.length ? abiertaPara : undefined,
    ventaPct: ventaPct !== VENTA_PCT ? ventaPct : undefined, sinCompras: d.sinCompras ? true : undefined, sinVentas: d.sinVentas ? true : undefined,
    sinReventa: d.sinReventa ? true : undefined, descuentoPct: pctOk(d.descuentoPct),
    descuentosPj: Object.keys(descuentosPj).length ? descuentosPj : undefined, modCategoria: Object.keys(modCategoria).length ? modCategoria : undefined,
    fondosPc: entero(d.fondosPc), regateo: d.regateo?.length ? [...new Set(d.regateo)].slice(0, 6) : undefined,
    articulos, ocultos: ocultos.length ? ocultos : undefined, servicios: servicios.length ? servicios : undefined,
    notas: texto(d.notas, 2000), notasDm: texto(d.notasDm, 4000), diaRepuesto: entero(d.diaRepuesto),
  }) as DatosTienda;
}

const claveNombre = (s: string) => s.trim().toLocaleLowerCase('es');

/**
 * Cada artículo con su ficha maestra en la biblioteca: la que dice, una con su nombre y rareza o una nueva. La que se
 * crea así es solo del Máster (`soloDm`) mientras la party no la vea; la de un artículo a la vista en una tienda abierta
 * deja de serlo (la party ya la está viendo). Los datos del artículo se copian de su ficha.
 */
function conFichas(e: Estado, t: DatosTienda, fecha: number, actor: string): { estado: Estado; tienda: DatosTienda } {
  let biblioteca = e.biblioteca ?? [];
  const buscar = (a: Articulo) => (a.fichaId ? biblioteca.find((f) => f.id === a.fichaId) : undefined)
    ?? biblioteca.find((f) => claveNombre(f.nombre) === claveNombre(a.datos.nombre) && f.rareza === a.datos.rareza);
  const fijar = (a: Articulo, aLaVista: boolean): Articulo => {
    let f = buscar(a);
    if (!f) {
      f = sinVacios({ ...datosFicha(a.datos), id: `f-${a.id}`, creada: fecha, actualizada: fecha, creadaPor: actor, soloDm: aLaVista ? undefined : true }) as FichaObjeto;
      biblioteca = [...biblioteca.filter((x) => x.id !== f!.id), f];
    } else if (aLaVista && f.soloDm && !e.objetos.some((o) => o.fichaId === f!.id)) {
      const { soloDm: _d, ...resto } = f;
      biblioteca = biblioteca.map((x) => (x.id === resto.id ? resto : x));
      f = resto;
    }
    return { ...a, fichaId: f.id, datos: datosFicha(f) };
  };
  const articulos = t.articulos.map((a) => fijar(a, !!t.abierta && !a.pausado));
  const ocultos = t.ocultos?.map((a) => fijar(a, false));
  return { estado: biblioteca === (e.biblioteca ?? []) ? e : { ...e, biblioteca }, tienda: { ...t, articulos, ...(ocultos ? { ocultos } : {}) } };
}

/** Una línea en el registro de partida, como un «/me»: «Ana compró… en La Jarra Mellada». */
function nota(e: Estado, a: { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }, texto: string): Estado {
  const rol = a.quien.rol;
  const quien = rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
  return anotar(e, { id: `${a.id}:tienda`, fecha: a.fecha, autor: a.quien.actor, ...(quien ? { quien } : {}), tipo: 'mensaje', emote: true, texto } as EntradaRegistro);
}

const nombreLinea = (n: number, nombre: string) => `${n > 1 ? `${n} × ` : ''}${nombre}`;

/** Lo que se cierra: un trato, una compra o una venta. */
type Operacion = Pick<Trato, 'id' | 'tiendaId' | 'personajeId' | 'pagaCon' | 'compra' | 'vende' | 'extra' | 'servicio'>;

/**
 * Hace la operación a ese precio: comprueba que todo sigue ahí y que llega el dinero (del personaje o del tesoro, y del
 * comerciante si tiene fondos), y luego paga, quita lo vendido (que pasa a la tienda para revenderlo), crea lo comprado
 * con su ficha maestra, baja las existencias y, si es un servicio que se hace solo, lo hace. Todo o nada: lanza
 * ErrorAccion si algo ya no se puede.
 */
export function ejecutarOperacion(e: Estado, x: Operacion, precioPc: number, fecha: number, actor: string): { estado: Estado; comprado: string[]; vendido: string[]; tienda: Tienda } {
  const t = tienda(e, x.tiendaId);
  if (!t) throw new ErrorAccion('Esa tienda ya no existe');
  const pj = e.personajes.find((p) => p.id === x.personajeId);
  if (!pj) throw new ErrorAccion('Ese personaje ya no existe');
  if (!Number.isFinite(precioPc)) throw new ErrorAccion('Ese precio no vale');
  const todos = [...t.articulos, ...(t.ocultos ?? [])];
  // Lo que se compra: que siga en la tienda y queden bastantes
  const pedidas = new Map<string, number>();
  for (const c of x.compra) pedidas.set(c.articuloId, (pedidas.get(c.articuloId) ?? 0) + c.cantidad);
  for (const [id, n] of pedidas) {
    const art = todos.find((y) => y.id === id);
    if (!art) throw new ErrorAccion('Un artículo ya no está en la tienda');
    if (art.quedan != null && art.quedan < n) throw new ErrorAccion(art.quedan ? `Solo quedan ${art.quedan}: ${art.datos.nombre}` : `Agotado: ${art.datos.nombre}`);
  }
  // Lo que se vende: que siga siendo suyo y tenga bastantes
  const vendidas = new Map<string, number>();
  for (const v of x.vende) vendidas.set(v.objetoId, (vendidas.get(v.objetoId) ?? 0) + v.cantidad);
  for (const [id, n] of vendidas) {
    const o = e.objetos.find((y) => y.id === id);
    if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== x.personajeId) throw new ErrorAccion('Un objeto que vendes ya no es tuyo');
    if (o.cantidad < n) throw new ErrorAccion(`Ya no tienes tantos: ${o.nombre}`);
    if (o.contenedor && e.objetos.some((y) => y.dentroDe === o.id)) throw new ErrorAccion(`Vacía ${o.nombre} antes de venderla`);
    if (atrapado(o)) throw new ErrorAccion(`${o.nombre} está maldito y no se puede soltar`);
  }
  // El dinero de quien paga y, si la tienda tiene fondos, el del comerciante
  const bolsa = bolsaDe(x);
  const monedas = bolsa === 'tesoro' ? e.party.tesoro : pj.monedas;
  const delta = deltaPago(monedas, precioPc);
  if (!delta) throw new ErrorAccion(bolsa === 'tesoro' ? 'No hay tanto dinero en el tesoro común' : `${pj.nombre.split(' ')[0]} no tiene tanto dinero`);
  const fondos = t.fondosPc != null ? t.fondosPc + precioPc : undefined;
  if (fondos != null && fondos < 0) throw new ErrorAccion(`El comerciante no tiene tanto dinero (le quedan ${textoPc(t.fondosPc!)})`);
  const comprado = [
    ...[...pedidas].map(([id, n]) => nombreLinea(n, todos.find((y) => y.id === id)!.datos.nombre)),
    ...(x.extra ?? []).map((l) => nombreLinea(l.cantidad, l.datos.nombre)),
    ...(x.servicio ? [x.servicio.nombre] : []),
  ];
  const vendido = [...vendidas].map(([id, n]) => nombreLinea(n, e.objetos.find((y) => y.id === id)!.nombre));
  let r = e;
  if (precioPc !== 0) {
    const pago = aplicarMonedas(e, [{ bolsa, delta }], actor, `${t.nombre}: ${[...comprado, ...vendido].join(', ')} · ${textoPc(precioPc)}`);
    if (!pago.ok) throw new ErrorAccion(pago.motivo);
    r = pago.estado;
  }
  // Lo vendido sale del inventario y, si la tienda revende, entra en su catálogo
  let articulos = t.articulos;
  let i = 0;
  for (const [id, n] of vendidas) {
    const o = r.objetos.find((y) => y.id === id)!;
    if (!t.sinReventa && !o.acceso && !o.contenedor) {
      const ya = articulos.find((a) => (o.fichaId && a.fichaId === o.fichaId) || (!o.fichaId && a.datos.nombre === o.nombre && a.datos.rareza === o.rareza));
      articulos = ya
        ? articulos.map((a) => (a === ya && a.quedan != null ? { ...a, quedan: a.quedan + n } : a))
        : articulos.length < ARTICULOS_MAX ? [...articulos, sinVacios({ id: `${x.id}-r${i++}`, datos: datosFicha(o), fichaId: o.fichaId, precioPo: o.valorPo ?? 0, quedan: n })] : articulos;
    }
    r = n >= o.cantidad ? eliminarObjeto(r, o.id) : cambiarCantidad(r, o.id, o.cantidad - n);
  }
  // Lo comprado entra en su inventario, con su ficha maestra
  const crear = (datos: DatosFicha, fichaId: string | undefined, cantidad: number, id: string) => {
    const f = datosFicha(datos);
    const o = { ...(f as Objeto), id: '', cantidad, propietario: { tipo: 'personaje' as const, id: x.personajeId }, equipadoEn: null, ...(f.cargasMax ? { cargas: f.cargasMax } : {}), ...(fichaId && (r.biblioteca ?? []).some((b) => b.id === fichaId) ? { fichaId } : {}) };
    const motivo = validarObjeto(r, o);
    if (motivo) throw new ErrorAccion(motivo);
    r = registrarEnBiblioteca(crearObjeto(r, o, actor, id), id, fecha);
    // Si ya tiene uno igual suelto en su inventario (misma ficha, sin equipar, mismas cargas…), se apila con él
    const nuevo = r.objetos.find((y) => y.id === id)!;
    const pila = r.objetos.find((y) => y.propietario.tipo === 'personaje' && y.propietario.id === x.personajeId && apilables(y, nuevo));
    if (pila && pila.cantidad + nuevo.cantidad <= CANTIDAD_MAX) {
      r = { ...r, objetos: r.objetos.filter((y) => y.id !== id) };
      r = cambiarCantidad(r, pila.id, pila.cantidad + nuevo.cantidad);
    }
  };
  x.compra.forEach((c, k) => { const art = todos.find((y) => y.id === c.articuloId)!; crear(art.datos, art.fichaId, c.cantidad, `${x.id}-o${k}`); });
  (x.extra ?? []).forEach((l, k) => crear(l.datos, l.fichaId, l.cantidad, `${x.id}-x${k}`));
  // Los servicios que se hacen solos
  if (x.servicio?.tipo === 'curacion') r = curarActor(r, x.personajeId, 1_000_000);
  if (x.servicio?.tipo === 'identificar' && x.servicio.objetoId) {
    const o = r.objetos.find((y) => y.id === x.servicio!.objetoId);
    if (o?.acceso === 'limitado') r = cambiarVisibilidad(r, o.id, { acceso: null, loVen: o.loVen ?? null });
  }
  // Las existencias y los fondos
  const baja = (a: Articulo) => { const n = pedidas.get(a.id); return n && a.quedan != null ? { ...a, quedan: a.quedan - n } : a; };
  const nueva: Tienda = sinVacios({ ...t, articulos: articulos.map(baja), ...(t.ocultos ? { ocultos: t.ocultos.map(baja) } : {}), fondosPc: fondos, actualizada: fecha });
  r = ponerTienda(r, nueva);
  return { estado: r, comprado, vendido, tienda: nueva };
}

/** Cierra el trato a ese precio (lo de antes de la tercera vuelta, para quien lo use). */
export function cerrarTrato(e: Estado, x: Trato, precioPc: number, fecha: number, actor: string): { estado: Estado; resumen: string } {
  const { estado, comprado, vendido, tienda: t } = ejecutarOperacion(e, x, precioPc, fecha, actor);
  const resumen = [comprado.length ? `${x.servicio ? 'contrató' : 'compró'} ${comprado.join(', ')}` : '', vendido.length ? `vendió ${vendido.join(', ')}` : ''].filter(Boolean).join(' y ');
  const r = ponerTrato(estado, sinVacios({ ...x, estado: 'cerrado' as const, precioPc, vendido: vendido.length ? vendido : undefined, comprado: comprado.length ? comprado : undefined, actualizada: fecha }));
  return { estado: r, resumen: `${resumen} en ${t.nombre} por ${precioPc < 0 ? `${textoPc(-precioPc)} a su favor` : textoPc(precioPc)}` };
}

function lineas<K extends 'articuloId' | 'objetoId'>(l: Linea<K>[] | undefined, k: K): Linea<K>[] {
  const suma = new Map<string, number>();
  for (const x of l ?? []) if (x?.[k] && Number.isFinite(x.cantidad) && x.cantidad >= 1) suma.set(x[k], (suma.get(x[k]) ?? 0) + Math.floor(x.cantidad));
  return [...suma].slice(0, LINEAS_MAX).map(([id, cantidad]) => ({ [k]: id, cantidad }) as Linea<K>);
}

const limpiarExtra = (l: LineaExtra[] | undefined): LineaExtra[] => (l ?? [])
  .filter((x) => x?.datos?.nombre?.trim() && Number.isFinite(x.cantidad) && x.cantidad >= 1)
  .slice(0, LINEAS_MAX).map((x) => sinVacios({ fichaId: x.fichaId || undefined, datos: datosFicha(x.datos), cantidad: Math.floor(x.cantidad) }));

/** Aplica la acción. Lanza ErrorAccion si ya no vale. */
export function reducirTiendas(e: Estado, a: CuerpoAccionTiendas & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const actor = a.quien.actor;
  const esDm = a.quien.rol?.tipo === 'dm';
  const primero = (id: string) => e.personajes.find((p) => p.id === id)?.nombre.split(' ')[0] ?? 'Alguien';
  const cerrar = (x: Trato, precio: number) => {
    const { estado: r, resumen } = cerrarTrato(e, { ...x, rondas: rondas(x, { quien: esDm ? 'dm' : 'jugador', precioPc: precio, fecha: a.fecha, texto: 'Acepta' }) }, precio, a.fecha, actor);
    return nota(r, { ...a, quien: { ...a.quien, actor: primero(x.personajeId) } }, resumen);
  };
  const personajes = e.personajes.map((p) => p.id);
  switch (a.tipo) {
    case 'guardar-tienda': {
      const antes = tienda(e, a.tiendaId);
      if (!antes && (e.tiendas ?? []).length >= TIENDAS_MAX) throw new ErrorAccion(`Caben ${TIENDAS_MAX} tiendas`);
      const { estado: r, tienda: d } = conFichas(e, limpiarTienda(a.datos, personajes), a.fecha, actor);
      const t: Tienda = { ...d, id: a.tiendaId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha };
      return conTiendas(r, antes ? (r.tiendas ?? []).map((x) => (x.id === t.id ? t : x)) : [...(r.tiendas ?? []), t]);
    }
    case 'borrar-tienda':
      return conTratos(conTiendas(e, (e.tiendas ?? []).filter((x) => x.id !== a.tiendaId)), (e.tratos ?? []).filter((x) => x.tiendaId !== a.tiendaId || x.estado === 'cerrado'));
    case 'crear-ficha-tienda': {
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      if ((e.biblioteca ?? []).some((f) => f.id === a.fichaId)) return e; // ya creada (la acción repetida)
      const datos = datosFicha(a.datos);
      if (!datos.nombre?.trim()) throw new ErrorAccion('Ponle un nombre al objeto');
      const motivo = validarObjeto(e, { ...(datos as Objeto), id: a.fichaId, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null });
      if (motivo) throw new ErrorAccion(motivo);
      const art = limpiarArticulo({ id: a.articuloId, datos, fichaId: a.fichaId, precioPo: a.precioPo ?? datos.valorPo ?? 0, quedan: a.quedan, inicial: a.quedan });
      if (!art) throw new ErrorAccion('Ese precio no vale');
      const aLaVista = !a.oculto && !!t.abierta;
      const ficha = sinVacios({ ...datos, id: a.fichaId, creada: a.fecha, actualizada: a.fecha, creadaPor: actor, soloDm: aLaVista ? undefined : true }) as FichaObjeto;
      const r = { ...e, biblioteca: [...(e.biblioteca ?? []), ficha] };
      const nueva = a.oculto ? { ...t, ocultos: [...(t.ocultos ?? []), art], actualizada: a.fecha } : { ...t, articulos: [...t.articulos, art], actualizada: a.fecha };
      return ponerTienda(r, nueva);
    }
    case 'editar-ficha-tienda': {
      const f = (e.biblioteca ?? []).find((x) => x.id === a.fichaId);
      if (!f) throw new ErrorAccion('Esa ficha ya no está en la biblioteca');
      const datos = datosFicha(a.datos);
      if (!datos.nombre?.trim()) throw new ErrorAccion('Ponle un nombre al objeto');
      const motivo = validarObjeto(e, { ...(datos as Objeto), id: f.id, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null });
      if (motivo) throw new ErrorAccion(motivo);
      const { id, creada, creadaPor, ultimoDueno, ocultaPara, soloPara, soloDm } = f;
      const nueva = sinVacios({ ...datos, id, creada, creadaPor, ultimoDueno, ocultaPara, soloPara, soloDm, actualizada: a.fecha }) as FichaObjeto;
      const r = { ...e, biblioteca: (e.biblioteca ?? []).map((x) => (x.id === f.id ? nueva : x)) };
      const poner = (l: Articulo[]) => l.map((x) => (x.fichaId === f.id ? { ...x, datos } : x));
      return conTiendas(r, (r.tiendas ?? []).map((t) => (t.articulos.some((x) => x.fichaId === f.id) || t.ocultos?.some((x) => x.fichaId === f.id)
        ? { ...t, articulos: poner(t.articulos), ...(t.ocultos ? { ocultos: poner(t.ocultos) } : {}), actualizada: a.fecha } : t)));
    }
    case 'reponer-tienda': {
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const llenar = (x: Articulo): Articulo => {
        if (a.todo) { const tope = x.maximo ?? x.inicial; return tope != null && x.quedan != null && x.quedan < tope ? { ...x, quedan: tope } : x; }
        return reponerArticulo(x, (a.dia ?? 0) - (t.diaRepuesto ?? a.dia ?? 0));
      };
      if (!a.todo && a.dia != null && t.diaRepuesto != null && a.dia <= t.diaRepuesto) return e;
      return ponerTienda(e, sinVacios({ ...t, articulos: t.articulos.map(llenar), ...(t.ocultos ? { ocultos: t.ocultos.map(llenar) } : {}), diaRepuesto: a.dia ?? t.diaRepuesto, actualizada: a.fecha }));
    }
    case 'comprar-tienda': case 'vender-tienda': {
      if (trato(e, a.tratoId)) throw new ErrorAccion('Esa operación ya está hecha');
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const compra = a.tipo === 'comprar-tienda' ? lineas(a.lineas, 'articuloId') : [];
      const vende = a.tipo === 'vender-tienda' ? lineas(a.lineas, 'objetoId') : [];
      if (!compra.length && !vende.length) throw new ErrorAccion('La cesta está vacía');
      let total: number;
      if (a.tipo === 'comprar-tienda') {
        total = compra.reduce((s, c) => {
          const art = t.articulos.find((x) => x.id === c.articuloId);
          if (!art) throw new ErrorAccion('Un artículo ya no está en la tienda');
          if (art.pausado) throw new ErrorAccion(`${art.datos.nombre} no está a la venta ahora`);
          return s + precioArticulo(t, art, a.personajeId).finalPc * c.cantidad;
        }, 0);
      } else {
        total = -vende.reduce((s, v) => {
          const o = e.objetos.find((x) => x.id === v.objetoId);
          if (!o) throw new ErrorAccion('Un objeto que vendes ya no es tuyo');
          const p = o.acceso ? 0 : precioVentaPc(t, o);
          if (p <= 0) throw new ErrorAccion(`${o.nombre} no tiene precio: propón un trato`);
          return s + p * v.cantidad;
        }, 0);
      }
      if (total !== a.totalPc) throw new ErrorAccion('Los precios han cambiado: vuelve a mirar la cesta');
      const op: Trato = {
        id: a.tratoId, tipo: a.tipo === 'comprar-tienda' ? 'compra' : 'venta', tiendaId: t.id, personajeId: a.personajeId, pagaCon: a.pagaCon,
        compra, vende, justoPc: total, ofertaPc: total, estado: 'propuesto', creada: a.fecha, actualizada: a.fecha,
      };
      const { estado: r, resumen } = cerrarTrato(e, op, total, a.fecha, actor);
      return nota(r, { ...a, quien: { ...a.quien, actor: primero(a.personajeId) } }, resumen);
    }
    case 'proponer-trato': {
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const antes = trato(e, a.tratoId);
      const clase: TipoTrato = antes ? tipoTrato(antes) : a.clase ?? 'trato';
      const compra = lineas(a.compra, 'articuloId');
      const vende = lineas(a.vende, 'objetoId');
      // Lo extra lo pone el Máster: el jugador solo puede dejarlo o quitarlo
      const extra = limpiarExtra(a.extra).filter((l) => antes?.extra?.some((y) => y.datos.nombre === l.datos.nombre && y.cantidad >= l.cantidad));
      if (!Number.isFinite(a.ofertaPc)) throw new ErrorAccion('Ese precio no vale');
      let ofertaPc = Math.round(a.ofertaPc);
      let servicio: Trato['servicio'];
      if (clase === 'servicio') {
        const s = (t.servicios ?? []).find((x) => x.id === (a.servicio?.servicioId ?? antes?.servicio?.servicioId));
        if (!s || s.pausado) throw new ErrorAccion('Ese servicio no se ofrece ahora');
        const objetoId = a.servicio?.objetoId ?? antes?.servicio?.objetoId;
        if (SERVICIO_CON_OBJETO.includes(s.tipo)) {
          const o = e.objetos.find((x) => x.id === objetoId);
          if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== a.personajeId) throw new ErrorAccion('Elige uno de tus objetos');
        }
        servicio = sinVacios({ servicioId: s.id, nombre: s.nombre, tipo: s.tipo, objetoId: SERVICIO_CON_OBJETO.includes(s.tipo) ? objetoId : undefined });
        ofertaPc = pcDePo(s.precioPo);
      } else if (clase === 'pedido') {
        const pedido = texto(a.pedido ?? antes?.pedido, 1000);
        if (!pedido) throw new ErrorAccion('Di qué buscas');
      } else {
        if (!compra.length && !vende.length && !extra.length && !ofertaPc) throw new ErrorAccion('La oferta está vacía');
        if (compra.length && t.sinCompras && !antes) throw new ErrorAccion('Esta tienda no vende a la party');
        if (vende.length && t.sinVentas && !antes) throw new ErrorAccion('Esta tienda no compra nada');
        for (const c of compra) {
          if (!t.articulos.some((x) => x.id === c.articuloId) && !antes?.compra.some((y) => y.articuloId === c.articuloId)) throw new ErrorAccion('Un artículo ya no está en la tienda');
        }
      }
      const justoPc = precioJusto(t, e.objetos, compra, vende, a.personajeId, extra);
      const fijos = compra.map((c) => t.articulos.find((x) => x.id === c.articuloId)).filter((x) => x?.negociable === false);
      if (clase === 'trato' && fijos.length && !a.sinPrecio && ofertaPc < justoPc) throw new ErrorAccion(`${fijos[0]!.datos.nombre} tiene precio fijo: no se regatea`);
      const persuasion = a.persuasion != null ? Math.round(a.persuasion) : undefined;
      const x: Trato = sinVacios({
        id: a.tratoId, tipo: clase === 'trato' ? undefined : clase, tiendaId: a.tiendaId, personajeId: a.personajeId, pagaCon: a.pagaCon,
        compra, vende, extra: extra.length ? extra : undefined, justoPc, ofertaPc, sinPrecio: a.sinPrecio && clase !== 'servicio' ? true : undefined,
        persuasion, tirada: a.tirada && Number.isFinite(a.tirada.total) ? { habilidad: a.tirada.habilidad, total: Math.round(a.tirada.total) } : antes?.tirada,
        mensaje: texto(a.mensaje, 500), condiciones: antes?.condiciones, servicio, pedido: clase === 'pedido' ? texto(a.pedido ?? antes?.pedido, 1000) : undefined,
        rondas: rondas(antes, { quien: 'jugador', precioPc: a.sinPrecio ? undefined : ofertaPc, fecha: a.fecha, texto: texto(a.mensaje, 500) }),
        estado: 'propuesto', creada: antes?.creada ?? a.fecha, actualizada: a.fecha,
      });
      return ponerTrato(e, x);
    }
    case 'responder-trato': {
      const x = trato(e, a.tratoId);
      if (!x) throw new ErrorAccion('Ese trato ya no existe');
      const quien = esDm ? 'dm' : 'jugador';
      if (a.respuesta === 'cancelar' || a.respuesta === 'rechazar') {
        return ponerTrato(e, { ...x, estado: esDm ? 'rechazado' : 'cancelado', rondas: rondas(x, { quien, fecha: a.fecha, texto: texto(a.texto, 500) ?? (esDm ? 'Rechaza' : 'Retira la oferta') }), actualizada: a.fecha });
      }
      if (a.respuesta === 'contraofertar') {
        if (a.precioPc == null || !Number.isFinite(a.precioPc)) throw new ErrorAccion('Pon el precio de la contraoferta');
        const t = tienda(e, x.tiendaId);
        if (!t) throw new ErrorAccion('Esa tienda ya no existe');
        // La mercancía secreta que el Máster mete en el trato va como objeto aparte: la party no ve sus artículos
        let compra = a.compra ? lineas(a.compra, 'articuloId') : x.compra;
        let extra = a.extra ? limpiarExtra(a.extra) : x.extra ?? [];
        const secretas = compra.filter((c) => !t.articulos.some((y) => y.id === c.articuloId));
        for (const c of secretas) {
          const art = (t.ocultos ?? []).find((y) => y.id === c.articuloId);
          if (!art) throw new ErrorAccion('Un artículo ya no está en la tienda');
          extra = [...extra, sinVacios({ fichaId: art.fichaId, datos: art.datos, cantidad: c.cantidad })];
        }
        compra = compra.filter((c) => !secretas.includes(c));
        const vende = a.vende ? lineas(a.vende, 'objetoId') : x.vende;
        const precioPc = Math.round(a.precioPc);
        return ponerTrato(e, sinVacios({
          ...x, compra, vende, extra: extra.length ? extra : undefined, justoPc: precioJusto(t, e.objetos, compra, vende, x.personajeId, extra),
          estado: 'contraoferta' as const, contraofertaPc: precioPc, condiciones: a.condiciones !== undefined ? texto(a.condiciones, 500) : x.condiciones,
          rondas: rondas(x, { quien, precioPc, fecha: a.fecha, texto: texto(a.texto, 500) }), actualizada: a.fecha,
        }));
      }
      // Aceptar: el Máster lo propuesto; el jugador la contraoferta
      return cerrar(x, precioEnMesa(x));
    }
    case 'borrar-trato':
      return conTratos(e, (e.tratos ?? []).filter((x) => x.id !== a.tratoId));
  }
}

// Las acciones de tiendas y tratos (tiendas.ts), enchufadas en acciones.ts como las del Atlas. Permisos:
//   · montar, cambiar, abrir, cerrar y quitar una tienda: el Máster;
//   · proponer un trato: el jugador por su personaje (o el Máster por cualquiera), en una tienda abierta;
//   · responder: el Máster a lo propuesto (aceptar, rechazar, contraofertar); el jugador a la contraoferta (aceptar,
//     rechazar o volver a proponer) y puede cancelar lo suyo mientras espera;
//   · al aceptar el último se cierra el trato en esta misma acción: monedas, objetos y existencias a la vez.

import { ErrorAccion } from './acciones';
import { datosFicha, registrarEnBiblioteca } from './biblioteca';
import { aplicarMonedas, monedasActivas } from './monedas';
import { cambiarCantidad, crearObjeto, eliminarObjeto, validarObjeto } from './objetos';
import { atrapado, motivoMaldito } from './reglas';
import { anotar } from './registro';
import type { Rol } from './roles';
import {
  ARTICULOS_MAX, bolsaDe, deltaPago, LINEAS_MAX, precioJusto, textoPc, TIENDAS_MAX, VENTA_PCT, type Tienda, type Trato,
} from './tiendas';
import { DESHACIBLES_TIENDAS, TIPOS_TIENDAS, type NombreAccionTiendas } from './tiposTiendas';
import type { EntradaRegistro, Estado, Objeto } from './tipos';

export type DatosTienda = Omit<Tienda, 'id' | 'creada' | 'actualizada'>;

export type CuerpoAccionTiendas =
  | { tipo: 'guardar-tienda'; tiendaId: string; datos: DatosTienda }
  | { tipo: 'borrar-tienda'; tiendaId: string }
  /** Nuevo o, si ya estaba esperando, otra oferta del jugador (vuelve a esperar al Máster). */
  | { tipo: 'proponer-trato'; tratoId: string; tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; compra: Trato['compra']; vende: Trato['vende']; ofertaPc: number; sinPrecio?: boolean; persuasion?: number }
  | { tipo: 'responder-trato'; tratoId: string; respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar'; precioPc?: number }
  | { tipo: 'borrar-trato'; tratoId: string };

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

/** Por qué este rol no puede hacer la acción (null si puede). */
export function motivoAccionTiendas(e: Estado, a: CuerpoAccionTiendas, rol: Rol): string | null {
  const dm = rol.tipo === 'dm';
  switch (a.tipo) {
    case 'guardar-tienda': case 'borrar-tienda':
      return dm ? null : 'Las tiendas las monta el Máster';
    case 'proponer-trato': {
      if (!suyo(rol, a.personajeId)) return 'Solo tratas por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      const x = trato(e, a.tratoId);
      if (x && x.estado !== 'propuesto' && x.estado !== 'contraoferta') return 'Ese trato ya terminó';
      return null;
    }
    case 'responder-trato': {
      const x = trato(e, a.tratoId);
      if (!x) return null;
      if (!suyo(rol, x.personajeId) && !dm) return 'Ese trato es de otro personaje';
      if (a.respuesta === 'cancelar') return dm || x.estado === 'propuesto' || x.estado === 'contraoferta' ? null : 'Ese trato ya terminó';
      if (x.estado === 'propuesto') return !dm ? 'Ahora le toca responder al Máster' : a.respuesta === 'aceptar' && x.sinPrecio ? 'Di tú el precio: espera tu oferta' : null;
      if (x.estado === 'contraoferta') return a.respuesta === 'contraofertar' && !dm ? 'Para regatear otra vez, propón otro precio' : null;
      return 'Ese trato ya terminó';
    }
    case 'borrar-trato': {
      const x = trato(e, a.tratoId);
      if (!x) return null;
      if (!suyo(rol, x.personajeId)) return 'Ese trato es de otro personaje';
      return x.estado === 'propuesto' || x.estado === 'contraoferta' ? 'Cancélalo antes de quitarlo' : null;
    }
  }
}

const conTiendas = (e: Estado, l: Tienda[]): Estado => { const { tiendas: _f, ...sin } = e; return l.length ? { ...sin, tiendas: l } : sin; };
const conTratos = (e: Estado, l: Trato[]): Estado => { const { tratos: _f, ...sin } = e; return l.length ? { ...sin, tratos: l } : sin; };
const ponerTrato = (e: Estado, t: Trato) => conTratos(e, [...(e.tratos ?? []).filter((x) => x.id !== t.id), t]);

function limpiarTienda(d: DatosTienda): DatosTienda {
  const nombre = d.nombre?.trim().slice(0, 80);
  if (!nombre) throw new ErrorAccion('Ponle un nombre a la tienda');
  if (!d.vendedorId) throw new ErrorAccion('Elige quién atiende la tienda');
  const vistos = new Set<string>();
  const articulos = (d.articulos ?? []).filter((x) => {
    if (!x.datos?.nombre?.trim() || vistos.has(x.id)) return false;
    vistos.add(x.id);
    return Number.isFinite(x.precioPo) && x.precioPo >= 0;
  }).slice(0, ARTICULOS_MAX).map((x) => ({ id: x.id, datos: datosFicha(x.datos), precioPo: Math.round(x.precioPo * 100) / 100, ...(x.quedan != null && x.quedan >= 0 ? { quedan: Math.floor(x.quedan) } : {}) }));
  const ventaPct = Math.max(0, Math.min(200, Math.round(d.ventaPct ?? VENTA_PCT)));
  return {
    nombre, articulos, vendedorId: d.vendedorId, ...(d.abierta ? { abierta: true } : {}),
    ...(ventaPct !== VENTA_PCT ? { ventaPct } : {}), ...(d.notas?.trim() ? { notas: d.notas.trim().slice(0, 2000) } : {}),
  };
}

/** Una línea en el registro de partida, como un «/me»: «Ana compró… en La Jarra Mellada». */
function nota(e: Estado, a: { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }, texto: string): Estado {
  const rol = a.quien.rol;
  const quien = rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
  return anotar(e, { id: `${a.id}:tienda`, fecha: a.fecha, autor: a.quien.actor, ...(quien ? { quien } : {}), tipo: 'mensaje', emote: true, texto } as EntradaRegistro);
}

/** Cierra el trato a ese precio: monedas, objetos y existencias en el mismo paso. Lanza ErrorAccion si ya no se puede. */
export function cerrarTrato(e: Estado, x: Trato, precioPc: number, fecha: number, actor: string): { estado: Estado; resumen: string } {
  const t = tienda(e, x.tiendaId);
  if (!t) throw new ErrorAccion('Esa tienda ya no existe');
  const pj = e.personajes.find((p) => p.id === x.personajeId);
  if (!pj) throw new ErrorAccion('Ese personaje ya no existe');
  // Lo que se compra: que siga en la tienda y queden bastantes (sumando las líneas del mismo artículo)
  const pedido = (id: string) => x.compra.filter((z) => z.articuloId === id).reduce((s, z) => s + z.cantidad, 0);
  for (const c of x.compra) {
    const art = t.articulos.find((y) => y.id === c.articuloId);
    if (!art) throw new ErrorAccion('Un artículo ya no está en la tienda');
    if (art.quedan != null && art.quedan < pedido(art.id)) throw new ErrorAccion(`No quedan tantos: ${art.datos.nombre}`);
  }
  // Lo que se vende: que siga siendo suyo, tenga bastantes (sumando las líneas del mismo objeto) y no esté atrapado
  const vendido0 = (id: string) => x.vende.filter((z) => z.objetoId === id).reduce((s, z) => s + z.cantidad, 0);
  for (const v of x.vende) {
    const o = e.objetos.find((y) => y.id === v.objetoId);
    if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== x.personajeId) throw new ErrorAccion('Un objeto que vendes ya no es tuyo');
    if (o.cantidad < vendido0(o.id)) throw new ErrorAccion(`Ya no tienes tantos: ${o.nombre}`);
    if (atrapado(o)) throw new ErrorAccion(motivoMaldito(o));
    if (o.contenedor && e.objetos.some((y) => y.dentroDe === o.id)) throw new ErrorAccion(`Vacía ${o.nombre} antes de venderla`);
  }
  // El dinero
  const bolsa = bolsaDe(x);
  const monedas = bolsa === 'tesoro' ? e.party.tesoro : pj.monedas;
  const delta = deltaPago(monedas, precioPc, monedasActivas(e));
  if (!delta) throw new ErrorAccion(bolsa === 'tesoro' ? 'No hay tanto dinero en el tesoro común' : `${pj.nombre.split(' ')[0]} no tiene tanto dinero`);
  const comprado = x.compra.map((c) => `${c.cantidad > 1 ? `${c.cantidad} × ` : ''}${t.articulos.find((y) => y.id === c.articuloId)!.datos.nombre}`);
  const vendido = x.vende.map((v) => { const o = e.objetos.find((y) => y.id === v.objetoId)!; return `${v.cantidad > 1 ? `${v.cantidad} × ` : ''}${o.nombre}`; });
  const pago = aplicarMonedas(e, [{ bolsa, delta }], actor, `Trato en ${t.nombre}: ${textoPc(precioPc)}`);
  if (!pago.ok) throw new ErrorAccion(pago.motivo);
  let r = pago.estado;
  for (const v of x.vende) {
    const o = r.objetos.find((y) => y.id === v.objetoId)!;
    r = v.cantidad >= o.cantidad ? eliminarObjeto(r, o.id) : cambiarCantidad(r, o.id, o.cantidad - v.cantidad);
  }
  x.compra.forEach((c, i) => {
    const art = t.articulos.find((y) => y.id === c.articuloId)!;
    const f = datosFicha(art.datos);
    const datos = { ...(f as Objeto), id: '', cantidad: c.cantidad, propietario: { tipo: 'personaje' as const, id: x.personajeId }, equipadoEn: null, ...(f.cargasMax ? { cargas: f.cargasMax } : {}) };
    const motivo = validarObjeto(r, datos);
    if (motivo) throw new ErrorAccion(motivo);
    const id = `${x.id}-o${i}`;
    r = registrarEnBiblioteca(crearObjeto(r, datos, actor, id), id, fecha);
  });
  // Las existencias
  r = conTiendas(r, (r.tiendas ?? []).map((y) => (y.id !== t.id ? y : {
    ...y, actualizada: fecha,
    articulos: y.articulos.map((art) => { const c = x.compra.filter((z) => z.articuloId === art.id).reduce((s, z) => s + z.cantidad, 0); return c && art.quedan != null ? { ...art, quedan: art.quedan - c } : art; }),
  })));
  const resumen = [comprado.length ? `compró ${comprado.join(', ')}` : '', vendido.length ? `vendió ${vendido.join(', ')}` : ''].filter(Boolean).join(' y ');
  r = ponerTrato(r, { ...x, estado: 'cerrado', precioPc, ...(vendido.length ? { vendido } : {}), actualizada: fecha });
  return { estado: r, resumen: `${resumen} en ${t.nombre} por ${precioPc < 0 ? `${textoPc(-precioPc)} a su favor` : textoPc(precioPc)}` };
}

/** Aplica la acción. Lanza ErrorAccion si ya no vale. */
export function reducirTiendas(e: Estado, a: CuerpoAccionTiendas & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const actor = a.quien.actor;
  const cerrar = (x: Trato, precio: number) => {
    const { estado: r, resumen } = cerrarTrato(e, x, precio, a.fecha, actor);
    const pj = e.personajes.find((p) => p.id === x.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
    return nota(r, { ...a, quien: { ...a.quien, actor: pj } }, resumen);
  };
  switch (a.tipo) {
    case 'guardar-tienda': {
      const antes = tienda(e, a.tiendaId);
      if (!antes && (e.tiendas ?? []).length >= TIENDAS_MAX) throw new ErrorAccion(`Caben ${TIENDAS_MAX} tiendas`);
      const t: Tienda = { ...limpiarTienda(a.datos), id: a.tiendaId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha };
      return conTiendas(e, antes ? (e.tiendas ?? []).map((x) => (x.id === t.id ? t : x)) : [...(e.tiendas ?? []), t]);
    }
    case 'borrar-tienda':
      return conTratos(conTiendas(e, (e.tiendas ?? []).filter((x) => x.id !== a.tiendaId)), (e.tratos ?? []).filter((x) => x.tiendaId !== a.tiendaId || x.estado === 'cerrado'));
    case 'proponer-trato': {
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const compra = a.compra.filter((c) => c.cantidad >= 1).slice(0, LINEAS_MAX).map((c) => ({ articuloId: c.articuloId, cantidad: Math.floor(c.cantidad) }));
      const vende = a.vende.filter((c) => c.cantidad >= 1).slice(0, LINEAS_MAX).map((c) => ({ objetoId: c.objetoId, cantidad: Math.floor(c.cantidad) }));
      if (!compra.length && !vende.length) throw new ErrorAccion('La cesta está vacía');
      if (!Number.isFinite(a.ofertaPc)) throw new ErrorAccion('Ese precio no vale');
      const antes = trato(e, a.tratoId);
      const x: Trato = {
        id: a.tratoId, tiendaId: a.tiendaId, personajeId: a.personajeId, pagaCon: a.pagaCon, compra, vende,
        justoPc: precioJusto(t, e.objetos, compra, vende), ofertaPc: Math.round(a.ofertaPc), ...(a.sinPrecio ? { sinPrecio: true } : {}),
        ...(a.persuasion != null ? { persuasion: Math.round(a.persuasion) } : {}),
        estado: 'propuesto', creada: antes?.creada ?? a.fecha, actualizada: a.fecha,
      };
      return ponerTrato(e, x);
    }
    case 'responder-trato': {
      const x = trato(e, a.tratoId);
      if (!x) throw new ErrorAccion('Ese trato ya no existe');
      const esDm = a.quien.rol?.tipo === 'dm';
      if (a.respuesta === 'cancelar') return ponerTrato(e, { ...x, estado: esDm ? 'rechazado' : 'cancelado', actualizada: a.fecha });
      if (a.respuesta === 'rechazar') return ponerTrato(e, { ...x, estado: esDm ? 'rechazado' : 'cancelado', actualizada: a.fecha });
      if (a.respuesta === 'contraofertar') {
        if (a.precioPc == null || !Number.isFinite(a.precioPc)) throw new ErrorAccion('Pon el precio de la contraoferta');
        return ponerTrato(e, { ...x, estado: 'contraoferta', contraofertaPc: Math.round(a.precioPc), actualizada: a.fecha });
      }
      // Aceptar: el Máster lo propuesto; el jugador la contraoferta
      return cerrar(x, x.estado === 'contraoferta' ? x.contraofertaPc ?? x.ofertaPc : x.ofertaPc);
    }
    case 'borrar-trato':
      return conTratos(e, (e.tratos ?? []).filter((x) => x.id !== a.tratoId));
  }
}

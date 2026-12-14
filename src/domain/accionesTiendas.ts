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
  ARTICULOS_MAX, bolsaDe, claveCiudad, deltaPago, DISENOS, idTrastienda, LINEAS_MAX, llamadaDe, truequeDe, NIVELES_REPUTACION, pctTienda, precioJusto, textoPc, TIENDAS_MAX, trastiendaDe, vendedorDe, VENTA_PCT,
  type NivelReputacion, type RequisitoTrastienda, type Tienda, type Trato,
} from './tiendas';
import { DESHACIBLES_TIENDAS, TIPOS_TIENDAS, type NombreAccionTiendas } from './tiposTiendas';
import type { EntradaRegistro, Estado, Objeto } from './tipos';

export type DatosTienda = Omit<Tienda, 'id' | 'creada' | 'actualizada'>;
/** Lo que se compra al precio marcado (escaparate). */
export interface Compra { tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; compra: Trato['compra'] }

export type CuerpoAccionTiendas =
  /** Con `trastienda`, también su trastienda en el mismo paso (null: quitarla); sin él, la trastienda no se toca. */
  | { tipo: 'guardar-tienda'; tiendaId: string; datos: DatosTienda; trastienda?: Omit<DatosTienda, 'de'> | null; reputacion?: NivelReputacion; pct?: Partial<Record<NivelReputacion, number>> }
  | { tipo: 'borrar-tienda'; tiendaId: string }
  /** Nuevo o, si ya estaba esperando, otra oferta del jugador (vuelve a esperar al Máster). */
  | { tipo: 'proponer-trato'; tratoId: string; tiendaId: string; personajeId: string; pagaCon: Trato['pagaCon']; compra: Trato['compra']; vende: Trato['vende']; ofertaPc: number; sinPrecio?: boolean; persuasion?: number }
  /**
   * Responder a un trato. `comprar` (escaparate, 2026-12-12) es comprar al precio marcado, sin regatear: crea el trato y
   * lo cierra en el mismo paso. Va como respuesta y no como acción propia porque el servidor solo deja a un jugador
   * tocar las existencias de una tienda al responder a un trato (supabase/26-cofres-llaves.sql): así no hace falta SQL.
   */
  | { tipo: 'responder-trato'; tratoId: string; respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar' | 'comprar'; precioPc?: number; comprar?: Compra }
  | { tipo: 'borrar-trato'; tratoId: string }
  /** Reputación de la party en una ciudad y/o los porcentajes de cada nivel (regla de mesa). Solo el Máster. */
  | { tipo: 'reputacion-tiendas'; ciudad?: string; nivel?: NivelReputacion; pct?: Partial<Record<NivelReputacion, number>> }
  // ── Trueque (fase 4) ──
  /** Empezar un trueque con una tienda (el jugador por su personaje, o el Máster por cualquiera). */
  | { tipo: 'abrir-trueque'; tratoId: string; tiendaId: string; personajeId: string }
  /** Cambiar una oferta: lo que da el Máster (`compra`, `pcDm`) o el jugador (`vende`, `pcJug`, `pagaCon`). El jugador puede
   *  pedir objetos de las existencias (`compra`); el Máster no toca lo que ofrece el jugador. Quita las aceptaciones. */
  | { tipo: 'cambiar-trueque'; tratoId: string; compra?: Trato['compra']; pcDm?: number; vende?: Trato['vende']; pcJug?: number; pagaCon?: Trato['pagaCon'] }
  // ── La puerta de la trastienda (fase 3) ──
  /** Un jugador llama a la puerta: al Máster le llega el aviso. */
  | { tipo: 'pedir-trastienda'; tratoId: string; tiendaId: string; personajeId: string }
  /** El Máster contesta a una llamada (abrir, negarse o pedir la tirada del requisito). */
  | { tipo: 'responder-trastienda'; tratoId: string; respuesta: 'abrir' | 'negar' | 'tirada' }
  /** El jugador apunta lo que sacó en la tirada que le pidió el Máster. */
  | { tipo: 'tirar-trastienda'; tratoId: string; total: number }
  /** El Máster abre o cierra la trastienda de una tienda sin que nadie llame. */
  | { tipo: 'abrir-trastienda'; tiendaId: string; abierta: boolean };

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
    case 'reputacion-tiendas':
      return dm ? null : 'La reputación la lleva el Máster';
    case 'proponer-trato': {
      if (!suyo(rol, a.personajeId)) return 'Solo tratas por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      const x = trato(e, a.tratoId);
      if (x && x.estado !== 'propuesto' && x.estado !== 'contraoferta') return 'Ese trato ya terminó';
      return null;
    }
    case 'responder-trato': {
      if (a.respuesta === 'comprar') {
        if (!a.comprar) return 'Elige qué comprar';
        if (!suyo(rol, a.comprar.personajeId)) return 'Solo compras para tu personaje';
        const t = tienda(e, a.comprar.tiendaId);
        if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
        return trato(e, a.tratoId) ? 'Ese trato ya existe' : null;
      }
      const x = trato(e, a.tratoId);
      if (!x) return null;
      if (!suyo(rol, x.personajeId) && !dm) return 'Ese trato es de otro personaje';
      if (x.trueque) return x.estado !== 'propuesto' ? 'Ese trueque ya terminó' : a.respuesta === 'aceptar' || a.respuesta === 'cancelar' ? null : 'En el trueque solo se acepta o se cancela';
      if (a.respuesta === 'cancelar') return dm || x.estado === 'propuesto' || x.estado === 'contraoferta' ? null : 'Ese trato ya terminó';
      if (x.estado === 'propuesto') return !dm ? 'Ahora le toca responder al Máster' : a.respuesta === 'aceptar' && x.sinPrecio ? 'Di tú el precio: espera tu oferta' : null;
      if (x.estado === 'contraoferta') return a.respuesta === 'contraofertar' && !dm ? 'Para regatear otra vez, propón otro precio' : null;
      return 'Ese trato ya terminó';
    }
    case 'abrir-trueque': {
      if (!suyo(rol, a.personajeId)) return 'Solo truecas por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      if (truequeDe(e.tratos ?? [], a.tiendaId, a.personajeId)) return 'Ya tienes un trueque abierto aquí';
      return null;
    }
    case 'cambiar-trueque': {
      const x = trato(e, a.tratoId);
      if (!x?.trueque) return null;
      if (x.estado !== 'propuesto') return 'Ese trueque ya terminó';
      if (!dm && !suyo(rol, x.personajeId)) return 'Ese trueque es de otro personaje';
      if (dm && (a.vende || a.pcJug != null || a.pagaCon)) return 'Lo que ofrece el jugador lo pone el jugador';
      if (!dm && a.pcDm != null) return 'Las monedas de la tienda las pone el Máster';
      return null;
    }
    case 'pedir-trastienda': {
      if (!suyo(rol, a.personajeId)) return 'Solo llamas por tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      if (t && !t.conTrastienda && !dm) return 'Esta tienda no tiene trastienda';
      if (llamadaDe(e.tratos ?? [], a.tiendaId, a.personajeId)) return 'Ya has llamado: espera al Máster';
      return null;
    }
    case 'responder-trastienda': case 'abrir-trastienda':
      return dm ? null : 'La trastienda la abre el Máster';
    case 'tirar-trastienda': {
      const x = trato(e, a.tratoId);
      if (!x?.puerta) return null;
      if (!suyo(rol, x.personajeId)) return 'Esa tirada es de otro personaje';
      return x.puerta.paso === 'tirada' && x.estado === 'propuesto' ? null : 'Nadie te ha pedido esa tirada';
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

const texto = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);

function limpiarRequisito(r: RequisitoTrastienda | undefined): RequisitoTrastienda | undefined {
  if (!r) return undefined;
  if (r.tipo === 'reputacion') return NIVELES_REPUTACION.includes(r.nivel) ? { tipo: 'reputacion', nivel: r.nivel } : undefined;
  if (r.tipo === 'tirada' && texto(r.habilidad, 40) && Number.isFinite(r.cd)) return { tipo: 'tirada', habilidad: texto(r.habilidad, 40)!, cd: Math.max(1, Math.min(40, Math.round(r.cd))) };
  return undefined;
}

function limpiarTienda(d: DatosTienda, trastienda: boolean): DatosTienda {
  const nombre = d.nombre?.trim().slice(0, 80);
  if (!nombre) throw new ErrorAccion('Ponle un nombre a la tienda');
  const vNombre = texto(d.vendedor?.nombre, 80);
  if (!trastienda && !d.vendedorId && !vNombre) throw new ErrorAccion('Escribe quién atiende la tienda');
  const vistos = new Set<string>();
  const articulos = (d.articulos ?? []).filter((x) => {
    if (!x.datos?.nombre?.trim() || vistos.has(x.id)) return false;
    vistos.add(x.id);
    return Number.isFinite(x.precioPo) && x.precioPo >= 0;
  }).slice(0, ARTICULOS_MAX).map((x) => ({ id: x.id, datos: datosFicha(x.datos), precioPo: Math.round(x.precioPo * 100) / 100, ...(x.quedan != null && x.quedan >= 0 ? { quedan: Math.floor(x.quedan) } : {}), ...(x.fichaId ? { fichaId: x.fichaId } : {}) }));
  const ventaPct = Math.max(0, Math.min(200, Math.round(d.ventaPct ?? VENTA_PCT)));
  const requisito = limpiarRequisito(d.requisito);
  const vendedor = vNombre ? { nombre: vNombre, ...(texto(d.vendedor?.oficio, 60) ? { oficio: texto(d.vendedor?.oficio, 60) } : {}), ...(texto(d.vendedor?.imagenUrl, 2000) ? { imagenUrl: texto(d.vendedor?.imagenUrl, 2000) } : {}) } : undefined;
  return {
    nombre, articulos, ...(d.vendedorId ? { vendedorId: d.vendedorId } : {}), ...(vendedor ? { vendedor } : {}), ...(d.abierta ? { abierta: true } : {}),
    ...(ventaPct !== VENTA_PCT ? { ventaPct } : {}), ...(d.notas?.trim() ? { notas: d.notas.trim().slice(0, 2000) } : {}),
    ...(texto(d.ciudad, 80) ? { ciudad: texto(d.ciudad, 80) } : {}), ...(d.diseno && DISENOS.includes(d.diseno) && d.diseno !== 'taller' ? { diseno: d.diseno } : {}),
    ...(texto(d.frase, 400) ? { frase: texto(d.frase, 400) } : {}), ...(requisito ? { requisito } : {}), ...(d.de ? { de: d.de } : {}),
  };
}

/** La reputación de la party en una ciudad y/o los porcentajes de la regla de mesa (party.reglas.tiendas). */
function conReputacion(e: Estado, ciudad?: string, nivel?: NivelReputacion, pct0?: Partial<Record<NivelReputacion, number>>): Estado {
  const r = e.party.reglas?.tiendas ?? {};
  let ciudades = r.ciudades;
  if (ciudad !== undefined) {
    const k = claveCiudad(ciudad);
    if (!k) throw new ErrorAccion('¿De qué ciudad?');
    if (nivel && !NIVELES_REPUTACION.includes(nivel)) throw new ErrorAccion('Esa reputación no existe');
    const { [k]: _f, ...resto } = ciudades ?? {};
    ciudades = nivel && nivel !== 'neutral' ? { ...resto, [k]: nivel } : resto;
  }
  let pct = r.pct;
  if (pct0) {
    for (const [k, v] of Object.entries(pct0)) {
      if (!NIVELES_REPUTACION.includes(k as NivelReputacion) || !Number.isFinite(v) || (v as number) < -100 || (v as number) > 500) throw new ErrorAccion('Ese porcentaje no vale');
    }
    pct = { ...(pct ?? {}), ...Object.fromEntries(Object.entries(pct0).map(([k, v]) => [k, Math.round(v as number)])) };
  }
  const tiendas = { ...(ciudades && Object.keys(ciudades).length ? { ciudades } : {}), ...(pct && Object.keys(pct).length ? { pct } : {}) };
  const { tiendas: _t, ...reglas } = e.party.reglas ?? {};
  return { ...e, party: { ...e.party, reglas: Object.keys(tiendas).length ? { ...reglas, tiendas } : reglas } };
}

/** Abre o cierra la trastienda de una tienda: su fila se vuelve visible (o no) para la party. */
function abrirTrastienda(e: Estado, t: Tienda, abierta: boolean, fecha: number): Estado {
  const tr = trastiendaDe(e.tiendas ?? [], t);
  if (!tr) throw new ErrorAccion('Esta tienda no tiene trastienda');
  if (!!tr.abierta === abierta) return e;
  return conTiendas(e, (e.tiendas ?? []).map((x) => (x.id !== tr.id ? x : abierta ? { ...x, abierta: true, actualizada: fecha } : (({ abierta: _a, ...y }) => ({ ...y, actualizada: fecha }))(x))));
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
  if (!delta) throw new ErrorAccion(bolsa === 'tesoro' ? 'No hay tanto dinero en la bolsa común' : `${pj.nombre.split(' ')[0]} no tiene tanto dinero`);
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
      if (a.datos.de) {
        const madre = tienda(e, a.datos.de);
        if (!madre || madre.de) throw new ErrorAccion('Esa trastienda no es de ninguna tienda');
      }
      const t: Tienda = { ...limpiarTienda(a.datos, !!a.datos.de), id: a.tiendaId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha };
      let r = conTiendas(e, antes ? (e.tiendas ?? []).map((x) => (x.id === t.id ? t : x)) : [...(e.tiendas ?? []), t]);
      if (a.trastienda !== undefined) {
        if (t.de) throw new ErrorAccion('Una trastienda no tiene trastienda');
        const vieja = trastiendaDe(r.tiendas ?? [], t);
        if (a.trastienda === null) {
          if (vieja) r = conTiendas(r, (r.tiendas ?? []).filter((x) => x.id !== vieja.id));
        } else {
          if (!vieja && (r.tiendas ?? []).length >= TIENDAS_MAX) throw new ErrorAccion(`Caben ${TIENDAS_MAX} tiendas`);
          const tr: Tienda = { ...limpiarTienda({ ...a.trastienda, de: t.id }, true), id: vieja?.id ?? idTrastienda(t.id), creada: vieja?.creada ?? a.fecha, actualizada: a.fecha };
          r = conTiendas(r, vieja ? (r.tiendas ?? []).map((x) => (x.id === tr.id ? tr : x)) : [...(r.tiendas ?? []), tr]);
        }
      }
      // La marca de la puerta: la tienda sabe si tiene trastienda (sin decir qué hay dentro)
      if (!t.de) {
        const hay = !!trastiendaDe(r.tiendas ?? [], t);
        if (hay !== !!t.conTrastienda) r = conTiendas(r, (r.tiendas ?? []).map((x) => (x.id !== t.id ? x : hay ? { ...x, conTrastienda: true } : (({ conTrastienda: _c, ...y }) => y)(x))));
      }
      if (a.reputacion || a.pct) r = conReputacion(r, a.reputacion && t.ciudad ? t.ciudad : undefined, a.reputacion, a.pct);
      return r;
    }
    case 'borrar-tienda': {
      // Con la tienda se va su trastienda
      const fuera = new Set([a.tiendaId, ...(e.tiendas ?? []).filter((x) => x.de === a.tiendaId).map((x) => x.id)]);
      return conTratos(conTiendas(e, (e.tiendas ?? []).filter((x) => !fuera.has(x.id))), (e.tratos ?? []).filter((x) => !fuera.has(x.tiendaId) || x.estado === 'cerrado'));
    }
    case 'reputacion-tiendas':
      return conReputacion(e, a.ciudad, a.nivel, a.pct);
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
        justoPc: precioJusto(t, e.objetos, compra, vende, pctTienda(e, tienda(e, t.de ?? t.id) ?? t)), ofertaPc: Math.round(a.ofertaPc), ...(a.sinPrecio ? { sinPrecio: true } : {}),
        ...(a.persuasion != null ? { persuasion: Math.round(a.persuasion) } : {}),
        estado: 'propuesto', creada: antes?.creada ?? a.fecha, actualizada: a.fecha,
      };
      return ponerTrato(e, x);
    }
    case 'responder-trato': {
      if (a.respuesta === 'comprar') {
        const c = a.comprar;
        if (!c) throw new ErrorAccion('Elige qué comprar');
        const t = tienda(e, c.tiendaId);
        if (!t) throw new ErrorAccion('Esa tienda ya no existe');
        const compra = c.compra.filter((z) => z.cantidad >= 1).slice(0, LINEAS_MAX).map((z) => ({ articuloId: z.articuloId, cantidad: Math.floor(z.cantidad) }));
        if (!compra.length) throw new ErrorAccion('Elige qué comprar');
        const precio = precioJusto(t, e.objetos, compra, [], pctTienda(e, tienda(e, t.de ?? t.id) ?? t));
        const x: Trato = { id: a.tratoId, tiendaId: t.id, personajeId: c.personajeId, pagaCon: c.pagaCon, compra, vende: [], justoPc: precio, ofertaPc: precio, alPrecio: true, estado: 'propuesto', creada: a.fecha, actualizada: a.fecha };
        return cerrar(x, precio);
      }
      const x = trato(e, a.tratoId);
      if (!x) throw new ErrorAccion('Ese trato ya no existe');
      const esDm = a.quien.rol?.tipo === 'dm';
      if (x.trueque) {
        if (x.estado !== 'propuesto') throw new ErrorAccion('Ese trueque ya terminó');
        if (a.respuesta === 'cancelar') return ponerTrato(e, { ...x, estado: esDm ? 'rechazado' : 'cancelado', actualizada: a.fecha });
        const tq = { ...x.trueque, ...(esDm ? { aceptaDm: true } : { aceptaJug: true }) };
        if (!tq.aceptaDm || !tq.aceptaJug) return ponerTrato(e, { ...x, trueque: tq, actualizada: a.fecha });
        // Aceptan los dos: todo cambia de manos a la vez (el jugador paga sus monedas y recibe las de la tienda)
        if (!x.compra.length && !x.vende.length && !tq.pcDm && !tq.pcJug) throw new ErrorAccion('El trueque está vacío');
        return cerrar({ ...x, trueque: tq }, tq.pcJug - tq.pcDm);
      }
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
    case 'abrir-trueque': {
      const t = tienda(e, a.tiendaId);
      if (!t || t.de) throw new ErrorAccion('Esa tienda ya no existe');
      if (truequeDe(e.tratos ?? [], t.id, a.personajeId)) throw new ErrorAccion('Ya tienes un trueque abierto aquí');
      return ponerTrato(e, { id: a.tratoId, tiendaId: t.id, personajeId: a.personajeId, pagaCon: 'personaje', compra: [], vende: [], justoPc: 0, ofertaPc: 0, trueque: { pcDm: 0, pcJug: 0 }, estado: 'propuesto', creada: a.fecha, actualizada: a.fecha });
    }
    case 'cambiar-trueque': {
      const x = trato(e, a.tratoId);
      if (!x?.trueque || x.estado !== 'propuesto') throw new ErrorAccion('Ese trueque ya terminó');
      const t = tienda(e, x.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const pc = (v: number | undefined, antes: number) => (v == null ? antes : Number.isFinite(v) && v >= 0 ? Math.round(v) : (() => { throw new ErrorAccion('Esas monedas no valen'); })());
      const compra = a.compra ? a.compra.filter((c) => c.cantidad >= 1 && t.articulos.some((y) => y.id === c.articuloId)).slice(0, LINEAS_MAX).map((c) => ({ articuloId: c.articuloId, cantidad: Math.floor(c.cantidad) })) : x.compra;
      const vende = a.vende ? a.vende.filter((v) => v.cantidad >= 1).slice(0, LINEAS_MAX).map((v) => {
        const o = e.objetos.find((y) => y.id === v.objetoId);
        if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== x.personajeId) throw new ErrorAccion('Solo ofreces lo que llevas');
        return { objetoId: v.objetoId, cantidad: Math.min(o.cantidad, Math.floor(v.cantidad)) };
      }) : x.vende;
      const trueque = { pcDm: pc(a.pcDm, x.trueque.pcDm), pcJug: pc(a.pcJug, x.trueque.pcJug) };
      // Cualquier cambio quita las dos aceptaciones
      return ponerTrato(e, { ...x, compra, vende, trueque, ...(a.pagaCon ? { pagaCon: a.pagaCon } : {}), actualizada: a.fecha });
    }
    case 'pedir-trastienda': {
      const t = tienda(e, a.tiendaId);
      if (!t || t.de) throw new ErrorAccion('Esa tienda ya no existe');
      if (llamadaDe(e.tratos ?? [], t.id, a.personajeId)) throw new ErrorAccion('Ya has llamado: espera al Máster');
      const x: Trato = { id: a.tratoId, tiendaId: t.id, personajeId: a.personajeId, pagaCon: 'personaje', compra: [], vende: [], justoPc: 0, ofertaPc: 0, puerta: { paso: 'pide' }, estado: 'propuesto', creada: a.fecha, actualizada: a.fecha };
      return ponerTrato(e, x);
    }
    case 'tirar-trastienda': {
      const x = trato(e, a.tratoId);
      if (!x?.puerta) throw new ErrorAccion('Esa llamada ya no existe');
      if (!Number.isFinite(a.total)) throw new ErrorAccion('Esa tirada no vale');
      return ponerTrato(e, { ...x, puerta: { ...x.puerta, paso: 'tirado', total: Math.round(a.total) }, actualizada: a.fecha });
    }
    case 'responder-trastienda': {
      const x = trato(e, a.tratoId);
      if (!x?.puerta || x.estado !== 'propuesto') throw new ErrorAccion('Esa llamada ya terminó');
      const t = tienda(e, x.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const pj = e.personajes.find((p) => p.id === x.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
      const quien = vendedorDe(e, t)?.nombre.split(' ')[0] ?? t.nombre;
      if (a.respuesta === 'tirada') {
        const r = t.requisito?.tipo === 'tirada' ? t.requisito : { habilidad: 'persuasion', cd: 15 };
        return ponerTrato(e, { ...x, puerta: { paso: 'tirada', habilidad: r.habilidad, cd: r.cd }, actualizada: a.fecha });
      }
      if (a.respuesta === 'negar') {
        const r = ponerTrato(e, { ...x, estado: 'rechazado', actualizada: a.fecha });
        return nota(r, { ...a, quien: { ...a.quien, actor: quien } }, `no deja pasar a ${pj} a la trastienda de ${t.nombre}`);
      }
      const r = abrirTrastienda(ponerTrato(e, { ...x, estado: 'cerrado', actualizada: a.fecha }), t, true, a.fecha);
      return nota(r, { ...a, quien: { ...a.quien, actor: quien } }, `abre la trastienda de ${t.nombre} a ${pj}`);
    }
    case 'abrir-trastienda': {
      const t = tienda(e, a.tiendaId);
      if (!t || t.de) throw new ErrorAccion('Esa tienda ya no existe');
      // Cerrarla deja sin efecto las llamadas pendientes; abrirla, también (ya está abierta)
      const r = conTratos(e, (e.tratos ?? []).map((x) => (x.puerta && x.tiendaId === t.id && x.estado === 'propuesto' ? { ...x, estado: a.abierta ? 'cerrado' : 'rechazado', actualizada: a.fecha } : x)));
      return abrirTrastienda(r, t, a.abierta, a.fecha);
    }
  }
}

// Las acciones de tiendas y tratos (tiendas.ts), enchufadas en acciones.ts como las del Atlas. Permisos:
//   · montar, cambiar, abrir, cerrar y quitar una tienda: el Máster;
//   · proponer un trato: el jugador por su personaje (o el Máster por cualquiera), en una tienda abierta;
//   · responder: el Máster a lo propuesto (aceptar, rechazar, contraofertar); el jugador a la contraoferta (aceptar,
//     rechazar o volver a proponer) y puede cancelar lo suyo mientras espera;
//   · al aceptar el último se cierra el trato en esta misma acción: monedas, objetos y existencias a la vez.

import { ErrorAccion } from './acciones';
import { datosFicha, registrarEnBiblioteca } from './biblioteca';
import { hoja } from './hoja';
import { aplicarMonedas, monedasActivas } from './monedas';
import { cambiarCantidad, crearObjeto, eliminarObjeto, juntarConSuPila, validarObjeto } from './objetos';
import { cambiarPv, estaMuerto, sinCuracion } from './personajes';
import { atrapado, motivoMaldito } from './reglas';
import { anotar } from './registro';
import { cambiarVisibilidad } from './visibilidad';
import type { Rol } from './roles';
import {
  ARTICULOS_MAX, CATEGORIAS_TIENDA, pctPara, precioConPct, REBAJAS_MAX, reponerTiendas, type Rebaja, SERVICIOS_MAX, TIPOS_SERVICIO, ayudadosDe, ayudasA, bolsaDe, idAyuda, mismasAyudas, pagosAyuda, claveCiudad, deltaPago, DISENOS, idTrastienda, LINEAS_MAX, llamadaDe, truequeDe, NIVELES_REPUTACION, precioJusto, precioSugeridoPo, requisitoCompleto, requisitoPublico, textoPc, TIENDAS_MAX, trastiendaDe, vendedorDe, VENTA_PCT,
  type LineaAyuda, type NivelReputacion, type RequisitoTrastienda, type Servicio, type Tienda, type Trato,
} from './tiendas';
import { DESHACIBLES_TIENDAS, TIPOS_TIENDAS, type NombreAccionTiendas } from './tiposTiendas';
import {
  dadosValidos, filaSecreta, idSecretoTiradas, motivoTirar, reiniciarRondas, repartirConfig, resolverTiradas, tratoDeTirada,
  type ConfigTirada, type CuerpoTirarEnTienda,
} from './tiradasTienda';
import type { EntradaRegistro, Estado, Objeto, Personaje } from './tipos';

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
  | { tipo: 'abrir-trastienda'; tiendaId: string; abierta: boolean }
  /** Un compañero pasa (o retira) objetos al trueque de otro (fase 5): su lista entera, en su propia fila. */
  | { tipo: 'ayudar-trueque'; tiendaId: string; truequeId: string; personajeId: string; lineas: LineaAyuda[] }
  /** La app del Máster pone al día los trueques: quién trata en cada tienda, las ayudas copiadas al trueque y el cierre
   *  de los que ya aceptaron los dos con ayudas (los objetos de los compañeros solo los mueve el Máster). */
  | { tipo: 'sincronizar-trueques' }
  /** Un jugador contrata un servicio de la tienda (curación, identificar…): queda como un trato que el Máster acepta,
   *  rechaza o contraoferta; al aceptarlo se paga y, si es curación o identificar, se hace solo. */
  | { tipo: 'contratar-servicio'; tratoId: string; tiendaId: string; personajeId: string; servicioId: string; pagaCon: Trato['pagaCon']; objetoId?: string }
  /** La app del Máster repone las tiendas al empezar un día nuevo del reloj (artículos con `repone`). */
  | { tipo: 'reponer-tiendas'; dia: number }
  // ── Tiradas de habilidad (2026-12-25, tiradasTienda.ts) ──
  /** El Máster pone las tiradas de una tienda: la lista entera, con lo secreto (va a su fila aparte). */
  | { tipo: 'configurar-tiradas-tienda'; tiendaId: string; tiradas: ConfigTirada[] }
  /** El Máster reinicia intentos (de una tirada o de todas, de un personaje o de todos) y/o quita los descuentos y
   *  recargos ganados con ellas. */
  | { tipo: 'reiniciar-tiradas-tienda'; tiendaId: string; tiradaId?: string; personajeId?: string; intentos?: boolean; efectos?: boolean }
  /** Un jugador hace una tirada (los dados ya tirados al prepararla: prepararTiradaTienda). Queda esperando al Máster. */
  | CuerpoTirarEnTienda
  /** La app del Máster resuelve las tiradas que esperan (la única que sabe la CD). */
  | { tipo: 'resolver-tiradas-tienda' };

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
    case 'contratar-servicio': {
      if (!suyo(rol, a.personajeId)) return 'Solo contratas para tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      return trato(e, a.tratoId) ? 'Ese trato ya existe' : null;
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
      // La llamada a la trastienda y la ayuda a un trueque van en filas de trato, pero no llevan precio: solo se cancelan
      if ((x.puerta || x.ayuda) && a.respuesta !== 'cancelar') return 'Eso no es un trato con precio';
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
    case 'ayudar-trueque': {
      if (!suyo(rol, a.personajeId)) return 'Solo ayudas con tu personaje';
      const t = tienda(e, a.tiendaId);
      if (t && !t.abierta && !dm) return 'Esa tienda está cerrada';
      const quien = t?.truecan?.find((y) => y.truequeId === a.truequeId);
      if (t && !quien) return 'Ese trueque ya terminó';
      if (quien?.personajeId === a.personajeId) return 'Es tu propio trueque: ofrécelo ahí';
      const x = trato(e, idAyuda(a.truequeId, a.personajeId));
      return x && x.estado !== 'propuesto' ? 'Ese trueque ya terminó' : null;
    }
    case 'sincronizar-trueques': case 'reponer-tiendas': case 'resolver-tiradas-tienda':
      return dm ? null : 'Eso lo hace la app del Máster';
    case 'configurar-tiradas-tienda': case 'reiniciar-tiradas-tienda':
      return dm ? null : 'Las tiradas de la tienda las pone el Máster';
    case 'tirar-en-tienda': {
      if (!suyo(rol, a.personajeId)) return 'Solo tiras por tu personaje';
      const x = trato(e, a.tratoId);
      // La misma acción otra vez no cuenta dos veces (el reductor no hace nada)
      if (x) return x.tiradaTienda && x.personajeId === a.personajeId ? null : 'Esa tirada ya existe';
      return motivoTirar(e, a);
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
  if (r.tipo === 'tirada' && texto(r.habilidad, 40)) return { tipo: 'tirada', habilidad: texto(r.habilidad, 40)!, ...(Number.isFinite(r.cd) ? { cd: Math.max(1, Math.min(40, Math.round(r.cd!))) } : {}) };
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
  }).slice(0, ARTICULOS_MAX).map((x) => ({ id: x.id, datos: datosFicha(x.datos), precioPo: Math.round(x.precioPo * 100) / 100, ...(x.quedan != null && x.quedan >= 0 ? { quedan: Math.floor(x.quedan) } : {}), ...(x.fichaId ? { fichaId: x.fichaId } : {}), ...(Number.isFinite(x.repone) && x.repone! >= 0 ? { repone: Math.min(9999, Math.floor(x.repone!)) } : {}) }));
  const servicios = limpiarServicios(d.servicios);
  const rebajas = limpiarRebajas(d.rebajas);
  const ventaPct = Math.max(0, Math.min(200, Math.round(d.ventaPct ?? VENTA_PCT)));
  const requisito = limpiarRequisito(d.requisito);
  const vendedor = vNombre ? { nombre: vNombre, ...(texto(d.vendedor?.oficio, 60) ? { oficio: texto(d.vendedor?.oficio, 60) } : {}), ...(texto(d.vendedor?.imagenUrl, 2000) ? { imagenUrl: texto(d.vendedor?.imagenUrl, 2000) } : {}) } : undefined;
  return {
    nombre, articulos, ...(servicios.length ? { servicios } : {}), ...(rebajas.length ? { rebajas } : {}), ...(Number.isFinite(d.repuestaDia) ? { repuestaDia: Math.floor(d.repuestaDia!) } : {}), ...(d.vendedorId ? { vendedorId: d.vendedorId } : {}), ...(vendedor ? { vendedor } : {}), ...(d.abierta ? { abierta: true } : {}),
    ...(ventaPct !== VENTA_PCT ? { ventaPct } : {}), ...(d.notas?.trim() ? { notas: d.notas.trim().slice(0, 2000) } : {}),
    ...(texto(d.ciudad, 80) ? { ciudad: texto(d.ciudad, 80) } : {}), ...(d.diseno && DISENOS.includes(d.diseno) && d.diseno !== 'taller' ? { diseno: d.diseno } : {}),
    ...(texto(d.frase, 400) ? { frase: texto(d.frase, 400) } : {}), ...(texto(d.fondoUrl, 2000) ? { fondoUrl: texto(d.fondoUrl, 2000) } : {}), ...(requisito ? { requisito } : {}), ...(d.de ? { de: d.de } : {}),
  };
}

/** Las rebajas tal como se guardan: de 1 a 90 %, con categoría conocida, sin repetir id. */
function limpiarRebajas(lista: Rebaja[] | undefined): Rebaja[] {
  const vistos = new Set<string>();
  return (lista ?? []).filter((r) => {
    if (!r || typeof r.id !== 'string' || !r.id || vistos.has(r.id) || !Number.isFinite(r.pct)) return false;
    if (r.categoria && !CATEGORIAS_TIENDA.includes(r.categoria)) return false;
    vistos.add(r.id);
    return true;
  }).slice(0, REBAJAS_MAX).map((r) => ({
    id: r.id, pct: Math.max(1, Math.min(90, Math.round(r.pct))),
    ...(r.categoria ? { categoria: r.categoria } : {}), ...(typeof r.personajeId === 'string' && r.personajeId ? { personajeId: r.personajeId } : {}),
  }));
}

/** Los servicios tal como se guardan: con nombre, tipo conocido y precio válido, sin repetir id. */
function limpiarServicios(lista: Servicio[] | undefined): Servicio[] {
  const vistos = new Set<string>();
  return (lista ?? []).filter((s) => {
    if (!s || typeof s.id !== 'string' || !s.id || vistos.has(s.id) || !texto(s.nombre, 80)) return false;
    if (!TIPOS_SERVICIO.includes(s.tipo) || !Number.isFinite(s.precioPo) || s.precioPo < 0) return false;
    vistos.add(s.id);
    return true;
  }).slice(0, SERVICIOS_MAX).map((s) => ({
    id: s.id, nombre: texto(s.nombre, 80)!, tipo: s.tipo, precioPo: Math.round(s.precioPo * 100) / 100,
    ...(texto(s.descripcion, 400) ? { descripcion: texto(s.descripcion, 400) } : {}),
  }));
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

/**
 * El requisito de la trastienda, repartido (2026-12-17): entero (con la CD) en la fila de la trastienda, que el jugador no
 * recibe mientras esté cerrada, y sin la CD en la tienda, que es lo que ve en la puerta. Si llega sin CD (al abrir o
 * cerrar la tienda desde el escaparate se reenvía la tienda tal cual), se queda la CD que ya había (`ya`).
 */
function repartirRequisito(e: Estado, tiendaId: string, ya: RequisitoTrastienda | undefined): Estado {
  const l = e.tiendas ?? [];
  const t = l.find((x) => x.id === tiendaId);
  if (!t) return e;
  const tr = trastiendaDe(l, t);
  const r = t.requisito;
  const completo = r?.tipo === 'tirada' && r.cd == null
    ? { ...r, ...(ya?.tipo === 'tirada' && ya.cd != null ? { cd: ya.cd } : {}) }
    : r;
  const sinReq = <T extends Tienda>({ requisito: _r, ...x }: T) => x;
  const publico = requisitoPublico(r);
  return conTiendas(e, l.map((x) => {
    if (x.id === t.id) return publico && tr ? { ...x, requisito: publico } : sinReq(x);
    if (tr && x.id === tr.id) return completo ? { ...x, requisito: completo } : sinReq(x);
    return x;
  }));
}

/** Una línea en el registro de partida, como un «/me»: «Ana compró… en La Jarra Mellada». */
function nota(e: Estado, a: { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }, texto: string): Estado {
  const rol = a.quien.rol;
  const quien = rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
  return anotar(e, { id: `${a.id}:tienda`, fecha: a.fecha, autor: a.quien.actor, ...(quien ? { quien } : {}), tipo: 'mensaje', emote: true, texto } as EntradaRegistro);
}

/**
 * Lo vendido a una tienda pasa a sus estantes (2026-12-17; antes se iba de la party): se junta con el artículo que ya es
 * lo mismo (su ficha o su nombre y rareza) y si no, sale uno nuevo con su precio sugerido. Lo que la party no ve entero
 * (oculto o sin identificar) no se pone a la vista: se va como antes. Va en la misma tienda del trato, que es la fila que
 * el servidor deja escribir al jugador al cerrarlo.
 */
function reponer(t: Tienda, vendido: { o: Objeto; n: number }[], idBase: string): Tienda {
  const clave = (d: { nombre?: string; rareza?: string }) => `${(d.nombre ?? '').trim().toLocaleLowerCase('es')}|${d.rareza ?? ''}`;
  let articulos = t.articulos;
  vendido.forEach(({ o, n }, i) => {
    if (o.acceso || n < 1) return;
    const datos = datosFicha({ ...o, cantidad: 1 });
    const ya = articulos.find((a) => (o.fichaId && a.fichaId === o.fichaId) || clave(a.datos) === clave(datos));
    if (ya) {
      if (ya.quedan != null) articulos = articulos.map((a) => (a === ya ? { ...a, quedan: a.quedan! + n } : a));
      return;
    }
    if (articulos.length >= ARTICULOS_MAX) return;
    articulos = [...articulos, { id: `${idBase}-v${i}`, datos, precioPo: precioSugeridoPo(datos), quedan: n, ...(o.fichaId ? { fichaId: o.fichaId } : {}) }];
  });
  return articulos === t.articulos ? t : { ...t, articulos };
}

/** Cierra el trato a ese precio: monedas, objetos y existencias en el mismo paso. Lanza ErrorAccion si ya no se puede. */
/** [5e] Una curación normal no levanta a un muerto ni cura a quien un efecto se lo impide (como `cambiarPv`): no se cobra. */
function sinCurar(p: Personaje): string | null {
  if (estaMuerto(p)) return `${p.nombre.split(' ')[0]} ha muerto: una curación no devuelve la vida`;
  if (sinCuracion(p)) return `${p.nombre.split(' ')[0]} no puede curarse ahora`;
  return null;
}

/**
 * Lo que hace un servicio al cerrarse: la curación deja al personaje con todos sus PV (el máximo de su ficha, con objetos y
 * efectos) por el mismo camino que cualquier curación; identificar destapa el objeto.
 */
function hacerServicio(e: Estado, x: Trato): Estado {
  const s = x.servicio!;
  if (s.tipo === 'curacion') {
    const p = e.personajes.find((y) => y.id === x.personajeId);
    const falta = p ? hoja(e, p).pvMax.total - p.pvActual : 0;
    return falta > 0 ? cambiarPv(e, x.personajeId, falta).estado : e;
  }
  if (s.tipo === 'identificar') {
    const o = s.objetoId ? e.objetos.find((y) => y.id === s.objetoId) : undefined;
    if (!o || o.acceso !== 'limitado') return e;
    return cambiarVisibilidad(e, o.id, { acceso: null, loVen: o.loVen ?? null });
  }
  return e;
}

export function cerrarTrato(e: Estado, x: Trato, precioPc: number, fecha: number, actor: string): { estado: Estado; resumen: string } {
  const t = tienda(e, x.tiendaId);
  if (!t) throw new ErrorAccion('Esa tienda ya no existe');
  const pj = e.personajes.find((p) => p.id === x.personajeId);
  if (!pj) throw new ErrorAccion('Ese personaje ya no existe');
  const noCura = x.servicio?.tipo === 'curacion' && sinCurar(pj);
  if (noCura) throw new ErrorAccion(noCura);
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
    if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== x.personajeId) throw new ErrorAccion(`${pj.nombre.split(' ')[0]} ya no lleva ${o?.nombre ?? 'un objeto que ofrecía'}: hay que quitarlo de la oferta`);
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
    r = juntarConSuPila(registrarEnBiblioteca(crearObjeto(r, datos, actor, id), id, fecha), id);
  });
  // Las existencias: baja lo comprado y lo vendido sube a los estantes
  const aEstantes = x.vende.map((v) => ({ o: e.objetos.find((y) => y.id === v.objetoId)!, n: v.cantidad }));
  r = conTiendas(r, (r.tiendas ?? []).map((y) => (y.id !== t.id ? y : reponer({
    ...y, actualizada: fecha,
    articulos: y.articulos.map((art) => { const c = x.compra.filter((z) => z.articuloId === art.id).reduce((s, z) => s + z.cantidad, 0); return c && art.quedan != null ? { ...art, quedan: art.quedan - c } : art; }),
  }, aEstantes, x.id))));
  if (x.servicio) r = hacerServicio(r, x);
  const resumen = [comprado.length ? `compró ${comprado.join(', ')}` : '', vendido.length ? `vendió ${vendido.join(', ')}` : '', x.servicio ? `contrató ${x.servicio.nombre}` : ''].filter(Boolean).join(' y ');
  r = ponerTrato(r, { ...x, estado: 'cerrado', precioPc, ...(comprado.length ? { comprado } : {}), ...(vendido.length ? { vendido } : {}), actualizada: fecha });
  return { estado: r, resumen: `${resumen} en ${t.nombre} por ${precioPc < 0 ? `${textoPc(-precioPc)} a su favor` : textoPc(precioPc)}` };
}

/** Cambia un trato sin moverlo de sitio (la sincronización no reordena las filas). */
const cambiarTrato = (e: Estado, t: Trato) => conTratos(e, (e.tratos ?? []).map((x) => (x.id === t.id ? t : x)));

/**
 * Cierra un trueque con sus ayudas (fase 5): primero lo del que trata (cerrarTrato) y luego lo de cada compañero: lo que
 * pasó «Para el trato» se va a la tienda y lo que «Véndelo por mí» se le paga a su dueño. Las filas de ayuda quedan
 * cerradas. Todo o nada: si algo falla, lanza ErrorAccion y no cambia nada.
 */
export function cerrarTrueque(e: Estado, x: Trato, fecha: number, actor: string): { estado: Estado; resumen: string } {
  const tq = x.trueque!;
  const ayudas = tq.ayudas ?? [];
  if (!x.compra.length && !x.vende.length && !tq.pcDm && !tq.pcJug && !ayudas.length) throw new ErrorAccion('El trueque está vacío');
  if (!mismasAyudas(ayudadosDe(e, x.id), ayudas)) throw new ErrorAccion('Han cambiado las ayudas de los compañeros: mirad otra vez la oferta');
  const cerrado = cerrarTrato(e, x, tq.pcJug - tq.pcDm, fecha, actor);
  if (!ayudas.length) return cerrado;
  let r = cerrado.estado;
  const t = tienda(r, x.tiendaId)!;
  const pagos = pagosAyuda(t, e.objetos, ayudas);
  const total = (id: string) => ayudas.filter((y) => y.objetoId === id).reduce((s, y) => s + y.cantidad, 0);
  for (const y of ayudas) {
    const o = r.objetos.find((z) => z.id === y.objetoId);
    if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== y.personajeId) throw new ErrorAccion(`${y.nombre} ya no es de quien lo pasó`);
    if (o.cantidad < total(o.id)) throw new ErrorAccion(`Ya no hay tantos: ${o.nombre}`);
    if (atrapado(o)) throw new ErrorAccion(motivoMaldito(o));
    if (o.contenedor && r.objetos.some((z) => z.dentroDe === o.id)) throw new ErrorAccion(`Vacía ${o.nombre} antes de pasarla`);
  }
  // Lo de los compañeros (para el trato o vendido por ellos) también va a los estantes
  const aEstantes = ayudas.map((y) => ({ o: r.objetos.find((z) => z.id === y.objetoId)!, n: y.cantidad }));
  for (const y of ayudas) {
    const o = r.objetos.find((z) => z.id === y.objetoId)!;
    r = y.cantidad >= o.cantidad ? eliminarObjeto(r, o.id) : cambiarCantidad(r, o.id, o.cantidad - y.cantidad);
  }
  r = conTiendas(r, (r.tiendas ?? []).map((z) => (z.id === t.id ? reponer(z, aEstantes, `${x.id}~ay`) : z)));
  for (const [pjId, pc] of pagos) {
    const pj = r.personajes.find((p) => p.id === pjId);
    const delta = pj && deltaPago(pj.monedas, -pc, monedasActivas(r));
    if (!delta) continue;
    const pago = aplicarMonedas(r, [{ bolsa: { personajeId: pjId }, delta }], actor, `Vendido en ${t.nombre}: ${textoPc(pc)}`);
    if (!pago.ok) throw new ErrorAccion(pago.motivo);
    r = pago.estado;
  }
  for (const z of ayudasA(r.tratos ?? [], x.id)) {
    const suyas = ayudas.filter((y) => y.personajeId === z.personajeId);
    r = cambiarTrato(r, { ...z, estado: 'cerrado', ...(suyas.length ? { vendido: suyas.map((y) => `${y.cantidad > 1 ? `${y.cantidad} × ` : ''}${y.nombre}`) } : {}), ...(pagos.get(z.personajeId) ? { precioPc: -pagos.get(z.personajeId)! } : {}), actualizada: fecha });
  }
  const nombre = (id: string) => r.personajes.find((p) => p.id === id)?.nombre.split(' ')[0] ?? 'Alguien';
  const duenos = [...new Set(ayudas.map((y) => y.personajeId))];
  const extra = duenos.map((id) => {
    const l = (m: string) => ayudas.filter((y) => y.personajeId === id && y.modo === m).map((y) => `${y.cantidad > 1 ? `${y.cantidad} × ` : ''}${y.nombre}`);
    const [pone, vende] = [l('trato'), l('vende')];
    return `${nombre(id)} ${[pone.length ? `puso ${pone.join(', ')}` : '', vende.length ? `vendió ${vende.join(', ')} por ${textoPc(pagos.get(id) ?? 0)}` : ''].filter(Boolean).join(' y ')}`;
  });
  return { estado: r, resumen: `${cerrado.resumen}; ${extra.join('; ')}` };
}

/**
 * Lo que la app del Máster pone al día de los trueques, sin cerrar ninguno: quién trata en cada tienda (para que los
 * compañeros lo vean), la copia de las ayudas en cada trueque (si cambia, se quitan las dos aceptaciones) y las ayudas
 * de los trueques que ya terminaron. Devuelve el mismo estado si no hay nada que hacer.
 */
export function sincronizarTrueques(e: Estado, fecha: number): Estado {
  let r = e;
  const abiertos = (e.tratos ?? []).filter((x) => x.trueque && x.estado === 'propuesto');
  const antes = e.tiendas ?? [];
  const tiendas = antes.map((t) => {
    if (t.de) return t;
    const l = abiertos.filter((x) => x.tiendaId === t.id).map((x) => ({ truequeId: x.id, personajeId: x.personajeId }));
    const ya = t.truecan ?? [];
    if (l.length === ya.length && l.every((y, i) => y.truequeId === ya[i].truequeId && y.personajeId === ya[i].personajeId)) return t;
    const { truecan: _t, ...sin } = t;
    return { ...sin, ...(l.length ? { truecan: l } : {}), actualizada: fecha };
  });
  if (tiendas.some((t, i) => t !== antes[i])) r = conTiendas(r, tiendas);
  for (const x of abiertos) {
    const ay = ayudadosDe(r, x.id);
    if (mismasAyudas(ay, x.trueque!.ayudas)) continue;
    const { aceptaDm: _a, aceptaJug: _j, ayudas: _y, ...tq } = x.trueque!;
    r = cambiarTrato(r, { ...x, trueque: { ...tq, ...(ay.length ? { ayudas: ay } : {}) }, actualizada: fecha });
  }
  for (const y of (r.tratos ?? []).filter((z) => z.ayuda && z.estado === 'propuesto')) {
    const x = (r.tratos ?? []).find((z) => z.id === y.ayuda!.truequeId);
    if (x?.estado === 'propuesto') continue;
    r = cambiarTrato(r, { ...y, estado: 'cancelado', actualizada: fecha });
  }
  return r;
}

/** Los trueques con ayudas que ya aceptaron los dos: los cierra la app del Máster (el jugador no puede mover objetos
 *  de sus compañeros). */
export const truequesPorCerrar = (e: Estado) =>
  (e.tratos ?? []).filter((x) => x.trueque?.ayudas?.length && x.trueque.aceptaDm && x.trueque.aceptaJug && x.estado === 'propuesto');

/** Aplica la acción. Lanza ErrorAccion si ya no vale. */
export function reducirTiendas(e: Estado, a: CuerpoAccionTiendas & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const actor = a.quien.actor;
  const cerrar = (x: Trato, precio: number) => {
    const { estado: r, resumen } = cerrarTrato(e, x, precio, a.fecha, actor);
    const pj = e.personajes.find((p) => p.id === x.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
    return nota(r, { ...a, quien: { ...a.quien, actor: pj } }, resumen);
  };
  const cerrarT = (x: Trato) => {
    const { estado: r, resumen } = cerrarTrueque(e, x, a.fecha, actor);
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
      const t: Tienda = { ...limpiarTienda(a.datos, !!a.datos.de), id: a.tiendaId, ...(antes?.mapa && !a.datos.de ? { mapa: antes.mapa } : {}), ...(antes?.enCriatura && !a.datos.de ? { enCriatura: antes.enCriatura } : {}), ...(antes?.tiradas && !a.datos.de ? { tiradas: antes.tiradas } : {}), ...(antes?.efectos && !a.datos.de ? { efectos: antes.efectos } : {}), creada: antes?.creada ?? a.fecha, actualizada: a.fecha };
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
      if (!t.de) r = repartirRequisito(r, t.id, antes ? requisitoCompleto(e.tiendas ?? [], antes) : undefined);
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
    case 'contratar-servicio': {
      const t = tienda(e, a.tiendaId);
      if (!t) throw new ErrorAccion('Esa tienda ya no existe');
      const s = t.servicios?.find((y) => y.id === a.servicioId);
      if (!s) throw new ErrorAccion('Ese servicio ya no se ofrece');
      const pj = e.personajes.find((p) => p.id === a.personajeId);
      if (!pj) throw new ErrorAccion('Ese personaje ya no está en la party');
      const noCura = s.tipo === 'curacion' && sinCurar(pj);
      if (noCura) throw new ErrorAccion(noCura);
      if (s.tipo === 'identificar') {
        const o = a.objetoId ? e.objetos.find((y) => y.id === a.objetoId) : undefined;
        if (!o) throw new ErrorAccion('Elige qué objeto quieres identificar');
        if (o.acceso !== 'limitado') throw new ErrorAccion('Ese objeto ya está identificado');
      }
      // El precio, con el recargo o el descuento de la reputación, como los artículos
      const precio = precioConPct(s.precioPo, pctPara(e, t, a.personajeId)(undefined));
      return ponerTrato(e, {
        id: a.tratoId, tiendaId: t.id, personajeId: a.personajeId, pagaCon: a.pagaCon, compra: [], vende: [],
        justoPc: precio, ofertaPc: precio,
        servicio: { servicioId: s.id, nombre: s.nombre, tipo: s.tipo, ...(s.tipo === 'identificar' && a.objetoId ? { objetoId: a.objetoId } : {}) },
        estado: 'propuesto', creada: a.fecha, actualizada: a.fecha,
      });
    }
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
        justoPc: precioJusto(t, e.objetos, compra, vende, pctPara(e, t, a.personajeId)), ofertaPc: Math.round(a.ofertaPc), ...(a.sinPrecio ? { sinPrecio: true } : {}),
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
        const precio = precioJusto(t, e.objetos, compra, [], pctPara(e, t, c.personajeId));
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
        // Con ayudas de compañeros, el que cierra es el Máster (su app, en cuanto aceptan los dos: sincronizar-trueques)
        if (!tq.aceptaDm || !tq.aceptaJug || (tq.ayudas?.length && !esDm)) return ponerTrato(e, { ...x, trueque: tq, actualizada: a.fecha });
        // Aceptan los dos: todo cambia de manos a la vez (el jugador paga sus monedas y recibe las de la tienda)
        return cerrarT({ ...x, trueque: tq });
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
      const trueque = { pcDm: pc(a.pcDm, x.trueque.pcDm), pcJug: pc(a.pcJug, x.trueque.pcJug), ...(x.trueque.ayudas ? { ayudas: x.trueque.ayudas } : {}) };
      // Cualquier cambio quita las dos aceptaciones
      return ponerTrato(e, { ...x, compra, vende, trueque, ...(a.pagaCon ? { pagaCon: a.pagaCon } : {}), actualizada: a.fecha });
    }
    case 'ayudar-trueque': {
      const t = tienda(e, a.tiendaId);
      if (!t?.truecan?.some((y) => y.truequeId === a.truequeId && y.personajeId !== a.personajeId)) throw new ErrorAccion('Ese trueque ya terminó');
      const lineas = a.lineas.filter((l) => l.cantidad >= 1).slice(0, LINEAS_MAX).map((l) => {
        const o = e.objetos.find((y) => y.id === l.objetoId);
        if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== a.personajeId) throw new ErrorAccion('Solo pasas lo que llevas');
        if (atrapado(o)) throw new ErrorAccion(motivoMaldito(o));
        return { objetoId: l.objetoId, cantidad: Math.min(o.cantidad, Math.floor(l.cantidad)), modo: l.modo === 'vende' ? 'vende' as const : 'trato' as const };
      });
      const id = idAyuda(a.truequeId, a.personajeId);
      const x = trato(e, id);
      if (x && x.estado !== 'propuesto') throw new ErrorAccion('Ese trueque ya terminó');
      const fila: Trato = x ? { ...x, ayuda: { truequeId: a.truequeId, lineas }, actualizada: a.fecha }
        : { id, tiendaId: t.id, personajeId: a.personajeId, pagaCon: 'personaje', compra: [], vende: [], justoPc: 0, ofertaPc: 0, ayuda: { truequeId: a.truequeId, lineas }, estado: 'propuesto', creada: a.fecha, actualizada: a.fecha };
      return x ? cambiarTrato(e, fila) : ponerTrato(e, fila);
    }
    case 'reponer-tiendas': {
      if (!Number.isInteger(a.dia) || a.dia < 1) throw new ErrorAccion('Ese día no vale');
      const l = reponerTiendas(e.tiendas ?? [], a.dia);
      return l === e.tiendas ? e : conTiendas(e, l);
    }
    case 'sincronizar-trueques': {
      let r = sincronizarTrueques(e, a.fecha);
      for (const x of truequesPorCerrar(r)) {
        const pj = r.personajes.find((p) => p.id === x.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
        try {
          const c = cerrarTrueque(r, x, a.fecha, actor);
          r = nota(c.estado, { ...a, id: `${a.id}:${x.id}`, quien: { ...a.quien, actor: pj } }, c.resumen);
        } catch (err) {
          if (!(err instanceof ErrorAccion)) throw err;
          // No se puede cerrar: se quitan las aceptaciones (para no intentarlo una y otra vez) y se cuenta por qué
          const { aceptaDm: _a, aceptaJug: _j, ...tq } = x.trueque!;
          r = nota(cambiarTrato(r, { ...x, trueque: tq, actualizada: a.fecha }), { ...a, id: `${a.id}:${x.id}` }, `No se pudo cerrar el trueque de ${pj}: ${err.message}`);
        }
      }
      // Lo cerrado sale de la tienda y de las ayudas en el mismo paso
      return sincronizarTrueques(r, a.fecha);
    }
    case 'configurar-tiradas-tienda': {
      const t = tienda(e, a.tiendaId);
      if (!t || t.de) throw new ErrorAccion('Esa tienda ya no existe');
      let rep: ReturnType<typeof repartirConfig>;
      try { rep = repartirConfig(a.tiradas, t.tiradas); } catch (err) { throw new ErrorAccion((err as Error).message); }
      const { tiradas: _t, ...sin } = t;
      const nueva: Tienda = { ...sin, ...(rep.publico.length ? { tiradas: rep.publico } : {}), actualizada: a.fecha };
      const fila = filaSecreta(e.tiendas ?? [], t.id);
      let l = (e.tiendas ?? []).map((x) => (x.id === t.id ? nueva : x));
      if (rep.secreto.length) {
        // Lo secreto, en su fila: nunca abierta, el servidor no la manda a los jugadores (como la trastienda cerrada)
        const f: Tienda = fila ? { ...fila, secretoTiradas: rep.secreto, actualizada: a.fecha } : { id: idSecretoTiradas(t.id), nombre: `${t.nombre} · tiradas`, de: t.id, articulos: [], secretoTiradas: rep.secreto, creada: a.fecha, actualizada: a.fecha };
        l = fila ? l.map((x) => (x.id === f.id ? f : x)) : [...l, f];
      } else if (fila) l = l.filter((x) => x.id !== fila.id);
      return conTiendas(e, l);
    }
    case 'reiniciar-tiradas-tienda': {
      const t = tienda(e, a.tiendaId);
      if (!t || t.de) throw new ErrorAccion('Esa tienda ya no existe');
      if (!a.intentos && !a.efectos) return e;
      let x: Tienda = t;
      if (a.intentos) {
        if (a.tiradaId && !t.tiradas?.some((y) => y.id === a.tiradaId)) throw new ErrorAccion('Esa tirada ya no está');
        x = { ...x, tiradas: reiniciarRondas(t.tiradas ?? [], a.tiradaId, a.personajeId) };
      }
      if (a.efectos) {
        const quedan = (t.efectos ?? []).filter((y) => (a.tiradaId && y.tiradaId !== a.tiradaId) || (a.personajeId && y.personajeId !== a.personajeId));
        const { efectos: _f, ...sin } = x;
        x = quedan.length ? { ...sin, efectos: quedan } : sin;
      }
      return conTiendas(e, (e.tiendas ?? []).map((y) => (y.id === t.id ? { ...x, actualizada: a.fecha } : y)));
    }
    case 'tirar-en-tienda': {
      if (trato(e, a.tratoId)) return e;
      const t = tienda(e, a.tiendaId);
      const x = t?.tiradas?.find((y) => y.id === a.tiradaId);
      if (!t || !x) throw new ErrorAccion('Esa tirada ya no está');
      if (!dadosValidos(x.criterio, a)) throw new ErrorAccion('Esa tirada no vale');
      return ponerTrato(e, tratoDeTirada(e, a, a.fecha));
    }
    case 'resolver-tiradas-tienda': {
      const { estado, notas } = resolverTiradas(e, a.fecha);
      let r = estado;
      for (const n of notas) {
        const pj = e.personajes.find((p) => p.id === n.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
        r = nota(r, { ...a, id: `${a.id}:${n.tratoId}`, quien: n.rechazada ? a.quien : { ...a.quien, actor: pj } }, n.texto);
      }
      return r;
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
        // Sin la CD: el jugador ve su llamada; el Máster la saca del requisito (cdDeLlamada)
        const r = requisitoCompleto(e.tiendas ?? [], t);
        return ponerTrato(e, { ...x, puerta: { paso: 'tirada', habilidad: r?.tipo === 'tirada' ? r.habilidad : 'persuasion' }, actualizada: a.fecha });
      }
      if (a.respuesta === 'negar') {
        const r = ponerTrato(e, { ...x, estado: 'rechazado', actualizada: a.fecha });
        return nota(r, { ...a, quien: { ...a.quien, actor: quien } }, `no deja pasar a ${pj} a la trastienda de ${t.nombre}`);
      }
      const r = abrirTrastienda(ponerTrato(e, { ...x, estado: 'cerrado', actualizada: a.fecha }), t, true, a.fecha);
      return nota(r, { ...a, quien: { ...a.quien, actor: quien } }, `abre la trastienda de ${t.nombre} a la party (llamó ${pj})`);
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

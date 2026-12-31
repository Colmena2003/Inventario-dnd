// Las acciones de los cofres de botín (cofres.ts), enchufadas en acciones.ts como las de las tiendas. Permisos:
//   · preparar, cambiar, enseñar, cerrar con llave, quitar y abrir: el Máster;
//   · sus categorías (nombre, imagen, porcentajes y lo que llevan siempre): el Máster; al cambiar una, sus cofres al día;
//   · pedir que se abra: cualquiera que juegue, por su personaje, en un cofre a la vista, sin llave y sin abrir.
// Abrir lo resuelve la app del Máster (la única que sabe qué hay dentro, R1): crea los objetos en el alijo, suma las
// monedas al tesoro común, deja lo que salió a la vista en el cofre (para la apertura de todos) y lo apunta en el
// registro (la Crónica de botín). Todo en la misma acción: o sale entero o no sale (R2: un cofre abierto no se reabre).

import { ErrorAccion } from './acciones';
import { datosFicha, registrarEnBiblioteca } from './biblioteca';
import {
  aspectoDe, categoriaDe, cofresDe, COFRES_MAX, esDeSerie, esTipoCofre, formulaValida, idCategoria, juntar, LINEAS_MAX, LINEAS_TIPO_MAX, lineasDe, NOMBRE_MAX, ordenApertura, POR_LINEA_MAX,
  textoSalida, tierDe, tierEfectivo, TIPOS_MAX, tiposCofreDe,
  type Cofre, type ElementoCofre, type TipoCofre, type LineaCofre, type QuePrueba, type SacadoLinea, type SalidaCofre,
} from './cofres';
import { motivoAlcance } from './cosasMapa';
import { aplicarMonedas, CLAVES, vacia } from './monedas';
import { crearObjeto, validarObjeto } from './objetos';
import { anotar } from './registro';
import { HABILIDADES } from './catalogo';
import { CATEGORIAS, RAREZAS } from './reglas';
import type { Rol } from './roles';
import { DESHACIBLES_COFRES, TIPOS_COFRES, type NombreAccionCofres } from './tiposCofres';
import type { EntradaRegistro, Estado, Objeto, Rareza } from './tipos';

export type DatosCofre = Omit<Cofre, 'id' | 'creada' | 'actualizada' | 'pide' | 'abierto' | 'intentos' | 'mapa' | 'clase' | 'aspecto'>;
export type DatosTipoCofre = Omit<TipoCofre, 'id' | 'clase' | 'creada' | 'actualizada'>;

export type CuerpoAccionCofres =
  /** Nuevo o cambiado. `reiniciar`: un cofre ya abierto vuelve a estar lleno (el arcón de la posada que se rellena). */
  | { tipo: 'guardar-cofre'; cofreId: string; datos: DatosCofre; reiniciar?: boolean }
  | { tipo: 'borrar-cofre'; cofreId: string }
  /** Con llave: `metodo` 'llave' (la lleva alguien de la party) o 'forzar' (con el `total` de su prueba). */
  | { tipo: 'pedir-cofre'; cofreId: string; personajeId?: string; metodo?: 'llave' | 'forzar'; total?: number }
  /** `preparado` y `sube`: lo sorteado ahora (cofre «sorpresa» o sin preparar); si no, lo que se preparó. */
  | { tipo: 'abrir-cofre'; cofreId: string; preparado?: SacadoLinea[]; sube?: boolean }
  /** La app del Máster no lo abre: no lleva la llave o no ha superado la prueba (queda el intento). */
  | { tipo: 'rechazar-cofre'; cofreId: string; motivo: string }
  /** Una categoría del Máster, o los retoques de una de serie. `sorteos`: lo que les ha tocado a sus cofres (sorteosDeTipo). */
  | { tipo: 'guardar-tipo-cofre'; tipoId: string; datos: DatosTipoCofre; sorteos?: Record<string, SacadoLinea[]> }
  /** Una suya: sus cofres se quedan con lo que llevaban y su imagen. Una de serie: vuelve a ser la de fábrica. */
  | { tipo: 'borrar-tipo-cofre'; tipoId: string };

export type TipoAccionCofres = CuerpoAccionCofres['tipo'];
const mismosTipos: [TipoAccionCofres] extends [NombreAccionCofres] ? ([NombreAccionCofres] extends [TipoAccionCofres] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_COFRES, TIPOS_COFRES };

export function esAccionCofres<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionCofres> {
  return TIPOS_COFRES.has(a.tipo);
}

const cofre = (e: Estado, id: string) => cofresDe(e).find((c) => c.id === id);

/** Por qué este rol no puede hacer la acción (null si puede). */
export function motivoAccionCofres(e: Estado, a: CuerpoAccionCofres, rol: Rol): string | null {
  const dm = rol.tipo === 'dm';
  switch (a.tipo) {
    case 'guardar-cofre': case 'borrar-cofre': case 'abrir-cofre': case 'rechazar-cofre': case 'guardar-tipo-cofre': case 'borrar-tipo-cofre':
      return dm ? null : 'Los cofres los prepara el Máster';
    case 'pedir-cofre': {
      if (!dm && (rol.tipo !== 'jugador' || rol.personajeId !== a.personajeId)) return 'Abres el cofre con tu personaje';
      const c = cofre(e, a.cofreId);
      if (!c) return null;
      if (c.abierto) return 'Ese cofre ya está abierto';
      if (!c.visible && !dm) return 'Ese cofre no está a la vista';
      if (c.plantilla) return 'Es una plantilla: crea un cofre con ella';
      const lejos = !dm && c.mapa && a.personajeId ? motivoAlcance(e, a.personajeId, c.mapa) : null;
      if (lejos) return lejos;
      if (c.cerrado && !dm) {
        if (a.metodo === 'llave' && c.llave) return null;
        if (a.metodo === 'forzar' && c.prueba && Number.isFinite(a.total)) return null;
        return 'Está cerrado con llave: pídeselo al Máster';
      }
      return null;
    }
  }
}

const conCofres = (e: Estado, l: ElementoCofre[]): Estado => { const { cofres: _f, ...sin } = e; return l.length ? { ...sin, cofres: l } : sin; };
const ponerCofre = (e: Estado, c: ElementoCofre) => {
  const l = e.cofres ?? [];
  return conCofres(e, l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]);
};

function limpiarLinea(l: LineaCofre): LineaCofre {
  const prob = Math.round(Number(l.prob));
  return { ...limpiarContenido(l), ...(l.prob !== undefined && prob >= 1 && prob < 100 ? { prob } : {}) };
}

function limpiarPesos(p: Partial<Record<Rareza, number>>): Record<Rareza, number> {
  const pesos = Object.fromEntries(RAREZAS.map((r) => [r, Math.max(0, Math.min(100, Math.round(Number(p[r]) || 0)))])) as Record<Rareza, number>;
  if (!Object.values(pesos).some((x) => x > 0)) throw new ErrorAccion('Al menos una rareza tiene que poder salir');
  return pesos;
}

function limpiarContenido(l: LineaCofre): LineaCofre {
  switch (l.tipo) {
    case 'fija': {
      const cantidad = Math.floor(l.cantidad);
      if (!l.fichaId || !(cantidad >= 1) || cantidad > 999) throw new ErrorAccion('Cada objeto fijo necesita una ficha y una cantidad de 1 o más');
      return { id: l.id, tipo: 'fija', fichaId: l.fichaId, cantidad };
    }
    case 'azar': {
      if (!formulaValida(l.cuantos)) throw new ErrorAccion(`«${l.cuantos}» no se entiende: escribe un número o unos dados (1d3)`);
      const f = l.fuente ?? {};
      if (f.categoria && !CATEGORIAS.includes(f.categoria)) throw new ErrorAccion('Esa categoría no existe');
      const fuente = { ...(f.carpeta?.trim() ? { carpeta: f.carpeta.trim() } : {}), ...(f.etiqueta?.trim() ? { etiqueta: f.etiqueta.trim() } : {}), ...(f.categoria ? { categoria: f.categoria } : {}) };
      return {
        id: l.id, tipo: 'azar', fuente, cuantos: l.cuantos.trim(), ...(l.pesos ? { pesos: limpiarPesos(l.pesos) } : {}), ...(l.repetir ? { repetir: true } : {}),
        ...(l.garantia && RAREZAS.includes(l.garantia) ? { garantia: l.garantia } : {}), ...(l.nuevo ? { nuevo: true } : {}),
      };
    }
    case 'monedas':
      if (!CLAVES.includes(l.moneda)) throw new ErrorAccion('Esa moneda no existe');
      if (!formulaValida(l.formula)) throw new ErrorAccion(`«${l.formula}» no se entiende: escribe un número o unos dados (4d6 × 10)`);
      return { id: l.id, tipo: 'monedas', moneda: l.moneda, formula: l.formula.trim() };
  }
}

function limpiarSacado(s: SacadoLinea[]): SacadoLinea[] {
  return s.slice(0, LINEAS_MAX + LINEAS_TIPO_MAX).map((x) => ({
    lineaId: x.lineaId,
    ...(x.fijada ? { fijada: true } : {}),
    objetos: x.objetos.filter((o) => o.fichaId && o.cantidad >= 1).slice(0, POR_LINEA_MAX).map((o) => ({ fichaId: o.fichaId, cantidad: Math.floor(o.cantidad) })),
    ...(x.monedas ? { monedas: Object.fromEntries(CLAVES.filter((k) => (x.monedas![k] ?? 0) > 0).map((k) => [k, Math.floor(x.monedas![k]!)])) } : {}),
  }));
}

const PRUEBAS = new Set<QuePrueba>(['herramientas', ...HABILIDADES.map(([k]) => k)]);

/** El tinte y las imágenes, si valen. */
const limpiarAspecto = (d: Pick<Cofre, 'color' | 'imagenUrl' | 'imagenAbiertaUrl'>) => {
  const url = (u?: string) => (u && /^(https?:|data:image\/|\/)/.test(u) ? u : undefined);
  const cerrada = url(d.imagenUrl), abierta = url(d.imagenAbiertaUrl);
  return {
    ...(d.color && /^#[0-9a-f]{6}$/i.test(d.color) ? { color: d.color } : {}),
    ...(cerrada ? { imagenUrl: cerrada } : {}), ...(cerrada && abierta ? { imagenAbiertaUrl: abierta } : {}),
  };
};

function limpiarTipo(d: DatosTipoCofre, id: string): DatosTipoCofre {
  if (tierDe(d.tier).n !== d.tier) throw new ErrorAccion('Ese dibujo de cofre no existe');
  const lineas = d.lineas ?? [];
  if (lineas.length > LINEAS_TIPO_MAX) throw new ErrorAccion(`Caben ${LINEAS_TIPO_MAX} líneas en una categoría`);
  return {
    nombre: (d.nombre ?? '').trim().slice(0, NOMBRE_MAX) || (esDeSerie(id) ? tierDe(d.tier).nombre : 'Categoría nueva'), tier: d.tier,
    ...limpiarAspecto(d), pesos: limpiarPesos(d.pesos), ...(lineas.length ? { lineas: lineas.map(limpiarLinea) } : {}),
  };
}

/** Pone al día un cofre con su categoría: lo que se ve de ella, su dibujo y, si está sin abrir, lo sorteado. */
function conSuTipo(c: Cofre, tipos: TipoCofre[], sorteos: SacadoLinea[] = []): Cofre {
  const { aspecto: _a, ...sin } = c;
  const propio = tipos.find((x) => x.id === c.tipoId);
  const r: Cofre = { ...sin, ...(propio ? { tier: propio.tier } : {}) };
  const aspecto = aspectoDe(r, tipos);
  if (aspecto) r.aspecto = aspecto;
  if (r.abierto || r.plantilla) return r;
  const tirado = [...(r.preparado ?? []).filter((s) => !sorteos.some((x) => x.lineaId === s.lineaId)), ...limpiarSacado(sorteos)];
  const preparado = lineasDe(r, tipos).flatMap((l) => tirado.find((s) => s.lineaId === l.id) ?? []);
  delete r.preparado;
  return preparado.length ? { ...r, preparado } : r;
}

function limpiarCofre(d: DatosCofre, tipos: TipoCofre[], antes?: Cofre): DatosCofre {
  if (d.tipoId && !tipos.some((x) => x.id === d.tipoId && !esDeSerie(x.id))) throw new ErrorAccion('Esa categoría de cofre ya no existe');
  const t = tierDe(d.tier);
  if (t.n !== d.tier) throw new ErrorAccion('Ese tier de cofre no existe');
  const nombre = (d.nombre ?? '').trim().slice(0, NOMBRE_MAX) || categoriaDe(d, tipos).nombre;
  const lineas = d.lineas ?? [];
  const plantilla = !!d.plantilla;
  if (d.prueba && !PRUEBAS.has(d.prueba)) throw new ErrorAccion('Esa prueba no existe');
  const cd = Math.round(Number(d.cd));
  // Al quitar su categoría un cofre se queda con sus líneas y puede pasarse: se le deja, sin crecer más
  if (lineas.length > Math.max(LINEAS_MAX, antes?.lineas?.length ?? 0)) throw new ErrorAccion(`Caben ${LINEAS_MAX} líneas en un cofre`);
  return {
    nombre, tier: d.tier, ...(d.tipoId ? { tipoId: d.tipoId } : {}), ...limpiarAspecto(d),
    // Una plantilla no se enseña ni guarda lo sorteado: de ella salen los cofres
    ...(d.visible && !plantilla ? { visible: true } : {}),
    ...(plantilla ? { plantilla: true } : {}),
    ...(d.cerrado ? { cerrado: true } : {}),
    ...(d.llave ? { llave: d.llave } : {}),
    ...(d.prueba ? { prueba: d.prueba } : {}),
    ...(d.prueba && cd >= 1 && cd <= 40 ? { cd } : {}),
    ...(d.sorpresa ? { sorpresa: true } : {}),
    ...(d.mejora && d.mejora > 0 && d.tier < 5 && !d.tipoId ? { mejora: Math.min(100, Math.round(d.mejora)) } : {}),
    ...(d.sube && d.tier < 5 && !plantilla && !d.tipoId ? { sube: true } : {}),
    ...(lineas.length ? { lineas: lineas.map(limpiarLinea) } : {}),
    ...(d.preparado?.length && !plantilla ? { preparado: limpiarSacado(d.preparado) } : {}),
    ...(d.notaDm?.trim() ? { notaDm: d.notaDm.trim().slice(0, 2000) } : {}),
  };
}

/** Abre el cofre: los objetos al alijo, las monedas al tesoro común y lo que salió a la vista. */
function abrir(e: Estado, c: Cofre, sacado: SacadoLinea[], sube: boolean, a: { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const actor = a.quien.actor;
  const j = juntar(limpiarSacado(sacado));
  let r = e;
  const salieron: SalidaCofre['objetos'] = [];
  j.objetos.forEach((x, i) => {
    const f = (r.biblioteca ?? []).find((y) => y.id === x.fichaId);
    if (!f) return; // la ficha se quitó de la biblioteca después de prepararlo
    const base = datosFicha(f);
    const datos = { ...(base as Objeto), id: '', cantidad: x.cantidad, propietario: { tipo: 'alijo' as const }, equipadoEn: null, fichaId: f.id, ...(base.cargasMax ? { cargas: base.cargasMax } : {}) };
    const motivo = validarObjeto(r, datos);
    if (motivo) throw new ErrorAccion(`${f.nombre}: ${motivo}`);
    const id = `${a.id}-o${i}`;
    r = registrarEnBiblioteca(crearObjeto(r, datos, actor, id), id, a.fecha);
    salieron.push({ objetoId: id, fichaId: f.id, nombre: f.nombre, rareza: f.rareza, icono: f.icono, ...(f.imagenUrl ? { imagenUrl: f.imagenUrl } : {}), cantidad: x.cantidad });
  });
  if (!vacia(j.monedas)) {
    const pago = aplicarMonedas(r, [{ bolsa: 'tesoro', delta: j.monedas }], actor, `Botín de ${c.nombre}`);
    if (!pago.ok) throw new ErrorAccion(pago.motivo);
    r = pago.estado;
  }
  const salio: SalidaCofre = { objetos: ordenApertura(salieron), monedas: j.monedas };
  const quien = c.pide?.actor ?? actor;
  const tier = tierEfectivo({ ...c, sube });
  const tipos = tiposCofreDe(e);
  const aspecto = tier !== c.tier ? aspectoDe({ tier }, tipos) : undefined;
  const metodo = c.pide?.metodo;
  const abierto: Cofre = {
    ...c, actualizada: a.fecha, preparado: limpiarSacado(sacado),
    abierto: {
      fecha: a.fecha, actor: quien, ...(c.pide?.personajeId ? { personajeId: c.pide.personajeId } : {}), salio,
      ...(tier !== c.tier ? { tier } : {}), ...(aspecto ? { aspecto } : {}), ...(metodo ? { metodo } : {}),
    },
  };
  delete abierto.pide;
  r = ponerCofre(r, abierto);
  // La Crónica de botín: «¿quién se quedó aquello?»
  const rol = a.quien.rol;
  const como = metodo === 'llave' ? ' con la llave' : metodo === 'forzar' ? ` forzando la cerradura (${c.pide?.total})` : '';
  const era = tier !== c.tier ? ` (¡era un ${categoriaDe({ tier }, tipos).nombre.toLocaleLowerCase('es')}!)` : '';
  // Lo que sale: los objetos van al alijo y las monedas a la bolsa común (antes decía «al alijo» también de las monedas)
  const conObjetos = salio.objetos.length > 0, conMonedas = !vacia(salio.monedas);
  const destino = conObjetos && conMonedas ? ' → al alijo de la party (las monedas, a la bolsa común)' : conObjetos ? ' → al alijo de la party' : conMonedas ? ' → a la bolsa común' : '';
  const texto = `abre ${c.nombre}${como}${era}: ${textoSalida(salio)}${destino}`;
  return anotar(r, {
    id: `${a.id}:cofre`, fecha: a.fecha, autor: quien,
    ...(c.pide?.personajeId ? { quien: c.pide.personajeId } : rol?.tipo === 'dm' ? { quien: 'dm' } : {}),
    tipo: 'mensaje', emote: true, texto,
  } as EntradaRegistro);
}

/** Aplica la acción. Lanza ErrorAccion si ya no vale. */
export function reducirCofres(e: Estado, a: CuerpoAccionCofres & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  switch (a.tipo) {
    case 'guardar-cofre': {
      const antes = cofre(e, a.cofreId);
      const tipos = tiposCofreDe(e);
      if (!antes && cofresDe(e).length >= COFRES_MAX) throw new ErrorAccion(`Caben ${COFRES_MAX} cofres`);
      const c: Cofre = {
        ...limpiarCofre(a.datos, tipos, antes), id: a.cofreId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha,
        ...(antes?.mapa ? { mapa: antes.mapa } : {}),
        ...(antes?.pide && !a.reiniciar ? { pide: antes.pide } : {}),
        ...(antes?.abierto && !a.reiniciar ? { abierto: antes.abierto } : {}),
      };
      return ponerCofre(e, conSuTipo(c, tipos));
    }
    case 'guardar-tipo-cofre': {
      const tipos = tiposCofreDe(e);
      const antes = tipos.find((x) => x.id === a.tipoId);
      if (!antes && tipos.length >= TIPOS_MAX) throw new ErrorAccion(`Caben ${TIPOS_MAX} categorías de cofre`);
      if (!antes && cofre(e, a.tipoId)) throw new ErrorAccion('Esa categoría no vale');
      const t: TipoCofre = { ...limpiarTipo(a.datos, a.tipoId), clase: 'tipo', id: a.tipoId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha };
      const r = ponerCofre(e, t);
      const nuevos = tiposCofreDe(r);
      return conCofres(r, r.cofres!.map((c) => (esTipoCofre(c) || idCategoria(c) !== a.tipoId ? c : conSuTipo(c, nuevos, a.sorteos?.[c.id]))));
    }
    case 'borrar-tipo-cofre': {
      const t = tiposCofreDe(e).find((x) => x.id === a.tipoId);
      if (!t) return e;
      const quedan = tiposCofreDe(e).filter((x) => x.id !== t.id);
      return conCofres(e, (e.cofres ?? []).filter((x) => x.id !== t.id).map((c) => {
        if (esTipoCofre(c) || idCategoria(c) !== t.id) return c;
        if (!c.tipoId) return conSuTipo(c, quedan);
        // La categoría se va, pero no lo que ya había en sus cofres: pasa a ser suyo
        const { tipoId: _t, ...sin } = c;
        const lineas = lineasDe(c, [t]).map((l) => (l.tipo === 'azar' && !l.pesos ? { ...l, pesos: t.pesos } : l));
        return conSuTipo({
          ...sin, ...(lineas.length ? { lineas } : {}), ...(c.color ?? t.color ? { color: c.color ?? t.color } : {}),
          ...(!c.imagenUrl && t.imagenUrl ? { imagenUrl: t.imagenUrl, ...(t.imagenAbiertaUrl ? { imagenAbiertaUrl: t.imagenAbiertaUrl } : {}) } : {}),
        }, quedan);
      }));
    }
    case 'borrar-cofre':
      return conCofres(e, (e.cofres ?? []).filter((x) => esTipoCofre(x) || x.id !== a.cofreId));
    case 'pedir-cofre': {
      const c = cofre(e, a.cofreId);
      if (!c) throw new ErrorAccion('Ese cofre ya no existe');
      if (c.pide) return e; // ya lo ha pedido otro: la misma apertura para todos
      const metodo = c.cerrado ? a.metodo : undefined;
      return ponerCofre(e, {
        ...c, actualizada: a.fecha,
        pide: { fecha: a.fecha, actor: a.quien.actor, ...(a.personajeId ? { personajeId: a.personajeId } : {}), ...(metodo ? { metodo } : {}), ...(metodo === 'forzar' ? { total: Math.floor(a.total ?? 0) } : {}) },
      });
    }
    case 'abrir-cofre': {
      const c = cofre(e, a.cofreId);
      if (!c) throw new ErrorAccion('Ese cofre ya no existe');
      if (c.abierto) throw new ErrorAccion('Ese cofre ya está abierto');
      if (c.plantilla) throw new ErrorAccion('Es una plantilla: crea un cofre con ella');
      return abrir(e, c, a.preparado ?? c.preparado ?? [], a.sube ?? !!c.sube, a);
    }
    case 'rechazar-cofre': {
      const c = cofre(e, a.cofreId);
      if (!c?.pide) return e; // ya resuelto
      const p = c.pide;
      const sin: Cofre = { ...c, actualizada: a.fecha };
      delete sin.pide;
      if (p.metodo === 'forzar') sin.intentos = [...(c.intentos ?? []), { fecha: a.fecha, actor: p.actor, ...(p.personajeId ? { personajeId: p.personajeId } : {}), total: p.total ?? 0, exito: false }].slice(-10);
      const texto = p.metodo === 'forzar' ? `intenta forzar ${c.nombre} (${p.total ?? 0}): ${a.motivo}` : `intenta abrir ${c.nombre}: ${a.motivo}`;
      return anotar(ponerCofre(e, sin), {
        id: `${a.id}:cofre`, fecha: a.fecha, autor: p.actor, ...(p.personajeId ? { quien: p.personajeId } : {}), tipo: 'mensaje', emote: true, texto,
      } as EntradaRegistro);
    }
  }
}

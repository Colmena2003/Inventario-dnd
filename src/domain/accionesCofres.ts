// Las acciones de los cofres de botín (cofres.ts), enchufadas en acciones.ts como las de las tiendas. Permisos:
//   · preparar, cambiar, enseñar, cerrar con llave, quitar y abrir: el Máster;
//   · pedir que se abra: cualquiera que juegue, por su personaje, en un cofre a la vista, sin llave y sin abrir.
// Abrir lo resuelve la app del Máster (la única que sabe qué hay dentro, R1): crea los objetos en el alijo, suma las
// monedas al tesoro común, deja lo que salió a la vista en el cofre (para la apertura de todos) y lo apunta en el
// registro (la Crónica de botín). Todo en la misma acción: o sale entero o no sale (R2: un cofre abierto no se reabre).

import { ErrorAccion } from './acciones';
import { datosFicha, registrarEnBiblioteca } from './biblioteca';
import {
  COFRES_MAX, formulaValida, juntar, LINEAS_MAX, NOMBRE_MAX, ordenApertura, POR_LINEA_MAX, textoSalida, tierDe, tierEfectivo,
  type Cofre, type LineaCofre, type QuePrueba, type SacadoLinea, type SalidaCofre,
} from './cofres';
import { motivoAlcance } from './cosasMapa';
import { aplicarMonedas, CLAVES, vacia } from './monedas';
import { crearObjeto, validarObjeto } from './objetos';
import { anotar } from './registro';
import { HABILIDADES } from './catalogo';
import { CATEGORIAS, RAREZAS } from './reglas';
import type { Rol } from './roles';
import { DESHACIBLES_COFRES, TIPOS_COFRES, type NombreAccionCofres } from './tiposCofres';
import type { EntradaRegistro, Estado, Objeto } from './tipos';

export type DatosCofre = Omit<Cofre, 'id' | 'creada' | 'actualizada' | 'pide' | 'abierto' | 'intentos' | 'mapa'>;

export type CuerpoAccionCofres =
  /** Nuevo o cambiado. `reiniciar`: un cofre ya abierto vuelve a estar lleno (el arcón de la posada que se rellena). */
  | { tipo: 'guardar-cofre'; cofreId: string; datos: DatosCofre; reiniciar?: boolean }
  | { tipo: 'borrar-cofre'; cofreId: string }
  /** Con llave: `metodo` 'llave' (la lleva alguien de la party) o 'forzar' (con el `total` de su prueba). */
  | { tipo: 'pedir-cofre'; cofreId: string; personajeId?: string; metodo?: 'llave' | 'forzar'; total?: number }
  /** `preparado` y `sube`: lo sorteado ahora (cofre «sorpresa» o sin preparar); si no, lo que se preparó. */
  | { tipo: 'abrir-cofre'; cofreId: string; preparado?: SacadoLinea[]; sube?: boolean }
  /** La app del Máster no lo abre: no lleva la llave o no ha superado la prueba (queda el intento). */
  | { tipo: 'rechazar-cofre'; cofreId: string; motivo: string };

export type TipoAccionCofres = CuerpoAccionCofres['tipo'];
const mismosTipos: [TipoAccionCofres] extends [NombreAccionCofres] ? ([NombreAccionCofres] extends [TipoAccionCofres] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_COFRES, TIPOS_COFRES };

export function esAccionCofres<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionCofres> {
  return TIPOS_COFRES.has(a.tipo);
}

const cofre = (e: Estado, id: string) => (e.cofres ?? []).find((c) => c.id === id);

/** Por qué este rol no puede hacer la acción (null si puede). */
export function motivoAccionCofres(e: Estado, a: CuerpoAccionCofres, rol: Rol): string | null {
  const dm = rol.tipo === 'dm';
  switch (a.tipo) {
    case 'guardar-cofre': case 'borrar-cofre': case 'abrir-cofre': case 'rechazar-cofre':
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

const conCofres = (e: Estado, l: Cofre[]): Estado => { const { cofres: _f, ...sin } = e; return l.length ? { ...sin, cofres: l } : sin; };
const ponerCofre = (e: Estado, c: Cofre) => {
  const l = e.cofres ?? [];
  return conCofres(e, l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]);
};

function limpiarLinea(l: LineaCofre): LineaCofre {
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
      let pesos: Record<string, number> | undefined;
      if (l.pesos) {
        pesos = Object.fromEntries(RAREZAS.map((r) => [r, Math.max(0, Math.min(100, Math.round(Number(l.pesos![r]) || 0)))]));
        if (!Object.values(pesos).some((x) => x > 0)) throw new ErrorAccion('Al menos una rareza tiene que poder salir');
      }
      return {
        id: l.id, tipo: 'azar', fuente, cuantos: l.cuantos.trim(), ...(pesos ? { pesos: pesos as Record<(typeof RAREZAS)[number], number> } : {}), ...(l.repetir ? { repetir: true } : {}),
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
  return s.slice(0, LINEAS_MAX).map((x) => ({
    lineaId: x.lineaId,
    ...(x.fijada ? { fijada: true } : {}),
    objetos: x.objetos.filter((o) => o.fichaId && o.cantidad >= 1).slice(0, POR_LINEA_MAX).map((o) => ({ fichaId: o.fichaId, cantidad: Math.floor(o.cantidad) })),
    ...(x.monedas ? { monedas: Object.fromEntries(CLAVES.filter((k) => (x.monedas![k] ?? 0) > 0).map((k) => [k, Math.floor(x.monedas![k]!)])) } : {}),
  }));
}

const PRUEBAS = new Set<QuePrueba>(['herramientas', ...HABILIDADES.map(([k]) => k)]);

function limpiarCofre(d: DatosCofre): DatosCofre {
  const t = tierDe(d.tier);
  if (t.n !== d.tier) throw new ErrorAccion('Ese tier de cofre no existe');
  const nombre = (d.nombre ?? '').trim().slice(0, NOMBRE_MAX) || t.nombre;
  const lineas = d.lineas ?? [];
  const plantilla = !!d.plantilla;
  if (d.prueba && !PRUEBAS.has(d.prueba)) throw new ErrorAccion('Esa prueba no existe');
  const cd = Math.round(Number(d.cd));
  if (lineas.length > LINEAS_MAX) throw new ErrorAccion(`Caben ${LINEAS_MAX} líneas en un cofre`);
  return {
    nombre, tier: d.tier,
    ...(d.color && /^#[0-9a-f]{6}$/i.test(d.color) ? { color: d.color } : {}),
    // Una plantilla no se enseña ni guarda lo sorteado: de ella salen los cofres
    ...(d.visible && !plantilla ? { visible: true } : {}),
    ...(plantilla ? { plantilla: true } : {}),
    ...(d.cerrado ? { cerrado: true } : {}),
    ...(d.llave ? { llave: d.llave } : {}),
    ...(d.prueba ? { prueba: d.prueba } : {}),
    ...(d.prueba && cd >= 1 && cd <= 40 ? { cd } : {}),
    ...(d.sorpresa ? { sorpresa: true } : {}),
    ...(d.mejora && d.mejora > 0 && d.tier < 5 ? { mejora: Math.min(100, Math.round(d.mejora)) } : {}),
    ...(d.sube && d.tier < 5 && !plantilla ? { sube: true } : {}),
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
  const tier = tierEfectivo({ tier: c.tier, sube });
  const metodo = c.pide?.metodo;
  const abierto: Cofre = {
    ...c, actualizada: a.fecha, preparado: limpiarSacado(sacado),
    abierto: {
      fecha: a.fecha, actor: quien, ...(c.pide?.personajeId ? { personajeId: c.pide.personajeId } : {}), salio,
      ...(tier !== c.tier ? { tier } : {}), ...(metodo ? { metodo } : {}),
    },
  };
  delete abierto.pide;
  r = ponerCofre(r, abierto);
  // La Crónica de botín: «¿quién se quedó aquello?»
  const rol = a.quien.rol;
  const como = metodo === 'llave' ? ' con la llave' : metodo === 'forzar' ? ` forzando la cerradura (${c.pide?.total})` : '';
  const era = tier !== c.tier ? ` (¡era un ${tierDe(tier).nombre.toLocaleLowerCase('es')}!)` : '';
  const texto = `abre ${c.nombre}${como}${era}: ${textoSalida(salio)}${salio.objetos.length || !vacia(salio.monedas) ? ' → al alijo de la party' : ''}`;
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
      if (!antes && (e.cofres ?? []).length >= COFRES_MAX) throw new ErrorAccion(`Caben ${COFRES_MAX} cofres`);
      const c: Cofre = {
        ...limpiarCofre(a.datos), id: a.cofreId, creada: antes?.creada ?? a.fecha, actualizada: a.fecha,
        ...(antes?.mapa ? { mapa: antes.mapa } : {}),
        ...(antes?.pide && !a.reiniciar ? { pide: antes.pide } : {}),
        ...(antes?.abierto && !a.reiniciar ? { abierto: antes.abierto } : {}),
      };
      return ponerCofre(e, c);
    }
    case 'borrar-cofre':
      return conCofres(e, (e.cofres ?? []).filter((x) => x.id !== a.cofreId));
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

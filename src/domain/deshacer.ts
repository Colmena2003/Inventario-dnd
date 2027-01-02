// Deshacer y rehacer lo que hace uno mismo (docs/vtt/ANALISIS.md, A5.5).
//
// No se vuelve atrás en el tiempo: en la mesa hay más gente cambiando cosas a la vez. Cada acción que se puede deshacer
// deja una huella con las filas que tocó (las mismas de domain/tablas.ts: un personaje, un objeto, el tesoro…) y, de
// cada una, los campos que cambió, cómo estaban antes y cómo quedaron. Deshacer es otra acción más (`deshacer`) que
// devuelve esos campos a como estaban, solo si siguen como los dejó: si alguien los ha tocado después, no se deshace
// (nunca se pisa lo de otro). Rehacer es deshacer el deshacer: la misma huella, al revés.
//
// Lo que no se toca: los historiales (registro, peticiones, movimientos, el de monedas) y los récords. Lo que se tiró
// sigue tirado y a la vista; deshacer deja además su nota en el registro, para que la mesa sepa qué se ha deshecho.
// El permiso es el de cambiar a mano lo que se restaura (el servidor, en tablas, mira lo mismo fila a fila): un jugador
// deshace lo que tocó en lo suyo; si su acción alcanzó a otros (pasar el tiempo, dañar a una criatura), lo deshace el DM.

import type { TipoAccion } from './acciones';
import { DESHACIBLES_MESA } from './tiposMesa';
import { DESHACIBLES_ATLAS } from './tiposAtlas';
import { DESHACIBLES_CONOCIDOS } from './tiposConocidos';
import { DESHACIBLES_TIENDAS } from './tiposTiendas';
import { DESHACIBLES_BIBLIOTECA } from './tiposBiblioteca';
import { DESHACIBLES_COFRES } from './tiposCofres';
import { DESHACIBLES_INVESTIGACION } from './tiposInvestigacion';
import { motivoDocumento } from './diario';
import { maxSintonizados } from './pasivasNivel';
import { esPar, ocupaLaOtraMano, sintonizadosDe } from './reglas';
import { motivoSinPermiso, type Rol } from './roles';
import { repartir, type Fila, type NombreTabla } from './tablas';
import type { Documento, Estado, Objeto } from './tipos';
import { igualDatos } from './igual';

/** Lo que una acción cambió en una fila. `antes` null: la creó; `despues` null: la borró. */
export interface CambioDeshacer {
  t: NombreTabla;
  /** El id de la fila (`fila`, no `id`: la acción ya lleva el suyo). */
  fila: string;
  /** Los campos que cambiaron (con las filas creadas o borradas, todos). */
  campos: string[];
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  /** Dónde estaba en su lista (para devolver una fila borrada a su sitio). */
  puesto?: number;
}

/** Hasta cuántas acciones se recuerdan para deshacer. */
export const DESHACER_MAX = 50;

/**
 * Lo que se puede deshacer: lo que cambia cosas que uno maneja. No entran las tiradas sueltas ni el chat (lo tirado,
 * tirado está), lo que ya tiene su propio deshacer (aplicar desde el registro), lo que hacen dos (pedir y dar objetos,
 * las tiradas pedidas) ni los turnos del combate, que encadenan efectos en todos.
 */
export const DESHACIBLES: ReadonlySet<TipoAccion> = new Set<TipoAccion>([
  // Inventario
  'mover-objeto', 'sintonizar', 'cargar-municion', 'recoger-municion', 'crear-objeto', 'editar-objeto', 'infundir', 'eliminar-objeto', 'vaciar-bolsa', 'bolsa-privada', 'ocultar-ficha',
  'visibilidad-objeto', 'identificar-objeto',
  'cantidad', 'ordenar', 'usar-objeto', 'comer', 'saciedad', 'recuperar-ficha', 'olvidar-ficha', 'imagen-ficha', 'monedas', 'soltar-monedas', 'coger-monedas',
  // Ficha
  'cambiar-ficha', 'eliminar-personaje', 'imagen-personaje', 'condiciones', 'agotamiento', 'estilo-dados', 'guardar-habilidad',
  'borrar-habilidad', 'colocar-habilidad', 'usar-habilidad', 'gastar-conjuro', 'preparar-conjuro', 'aprender-conjuros', 'espacio', 'dado-golpe',
  // Vida, efectos y tiempo
  'cambiar-pv', 'pv-temporales', 'aplicar-efecto', 'editar-efecto', 'quitar-efecto', 'mover-area', 'color-area', 'terminar-concentracion', 'pasar-tiempo',
  'fijar-reloj', 'descansar', 'usar-rasgo', 'lanzar-hechizo', 'cambiar-forma', 'usar-reaccion', 'contrahechizo', 'reaccion-criatura', 'resolver-turno', 'area-en-turno', 'usar-recarga', 'marcar-por-turno', 'marcar-muerte', 'gastar', 'atacar-arma', 'moverse', 'repartir-px',
  // Bestiario, criaturas en combate y diario
  'crear-criatura', 'editar-criatura', 'eliminar-criatura', 'encuentro', 'crear-instancias', 'quitar-instancias', 'editar-instancia',
  'retirar-derrotadas', 'legendaria', 'guardar-documento', 'borrar-documento',
  // Campaña
  'edicion', 'monedas-campana', 'datos-campana', 'portada', 'herramientas', 'automatismo', 'calendario',
  // El tablero, desde su propio archivo (accionesMesa.ts)
  ...DESHACIBLES_MESA,
  // El Atlas, desde el suyo (accionesAtlas.ts)
  ...DESHACIBLES_ATLAS,
  // El registro de PNJ de la party (accionesConocidos.ts)
  ...DESHACIBLES_CONOCIDOS,
  // Las tiendas (montarlas o quitarlas; los tratos no se deshacen)
  ...DESHACIBLES_TIENDAS,
  // La biblioteca del Máster (accionesBiblioteca.ts)
  ...DESHACIBLES_BIBLIOTECA,
  // Los cofres de botín (accionesCofres.ts)
  ...DESHACIBLES_COFRES,
  // El tablero de investigación (accionesInvestigacion.ts)
  ...DESHACIBLES_INVESTIGACION,
]);

/** Tablas que no se deshacen: historiales (solo se añade) y récords (cuentan lo que pasó). */
const FUERA = new Set<NombreTabla>(['registro', 'peticiones', 'movimientos', 'records']);
/** Campos de una fila que tampoco: el historial de monedas va dentro de la fila del tesoro. */
const CAMPOS_FUERA: Partial<Record<NombreTabla, string[]>> = { party: ['registroMonedas'] };

const igual = igualDatos;
const clave = (t: string, id: string) => `${t}\u0000${id}`;

function filasDe(e: Estado): Map<string, { f: Fila; puesto: number }> {
  const m = new Map<string, { f: Fila; puesto: number }>();
  const puestos: Partial<Record<NombreTabla, number>> = {};
  for (const f of repartir(e)) {
    if (FUERA.has(f.t)) continue;
    const fuera = CAMPOS_FUERA[f.t];
    const d = fuera ? Object.fromEntries(Object.entries(f.d).filter(([k]) => !fuera.includes(k))) : f.d;
    const puesto = puestos[f.t] ?? 0;
    puestos[f.t] = puesto + 1;
    m.set(clave(f.t, f.id), { f: { ...f, d }, puesto });
  }
  return m;
}

/** Lo que cambió de un estado a otro, fila a fila y campo a campo (vacío si nada que se pueda deshacer). */
export function huella(antes: Estado, despues: Estado): CambioDeshacer[] {
  const a = filasDe(antes);
  const d = filasDe(despues);
  const cambios: CambioDeshacer[] = [];
  for (const [k, x] of d) {
    const y = a.get(k);
    if (!y) {
      cambios.push({ t: x.f.t, fila: x.f.id, campos: Object.keys(x.f.d), antes: null, despues: x.f.d, puesto: x.puesto });
      continue;
    }
    const campos = [...new Set([...Object.keys(y.f.d), ...Object.keys(x.f.d)])].filter((c) => !igual(y.f.d[c], x.f.d[c]));
    if (!campos.length) continue;
    const solo = (r: Record<string, unknown>) => Object.fromEntries(campos.filter((c) => c in r).map((c) => [c, r[c]]));
    cambios.push({ t: x.f.t, fila: x.f.id, campos, antes: solo(y.f.d), despues: solo(x.f.d) });
  }
  for (const [k, y] of a) {
    if (!d.has(k)) cambios.push({ t: y.f.t, fila: y.f.id, campos: Object.keys(y.f.d), antes: y.f.d, despues: null, puesto: y.puesto });
  }
  return cambios;
}

/** La misma huella, al revés: lo que hay que hacer para rehacer lo deshecho. */
export const invertir = (cambios: CambioDeshacer[]): CambioDeshacer[] => cambios.map((c) => ({ ...c, antes: c.despues, despues: c.antes }));

// ── Leer y escribir una fila del estado ────────────────────────────

type Lista = 'personajes' | 'objetos' | 'biblioteca' | 'bestiario' | 'instancias' | 'documentos' | 'escenas' | 'fichas' | 'atlas' | 'conocidos' | 'tiendas' | 'tratos' | 'investigacion' | 'cofres';
const LISTAS = new Set<NombreTabla>(['personajes', 'objetos', 'biblioteca', 'bestiario', 'instancias', 'documentos', 'escenas', 'fichas', 'atlas', 'conocidos', 'tiendas', 'tratos', 'investigacion', 'cofres']);

/** Los datos de una fila tal como los reparte tablas.ts (null si no está). */
function leerFila(e: Estado, t: NombreTabla, id: string): Record<string, unknown> | null {
  const copia = (x: unknown) => (x == null ? null : JSON.parse(JSON.stringify(x)) as Record<string, unknown>);
  if (t === 'party') {
    if (id === 'ajustes') { const { tesoro: _t, ...resto } = e.party; return copia({ ...resto, version: e.version }); }
    if (id === 'tesoro') return copia({ tesoro: e.party.tesoro });
    if (id === 'encuentro') return copia(e.encuentro);
    if (id === 'reloj') return copia(e.reloj);
    if (id === 'mesa') return copia(e.mesa);
    return null;
  }
  if (!LISTAS.has(t)) return null;
  return copia(((e[t as Lista] ?? []) as { id: string }[]).find((y) => y.id === id));
}

/** Pone una fila (null: la quita). `puesto`: dónde meterla si no estaba. */
function escribirFila(e: Estado, t: NombreTabla, id: string, d: Record<string, unknown> | null, puesto?: number): Estado {
  if (t === 'party') {
    if (id === 'ajustes') {
      if (!d) return e;
      const { version, ...party } = d as { version?: number } & Record<string, unknown>;
      const { version: _v, ...sin } = e;
      return { ...sin, ...(version != null ? { version } : {}), party: { ...(party as unknown as Estado['party']), tesoro: e.party.tesoro } };
    }
    if (id === 'tesoro') return d ? { ...e, party: { ...e.party, tesoro: d.tesoro as Estado['party']['tesoro'] } } : e;
    if (id === 'encuentro' || id === 'reloj' || id === 'mesa') {
      const { [id]: _fuera, ...sin } = e;
      return (d ? { ...sin, [id]: d } : sin) as Estado;
    }
    return e;
  }
  if (!LISTAS.has(t)) return e;
  const lista = [...((e[t as Lista] ?? []) as { id: string }[])];
  const i = lista.findIndex((y) => y.id === id);
  if (!d) { if (i >= 0) lista.splice(i, 1); }
  else if (i >= 0) lista[i] = d as { id: string };
  else lista.splice(Math.min(puesto ?? lista.length, lista.length), 0, d as { id: string });
  return { ...e, [t]: lista };
}

// ── Comprobar, permisos y restaurar ───────────────────────────────

export const YA_CAMBIADO = 'Alguien lo ha cambiado después: ya no se puede deshacer';

/**
 * Lo que vuelve a su sitio puede encontrárselo ocupado aunque nadie haya tocado ese objeto: otra espada en la mano, otros tres
 * objetos en sintonía. No se lo quita a nadie: se dice y se deshace cuando haya sitio. (En la rejilla no hace falta: va a otro hueco.)
 */
function motivoSinSitio(e: Estado, cambios: CambioDeshacer[]): string | null {
  const vuelven = cambios.filter((c) => c.t === 'objetos' && c.antes && (c.antes.equipadoEn || c.antes.sintonizado));
  if (!vuelven.length) return null;
  const r = restaurar(e, cambios);
  for (const c of vuelven) {
    const o = r.objetos.find((x) => x.id === c.fila);
    if (o?.propietario.tipo !== 'personaje') continue;
    const de = o.propietario.id, en = o.equipadoEn;
    if (en && c.antes!.equipadoEn) {
      const enSitio = (i: number) => r.objetos.find((x) => x.id !== o.id && x.propietario.tipo === 'personaje' && x.propietario.id === de && x.equipadoEn?.ranura === en.ranura && x.equipadoEn.indice === i);
      const principal = en.indice === 1 ? enSitio(0) : undefined;
      const segunda = esPar(en.ranura) && en.indice === 0 ? enSitio(1) : undefined;
      const otro = enSitio(en.indice) ?? (segunda && ocupaLaOtraMano(o, segunda) ? segunda : principal && esPar(en.ranura) && ocupaLaOtraMano(principal, o) ? principal : undefined);
      if (otro) return `Ahora lleva ${otro.nombre} en ese sitio: quítaselo antes de deshacer`;
    }
    const n = sintonizadosDe(r, de).length;
    if (c.antes!.sintonizado && n > maxSintonizados(r, de) && n > sintonizadosDe(e, de).length) return 'Ya está en sintonía con el máximo de objetos: rompe una antes de deshacer';
  }
  return null;
}

/** Lo que está puesto sobre algo que ya no existe: marcas sin su mapa, piezas y cordeles sin su tablero o sin su otra pieza, fichas sin su escena. */
function colgados(e: Estado): number {
  const ids = (l: readonly { id: string }[] | undefined) => new Set((l ?? []).map((x) => x.id));
  const atlas = ids(e.atlas), mesa = ids(e.investigacion), escenas = ids(e.escenas);
  return (e.atlas ?? []).filter((x) => x.clase === 'marca' && !atlas.has(x.mapaId)).length
    + (e.investigacion ?? []).filter((x) => x.clase !== 'tablero' && (!mesa.has(x.tableroId) || (x.clase === 'cordel' && !(mesa.has(x.desde) && mesa.has(x.hasta))))).length
    + (e.fichas ?? []).filter((x) => !escenas.has(x.escenaId)).length;
}

/** Quitar un mapa, un tablero o una pieza en la que alguien ha puesto algo después lo dejaría colgando; y volver a poner una marca cuyo mapa ya no está, también. */
function motivoColgado(e: Estado, cambios: CambioDeshacer[]): string | null {
  if (!cambios.some((c) => (!c.antes || !c.despues || c.campos.some((k) => k === 'desde' || k === 'hasta')) && ['atlas', 'investigacion', 'escenas', 'fichas'].includes(c.t))) return null;
  if (colgados(restaurar(e, cambios)) <= colgados(e)) return null;
  return cambios.some((c) => !c.antes) ? 'Hay algo puesto encima desde entonces: quítalo antes de deshacer' : 'El sitio donde estaba ya no existe: no se puede deshacer';
}

/** Por qué ya no se puede deshacer (null si todo sigue como lo dejó la acción). */
export function motivoCambiado(e: Estado, cambios: CambioDeshacer[]): string | null {
  for (const c of cambios) {
    const ahora = leerFila(e, c.t, c.fila);
    if (!c.despues) { if (ahora) return YA_CAMBIADO; continue; }
    if (!ahora) return YA_CAMBIADO;
    // Quién tuvo por última vez una ficha lo pone la app sola al mover el objeto: no es que alguien lo haya tocado
    for (const k of c.campos) if (k !== 'ultimoDueno' && !igual(ahora[k], c.despues[k])) return YA_CAMBIADO;
  }
  return motivoSinSitio(e, cambios) ?? motivoColgado(e, cambios);
}

/**
 * Por qué este rol no puede restaurar esas filas (null si puede). Es lo mismo que le dejaría cambiarlas a mano y lo que
 * mira el servidor en tablas (supabase/11, `aplicar_accion`): lo de otros personajes, las criaturas del combate, el
 * reloj y los ajustes, solo el DM.
 */
export function motivoDeshacer(e: Estado, rol: Rol | null, cambios: CambioDeshacer[]): string | null {
  if (!rol) return 'Elige quién eres para poder cambiar cosas';
  if (rol.tipo === 'dm') return null;
  for (const c of cambios) {
    switch (c.t) {
      case 'personajes':
        if (motivoSinPermiso(e, rol, { personajeId: c.fila })) return 'Eso alcanzó a otros personajes: solo el DM puede deshacerlo';
        break;
      case 'objetos': {
        // El objeto como está ahora y como quedará: los dos tienen que ser de alguien que maneja
        const ahora = leerFila(e, 'objetos', c.fila);
        const quedara = c.antes ? { ...(ahora ?? {}), ...c.antes } : null;
        for (const o of [ahora, quedara]) {
          if (o && motivoSinPermiso(e, rol, { objeto: o as unknown as Objeto })) return 'Eso alcanzó a cosas de otro personaje: solo el DM puede deshacerlo';
        }
        break;
      }
      case 'instancias': return 'Las criaturas del combate las cambia el DM: pídeselo';
      case 'escenas': return 'Las escenas del tablero las prepara el Máster';
      case 'fichas': {
        // Un jugador deshace lo que movió de su ficha (no ponerla ni quitarla), si sigue pudiendo moverla
        if (!c.antes || !c.despues || rol.tipo !== 'jugador') return 'Las fichas del mapa las pone el Máster';
        const ahora = leerFila(e, 'fichas', c.fila) ?? c.despues;
        if (ahora.actorId !== rol.personajeId) return 'Solo mueves la ficha de tu personaje';
        if (ahora.bloqueada) return 'Esa ficha está bloqueada';
        if (e.mesa?.pausa) return 'El Máster ha parado el movimiento';
        if (c.campos.some((k) => !['x', 'y', 'altura', 'actualizada'].includes(k))) return 'Eso de la ficha lo cambia el Máster';
        break;
      }
      case 'party':
        if (c.fila !== 'tesoro') return 'Eso cambió la campaña para todos: solo el DM puede deshacerlo';
        break;
      case 'documentos': {
        const doc = { ...(leerFila(e, 'documentos', c.fila) ?? {}), ...(c.antes ?? c.despues ?? {}) } as unknown as Documento;
        const m = motivoDocumento(e, rol, doc);
        if (m) return m;
        break;
      }
      case 'bestiario': {
        const ahora = leerFila(e, 'bestiario', c.fila) ?? c.antes ?? c.despues ?? {};
        if ((ahora.acceso ?? 'observador') !== 'observador') return 'Esa criatura solo la cambia el DM';
        break;
      }
      case 'atlas': {
        // El Atlas (atlas.ts): un jugador deshace lo que hizo con sus marcas; los mapas y lo secreto, el DM
        const filas = [leerFila(e, 'atlas', c.fila), c.antes, c.despues].filter(Boolean) as Record<string, unknown>[];
        if (filas.some((f) => f.clase === 'mapa')) return 'Los mapas del atlas los sube el DM';
        if (filas.some((f) => f.secreta)) return 'Las marcas secretas son del DM';
        if (filas.some((f) => 'autor' in f && f.autor !== (rol.tipo === 'jugador' ? rol.personajeId : ''))) return 'Esa marca es de otro: solo la cambia quien la puso';
        break;
      }
      case 'investigacion': {
        // El tablero de investigación (investigacion.ts): un jugador deshace lo suyo, y lo que movió de otro si no
        // está bloqueado
        const ahora = leerFila(e, 'investigacion', c.fila);
        const mio = rol.tipo === 'jugador' ? rol.personajeId : '';
        if (c.antes && c.despues && c.campos.every((k) => ['x', 'y', 'ancho', 'alto', 'actualizada'].includes(k))) {
          if (ahora?.bloqueada) return 'Está bloqueado: desbloquéalo antes de moverlo';
          break;
        }
        const filas = [ahora, c.antes, c.despues].filter(Boolean) as Record<string, unknown>[];
        if (['oculta', 'loVen', 'revelada'].some((k) => !igual(c.antes?.[k], c.despues?.[k]))) return 'Lo que se esconde y se revela lo decide el Máster';
        if (filas.some((f) => f.oculta || Array.isArray(f.loVen))) return 'Eso del tablero lo ha escondido el Máster';
        if (filas.some((f) => 'autor' in f && f.autor !== mio)) return 'Eso alcanzó cosas de otro en el tablero: el Máster puede deshacerlo';
        break;
      }
      // Aquí solo llegan los jugadores (el Máster deshace todo)
      case 'tiendas': case 'tratos':
        return 'Las tiendas las cambia el Máster';
      case 'cofres':
        return 'Los cofres los prepara el Máster';
      case 'conocidos': {
        // El registro de la party (conocidos.ts): lo que solo pone el Máster, y borrar o recuperar a quien no apuntó uno
        const filas = [leerFila(e, 'conocidos', c.fila), c.antes, c.despues].filter(Boolean) as Record<string, unknown>[];
        const mios = rol.tipo === 'jugador' ? [rol.personajeId] : [];
        if (filas.some((f) => Array.isArray(f.loVen) && !(f.loVen as string[]).some((id) => mios.includes(id)))) return 'Esa persona solo la ve quien el Máster ha elegido';
        if (['loVen', 'origen', 'juego'].some((k) => !igual(c.antes?.[k], c.despues?.[k]))) return 'Eso del registro solo lo cambia el Máster';
        if ((!c.antes || !c.despues) && filas.some((f) => f.origen || f.creadoPor !== mios[0])) return 'Solo quien apuntó a esa persona la quita o la vuelve a poner';
        break;
      }
      default: break;
    }
  }
  return null;
}

/**
 * ¿Toca algo que los jugadores no ven (una criatura escondida, una del bestiario del Máster, un documento sin
 * compartir)? Entonces la nota del registro va solo al DM: decir qué se ha deshecho lo descubriría.
 */
export function esSecreto(e: Estado, cambios: CambioDeshacer[]): boolean {
  return cambios.some((c) => {
    // Cómo está ahora, cómo estaba y cómo quedó: si en alguno está escondido, es secreto
    const ahora = leerFila(e, c.t, c.fila) ?? {};
    const d: Record<string, unknown> = { ...ahora, ...(c.antes ?? {}) };
    const d2: Record<string, unknown> = { ...ahora, ...(c.despues ?? {}) };
    if (c.t === 'instancias') return !!d.oculta || !!d2.oculta;
    if (c.t === 'bestiario') return (d.acceso ?? 'observador') !== 'observador' || (d2.acceso ?? 'observador') !== 'observador';
    if (c.t === 'documentos') return d.compartido !== 'todos' || d2.compartido !== 'todos';
    if (c.t === 'escenas') return !d.visible || !d2.visible;
    if (c.t === 'atlas') return !!d.secreta || !!d2.secreta;
    if (c.t === 'investigacion') return !!d.oculta || !!d2.oculta || Array.isArray(d.loVen) || Array.isArray(d2.loVen);
    if (c.t === 'conocidos') return Array.isArray(d.loVen) || Array.isArray(d2.loVen);
    if (c.t === 'tiendas') return !d.abierta || !d2.abierta;
    if (c.t === 'tratos') return true;
    if (c.t === 'cofres') return !d.visible || !d2.visible;
    if (c.t === 'fichas') {
      // Escondida, en una escena preparada o de una criatura oculta
      const oculta = (f: Record<string, unknown>) => !!f.oculta || !(e.escenas ?? []).find((x) => x.id === f.escenaId)?.visible
        || !!(e.instancias ?? []).find((x) => x.id === f.actorId)?.oculta;
      return oculta(d) || oculta(d2);
    }
    return false;
  });
}

/** Devuelve las filas a como estaban antes (no comprueba nada: antes, `motivoCambiado`). */
export function restaurar(e: Estado, cambios: CambioDeshacer[]): Estado {
  // Al revés de como se apuntaron: lo último que se hizo, lo primero que se deshace
  return [...cambios].reverse().reduce((x, c) => {
    if (!c.antes) return escribirFila(x, c.t, c.fila, null);
    if (!c.despues) return escribirFila(x, c.t, c.fila, c.antes, c.puesto);
    const ahora = leerFila(x, c.t, c.fila);
    if (!ahora) return x;
    for (const k of c.campos) {
      if (k in c.antes) ahora[k] = c.antes[k];
      else delete ahora[k];
    }
    return escribirFila(x, c.t, c.fila, ahora);
  }, e);
}

// ── El nombre de lo que se deshace ────────────────────────────────

const VERBOS: Partial<Record<TipoAccion, string>> = {
  'guardar-tienda': 'Cambios en la tienda', 'borrar-tienda': 'Quitar la tienda',
  'bib-crear': 'Crear en la biblioteca', 'bib-editar': 'Cambios en la biblioteca', 'bib-olvidar': 'Quitar de la biblioteca',
  'guardar-cofre': 'Preparar el cofre', 'borrar-cofre': 'Quitar el cofre', 'abrir-cofre': 'Abrir el cofre', 'rechazar-cofre': 'Dejar el cofre cerrado', 'guardar-tipo-cofre': 'Cambiar la categoría de cofre', 'borrar-tipo-cofre': 'Quitar la categoría de cofre',
  'crear-conocido': 'Apuntar a', 'editar-conocido': 'Cambios en', 'borrar-conocido': 'Quitar del registro a',
  'quien-ve-conocido': 'Quién ve a', 'nota-conocido': 'Una nota sobre', 'borrar-nota-conocido': 'Borrar una nota sobre',
  'guardar-preparado': 'Cambios en el encuentro', 'borrar-preparado': 'Borrar el encuentro',
  'poner-pieza': 'Poner en el mapa', 'editar-pieza': 'Cambios en', 'quitar-pieza': 'Quitar del mapa',
  'crear-momento': 'Crear el momento', 'editar-momento': 'Cambios en el momento', 'cambiar-momento': 'Cambiar el mapa a', 'borrar-momento': 'Borrar el momento',
  'poner-cosa': 'Colocar en el mapa', 'dejar-en-suelo': 'Dejar en el suelo', 'mover-objeto': 'Mover', sintonizar: 'Sintonizar', 'cargar-municion': 'Cargar', 'recoger-municion': 'Recoger la munición de', 'crear-objeto': 'Crear', 'editar-objeto': 'Editar', 'eliminar-objeto': 'Eliminar',
  'vaciar-bolsa': 'Vaciar', 'bolsa-privada': 'Privacidad de', 'ocultar-ficha': 'Ocultar o mostrar', cantidad: 'Cantidad de',
  ordenar: 'Ordenar el inventario', 'usar-objeto': 'Usar', comer: 'Comer', saciedad: 'Cambiar el hambre', 'recuperar-ficha': 'Recuperar',
  'olvidar-ficha': 'Olvidar', 'imagen-ficha': 'Imagen de', monedas: 'Mover monedas', 'soltar-monedas': 'Dejar monedas en el suelo', 'coger-monedas': 'Coger monedas del suelo', 'cambiar-ficha': 'Cambios en la ficha de',
  'eliminar-personaje': 'Eliminar a', 'imagen-personaje': 'Retrato de', condiciones: 'Condiciones de', agotamiento: 'Agotamiento de',
  'estilo-dados': 'Dados de', 'guardar-habilidad': 'Guardar', 'borrar-habilidad': 'Borrar un rasgo de', 'colocar-habilidad': 'Mover un rasgo de',
  'usar-habilidad': 'Usos de un rasgo de', 'gastar-conjuro': 'Lanzar un conjuro de', 'preparar-conjuro': 'Preparar un conjuro de', 'aprender-conjuros': 'Elegir conjuros de',
  espacio: 'Espacio de conjuro de', 'dado-golpe': 'Dado de golpe de', 'cambiar-pv': 'PV de', 'aplicar-dano': 'PV de varias fichas', 'pv-temporales': 'PV temporales de',
  'aplicar-efecto': 'Aplicar', 'editar-efecto': 'Editar un efecto de', 'quitar-efecto': 'Quitar un efecto de', 'mover-area': 'Mover el área de', 'color-area': 'Color del área de',
  'terminar-concentracion': 'Concentración de', 'pasar-tiempo': 'Pasar el tiempo', 'fijar-reloj': 'Poner el reloj', descansar: 'Descansar',
  'usar-rasgo': 'Usar', 'lanzar-hechizo': 'Lanzar', 'cambiar-forma': 'Cambiar de forma', 'usar-reaccion': 'Reacción de', 'marcar-muerte': 'Salvaciones de muerte de',
  gastar: 'Acción de', 'atacar-arma': 'Atacar con', 'accion-comun': 'Acción de', moverse: 'Movimiento de', 'repartir-px': 'Repartir PX', 'crear-criatura': 'Añadir al bestiario',
  'editar-criatura': 'Editar en el bestiario', 'eliminar-criatura': 'Quitar del bestiario', encuentro: 'Apuntar un encuentro con',
  'crear-instancias': 'Meter criaturas en el combate', 'quitar-instancias': 'Sacar criaturas del combate', 'editar-instancia': 'Editar a',
  'retirar-derrotadas': 'Retirar las derrotadas', legendaria: 'Acción legendaria de', 'guardar-documento': 'Guardar',
  'borrar-documento': 'Borrar', edicion: 'Cambiar la edición', 'monedas-campana': 'Monedas de la campaña',
  'datos-campana': 'Datos de la campaña', portada: 'Portada de la campaña', herramientas: 'Herramientas de la campaña',
  automatismo: 'Reglas automáticas', calendario: 'Calendario',
};

/** «Mover Espada larga», «Lanzar Bola de fuego», «PV de Aldric»: lo que sale en el botón y en el registro. */
export function nombreDeshacer(e: Estado, a: { tipo: TipoAccion; [campo: string]: unknown }): string {
  const x = a;
  const verbo = VERBOS[a.tipo] ?? 'El último cambio';
  const texto = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const de = (id: unknown) => (typeof id === 'string'
    ? e.personajes.find((p) => p.id === id)?.nombre.split(' ')[0] ?? (e.instancias ?? []).find((i) => i.id === id)?.nombre
    : undefined);
  const obj = (id: unknown) => (typeof id === 'string' ? e.objetos.find((o) => o.id === id)?.nombre : undefined);
  const plan = (x.plan ?? {}) as Record<string, unknown>;
  const cual = obj(x.objetoId) ?? obj(x.bolsaId) ?? texto((x.objeto as Objeto | undefined)?.nombre)
    ?? texto((x.efecto as { nombre?: string } | undefined)?.nombre) ?? texto((x.habilidad as { nombre?: string } | undefined)?.nombre)
    ?? texto(x.nombre) ?? texto(plan.nombre) ?? texto((x.documento as Documento | undefined)?.titulo)
    ?? texto((x.datos as { nombre?: string } | undefined)?.nombre) ?? texto((x.nuevo as { nombre?: string } | undefined)?.nombre)
    ?? (typeof x.conocidoId === 'string' ? (e.conocidos ?? []).find((c) => c.id === x.conocidoId)?.nombre : undefined)
    ?? texto((x.pieza as { nombre?: string } | undefined)?.nombre) ?? (typeof x.piezaId === 'string' ? e.fichas?.find((f) => f.id === x.piezaId)?.pieza?.nombre : undefined)
    ?? (typeof x.momentoId === 'string' ? e.escenas?.find((m) => m.id === x.momentoId)?.nombre : undefined)
    ?? de(x.personajeId) ?? de(x.actorId) ?? de(x.instanciaId) ?? de(plan.personajeId) ?? de(plan.lanzadorId);
  return cual ? `${verbo} ${cual}` : verbo;
}

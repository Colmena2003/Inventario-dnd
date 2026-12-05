// Las acciones del tablero de investigación (investigacion.ts). Viven aquí, como las del Atlas en accionesAtlas.ts,
// para que acciones.ts solo las enchufe: tipo, permiso, reductor y deshacer, una línea en cada sitio. Cada acción nueva:
//   1. su cuerpo en `CuerpoAccionInvestigacion` (solo datos; ningún campo puede llamarse `id`, `fecha` ni `quien`);
//   2. su nombre en `TIPOS_ACCION_INVESTIGACION` de tiposInvestigacion.ts (si falta, no compila);
//   3. su permiso en `motivoAccionInvestigacion` (y en supabase/22-investigacion.sql, aplicar_accion);
//   4. lo que hace en `reducirInvestigacion`, puro y repetible (los ids, de la acción; nada de Math.random ni Date.now).
//
// Permisos: el DM puede todo y un espectador solo mira (eso ya lo filtra acciones.ts). Cualquiera que juegue crea
// tableros, clava pergaminos y ata cordeles, firmados con su personaje; cambia y quita lo suyo. Mover, cualquiera, salvo
// lo bloqueado (para eso se pone). El cordel lo corta quien lo ató o quien puso una de sus dos piezas.

import { ErrorAccion } from './acciones';
import {
  autorDe, cordelesDe, cordelesDePieza, cordelInv, CORDELES_POR_TABLERO, esSuyo, limpiarCordel, limpiarPieza,
  motivoColorCinta, motivoDatosCordel, motivoDatosPieza, motivoNombreTablero, motivoSitio, piezaInv, piezasDe,
  PIEZAS_POR_TABLERO, puedeCortar, tableroInv, tablerosInv, TABLEROS_MAX, AUTOR_DM, deTodos, nombrePieza, ESTADOS_PIEZA, diaDeHoy,
  motivoDatosZona, motivoMarcoZona, zonaInv, zonasDe, ZONAS_POR_TABLERO, type ColorSello, type ZonaInv,
  type ColorCinta, type EstadoPieza, type OcultaPieza, type CordelInv, type DatosCordel, type DatosPieza, type ElementoInv, type PiezaInv, type TipoPieza,
} from './investigacion';
import { anotar } from './registro';
import type { Rol } from './roles';
import type { EntradaRegistro } from './tipos';
import { DESHACIBLES_INVESTIGACION, TIPOS_INVESTIGACION, type NombreAccionInvestigacion } from './tiposInvestigacion';
import type { Estado } from './tipos';

/** Un cordel que se ata a la vez que se crea una pieza («atar y crear de un gesto»). */
export interface CordelNuevo { cordelId: string; desde: string; datos: DatosCordel }

/** Lo que lleva cada acción del tablero de investigación. */
export type CuerpoAccionInvestigacion =
  | { tipo: 'crear-tablero-inv'; tableroId: string; nombre: string; color: ColorCinta }
  | { tipo: 'editar-tablero-inv'; tableroId: string; cambios: { nombre?: string; color?: ColorCinta } }
  /** Quita el tablero con todo lo que tiene. */
  | { tipo: 'borrar-tablero-inv'; tableroId: string }
  /**
   * Clava una pieza; con `cordel`, la deja ya atada a otra («atar y crear de un gesto»). `secreta` (solo el Máster): nadie
   * más la ve hasta que la revele, ni su cordel.
   */
  | { tipo: 'poner-pieza-inv'; piezaId: string; tableroId: string; pieza: TipoPieza; x: number; y: number; datos: DatosPieza; cordel?: CordelNuevo; secreta?: true }
  | { tipo: 'editar-pieza-inv'; piezaId: string; cambios: Partial<DatosPieza> }
  | { tipo: 'mover-pieza-inv'; piezaId: string; x: number; y: number }
  | { tipo: 'bloquear-pieza-inv'; piezaId: string; bloqueada: boolean }
  /** Quita la pieza y los cordeles atados a ella. */
  | { tipo: 'quitar-pieza-inv'; piezaId: string }
  | { tipo: 'atar-cordel-inv'; cordelId: string; desde: string; hasta: string; datos: DatosCordel; secreta?: true }
  | { tipo: 'editar-cordel-inv'; cordelId: string; cambios: Partial<DatosCordel> }
  /** Lleva un extremo del cordel a otra pieza (el otro se queda donde está). */
  | { tipo: 'reatar-cordel-inv'; cordelId: string; extremo: 'desde' | 'hasta'; piezaId: string }
  | { tipo: 'cortar-cordel-inv'; cordelId: string }
  /** Teoría, confirmada o descartada. */
  | { tipo: 'estado-pieza-inv'; piezaId: string; estado: EstadoPieza }
  /**
   * Solo el Máster: qué esconde de la pieza (`null`: nada) y para quién es (`null`: para todos). Al enseñar más de lo que
   * se veía, la pieza aparece ante la party (se estampa) y se cuenta en el registro.
   */
  | { tipo: 'ocultar-pieza-inv'; piezaId: string; oculta: OcultaPieza | null; loVen: string[] | null }
  /** Solo el Máster: esconde o revela un cordel. */
  | { tipo: 'ocultar-cordel-inv'; cordelId: string; oculta: boolean }
  /** Una zona de tinta nueva (una mancha de color con nombre debajo de los pergaminos). */
  | { tipo: 'poner-zona-inv'; zonaId: string; tableroId: string; x: number; y: number; ancho: number; alto: number; nombre: string; color: ColorSello }
  | { tipo: 'editar-zona-inv'; zonaId: string; cambios: { nombre?: string; color?: ColorSello } }
  /** Moverla o cambiarle el tamaño: cualquiera, como los pergaminos. */
  | { tipo: 'mover-zona-inv'; zonaId: string; x: number; y: number; ancho: number; alto: number }
  | { tipo: 'quitar-zona-inv'; zonaId: string };

export type TipoAccionInvestigacion = CuerpoAccionInvestigacion['tipo'];

// Si un cuerpo de aquí no está en tiposInvestigacion.ts, o al revés, esta línea no compila
const mismosTipos: [TipoAccionInvestigacion] extends [NombreAccionInvestigacion] ? ([NombreAccionInvestigacion] extends [TipoAccionInvestigacion] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_INVESTIGACION, TIPOS_INVESTIGACION };

export function esAccionInvestigacion<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionInvestigacion> {
  return TIPOS_INVESTIGACION.has(a.tipo);
}

const SIN_FIRMA = 'Elige tu personaje para usar el tablero';
const SIN_TABLERO = 'Ese tablero ya no está';
const SIN_PIEZA = 'Eso ya no está en el tablero';
const SIN_CORDEL = 'Ese cordel ya no está';
const SIN_ZONA = 'Esa zona ya no está';
const BLOQUEADA = 'Está bloqueado: desbloquéalo antes de moverlo';
const SOLO_DM = 'Lo que se esconde y se revela lo decide el Máster';

/** «Es de Ana: solo lo cambia quien lo puso». */
function ajeno(e: Estado, x: { autor: string }, que: string): string {
  if (x.autor === AUTOR_DM) return `${que} es del Máster: pídeselo`;
  const p = e.personajes.find((y) => y.id === x.autor);
  return `${que} es de ${p?.nombre.split(' ')[0] ?? 'otro personaje'}: solo lo cambia quien lo puso`;
}

/**
 * Por qué este rol no puede hacer la acción (null si puede). acciones.ts ya ha descartado al espectador y a quien no ha
 * elegido rol. Si lo que se toca ya no está, deja pasar: lo dice el reductor.
 */
export function motivoAccionInvestigacion(e: Estado, a: CuerpoAccionInvestigacion, rol: Rol): string | null {
  switch (a.tipo) {
    case 'crear-tablero-inv': case 'poner-zona-inv': case 'mover-zona-inv':
      return autorDe(rol) ? null : SIN_FIRMA;
    case 'editar-zona-inv': case 'quitar-zona-inv': {
      const z = zonaInv(e, a.zonaId);
      return !z || esSuyo(z, rol) ? null : ajeno(e, z, 'Esa zona');
    }
    case 'poner-pieza-inv': case 'atar-cordel-inv':
      if (a.secreta && rol.tipo !== 'dm') return SOLO_DM;
      return autorDe(rol) ? null : SIN_FIRMA;
    case 'ocultar-pieza-inv': case 'ocultar-cordel-inv':
      return rol.tipo === 'dm' ? null : SOLO_DM;
    case 'editar-tablero-inv': {
      const t = tableroInv(e, a.tableroId);
      return !t || esSuyo(t, rol) ? null : ajeno(e, t, 'Ese tablero');
    }
    case 'borrar-tablero-inv': {
      const t = tableroInv(e, a.tableroId);
      if (!t || rol.tipo === 'dm') return null;
      if (!esSuyo(t, rol)) return ajeno(e, t, 'Ese tablero');
      const deOtros = [...piezasDe(e, t.id), ...cordelesDe(e, t.id), ...zonasDe(e, t.id)].some((x) => !esSuyo(x, rol));
      return deOtros ? 'Ese tablero tiene cosas de otros: pídele al Máster que lo quite' : null;
    }
    case 'editar-pieza-inv': case 'bloquear-pieza-inv': case 'quitar-pieza-inv': case 'estado-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      return !p || esSuyo(p, rol) ? null : ajeno(e, p, 'Ese pergamino');
    }
    case 'mover-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!autorDe(rol)) return SIN_FIRMA;
      return p?.bloqueada ? BLOQUEADA : null;
    }
    case 'editar-cordel-inv': case 'reatar-cordel-inv': {
      const c = cordelInv(e, a.cordelId);
      return !c || esSuyo(c, rol) ? null : ajeno(e, c, 'Ese cordel');
    }
    case 'cortar-cordel-inv': {
      const c = cordelInv(e, a.cordelId);
      return !c || puedeCortar(e, c, rol) ? null : ajeno(e, c, 'Ese cordel');
    }
  }
}

const conInv = (e: Estado, lista: ElementoInv[]): Estado => {
  const { investigacion: _fuera, ...sin } = e;
  return lista.length ? { ...sin, investigacion: lista } : sin;
};

const comprobar = (m: string | null) => { if (m) throw new ErrorAccion(m); };

type ConQuien = { id: string; fecha: number; quien: { actor: string; rol: Rol | null } };

/** La firma de quien hace la acción (o un error si no tiene). */
function firma(a: ConQuien): string {
  const autor = a.quien.rol ? autorDe(a.quien.rol) : null;
  if (!autor) throw new ErrorAccion(SIN_FIRMA, true);
  return autor;
}

/** Una línea en el registro de partida, como un «/me» de quien lo hace: «Ana confirmó…». Id fijo: al repetir la acción no se duplica. */
function nota(e: Estado, a: ConQuien, texto: string): Estado {
  const rol = a.quien.rol;
  const quien = rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
  const entrada = { id: `${a.id}:inv`, fecha: a.fecha, autor: a.quien.actor, ...(quien ? { quien } : {}), tipo: 'mensaje', emote: true, texto } as EntradaRegistro;
  return anotar(e, entrada);
}

/** Las claves de `DatosPieza`: lo único que cambia «editar-pieza-inv» (la acción llega de fuera y podría traer más). */
const CLAVES_PIEZA = ['titulo', 'texto', 'imagenUrl', 'enlace', 'sello', 'tamano', 'dia'] as const;
const soloDatosPieza = (d: Partial<DatosPieza>): Partial<DatosPieza> =>
  Object.fromEntries(CLAVES_PIEZA.filter((k) => k in d).map((k) => [k, d[k]])) as Partial<DatosPieza>;

/** Cuánto ve la party de una pieza (0 nada, 1 el título, 2 todo), para saber si el Máster enseña más que antes. */
const cuantoVe = (p: Pick<PiezaInv, 'oculta'>) => (p.oculta === 'todo' ? 0 : p.oculta === 'texto' ? 1 : 2);

/** Un cordel nuevo entre dos piezas del mismo tablero, comprobado. */
function cordelNuevo(lista: ElementoInv[], cordelId: string, desde: string, hasta: string, datos: DatosCordel, autor: string, fecha: number, secreta?: boolean): CordelInv {
  const piezas = lista.filter((x): x is PiezaInv => x.clase === 'pieza');
  const a = piezas.find((x) => x.id === desde), b = piezas.find((x) => x.id === hasta);
  if (!a || !b) throw new ErrorAccion(SIN_PIEZA);
  if (a.id === b.id) throw new ErrorAccion('Un cordel une dos cosas distintas');
  if (a.tableroId !== b.tableroId) throw new ErrorAccion('Solo se atan cosas del mismo tablero');
  const cordeles = lista.filter((x): x is CordelInv => x.clase === 'cordel' && x.tableroId === a.tableroId);
  if (cordeles.some((x) => (x.desde === desde && x.hasta === hasta) || (x.desde === hasta && x.hasta === desde))) {
    throw new ErrorAccion('Esas dos ya están atadas');
  }
  if (cordeles.length >= CORDELES_POR_TABLERO) throw new ErrorAccion(`Un tablero aguanta ${CORDELES_POR_TABLERO} cordeles: corta alguno antes`);
  const d = limpiarCordel(datos);
  comprobar(motivoDatosCordel(d));
  return {
    clase: 'cordel', id: cordelId, tableroId: a.tableroId, desde, hasta, color: d.color,
    ...(d.trazos ? { trazos: true as const } : {}), ...(d.etiqueta ? { etiqueta: d.etiqueta } : {}),
    ...(secreta ? { oculta: true as const } : {}), autor, creada: fecha, actualizada: fecha,
  };
}

/** Aplica la acción del tablero de investigación. Lanza ErrorAccion si ya no vale. */
export function reducirInvestigacion(e: Estado, a: CuerpoAccionInvestigacion & ConQuien): Estado {
  const lista = e.investigacion ?? [];
  const cambiar = (id: string, f: (x: ElementoInv) => ElementoInv) => conInv(e, lista.map((x) => (x.id === id ? f(x) : x)));
  switch (a.tipo) {
    case 'crear-tablero-inv': {
      if (lista.some((x) => x.id === a.tableroId)) return e; // ya creado (la acción repetida)
      comprobar(motivoNombreTablero(a.nombre) ?? motivoColorCinta(a.color));
      if (tablerosInv(e).length >= TABLEROS_MAX) throw new ErrorAccion(`Caben ${TABLEROS_MAX} tableros: quita alguno antes`);
      return conInv(e, [...lista, { clase: 'tablero', id: a.tableroId, nombre: a.nombre.trim(), color: a.color, autor: firma(a), creada: a.fecha, actualizada: a.fecha }]);
    }
    case 'editar-tablero-inv': {
      if (!tableroInv(e, a.tableroId)) throw new ErrorAccion(SIN_TABLERO);
      comprobar(motivoNombreTablero(a.cambios.nombre) ?? motivoColorCinta(a.cambios.color));
      const c = { ...(a.cambios.nombre !== undefined ? { nombre: a.cambios.nombre.trim() } : {}), ...(a.cambios.color ? { color: a.cambios.color } : {}) };
      return cambiar(a.tableroId, (x) => ({ ...x, ...c, actualizada: a.fecha }) as ElementoInv);
    }
    case 'borrar-tablero-inv': {
      if (!tableroInv(e, a.tableroId)) throw new ErrorAccion(SIN_TABLERO);
      return conInv(e, lista.filter((x) => x.id !== a.tableroId && !(x.clase !== 'tablero' && x.tableroId === a.tableroId)));
    }
    case 'poner-pieza-inv': {
      if (lista.some((x) => x.id === a.piezaId)) return e;
      if (!tableroInv(e, a.tableroId)) throw new ErrorAccion(SIN_TABLERO);
      const datos = limpiarPieza(a.datos);
      comprobar(motivoDatosPieza(a.pieza, datos));
      comprobar(motivoSitio(a.x, a.y));
      if (piezasDe(e, a.tableroId).length >= PIEZAS_POR_TABLERO) throw new ErrorAccion(`Un tablero aguanta ${PIEZAS_POR_TABLERO} cosas clavadas: quita alguna antes`);
      const autor = firma(a);
      const { tamano, dia, ...resto } = datos;
      const pieza: PiezaInv = {
        clase: 'pieza', id: a.piezaId, tableroId: a.tableroId, tipo: a.pieza, x: Math.round(a.x), y: Math.round(a.y),
        // El día en que se descubre: el que diga, o el de hoy en el reloj de la campaña
        ...resto, dia: dia ?? diaDeHoy(e), sello: { color: datos.sello.color, dibujo: datos.sello.dibujo },
        // Mediano es lo de siempre: no se guarda
        ...(tamano && tamano !== 'mediano' ? { tamano } : {}), ...(a.secreta ? { oculta: 'todo' as const } : {}),
        autor, creada: a.fecha, actualizada: a.fecha,
      };
      const nueva = [...lista, pieza];
      if (!a.cordel) return conInv(e, nueva);
      return conInv(e, [...nueva, cordelNuevo(nueva, a.cordel.cordelId, a.cordel.desde, a.piezaId, a.cordel.datos, autor, a.fecha, a.secreta)]);
    }
    case 'editar-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      // Solo lo que se elige de una pieza: lo que esconde el Máster, el autor, el sitio o el estado van por su acción
      const cambios = limpiarPieza(soloDatosPieza(a.cambios));
      comprobar(motivoDatosPieza(p.tipo, cambios, true));
      // Un texto que se deja vacío se quita
      const fuera = (['titulo', 'texto'] as const).filter((k) => k in a.cambios && !cambios[k]);
      // Una nota o una pista no se queda en blanco
      const titulo = 'titulo' in a.cambios ? cambios.titulo : p.titulo, texto = 'texto' in a.cambios ? cambios.texto : p.texto;
      if ((p.tipo === 'nota' || p.tipo === 'pista') && !titulo && !texto) throw new ErrorAccion('Escribe algo en el pergamino');
      return cambiar(p.id, (x) => {
        const z = { ...(x as PiezaInv), ...cambios, actualizada: a.fecha } as Omit<PiezaInv, 'tamano'> & { tamano?: string };
        for (const k of fuera) delete z[k];
        if (z.tamano === 'mediano') delete z.tamano; // mediano: lo de siempre, no se guarda
        return z as PiezaInv;
      });
    }
    case 'mover-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      if (p.bloqueada) throw new ErrorAccion(BLOQUEADA);
      comprobar(motivoSitio(a.x, a.y));
      return cambiar(p.id, (x) => ({ ...x, x: Math.round(a.x), y: Math.round(a.y), actualizada: a.fecha }) as PiezaInv);
    }
    case 'bloquear-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      if (!!p.bloqueada === a.bloqueada) return e;
      return cambiar(p.id, (x) => {
        const { bloqueada: _fuera, ...resto } = x as PiezaInv;
        return { ...resto, ...(a.bloqueada ? { bloqueada: true as const } : {}), actualizada: a.fecha };
      });
    }
    case 'quitar-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      const atados = new Set(cordelesDePieza(e, p.id).map((x) => x.id));
      return conInv(e, lista.filter((x) => x.id !== p.id && !atados.has(x.id)));
    }
    case 'atar-cordel-inv': {
      if (lista.some((x) => x.id === a.cordelId)) return e;
      return conInv(e, [...lista, cordelNuevo(lista, a.cordelId, a.desde, a.hasta, a.datos, firma(a), a.fecha, a.secreta)]);
    }
    case 'editar-cordel-inv': {
      const c = cordelInv(e, a.cordelId);
      if (!c) throw new ErrorAccion(SIN_CORDEL);
      const cambios = limpiarCordel(a.cambios);
      comprobar(motivoDatosCordel(cambios));
      return cambiar(c.id, (x) => {
        const z: CordelInv = { ...(x as CordelInv), actualizada: a.fecha };
        if (cambios.color) z.color = cambios.color;
        if ('trazos' in a.cambios) { if (cambios.trazos) z.trazos = true; else delete z.trazos; }
        if ('etiqueta' in a.cambios) { if (cambios.etiqueta) z.etiqueta = cambios.etiqueta; else delete z.etiqueta; }
        // En el medio es lo de siempre: no se guarda
        if (cambios.pos !== undefined) { if (Math.abs(cambios.pos - 0.5) < 0.01) delete z.pos; else z.pos = cambios.pos; }
        return z;
      });
    }
    case 'reatar-cordel-inv': {
      const c = cordelInv(e, a.cordelId);
      if (!c) throw new ErrorAccion(SIN_CORDEL);
      if (c[a.extremo] === a.piezaId) return e;
      const otro = a.extremo === 'desde' ? c.hasta : c.desde;
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      if (p.id === otro) throw new ErrorAccion('Un cordel une dos cosas distintas');
      if (p.tableroId !== c.tableroId) throw new ErrorAccion('Solo se atan cosas del mismo tablero');
      if (cordelesDe(e, c.tableroId).some((x) => x.id !== c.id && ((x.desde === otro && x.hasta === p.id) || (x.desde === p.id && x.hasta === otro)))) {
        throw new ErrorAccion('Esas dos ya están atadas');
      }
      return cambiar(c.id, (x) => ({ ...x, [a.extremo]: p.id, actualizada: a.fecha }) as CordelInv);
    }
    case 'cortar-cordel-inv': {
      if (!cordelInv(e, a.cordelId)) throw new ErrorAccion(SIN_CORDEL);
      return conInv(e, lista.filter((x) => x.id !== a.cordelId));
    }
    case 'poner-zona-inv': {
      if (lista.some((x) => x.id === a.zonaId)) return e;
      if (!tableroInv(e, a.tableroId)) throw new ErrorAccion(SIN_TABLERO);
      comprobar(motivoDatosZona({ nombre: a.nombre, color: a.color }) ?? motivoMarcoZona(a));
      if (zonasDe(e, a.tableroId).length >= ZONAS_POR_TABLERO) throw new ErrorAccion(`Un tablero aguanta ${ZONAS_POR_TABLERO} zonas: quita alguna antes`);
      const zona: ZonaInv = {
        clase: 'zona', id: a.zonaId, tableroId: a.tableroId, x: Math.round(a.x), y: Math.round(a.y), ancho: Math.round(a.ancho), alto: Math.round(a.alto),
        nombre: a.nombre.trim(), color: a.color, autor: firma(a), creada: a.fecha, actualizada: a.fecha,
      };
      return conInv(e, [...lista, zona]);
    }
    case 'editar-zona-inv': {
      const z = zonaInv(e, a.zonaId);
      if (!z) throw new ErrorAccion(SIN_ZONA);
      comprobar(motivoDatosZona(a.cambios));
      const c = { ...(a.cambios.nombre !== undefined ? { nombre: a.cambios.nombre.trim() } : {}), ...(a.cambios.color ? { color: a.cambios.color } : {}) };
      return cambiar(z.id, (x) => ({ ...x, ...c, actualizada: a.fecha }) as ZonaInv);
    }
    case 'mover-zona-inv': {
      const z = zonaInv(e, a.zonaId);
      if (!z) throw new ErrorAccion(SIN_ZONA);
      comprobar(motivoMarcoZona(a));
      return cambiar(z.id, (x) => ({ ...x, x: Math.round(a.x), y: Math.round(a.y), ancho: Math.round(a.ancho), alto: Math.round(a.alto), actualizada: a.fecha }) as ZonaInv);
    }
    case 'quitar-zona-inv': {
      if (!zonaInv(e, a.zonaId)) throw new ErrorAccion(SIN_ZONA);
      return conInv(e, lista.filter((x) => x.id !== a.zonaId));
    }
    case 'estado-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      if (!ESTADOS_PIEZA.some((x) => x.id === a.estado)) throw new ErrorAccion('Ese estado no existe');
      if ((p.estado ?? 'teoria') === a.estado) return e;
      const x = cambiar(p.id, (y) => {
        const { estado: _fuera, ...resto } = y as PiezaInv;
        return { ...resto, ...(a.estado !== 'teoria' ? { estado: a.estado } : {}), actualizada: a.fecha };
      });
      // Se cuenta en el registro si la ve toda la party: «confirmó», «descartó» o «devolvió a teoría»
      if (!deTodos(p)) return x;
      const verbo = a.estado === 'confirmado' ? 'confirmó' : a.estado === 'descartado' ? 'descartó' : 'devolvió a teoría';
      return nota(x, a, `${verbo} «${nombrePieza(p)}» en el tablero de investigación`);
    }
    case 'ocultar-pieza-inv': {
      const p = piezaInv(e, a.piezaId);
      if (!p) throw new ErrorAccion(SIN_PIEZA);
      if (a.oculta !== null && a.oculta !== 'todo' && a.oculta !== 'texto') throw new ErrorAccion('Eso no se puede esconder así');
      const loVen = a.loVen?.length ? [...new Set(a.loVen)].filter((id) => e.personajes.some((y) => y.id === id)) : null;
      if (a.loVen?.length && !loVen?.length) throw new ErrorAccion('Esos personajes ya no están');
      // Enseña más que antes: a quien no la veía entera, o a más gente
      const antes = cuantoVe(p), despues = cuantoVe({ oculta: a.oculta ?? undefined });
      const masGente = !!p.loVen && (!loVen || loVen.some((id) => !p.loVen!.includes(id)));
      const revela = despues > antes || (despues > 0 && masGente);
      // Lo que la party no veía en absoluto se descubre hoy: su día pasa a ser el de hoy en el reloj
      const descubre = antes === 0 && despues > 0;
      const x = cambiar(p.id, (y) => {
        const { oculta: _o, loVen: _l, ...resto } = y as PiezaInv;
        return {
          ...resto, ...(a.oculta ? { oculta: a.oculta } : {}), ...(loVen ? { loVen } : {}),
          ...(revela ? { revelada: a.fecha } : {}), ...(descubre ? { dia: diaDeHoy(e) } : {}), actualizada: a.fecha,
        };
      });
      // Al enseñarla a toda la party se cuenta en el registro (lo que es para unos pocos, no)
      if (!revela || loVen || a.oculta === 'todo') return x;
      return nota(x, a, a.oculta === 'texto'
        ? `dejó ver en el tablero de investigación una pista a medias: «${nombrePieza(p)}»`
        : `reveló en el tablero de investigación «${nombrePieza(p)}»`);
    }
    case 'ocultar-cordel-inv': {
      const c = cordelInv(e, a.cordelId);
      if (!c) throw new ErrorAccion(SIN_CORDEL);
      if (!!c.oculta === a.oculta) return e;
      return cambiar(c.id, (y) => {
        const { oculta: _o, ...resto } = y as CordelInv;
        return { ...resto, ...(a.oculta ? { oculta: true as const } : { revelada: a.fecha }), actualizada: a.fecha };
      });
    }
  }
}

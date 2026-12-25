// Las acciones del registro de PNJ de la party, «Personajes conocidos» (conocidos.ts). Viven aquí, como las del Atlas,
// para que acciones.ts solo las enchufe. Cada acción nueva: su cuerpo en `CuerpoAccionConocidos`, su nombre en
// tiposConocidos.ts, su permiso en `motivoAccionConocidos` (y en supabase/20-pnj-registro.sql, aplicar_accion) y lo
// que hace en `reducirConocidos`, puro y repetible (los ids vienen en la acción).
//
// Permisos: el Máster puede todo. Cualquiera que juegue apunta personas, cambia lo que se sabe de las que ve y escribe
// notas firmadas con su personaje; solo borra las personas que apuntó él (las que pasó el Máster, solo el Máster) y
// sus propias notas. De dónde viene (`origen`), lo que pasó el Máster de raza y clase (`juego`) y quién la ve
// (`loVen`) solo los pone el Máster.

import { ErrorAccion } from './acciones';
import {
  AUTOR_DM, autorDe, CONOCIDOS_MAX, LARGO_NOTAS, limpiarDatosPnj, motivoNombre, NOTAS_MAX, puedeBorrarConocido, veConocido,
  type Conocido, type DatosPnj,
} from './conocidos';
import { igualDatos } from './igual';
import type { Rol } from './roles';
import { DESHACIBLES_CONOCIDOS, TIPOS_CONOCIDOS, type NombreAccionConocidos } from './tiposConocidos';
import type { Estado } from './tipos';

/** Lo que se puede escribir de una persona conocida. `origen`, `juego` y `loVen` solo cuentan si lo manda el Máster. */
export interface DatosConocido extends DatosPnj {
  nombre: string;
  imagenUrl?: string;
  juego?: string;
  origen?: string;
  loVen?: string[];
}

export type CuerpoAccionConocidos =
  | { tipo: 'crear-conocido'; conocidoId: string; datos: DatosConocido }
  /** Sustituye todo lo que se sabe (el editor manda la ficha entera); las notas de la party no se tocan. */
  | { tipo: 'editar-conocido'; conocidoId: string; datos: DatosConocido; /** Solo estos campos (el editor): no pisa lo que otro cambie mientras */ campos?: (keyof DatosConocido)[] }
  | { tipo: 'borrar-conocido'; conocidoId: string }
  /** Solo el Máster: a quién se enseña (vacío: a toda la party). */
  | { tipo: 'quien-ve-conocido'; conocidoId: string; loVen: string[] }
  | { tipo: 'nota-conocido'; conocidoId: string; notaId: string; texto: string }
  | { tipo: 'borrar-nota-conocido'; conocidoId: string; notaId: string };

export type TipoAccionConocidos = CuerpoAccionConocidos['tipo'];

const mismosTipos: [TipoAccionConocidos] extends [NombreAccionConocidos] ? ([NombreAccionConocidos] extends [TipoAccionConocidos] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_CONOCIDOS, TIPOS_CONOCIDOS };

export function esAccionConocidos<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionConocidos> {
  return TIPOS_CONOCIDOS.has(a.tipo);
}

const SIN_PERSONA = 'Esa persona ya no está en el registro';
const ELIGE = 'Elige tu personaje para apuntar en el registro';

const personajesDe = (rol: Rol) => (rol.tipo === 'jugador' ? [rol.personajeId] : []);
const buscar = (e: Estado, id: string) => (e.conocidos ?? []).find((c) => c.id === id);

/** Por qué este rol no puede hacer la acción (null si puede). acciones.ts ya ha descartado al espectador. */
export function motivoAccionConocidos(e: Estado, a: CuerpoAccionConocidos, rol: Rol): string | null {
  const autor = autorDe(rol);
  if (!autor) return ELIGE;
  if (rol.tipo === 'dm') return null;
  if (a.tipo === 'quien-ve-conocido') return 'Solo el Máster decide quién ve a cada persona';
  if (a.tipo === 'crear-conocido') return null;
  const c = buscar(e, a.conocidoId);
  if (!c) return null; // ya no está: lo dice el reductor
  if (!veConocido(c, false, personajesDe(rol))) return SIN_PERSONA;
  if (a.tipo === 'borrar-conocido' && !puedeBorrarConocido(c, autor)) {
    return c.origen ? 'Esa persona os la pasó el Máster: solo él la quita' : 'Solo la quita quien la apuntó';
  }
  if (a.tipo === 'borrar-nota-conocido') {
    const n = (c.notasParty ?? []).find((x) => x.id === a.notaId);
    if (n && n.autor !== autor) return 'Esa nota es de otro: solo la borra quien la escribió';
  }
  return null;
}

const conLista = (e: Estado, lista: Conocido[]): Estado => {
  const { conocidos: _fuera, ...sin } = e;
  return lista.length ? { ...sin, conocidos: lista } : sin;
};

/** Lo que se guarda de lo que manda alguien: limpio, y sin lo que solo pone el Máster si no lo es. */
function datosDe(d: DatosConocido, esDm: boolean, antes?: Conocido): Omit<Conocido, 'id' | 'creada' | 'actualizada' | 'notasParty' | 'creadoPor'> {
  const motivo = motivoNombre(d.nombre ?? '');
  if (motivo) throw new ErrorAccion(motivo);
  const delDm = esDm
    ? { juego: d.juego?.trim() || undefined, origen: d.origen || undefined, loVen: d.loVen?.length ? [...new Set(d.loVen)] : undefined }
    : { juego: antes?.juego, origen: antes?.origen, loVen: antes?.loVen };
  const r = { nombre: d.nombre.trim(), imagenUrl: d.imagenUrl || undefined, ...limpiarDatosPnj(d), ...delDm };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as ReturnType<typeof datosDe>;
}

/** Los campos que cambian entre dos versiones de lo que se sabe de alguien: lo que guarda el editor. */
export function camposConocidoCambiados(antes: DatosConocido, despues: DatosConocido): (keyof DatosConocido)[] {
  const a0 = antes as unknown as Record<string, unknown>, d0 = despues as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(a0), ...Object.keys(d0)])].filter((k) => !igualDatos(a0[k], d0[k])) as (keyof DatosConocido)[];
}

/** Lo que hay ahora con solo esos campos cambiados: dos que editan a la vez campos distintos no se pisan. */
function conCamposConocido(x: Conocido, d: DatosConocido, campos: (keyof DatosConocido)[]): DatosConocido {
  const r: Record<string, unknown> = { ...x };
  const d0 = d as unknown as Record<string, unknown>;
  for (const k of campos) { if (d0[k] === undefined) delete r[k]; else r[k] = d0[k]; }
  return r as unknown as DatosConocido;
}

/** Aplica la acción al estado. Lanza ErrorAccion si ya no vale. */
export function reducirConocidos(e: Estado, a: CuerpoAccionConocidos & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const lista = e.conocidos ?? [];
  const esDm = a.quien.rol?.tipo === 'dm';
  const autor = autorDe(a.quien.rol) ?? AUTOR_DM;
  const cambiar = (id: string, f: (x: Conocido) => Conocido) => {
    if (!lista.some((x) => x.id === id)) throw new ErrorAccion(SIN_PERSONA);
    return conLista(e, lista.map((x) => (x.id === id ? { ...f(x), actualizada: a.fecha } : x)));
  };
  switch (a.tipo) {
    case 'crear-conocido': {
      if (lista.some((x) => x.id === a.conocidoId)) return e; // la acción repetida
      if (lista.length >= CONOCIDOS_MAX) throw new ErrorAccion(`El registro aguanta ${CONOCIDOS_MAX} personas`);
      const d = datosDe(a.datos, esDm);
      if (d.origen && lista.some((x) => x.origen === d.origen)) throw new ErrorAccion('Ese PNJ ya está en el registro de la party');
      return conLista(e, [...lista, { ...d, id: a.conocidoId, creadoPor: autor, creada: a.fecha, actualizada: a.fecha }]);
    }
    case 'editar-conocido':
      return cambiar(a.conocidoId, (x) => {
        const d = datosDe(a.campos ? conCamposConocido(x, a.datos, a.campos) : a.datos, esDm, x);
        if (d.origen && lista.some((y) => y.id !== x.id && y.origen === d.origen)) throw new ErrorAccion('Ese PNJ ya está en el registro de la party');
        return { ...d, id: x.id, creada: x.creada, actualizada: x.actualizada, ...(x.creadoPor ? { creadoPor: x.creadoPor } : {}), ...(x.notasParty ? { notasParty: x.notasParty } : {}) };
      });
    case 'borrar-conocido':
      if (!lista.some((x) => x.id === a.conocidoId)) return e;
      return conLista(e, lista.filter((x) => x.id !== a.conocidoId));
    case 'quien-ve-conocido':
      return cambiar(a.conocidoId, (x) => {
        const { loVen: _fuera, ...sin } = x;
        const ids = [...new Set(a.loVen.filter((id) => e.personajes.some((p) => p.id === id)))];
        return ids.length ? { ...sin, loVen: ids } : sin;
      });
    case 'nota-conocido': {
      const texto = a.texto.trim();
      if (!texto) throw new ErrorAccion('Escribe algo en la nota');
      if (texto.length > LARGO_NOTAS) throw new ErrorAccion(`La nota es demasiado larga (máximo ${LARGO_NOTAS} letras)`);
      return cambiar(a.conocidoId, (x) => {
        if ((x.notasParty ?? []).some((n) => n.id === a.notaId)) return x;
        return { ...x, notasParty: [...(x.notasParty ?? []), { id: a.notaId, autor, texto, fecha: a.fecha }].slice(-NOTAS_MAX) };
      });
    }
    case 'borrar-nota-conocido':
      return cambiar(a.conocidoId, (x) => {
        const notas = (x.notasParty ?? []).filter((n) => n.id !== a.notaId);
        const { notasParty: _fuera, ...sin } = x;
        return notas.length ? { ...sin, notasParty: notas } : sin;
      });
  }
}

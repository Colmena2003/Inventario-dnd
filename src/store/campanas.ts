// Dónde viven las campañas. Con Supabase, cada una es una party compartida (sincro.ts); sin él, o antes de
// compartirla, se guarda solo en este navegador. También se guarda aquí quién es este navegador en cada
// campaña (se puede ser DM en una y jugador en otra) y en qué campañas compartidas ha entrado: la pantalla
// de inicio enseña solo esas. Cualquiera puede crear una e invitar al resto con su código o su enlace.

import { ordenarCampanas, resumenDe, type ResumenCampana } from '../domain/campanas';
import type { Rol } from '../domain/roles';
import type { Estado } from '../domain/tipos';
import { PARTY_POR_DEFECTO } from '../config';
import { listarParties, supabaseDisponible } from './sincro';

const INDICE = 'cofre:campanas-locales';
const PREFIJO = 'cofre:local:';
const PREFIJO_ROL = 'cofre:rol:';
const PREFIJO_PERMISO_DM = 'cofre:permiso-dm:';
const CONOCIDAS = 'cofre:campanas-conocidas';
/** Antes de las campañas había un solo estado local, un solo rol y una sola party. */
const ESTADO_VIEJO = 'cofre:estado:v2';
const ROL_VIEJO = 'cofre:rol';
const PARTY_VIEJA = 'cofre:party';
const LOCAL_VIEJA = 'local-1';

function leer<T>(clave: string): T | null {
  try {
    const s = localStorage.getItem(clave);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

/** false si no se pudo (modo privado, cuota llena): la sesión sigue funcionando en memoria. */
function guardar(clave: string, valor: unknown): boolean {
  try {
    if (valor == null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

type Guardada = { estado: Estado; actualizado: number };

/** Ids de las campañas de este navegador. La primera vez, lo que había guardado antes pasa a ser una. */
function indice(): string[] {
  const l = leer<string[]>(INDICE);
  if (l) return l;
  const viejo = leer<Estado>(ESTADO_VIEJO);
  const ids = viejo && (viejo.personajes?.length || viejo.objetos?.length) ? [LOCAL_VIEJA] : [];
  if (viejo && ids.length) guardar(PREFIJO + LOCAL_VIEJA, { estado: viejo, actualizado: Date.now() } satisfies Guardada);
  guardar(INDICE, ids);
  return ids;
}

export function listarLocales(): ResumenCampana[] {
  return indice().flatMap((id) => {
    const g = leer<Guardada>(PREFIJO + id);
    return g?.estado?.party ? [resumenDe(id, true, g.estado, g.actualizado)] : [];
  });
}

export const leerLocal = (id: string) => leer<Guardada>(PREFIJO + id)?.estado ?? null;

export function guardarLocal(id: string, estado: Estado): boolean {
  return guardar(PREFIJO + id, { estado, actualizado: Date.now() } satisfies Guardada);
}

export function crearLocal(estado: Estado): string {
  const id = `local-${crypto.randomUUID().slice(0, 8)}`;
  guardarLocal(id, estado);
  guardar(INDICE, [...indice(), id]);
  return id;
}

export function borrarLocal(id: string) {
  guardar(INDICE, indice().filter((x) => x !== id));
  guardar(PREFIJO + id, null);
  guardar(PREFIJO_ROL + id, null);
  guardar(PREFIJO_PERMISO_DM + id, null);
}

// ── Campañas compartidas en las que ha entrado este navegador ────

/** Las campañas en las que este navegador había elegido quién era. */
function idsConRol(): string[] {
  const l: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIJO_ROL)) l.push(k.slice(PREFIJO_ROL.length));
    }
  } catch { /* sin almacenamiento */ }
  return l;
}

/** Sin repetir, sin huecos y sin las campañas de este navegador (local-…), que tienen su propio índice. */
export function idsCompartidos(...listas: (string | null | undefined)[][]): string[] {
  return [...new Set(listas.flat().filter((x): x is string => !!x && !x.startsWith('local-')))];
}

/**
 * Las campañas compartidas que ha abierto este navegador. La primera vez se rellena con aquellas en las que
 * ya había elegido quién era (y la party de antes de las campañas), para que nadie pierda las suyas.
 */
export function conocidas(): string[] {
  const l = leer<string[]>(CONOCIDAS);
  if (l) return l;
  const ids = idsCompartidos(idsConRol(), [leer<string>(PARTY_VIEJA), leer<Rol>(ROL_VIEJO) ? PARTY_POR_DEFECTO : null]);
  guardar(CONOCIDAS, ids);
  return ids;
}

export function recordarConocida(id: string) {
  const l = conocidas();
  if (!l.includes(id)) guardar(CONOCIDAS, [...l, id]);
}

/** La quita de la pantalla de inicio de este navegador y olvida quién era en ella. Se vuelve con el código. */
export function olvidarConocida(id: string) {
  guardar(CONOCIDAS, conocidas().filter((x) => x !== id));
  guardar(PREFIJO_ROL + id, null);
  guardar(PREFIJO_PERMISO_DM + id, null);
}

/**
 * Las campañas de la pantalla de inicio: las compartidas en las que ha entrado este navegador (más la del
 * enlace de invitación, si llega con uno) y las que solo están en él, la más reciente primero. Las de los
 * demás no salen: a esas se llega con su código.
 */
export async function listarCampanas(invitada?: string | null): Promise<ResumenCampana[]> {
  const locales = listarLocales();
  if (!supabaseDisponible) return ordenarCampanas(locales);
  const remotas = (await listarParties(idsCompartidos(conocidas(), [invitada])))
    .filter((f) => f.party)
    .map((f) => resumenDe(f.id, false, { party: f.party!, personajes: f.personajes ?? [] }, new Date(f.actualizado).getTime()));
  return ordenarCampanas([...remotas, ...locales]);
}

// ── Quién es este navegador en cada campaña ───────────────────────

/** El rol guardado para esa campaña; si es la de antes de las campañas, el rol de entonces. */
export function leerRol(id: string): Rol | null {
  const r = leer<Rol>(PREFIJO_ROL + id);
  if (r) return r;
  const vieja = id === LOCAL_VIEJA || id === PARTY_POR_DEFECTO || id === leer<string>(PARTY_VIEJA);
  return vieja ? leer<Rol>(ROL_VIEJO) : null;
}

export const guardarRol = (id: string, r: Rol) => guardar(PREFIJO_ROL + id, r);

/**
 * Copia en el navegador del permiso de DM que da el servidor (supabase/06-miembros.sql). Es aparte del rol: un DM
 * que juega con un personaje sigue pudiendo borrar la campaña. Sin cuentas no se guarda y cuenta el rol.
 */
export const guardarPermisoDm = (id: string, si: boolean) => guardar(PREFIJO_PERMISO_DM + id, si);

/** Tiene el permiso de DM en esa campaña (para la papelera de la pantalla de inicio y para borrar). */
export const esDmEn = (id: string) => leer<boolean>(PREFIJO_PERMISO_DM + id) ?? leerRol(id)?.tipo === 'dm';

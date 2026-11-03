// Dónde viven las campañas. Con Supabase, cada una es una party compartida (sincro.ts); sin él, o antes de
// compartirla, se guarda solo en este navegador. También se guarda aquí quién es este navegador en cada
// campaña: se puede ser DM en una y jugador en otra.

import { ordenarCampanas, resumenDe, type ResumenCampana } from '../domain/campanas';
import type { Rol } from '../domain/roles';
import type { Estado } from '../domain/tipos';
import { PARTY_POR_DEFECTO } from '../config';
import { listarParties, supabaseDisponible } from './sincro';

const INDICE = 'cofre:campanas-locales';
const PREFIJO = 'cofre:local:';
const PREFIJO_ROL = 'cofre:rol:';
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
}

/** Todas las campañas: las compartidas (si hay Supabase) y las de este navegador, la más reciente primero. */
export async function listarCampanas(): Promise<ResumenCampana[]> {
  const locales = listarLocales();
  if (!supabaseDisponible) return ordenarCampanas(locales);
  const remotas = (await listarParties())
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

/** Ha entrado como DM en alguna campaña (o lo era antes de que hubiera campañas): puede crear otras. */
export function esDmEnAlguna(): boolean {
  if (leer<Rol>(ROL_VIEJO)?.tipo === 'dm') return true;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIJO_ROL) && leer<Rol>(k)?.tipo === 'dm') return true;
    }
  } catch { /* sin almacenamiento */ }
  return false;
}

export const esDmEn = (id: string) => leerRol(id)?.tipo === 'dm';

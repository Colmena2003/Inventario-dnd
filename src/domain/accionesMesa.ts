// Las acciones del tablero (Listado B de docs/vtt/ANALISIS.md: escenas, fichas en el mapa, niebla, dibujo…).
//
// Viven aquí y no en acciones.ts para que el bloque Mesa (docs/hoja-de-ruta/PC1-MESA.md) las añada sin tocar el
// archivo que cambia el bloque Cofre: acciones.ts solo las enchufa (tipo, permiso, reductor y deshacer), una línea en
// cada sitio. Cada acción nueva:
//   1. su cuerpo en `CuerpoAccionMesa` (solo datos; ningún campo puede llamarse `id`, `fecha` ni `quien`);
//   2. su tipo en `TIPOS_MESA` (lo comprueba accionesMesa.test.ts);
//   3. su permiso en `motivoAccionMesa` (y en el SQL: aplicar_accion, con la regla de docs/hoja-de-ruta);
//   4. lo que hace en `reducirMesa`, puro y repetible (los ids, de la acción; nada de Math.random ni Date.now);
//   5. en `DESHACIBLES_MESA` si se puede deshacer.

import type { Rol } from './roles';
import type { Estado } from './tipos';

/** Lo que lleva cada acción del tablero. Vacío hasta B1: la primera acción sustituye a `never`. */
export type CuerpoAccionMesa = never;

export type TipoAccionMesa = CuerpoAccionMesa['tipo'];

/** Los tipos de acción del tablero, para reconocerlas en acciones.ts. */
export const TIPOS_MESA: ReadonlySet<string> = new Set<TipoAccionMesa>([]);

/** Las acciones del tablero que se pueden deshacer (deshacer.ts). */
export const DESHACIBLES_MESA: readonly TipoAccionMesa[] = [];

export function esAccionMesa<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionMesa> {
  return TIPOS_MESA.has(a.tipo);
}

/**
 * Por qué este rol no puede hacer la acción del tablero (null si puede). acciones.ts ya ha descartado al espectador y a
 * quien no ha elegido rol.
 */
export function motivoAccionMesa(_e: Estado, _a: CuerpoAccionMesa, _rol: Rol): string | null {
  return null;
}

/** Aplica la acción del tablero al estado. Lanza ErrorAccion (de acciones.ts) si ya no vale. */
export function reducirMesa(e: Estado, _a: CuerpoAccionMesa): Estado {
  return e;
}

// Dos personas editando lo mismo a la vez: cada editor manda solo lo que ha tocado, y el resto se queda como esté. Un editor
// que guarda la ficha entera borra lo que otro haya escrito mientras estaba abierto.

import { igualDatos } from './igual';

/** De lo que se va a guardar, lo que no estaba así al abrir el editor. */
export function loCambiado<T extends object>(alAbrir: Partial<T>, editado: T): Partial<T> {
  return Object.fromEntries(Object.entries(editado).filter(([k, v]) => !igualDatos(alAbrir[k as keyof T], v))) as Partial<T>;
}

/** Lo editado puesto sobre cómo está ahora: lo que no se ha tocado aquí, se queda. Un campo que ya no está se quita. */
export function sobreLoDeAhora<T extends object>(alAbrir: T, ahora: T, editado: T): T {
  const r = { ...ahora, ...loCambiado<T>(alAbrir, editado) };
  for (const k of Object.keys(alAbrir) as (keyof T)[]) if (alAbrir[k] !== undefined && editado[k] === undefined) delete r[k];
  return r;
}

// Datos del compendio (5etools, ver LICENCIA.md). Son JSON generados por scripts/importar-5etools.ts: pesan bastante,
// así que se cargan aparte, solo al abrir el compendio o el selector de iconos.

import type { EntradaCompendio, IconosSecundarios } from '../../domain/compendio';
import { entradaComoComida } from '../../domain/raciones';

let cache: Promise<EntradaCompendio[]> | null = null;


/** Todas las entradas, ordenadas por nombre una sola vez por sesión (filtrar conserva el orden). */
export function cargarCompendio(): Promise<EntradaCompendio[]> {
  cache ??= Promise.all([
    import('./hechizos.json'), import('./objetos.json'), import('./magicos.json'), import('./trasfondos.json'), import('./condiciones.json'), import('./dotes.json'), import('./razas.json'), import('./clases.json'),
    import('./opciones.json'),
  ])
    .then((partes) => {
      // Se crea aquí, no al abrir la web: el primer Intl cuesta unos 50 ms
      const orden = new Intl.Collator('es');
      return partes.flatMap((p) => (p.default as unknown as EntradaCompendio[]).map(entradaComoComida)).sort((a, b) => orden.compare(a.nombre, b.nombre));
    })
    .catch((err) => { cache = null; throw err; });
  return cache;
}

/** Solo lo que da rasgos y conjuros a una ficha, sin orden: sin los objetos, que son la mitad de lo que pesa. */
export async function cargarTextosReglas(): Promise<EntradaCompendio[]> {
  const partes = await Promise.all([
    import('./hechizos.json'), import('./trasfondos.json'), import('./dotes.json'), import('./razas.json'), import('./clases.json'), import('./opciones.json'),
  ]);
  return partes.flatMap((p) => p.default as unknown as EntradaCompendio[]);
}

let cacheIconos: Promise<IconosSecundarios> | null = null;

/** Los iconos secundarios de cada icono principal. */
export function cargarIconosSecundarios(): Promise<IconosSecundarios> {
  cacheIconos ??= import('./iconos.json')
    .then((m) => m.default as IconosSecundarios)
    .catch((err) => { cacheIconos = null; throw err; });
  return cacheIconos;
}

// Datos del compendio (bg3.wiki, ver LICENCIA.md). Son JSON generados por scripts/scraper-bg3.ts: pesan bastante,
// así que se cargan aparte, solo al abrir el compendio o el selector de iconos.

import type { EntradaCompendio, IconosSecundarios } from '../../domain/compendio';

let cache: Promise<EntradaCompendio[]> | null = null;

const ORDEN = new Intl.Collator('es');

/** Todas las entradas, ordenadas por nombre una sola vez por sesión (filtrar conserva el orden). */
export function cargarCompendio(): Promise<EntradaCompendio[]> {
  cache ??= Promise.all([
    import('./hechizos.json'), import('./armas.json'), import('./armaduras.json'), import('./dotes.json'), import('./razas.json'), import('./clases.json'),
    import('./opciones.json'), import('./trasfondos.json'),
  ])
    .then((partes) => partes.flatMap((p) => p.default as unknown as EntradaCompendio[]).sort((a, b) => ORDEN.compare(a.nombre, b.nombre)))
    .catch((err) => { cache = null; throw err; });
  return cache;
}

let cacheIconos: Promise<IconosSecundarios> | null = null;

/** Los iconos secundarios de cada icono principal. */
export function cargarIconosSecundarios(): Promise<IconosSecundarios> {
  cacheIconos ??= import('./iconos.json')
    .then((m) => m.default as IconosSecundarios)
    .catch((err) => { cacheIconos = null; throw err; });
  return cacheIconos;
}

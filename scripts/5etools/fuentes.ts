// Qué libros de 5etools entran en el compendio y de qué edición es cada uno. Solo lo oficial: fuera lo que
// 5etools filtra como «Other» (Unearthed Arcana, Plane Shift, aventuras sueltas de la web…), lo «Partnered» y
// Universes Beyond (World of Warcraft). La edición sale de la fecha del libro: lo publicado desde el PHB de 2024
// sigue sus reglas. Las listas se leen de js/parser.js de 5etools para no tener que copiarlas a mano.

import type { Edicion } from '../../src/domain/ediciones';

export interface MetaFuentes {
  /** Fecha de publicación de cada fuente («2014-08-19»). */
  fecha: Record<string, string>;
  /** Nombre completo: «Tasha's Cauldron of Everything». */
  nombre: Record<string, string>;
  noEstandar: Set<string>;
  asociadas: Set<string>;
  universosMas: Set<string>;
}

export type GrupoFuente = 'oficial' | 'other' | 'partnered' | 'universes-beyond';

/** Lee las tablas de fuentes de js/parser.js (asignaciones `Parser.SRC_X = "X"` y los `new Set([...])`). */
export function leerMetaFuentes(parser: string): MetaFuentes {
  const valor: Record<string, string> = {};
  for (const m of parser.matchAll(/^Parser\.(SRC_\w+) = "([^"]+)";/gm)) valor[m[1]] = m[2];
  // Algunas fuentes se definen a partir de otra: `Parser.SRC_X = Parser.SRC_Y`.
  for (const m of parser.matchAll(/^Parser\.(SRC_\w+) = Parser\.(SRC_\w+);/gm)) valor[m[1]] ??= valor[m[2]];
  const tabla = (nombre: string) => {
    const t: Record<string, string> = {};
    for (const m of parser.matchAll(new RegExp(`^Parser\\.${nombre}\\[Parser\\.(SRC_\\w+)\\] = (?:"([^"]+)"|\`([^\`]+)\`)`, 'gm'))) {
      const src = valor[m[1]];
      if (src) t[src] = (m[2] ?? m[3]).replace(/\$\{Parser\.PS_PREFIX\}/g, 'Plane Shift: ').replace(/\$\{[^}]+\}/g, '');
    }
    return t;
  };
  const conjunto = (nombre: string) => {
    const cuerpo = parser.match(new RegExp(`Parser\\.${nombre} = new Set\\(\\[([\\s\\S]*?)\\]\\);`))?.[1];
    if (cuerpo == null) throw new Error(`No encuentro Parser.${nombre} en parser.js`);
    // Las líneas comentadas (`// Parser.SRC_EGW`) no cuentan.
    const vivas = cuerpo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    return new Set([...vivas.matchAll(/Parser\.(SRC_\w+)/g)].map((m) => valor[m[1]]).filter(Boolean));
  };
  const fecha = tabla('SOURCE_JSON_TO_DATE');
  if (!fecha.XPHB) throw new Error('parser.js no trae la fecha del PHB de 2024');
  return {
    fecha, nombre: tabla('SOURCE_JSON_TO_FULL'),
    noEstandar: conjunto('SOURCES_NON_STANDARD_WOTC'), asociadas: conjunto('SOURCES_PARTNERED_WOTC'), universosMas: conjunto('SOURCES_UNIVERSES_BEYOND'),
  };
}

/** El mismo orden que SourceUtil.getFilterGroup de 5etools. */
export function grupoFuente(meta: MetaFuentes, src: string): GrupoFuente {
  if (meta.universosMas.has(src)) return 'universes-beyond';
  if (meta.asociadas.has(src)) return 'partnered';
  if (/^UA/.test(src) || src.startsWith('PS') || src.startsWith('MCV') || meta.noEstandar.has(src)) return 'other';
  return 'oficial';
}

/** Lo publicado desde el PHB de 2024 sigue sus reglas. */
export function edicionFuente(meta: MetaFuentes, src: string): Edicion {
  const f = meta.fecha[src];
  if (!f) throw new Error(`Fuente sin fecha: ${src}`);
  return f >= meta.fecha.XPHB ? '2024' : '2014';
}

/** Oficial y con fecha conocida (sin ella no se sabe su edición). */
export const fuenteAdmitida = (meta: MetaFuentes, src: string) => grupoFuente(meta, src) === 'oficial' && !!meta.fecha[src];

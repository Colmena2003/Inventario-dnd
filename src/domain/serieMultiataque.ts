// El Ataque múltiple como una sola acción: lo que enseña su tira mientras se va resolviendo (criatura/SerieMultiataque.tsx).
// Qué lleva hecho, qué puede hacer ahora y cuál toca, con la receta de su ficha (multiataque.ts) y lo que lo impide
// (usos, recarga: ataqueCriatura.ts). La cuenta en combate está en su economía del turno; fuera, la lleva la tira.

import { plantillaDe } from './actor';
import { accionResoluble, datosAccionCriatura, motivoNoPuede } from './ataqueCriatura';
import { atacando, economiaDe, enTurnoDeCombate, recursoDe, vaPreparada } from './economia';
import { quedaPorHacer, recetaMultiataque } from './multiataque';
import type { Estado, HabilidadCriatura, Instancia } from './tipos';

export interface PasoSerie {
  h: HabilidadCriatura;
  /** Cuántas veces como mucho puede hacerla aún. */
  veces: number;
  /** Por qué no puede ahora (sin usos, recargándose). */
  motivo: string | null;
  /** No hace falta para acabar («can use its Frightful Presence»). */
  opcional: boolean;
}
export interface SerieMulti {
  hechas: number;
  total: number;
  pasos: PasoSerie[];
  /** La que toca si no se elige otra. */
  toca?: HabilidadCriatura;
  /** Los conjuros que puede lanzar en lugar de un ataque (vacío, cualquiera): se lanzan desde sus conjuros. */
  conjuros: string[];
  /** Ya no le queda nada que hacer en él. */
  acabada: boolean;
}

/** Lo que lleva hecho del que tiene a medias, en combate; nada si toca empezar otro. */
export const hechosEnTurno = (e: Estado, id: string): string[] => (atacando(e, id) ? economiaDe(e, id).multi ?? [] : []);

/** Lo que le impide empezarlo (o seguirlo), o null. */
export function motivoMultiataque(e: Estado, i: Instancia): string | null {
  const s = serieMultiataque(e, i, hechosEnTurno(e, i.id));
  if (!s) return 'No tiene Ataque múltiple';
  if (enTurnoDeCombate(e, i.id) && !atacando(e, i.id) && !vaPreparada(e, i.id) && recursoDe(e, i.id, 'accion').quedan <= 0) return 'Ya ha gastado su acción de este turno';
  return s.toca ? null : s.pasos.find((x) => x.motivo)?.motivo ?? 'No le queda nada que hacer en él';
}

/** Cómo va su Ataque múltiple tras hacer `hechos` (ids de sus acciones). null si no tiene o su texto no se entiende. */
export function serieMultiataque(e: Estado, i: Instancia, hechos: readonly string[]): SerieMulti | null {
  const c = plantillaDe(e, i), receta = recetaMultiataque(c);
  if (!c || !receta) return null;
  const q = quedaPorHacer(receta, hechos);
  const pasos = q.puede.flatMap((id): PasoSerie[] => {
    const h = c.habilidades.find((x) => x.id === id);
    if (!h) return [];
    let veces = 0;
    while (veces < 10 && quedaPorHacer(receta, [...hechos, ...Array<string>(veces + 1).fill(id)]).valido) veces++;
    return [{ h, veces, motivo: motivoNoPuede(e, i, h), opcional: q.huecos.some((x) => x.opcional && x.ids.includes(id)) && !q.huecos.some((x) => !x.opcional && x.ids.includes(id)) }];
  });
  const libre = (id: string) => pasos.find((x) => x.h.id === id && !x.motivo)?.h;
  // Lo primero obligatorio que pueda hacer, por el orden de su ficha; si eso está recargándose, cualquier otra cosa que valga
  const toca = q.huecos.filter((x) => !x.opcional).flatMap((x) => x.ids).map(libre).find((x) => !!x)
    ?? (q.faltan ? pasos.find((x) => !x.motivo && accionResoluble(datosAccionCriatura(c, x.h)))?.h : undefined);
  return {
    hechas: hechos.length, total: hechos.length + q.faltan, pasos, ...(toca ? { toca } : {}),
    conjuros: q.puede.filter((x) => x.startsWith('@')).map((x) => x.slice(1)), acabada: !q.faltan || !toca,
  };
}

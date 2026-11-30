// [5.5e/2024] Maestría con armas (Weapon Mastery, C-3). Bárbaro, Guerrero, Paladín, Explorador y Pícaro eligen tipos de
// arma (menú de cartas al crear y al subir de nivel: la elección «Weapon Mastery», scripts/5etools/maestrias.ts) y con
// esos tipos usan su propiedad de maestría. Cada tipo elegido es un rasgo de la ficha con `compendioId`
// «maestria:<arma>». Qué tipo de arma es un objeto: su `armaBase` o, si no la tiene, su nombre («Longsword +1»).

import type { OpcionClase } from './compendio';
import type { HabilidadPj, Objeto, Personaje } from './tipos';

export const PREFIJO_MAESTRIA = 'maestria:';

const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** El `compendioId` del rasgo de una maestría elegida, o undefined si la opción no es una maestría. */
export const idMaestria = (o: Pick<OpcionClase, 'arma'>): string | undefined => (o.arma ? `${PREFIJO_MAESTRIA}${clave(o.arma)}` : undefined);

/** Los tipos de arma (como clave) cuya maestría puede usar el personaje. */
export function maestriasDe(p: Pick<Personaje, 'habilidades'>): Set<string> {
  return new Set((p.habilidades ?? []).flatMap((h: HabilidadPj) => (h.compendioId?.startsWith(PREFIJO_MAESTRIA) ? [h.compendioId.slice(PREFIJO_MAESTRIA.length)] : [])));
}

/**
 * La clave del tipo de arma de un objeto entre los tipos que se le pasan: el que diga `armaBase` o, si no, el más
 * largo con el que empiece su nombre («Light Crossbow +1» es «light-crossbow», no «light-hammer»). null si no es ninguno.
 */
export function tipoDeArma(o: Pick<Objeto, 'nombre' | 'armaBase'>, tipos: Iterable<string>): string | null {
  const lista = [...tipos];
  if (o.armaBase) return lista.includes(clave(o.armaBase)) ? clave(o.armaBase) : null;
  const nombre = clave(o.nombre);
  return lista.filter((t) => nombre === t || nombre.startsWith(`${t}-`)).sort((a, b) => b.length - a.length)[0] ?? null;
}

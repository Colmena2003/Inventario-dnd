// Comparar con lo que llevas puesto (encargo de la dueña, 2026-12-14): al pasar el ratón por un objeto que se equipa,
// junto a su ficha sale la de lo que ya llevas en ese hueco, como en Baldur's Gate 3.
//   · De quién: el dueño del objeto si es un personaje; si no (alijo, tienda, cofre), el personaje del jugador que mira.
//   · Qué hueco: el suyo (`ranuraDe`). Armas: la mano principal; un escudo, la otra mano. Anillos: los dos.
//   · Nada si el objeto ya está puesto, no se equipa o el hueco está vacío.
import { inferirTipo } from './objetos';
import { ranuraDe } from './reglas';
import type { Estado, Objeto } from './tipos';

/** Lo que lleva equipado el personaje en el hueco donde iría `o` (vacío si no hay nada que comparar). */
export function equipadosAComparar(e: Pick<Estado, 'objetos'>, o: Objeto, personajeId: string | null): Objeto[] {
  const r = ranuraDe(o);
  if (!r || o.equipadoEn) return [];
  const pj = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
  if (!pj) return [];
  const indice = r === 'cuerpoACuerpo' || r === 'distancia' ? (inferirTipo(o) === 'escudo' ? 1 : 0) : null;
  return e.objetos
    .filter((x) => x.id !== o.id && x.propietario.tipo === 'personaje' && x.propietario.id === pj && x.equipadoEn?.ranura === r
      && (indice === null || x.equipadoEn.indice === indice))
    .sort((a, b) => a.equipadoEn!.indice - b.equipadoEn!.indice);
}

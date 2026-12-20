// Comparar con lo que llevas puesto (encargo de la dueña, 2026-12-14): al pasar el ratón por un objeto que se equipa,
// junto a su ficha sale la de lo que ya llevas en ese hueco, como en Baldur's Gate 3.
//   · De quién: el dueño del objeto si es un personaje; si no (alijo, tienda, cofre), el personaje del jugador que mira.
//   · Qué hueco: el suyo (`ranuraDe`). Armas: la mano principal; un escudo, la otra mano. Anillos: los dos.
//   · Nada si el objeto ya está puesto, no se equipa o el hueco está vacío.
import { esLuzDeMano } from './luzMano';
import { inferirTipo } from './objetos';
import { RANURAS, ranuraDe } from './reglas';
import type { Equipado, Estado, Objeto } from './tipos';

/** Lo que va en la otra mano: el escudo y la luz (antorcha, lámpara, linterna). */
const enLaOtraMano = (o: Objeto) => inferirTipo(o) === 'escudo' || esLuzDeMano(o.nombre);

/** Lo que lleva equipado el personaje en el hueco donde iría `o` (vacío si no hay nada que comparar). */
export function equipadosAComparar(e: Pick<Estado, 'objetos'>, o: Objeto, personajeId: string | null): Objeto[] {
  const r = ranuraDe(o);
  if (!r || o.equipadoEn) return [];
  const pj = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
  if (!pj) return [];
  const indice = r === 'cuerpoACuerpo' || r === 'distancia' ? (enLaOtraMano(o) ? 1 : 0) : null;
  return e.objetos
    .filter((x) => x.id !== o.id && x.propietario.tipo === 'personaje' && x.propietario.id === pj && x.equipadoEn?.ranura === r
      && (indice === null || x.equipadoEn.indice === indice))
    .sort((a, b) => a.equipadoEn!.indice - b.equipadoEn!.indice);
}

/**
 * Doble clic para equipar (encargo de la dueña, parte 2, 2026-12-17): dónde se pone `o` con un doble clic.
 *   · Quién: el dueño si es un personaje; si no (alijo), el personaje del jugador que mira. Sin nadie, null.
 *   · Hueco: el mismo que se compara. Armas, la mano principal (un escudo, la otra); anillos, el primero libre o
 *     el primero si los dos están puestos. Lo que ocupaba el hueco vuelve al inventario (`moverObjeto`).
 *   · null si ya está puesto, no se equipa o es una bolsa: entonces el doble clic hace lo de siempre (usar o sintonizar).
 */
export function huecoAlEquipar(e: Pick<Estado, 'objetos'>, o: Objeto, personajeId: string | null): { personajeId: string; equipar: Equipado } | null {
  const r = ranuraDe(o);
  // Una bolsa no: su clic la abre y equiparla la dejaría sin abrir desde el inventario
  if (!r || o.equipadoEn || o.contenedor) return null;
  const pj = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
  if (!pj) return null;
  let indice = 0;
  if (r === 'cuerpoACuerpo' || r === 'distancia') indice = enLaOtraMano(o) ? 1 : 0;
  else if (RANURAS[r] > 1) {
    const ocupados = new Set(e.objetos.filter((x) => x.id !== o.id && x.propietario.tipo === 'personaje' && x.propietario.id === pj
      && x.equipadoEn?.ranura === r).map((x) => x.equipadoEn!.indice));
    indice = Array.from({ length: RANURAS[r] }, (_, i) => i).find((i) => !ocupados.has(i)) ?? 0;
  }
  return { personajeId: pj, equipar: { ranura: r, indice } };
}

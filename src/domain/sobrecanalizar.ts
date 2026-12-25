// Overchannel (evocador, 14): el daño de un conjuro, al máximo. [2014] «When you cast a wizard spell of 1st through 5th-level that
// deals damage, you can deal maximum damage with that spell»; [2024] «with a spell slot of levels 1–5… on the turn you cast it». La
// primera vez es gratis; cada una de las siguientes antes de un descanso largo cuesta 2d12 necrótico por nivel del conjuro, y 1d12
// más por nivel cada vez, sin resistencia ni inmunidad que valga.
// Se prepara en la barra antes de lanzar, y entonces el conjuro sale al máximo y el daño se cobra solo. En los conjuros de ataque
// también se puede pedir después, en la tirada de daño (atajosDano.ts).

import { crearTirada, estiloDe, parsearFormula, total, type Tirada } from './dados';
import { primerNombre } from './reglas';
import type { EfectoTemporal, Personaje } from './tipos';

/** El efecto que deja el botón: el próximo conjuro que valga lo gasta. */
export const SOBRECANAL_LISTO = 'Overchannel';
const USADO = 'Sobrecanalización';

/** Lo que le cuesta con un conjuro de ese nivel (nada la primera vez) y la marca que cuenta los usos; null si no vale. */
export function sobrecanalizar(p: Personaje, nivel: number, lanzamientoId: string): { coste: string; marca?: EfectoTemporal } | null {
  if (nivel < 1 || nivel > 5) return null;
  const usadas = (p.efectos ?? []).filter((y) => y.nombre.startsWith(USADO));
  // Ya pagada con este conjuro: los demás rayos van con ella
  if (usadas.some((y) => y.lanzamientoId === lanzamientoId)) return { coste: '' };
  return {
    coste: usadas.length ? `${(usadas.length + 1) * nivel}d12` : '',
    marca: { id: `ef-sobrecanaliza-${lanzamientoId}`, nombre: `${USADO} ${usadas.length + 1}`, lanzamientoId, modificadores: [], duracion: { tipo: 'descanso', descanso: 'largo' } },
  };
}

/** Lo que gasta al lanzar un conjuro de daño con el botón pulsado. */
export interface Sobrecanalizado { listo: string; marca?: EfectoTemporal; dano: number; tirada?: Tirada }

export function gastarSobrecanal(p: Personaje, nivel: number, lanzamientoId: string, generar: (caras: number) => number): Sobrecanalizado | null {
  const listo = p.efectos?.find((x) => x.nombre === SOBRECANAL_LISTO), x = listo && sobrecanalizar(p, nivel, lanzamientoId);
  if (!listo || !x) return null;
  const f = x.coste ? parsearFormula(x.coste) : null;
  const tirada = f ? crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: f.seleccion, modificador: 0, motivo: 'Overchannel · lo que te cuesta, necrótico', sinCritico: true }, generar) : undefined;
  return { listo: listo.id, ...(x.marca ? { marca: x.marca } : {}), dano: tirada ? total(tirada) : 0, ...(tirada ? { tirada } : {}) };
}

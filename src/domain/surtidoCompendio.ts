// Un puñado de objetos del compendio de una categoría, de todas las rarezas que haya, para llenar la biblioteca de golpe: lo
// que necesita una línea «siempre una poción» de un cofre (cofres.ts) cuando el Máster aún no tiene pociones.
import type { EntradaCompendio, EntradaObjeto } from './compendio';
import type { Edicion } from './ediciones';
import { porElegir } from './objetosMagicos';
import { datosDeCompendio } from './plantillasTienda';
import { RAREZAS } from './reglas';
import type { Categoria, DatosFicha, FichaObjeto } from './tipos';

export const SURTIDO_MAX = 40;

/** Hasta `max`, repartidos entre las rarezas por turnos; sin lo que ya está en la biblioteca ni lo que pide elegir algo antes. */
export function surtidoDeCompendio(compendio: readonly EntradaCompendio[], bib: readonly FichaObjeto[], categoria: Categoria, edicion: Edicion, max = SURTIDO_MAX, rng: () => number = Math.random): DatosFicha[] {
  const ya = new Set(bib.map((f) => f.nombre));
  const hay = compendio.filter((x): x is EntradaObjeto => (x.categoria === 'objeto' || x.categoria === 'magico')
    && x.version === edicion && x.objeto.categoria === categoria && !porElegir(x) && !ya.has(x.nombre));
  const pilas = RAREZAS.map((r) => hay.filter((x) => x.objeto.rareza === r).map((x) => ({ x, k: rng() })).sort((a, b) => a.k - b.k).map(({ x }) => x));
  const salen: EntradaObjeto[] = [];
  while (salen.length < max && pilas.some((p) => p.length)) for (const p of pilas) { const x = p.pop(); if (x && salen.length < max) salen.push(x); }
  return salen.map(datosDeCompendio);
}

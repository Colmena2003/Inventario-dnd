// El buscador rápido (Ctrl + K, ui/BuscadorRapido.tsx): ordenar lo encontrado. Puro; qué se puede buscar lo junta la
// interfaz, que es quien sabe lo que ve cada uno.

import { sinAcentos } from './texto';

export interface Buscable {
  id: string;
  texto: string;
  /** Otras palabras con las que se encuentra («sigilo» con «stealth»). */
  claves?: string;
}

/** Lo bien que casa una palabra: 0, el nombre empieza por ella; 1, empieza otra de sus palabras; 2, va por dentro; 3, en las claves. */
function nota(palabra: string, texto: string, claves: string): number | null {
  if (texto.startsWith(palabra)) return 0;
  const i = texto.indexOf(palabra);
  if (i > 0) return texto.split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(palabra)) ? 1 : 2;
  return claves.includes(palabra) ? 3 : null;
}

/** Lo que contiene todas las palabras buscadas, lo que mejor casa delante y, a igualdad, en el orden en el que venía. */
export function buscar<T extends Buscable>(lista: readonly T[], busqueda: string, max = 8): T[] {
  const palabras = sinAcentos(busqueda).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const res: { x: T; n: number }[] = [];
  for (const x of lista) {
    const texto = sinAcentos(x.texto), claves = x.claves ? sinAcentos(x.claves) : '';
    let n = 0;
    for (const p of palabras) {
      const y = nota(p, texto, claves);
      if (y === null) { n = -1; break; }
      n += y;
    }
    if (n >= 0) res.push({ x, n });
  }
  return res.sort((a, b) => a.n - b.n).slice(0, max).map((r) => r.x);
}

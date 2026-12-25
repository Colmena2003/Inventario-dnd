// Conjuros que se pagan también con dados de golpe de quien los lanza (Arcane Vigor, 2024). Cuántos se tiran lo dice la forma
// elegida (`gastaDados`, modosConjuro.ts); aquí se decide cuáles, del más grande al más pequeño, y la tirada que sale. Puro.

import { dadosGolpeDe, dadosQuedan, gastarDadoGolpe } from './descanso';
import type { DatosConjuro, Estado, HabilidadPj, Personaje } from './tipos';

export interface GastoVital { caras: number; n: number }

/** [2024] «Roll one or two of your unexpended Hit Point Dice […] increases by one for each spell slot level above 2». */
const tope = (c: DatosConjuro, nivelEspacio: number) => 2 + Math.max(0, nivelEspacio - c.nivel);

/** Los dados de golpe que gasta al lanzarlo con ese espacio; vacío si no gasta o no le quedan. */
export function gastoVital(p: Personaje, c: DatosConjuro | undefined, nivelEspacio: number): GastoVital[] {
  if (!c?.gastaDados) return [];
  let faltan = c.gastaDados === 'todos' ? tope(c, nivelEspacio) : c.gastaDados;
  const r: GastoVital[] = [];
  for (const g of dadosGolpeDe(p)) {
    const n = Math.min(faltan, g.total - g.usados);
    if (n > 0) { r.push({ caras: g.caras, n }); faltan -= n; }
  }
  return r;
}

export const motivoSinDados = (p: Personaje, c: DatosConjuro | undefined): string | null =>
  (c?.gastaDados && !dadosQuedan(p) ? 'No te quedan dados de golpe' : null);

/** El conjuro con su curación ya puesta: esos dados y el modificador de lanzamiento. */
export function conDadosVitales(p: Personaje, h: HabilidadPj, nivelEspacio: number): HabilidadPj {
  const g = gastoVital(p, h.conjuro, nivelEspacio);
  if (!g.length) return h;
  return { ...h, mecanica: 'tirada', tiradas: [{ tipo: 'curacion', formula: g.map((x) => `${x.n}d${x.caras}`).join('+'), modConjuros: true }] };
}

export const pagarDadosVitales = (e: Estado, personajeId: string, g: readonly GastoVital[]): Estado =>
  g.reduce((r, x) => gastarDadoGolpe(r, personajeId, x.caras, x.n), e);

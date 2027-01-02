// Lo que hace una acción legendaria que solo remite a otra cosa de su ficha: «uses Spellcasting to cast Fear» (2024), «makes one
// Claw or Tail attack», «uses Dreadful Glare», «makes a Wisdom (Perception) check» (2014). Se lee del texto, así que vale también
// para las criaturas guardadas. Con varias posibilidades se elige; lo que no se entiende se queda en un anuncio, como siempre.

import { datosAccionCriatura, accionResoluble } from './ataqueCriatura';
import { conjurosCriatura } from './lanzadorCriatura';
import { conjurosNombrados, gastoDe } from './fichaCriatura';
import type { Criatura, HabilidadCriatura, HabilidadPj } from './tipos';

export type HaceLegendaria =
  | { que: 'conjuro'; nombre: string; conjuro: HabilidadPj }
  | { que: 'accion'; nombre: string; con: HabilidadCriatura }
  | { que: 'percepcion'; nombre: string };

const limpio = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/\s*\([^)]*\)/g, '').trim();

/** Lo que puede hacer con esa legendaria; vacío si ya se resuelve sola o su texto no remite a nada de su ficha. */
export function queHaceLegendaria(c: Criatura, h: HabilidadCriatura): HaceLegendaria[] {
  const suyos = conjurosCriatura(c);
  // Divine Aid, Hellfire Spellcasting (magiaConAccion.ts): los conjuros que solo lanza con esa acción
  const magia = gastoDe(h) !== 'legendaria' && suyos.some((x) => x.conjuro?.soloAccion && x.id.startsWith(`${h.id}-cj`));
  // Rampage («moves up to half its Speed, and it makes one Bite attack») hace lo mismo con su acción adicional
  if (!magia && (gastoDe(h) !== 'legendaria' && !(gastoDe(h) === 'adicional' && /\bmoves? up to half its speed,? and (?:it )?makes? (?:one|a)\b/i.test(h.descripcion ?? ''))) || accionResoluble(datosAccionCriatura(c, h))) return [];
  const texto = h.descripcion ?? '';
  const conjuros = conjurosNombrados(texto).flatMap(({ nombre, nivel }) => {
    const x = suyos.find((y) => magia && y.id.startsWith(`${h.id}-cj`) && limpio(y.nombre) === limpio(nombre)) ?? suyos.find((y) => limpio(y.nombre) === limpio(nombre));
    if (!x?.conjuro) return [];
    return [{ que: 'conjuro' as const, nombre: x.nombre, conjuro: nivel && nivel > x.conjuro.nivel ? { ...x, conjuro: { ...x.conjuro, aNivel: nivel } } : x }];
  });
  if (conjuros.length) return conjuros;
  if (/\bmakes a Wisdom \(Perception\) check\b/i.test(texto)) return [{ que: 'percepcion', nombre: 'Percepción' }];
  // «Uses one random eye ray»: el que salga (o el que elija el Máster)
  if (/\buses (?:one random eye ray|(?:its )?eye rays?)\b/i.test(texto)) return c.habilidades.filter((x) => /^eye rays?: /i.test(x.nombre ?? '')).map((x) => ({ que: 'accion' as const, nombre: x.nombre!.replace(/^eye rays?: (?:\d+: )?/i, ''), con: x }));
  // «makes one Claw or Tail attack», «makes one attack with its rotting fist or uses its Dreadful Glare», «uses Dreadful Glare»
  const frase = texto.match(/\b(?:makes? (?:a|an|one) .*?(?:attack|strike)\b[^.]*|uses (?:its )?(?!Spellcasting)[A-Z][^.]*)/)?.[0];
  if (!frase) return [];
  const f = ` ${limpio(frase).replace(/[^a-z' -]/g, ' ')} `;
  return c.habilidades.filter((x) => x.id !== h.id && x.nombre && (x.tipo === 'accion') && !x.recarga && !x.usosMax
    && f.includes(` ${limpio(x.nombre)} `) && accionResoluble(datosAccionCriatura(c, x)))
    .map((x) => ({ que: 'accion' as const, nombre: x.nombre!, con: x }));
}

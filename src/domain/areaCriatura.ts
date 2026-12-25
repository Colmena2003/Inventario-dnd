// El área de la acción de una criatura (aliento, explosión, presencia aterradora), para apuntarla en el mapa como un
// conjuro de área (ui/mesa/AreaMesa.tsx) o, si sale de ella en todas direcciones, saber a quién pilla sin apuntar nada.
// El tamaño está en su ficha («cono de 60 pies»); dónde se centra, en su texto en inglés («centered on a point … within
// 90 feet», 2024; «on a point it can see within 60 feet», 2014).

import { areaDeTexto, type Area } from './alcances';
import { hostiles } from './movimiento';
import { fichaDeActor, fichasVivas } from './fichas';
import { piesEntre } from './apuntar';
import type { Estado, HabilidadCriatura } from './tipos';

export interface AreaAccion {
  area: Area;
  /** Sale de la criatura: el cono, la línea y lo que la rodea. */
  personal: boolean;
  /** A distancia: hasta dónde puede poner el centro. */
  alcancePies?: number;
  /** La rodea entera: no hay nada que apuntar, solo quién está cerca. */
  alrededor: boolean;
  /** «Of its choice»: ella decide a quién le afecta. */
  elige: boolean;
}

/** El área de esa acción, si alcanza a todos los que pille; null si va a objetivos sueltos o no dice cuánto mide. */
export function areaDeAccion(h: Pick<HabilidadCriatura, 'ataque' | 'descripcion'>): AreaAccion | null {
  const a = h.ataque;
  if (!a || a.objetivos !== 0) return null;
  const texto = (h.descripcion ?? '').replace(/‑|‐/g, '-');
  const cerca = a.area?.match(/^a (\d+) pies/) ?? (a.area ? null : texto.match(/each (?:[\w' -]+? )?within (\d+) feet/i));
  const linea = a.area?.match(/^línea de (\d+) pies \((\d+) de ancho\)/);
  // «in a line that is 30 feet long and 5 feet wide», «exhales a line of lightning that is 20 feet long…», «a 15-foot-radius cloud»
  const larga = texto.match(/\bline\b[^.]*?(\d+) feet long and (\d+) feet wide/i), nube = texto.match(/(\d+)-foot-radius cloud/i);
  const area: Area | null = cerca ? { forma: 'emanacion', pies: Number(cerca[1]) }
    : linea ? { forma: 'linea', pies: Number(linea[1]), ancho: Number(linea[2]) }
    : areaDeTexto(a.area) ?? areaDeTexto(texto)
      ?? (larga ? { forma: 'linea', pies: Number(larga[1]), ancho: Number(larga[2]) } : nube ? { forma: 'radio', pies: Number(nube[1]) } : null);
  if (!area) return null;
  const lejos = cerca ? null : texto.match(/\b(?:point|space|spot|ground)\b[^.]*?\bwithin (\d+) feet/i);
  const alrededor = !lejos && !['cono', 'linea', 'cubo', 'cuadrado'].includes(area.forma);
  return { area, personal: !lejos, ...(lejos ? { alcancePies: Number(lejos[1]) } : {}), alrededor, elige: /\bof (?:the|its|his|her|their)\b[^.]*?\bchoice\b/i.test(texto) };
}

/** Las fichas a esa distancia de la criatura en su escena; si elige ella, solo sus enemigos. */
export function alrededorDe(e: Estado, escenaId: string | undefined, actorId: string, a: AreaAccion): string[] {
  const yo = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined;
  if (!escenaId || !yo) return [];
  return [...new Set(fichasVivas(e, escenaId).filter((f) => f.actorId !== actorId && piesEntre(e, yo, f) <= a.area.pies && (!a.elige || hostiles(e, actorId, f.actorId))).map((f) => f.actorId))];
}

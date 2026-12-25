// El área de la acción de una criatura (aliento, explosión, presencia aterradora), para apuntarla en el mapa como un
// conjuro de área (ui/mesa/AreaMesa.tsx) o, si sale de ella en todas direcciones, saber a quién pilla sin apuntar nada.
// El tamaño está en su ficha («cono de 60 pies»); dónde se centra, en su texto en inglés («centered on a point … within
// 90 feet», 2024; «on a point it can see within 60 feet», 2014).

import { leerAccionTexto } from './accionTexto';
import { ataqueEscrito } from './ataqueEscrito';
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

/** A todos los que pille, no a uno. */
const DE_AREA = /\b(?:each|every|all other|any) (?:[\w' -]+? )?(?:creatures?|humanoids?|enem(?:y|ies))\b|\b(?:cada|cualquier) (?:criatura|enemigo|humanoide)|\btod[oa]s (?:l[oa]s )?(?:criaturas|enemigos|humanoides)|\blas criaturas (?:a|en|dentro)\b/i;
/** A uno: «una criatura a 60 pies». */
const DE_UNO = /\b(?:one|a|the|un|una|el|la) (?:single )?(?:creature|target|criatura|objetivo)\b/i;

/** El área de esa acción, si alcanza a todos los que pille; null si va a objetivos sueltos o no dice cuánto mide. */
export function areaDeAccion(h: Pick<HabilidadCriatura, 'ataque' | 'descripcion' | 'detalle'>): AreaAccion | null {
  const a = h.ataque;
  const texto = (a ? h.descripcion ?? '' : [h.detalle, h.descripcion].filter(Boolean).join('. ')).replace(/‑|‐/g, '-');
  // Sin ataque en su ficha (los alientos que no hacen daño de 2014), manda el texto: «Each creature in that area must succeed…»
  if (a ? a.objetivos !== 0 : ataqueEscrito(h).ataque !== undefined || !leerAccionTexto(texto).salvacion || !(DE_AREA.test(texto) || (areaDeTexto(texto) && !DE_UNO.test(texto)))) return null;
  const cerca = a?.area?.match(/^a (\d+) pies/) ?? (a?.area ? null : texto.match(/each (?:[\w' -]+? )?within (\d+) feet/i)
    ?? texto.match(/\b(?:criaturas?|enemigos?|humanoides?)\b[^.,]*? (?:a|en) (?:menos de |una distancia de |un radio de )?(\d+) pies/i));
  const linea = a?.area?.match(/^línea de (\d+) pies \((\d+) de ancho\)/);
  // «in a line that is 30 feet long and 5 feet wide», «exhales a line of lightning that is 20 feet long…», «a 15-foot-radius cloud»
  const larga = texto.match(/\bline\b[^.]*?(\d+) feet long and (\d+) feet wide/i), nube = texto.match(/(\d+)-foot-radius cloud/i);
  const area: Area | null = cerca ? { forma: 'emanacion', pies: Number(cerca[1]) }
    : linea ? { forma: 'linea', pies: Number(linea[1]), ancho: Number(linea[2]) }
    : areaDeTexto(a?.area) ?? areaDeTexto(texto)
      ?? (larga ? { forma: 'linea', pies: Number(larga[1]), ancho: Number(larga[2]) } : nube ? { forma: 'radio', pies: Number(nube[1]) } : null);
  if (!area) return null;
  const lejos = cerca ? null : texto.match(/\b(?:point|space|spot|ground)\b[^.]*?\bwithin (\d+) feet/i) ?? texto.match(/\bpunto\b[^.]*? a (?:menos de |una distancia de )?(\d+) pies/i);
  const alrededor = !lejos && !['cono', 'linea', 'cubo', 'cuadrado'].includes(area.forma);
  return { area, personal: !lejos, ...(lejos ? { alcancePies: Number(lejos[1]) } : {}), alrededor, elige: /\bof (?:the|its|his|her|their)\b[^.]*?\bchoice\b|\bque elija\b|\ba su elección\b/i.test(texto) };
}

/** Las fichas a esa distancia de la criatura en su escena; si elige ella, solo sus enemigos. */
export function alrededorDe(e: Estado, escenaId: string | undefined, actorId: string, a: AreaAccion): string[] {
  const yo = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined;
  if (!escenaId || !yo) return [];
  return [...new Set(fichasVivas(e, escenaId).filter((f) => f.actorId !== actorId && piesEntre(e, yo, f) <= a.area.pies && (!a.elige || hostiles(e, actorId, f.actorId))).map((f) => f.actorId))];
}

// Las herramientas, los instrumentos y los juegos que la clase y el trasfondo dejan ELEGIR («three musical instruments of your
// choice», «un juego a elegir»). Las fijas las lee competenciasEquipo.ts. No bloquean la creación, como los idiomas: lo que no
// se elija aquí se añade luego al editar el personaje. Puro.

import type { EntradaClase, EntradaTrasfondo } from './compendio';
import { leerCompetencias, nombreHerramienta } from './competenciasEquipo';
import { DE_ARTESANO, INSTRUMENTOS, JUEGOS_DE_MESA } from './herramientasManual';

export interface HerramientasAElegir {
  cuantas: number;
  /** Entre cuáles, por su nombre en español (las de `HERRAMIENTAS_CONOCIDAS`). */
  de: string[];
}

const ELIGE = /elegir|choice|choose|^gaming set$/i;
const NUMERO: [RegExp, number][] = [[/\bthree\b/i, 3], [/\btwo\b/i, 2]];
/** [ERLW] Agente de una casa: dos herramientas, las de su casa. La lista del compendio junta las de las trece. */
const DE_SU_CASA = 'trasfondo:house-agent-erlw';

/** «one type of Artisan's Tools or Musical Instrument» → las de esos grupos; un nombre suelto, él mismo. */
function grupo(texto: string): string[] {
  const r = [
    ...(/artisan|artesano/i.test(texto) ? DE_ARTESANO : []),
    ...(/instrument/i.test(texto) ? INSTRUMENTOS : []),
    ...(/gaming|juego/i.test(texto) ? JUEGOS_DE_MESA : []),
  ];
  return r.length ? r : [nombreHerramienta(texto)];
}

const UNO_DE = /^uno de:\s*/i;

function leer(lista: readonly string[], cuantas?: number): HerramientasAElegir | null {
  const r: HerramientasAElegir = { cuantas: 0, de: [] };
  for (const h of lista) {
    if (!UNO_DE.test(h) && !ELIGE.test(h)) continue;
    r.cuantas += NUMERO.find(([re]) => re.test(h))?.[1] ?? 1;
    r.de.push(...(UNO_DE.test(h) ? h.replace(UNO_DE, '').split(', ').flatMap(grupo) : grupo(h)));
  }
  return r.cuantas ? { cuantas: cuantas ?? r.cuantas, de: [...new Set(r.de)] } : null;
}

/** Las que deja elegir una clase. Como multiclase, solo el bardo: un instrumento. */
export function herramientasDeClase(c: Pick<EntradaClase, 'competencias' | 'ingles' | 'casera'>, multiclase = false): HerramientasAElegir | null {
  if (multiclase) return !c.casera && c.ingles === 'Bard' ? { cuantas: 1, de: INSTRUMENTOS } : null;
  return leer(c.competencias?.herramientas ?? []);
}

/** Las que deja elegir un trasfondo. */
export function herramientasDeTrasfondo(t: Pick<EntradaTrasfondo, 'id' | 'herramientas' | 'descripcion'>): HerramientasAElegir | null {
  const l = t.herramientas ?? [];
  if (t.id === DE_SU_CASA) return { cuantas: 2, de: [...new Set(l.flatMap(grupo))] };
  return leer(l, /Tool Proficienc[^\n]*Choose two from/i.test(t.descripcion) ? 2 : undefined);
}

/** Las que da sin elegir. */
export const herramientasFijas = (t: Pick<EntradaTrasfondo, 'id' | 'herramientas'>): string[] =>
  (t.id === DE_SU_CASA ? [] : (t.herramientas ?? []).filter((h) => !ELIGE.test(h)).flatMap((h) => leerCompetencias(h).herramientas));

/** Lo elegido que vale: solo de su lista, sin repetir y sin pasarse. */
export const herramientasElegidas = (x: HerramientasAElegir | null, elegidas: readonly string[] | undefined): string[] =>
  (x ? [...new Set(elegidas ?? [])].filter((h) => x.de.includes(h)).slice(0, x.cuantas) : []);

const EN_TEXTO: Record<string, string> = { anyartisanstool: 'unas herramientas de artesano', 'musical instrument': 'un instrumento', 'gaming set': 'un juego' };
/** Cómo se lee en el compendio: «uno de: anyArtisansTool, musical instrument» → «unas herramientas de artesano o un instrumento, a elegir». */
export const textoHerramienta = (h: string): string =>
  (UNO_DE.test(h) ? `${h.replace(UNO_DE, '').split(', ').map((x) => EN_TEXTO[x.toLowerCase()] ?? x).join(' o ')}, a elegir` : h);

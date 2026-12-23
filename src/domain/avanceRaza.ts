// Lo que la raza (o la especie), las dotes y las opciones que ya tiene un personaje le dan al llegar a un nivel: los conjuros
// que se desbloquean, los rasgos que llegan (Draconic Flight, al 5), los que mejoran, los dados que suben y, si nunca lo dijo,
// con qué característica los lanza. Es lo que enseña el paso «Tu raza» de la subida de nivel; ponerlo en la ficha es de
// `conjurosAlDia` (conjurosOtorgados.ts) y `separarUsosRaza` (usosRaza.ts). Puro.

import type { EntradaConjuro } from './compendio';
import { conjuroPorNombre } from './conjurosSubclase';
import { eleccionPrevia, faltaCarConjuros, listaDe, rasgoQueDa, textoUso } from './conjurosOtorgados';
import { conEleccionDeOrigen, eleccionDeOrigen, soloLoDeSuNivel } from './elegirRaza';
import type { Catalogo, DecisionesNivel } from './progresion';
import { bonoCompetencia } from './reglas';
import type { Caracteristica, Personaje } from './tipos';
import { formulaRazaAlNivel, rasgosPorNivel, separarUsosRaza, sinRazaSeparada, type RasgoPorNivel } from './usosRaza';

export interface AvanceOrigen {
  id: string;
  nombre: string;
  deRaza: boolean;
  conjuros: { x: EntradaConjuro; uso: string }[];
  rasgos: RasgoPorNivel[];
  /** «Breath Weapon», de 1d10 a 2d10. */
  dados: { nombre: string; antes: string; ahora: string }[];
  /** Falta elegir con qué característica los lanza: entre cuáles y con la que irían si no se dice. */
  car?: { de: Caracteristica[]; ahora: Caracteristica };
  /** Elige algo más de su raza a ese nivel (la segunda mejora del Simic Hybrid): él, ya con ese nivel y sin elegirlo. */
  elige?: Personaje;
}

/** Lo que dan a ese nivel de personaje la raza, las dotes y las opciones que ya tenía. Las que no dan nada no salen. */
export function avancesDeOrigen(cat: Catalogo, p: Personaje, nivel: number): AvanceOrigen[] {
  const habs = p.habilidades ?? [];
  return [...cat.razas, ...cat.dotes, ...cat.opciones].flatMap((x): AvanceOrigen[] => {
    const rasgo = rasgoQueDa(habs, x);
    if (!rasgo) return [];
    const deRaza = x.categoria === 'raza';
    const l = listaDe(x, eleccionPrevia(x, habs, cat.conjuros));
    const conjuros = (l?.conjuros ?? []).filter((c) => c.nombre && c.desde === nivel).flatMap((c) => {
      const s = conjuroPorNombre(cat.conjuros, c.nombre!);
      return s ? [{ x: s, uso: textoUso(c) }] : [];
    });
    const dados = deRaza ? sinRazaSeparada(separarUsosRaza(p).habilidades ?? []).filter((h) => h.tipo === 'raza').flatMap((h) => {
      const a = formulaRazaAlNivel(h.descripcion, nivel - 1, bonoCompetencia(nivel - 1)) ?? h.tiradas?.[0]?.formula, b = formulaRazaAlNivel(h.descripcion, nivel, bonoCompetencia(nivel));
      return a && b && a !== b ? [{ nombre: h.nombre, antes: a, ahora: b }] : [];
    }) : [];
    const car = faltaCarConjuros(p, x, nivel, cat.conjuros) ?? undefined;
    const elige = deRaza ? eligeDeRaza(p, nivel) : undefined;
    // El rasgo que se está eligiendo ya sale con sus cartas: su texto en inglés no se repite debajo
    const enCartas = elige && eleccionDeOrigen(elige)?.h.nombre;
    const rasgos = deRaza ? rasgosPorNivel(rasgo.descripcion).filter((r) => r.desde === nivel && r.nombre !== enCartas) : [];
    return conjuros.length || rasgos.length || dados.length || car || elige ? [{ id: x.id, nombre: x.nombre, deRaza, conjuros, rasgos, dados, ...(car ? { car } : {}), ...(elige ? { elige } : {}) }] : [];
  });
}

/** Él a ese nivel, si entonces su raza le deja elegir más que ahora. */
function eligeDeRaza(p: Personaje, nivel: number): Personaje | undefined {
  const antes = soloLoDeSuNivel(p), ahora = { ...antes, clases: [{ clase: '', nivel }] };
  const x = eleccionDeOrigen(ahora)?.x;
  return x && x.elegidas.length < x.cuantas && x.cuantas > (eleccionDeOrigen(antes)?.x.cuantas ?? 0) ? ahora : undefined;
}

/** Lo que queda por elegir de ellos. */
export const faltaOrigen = (l: AvanceOrigen[], d: Pick<DecisionesNivel, 'carOrigen' | 'deRaza'>): string[] => [
  ...l.flatMap((x) => { const y = x.elige && eleccionDeOrigen(conEleccionDeOrigen(x.elige, d.deRaza))?.x; return y && y.elegidas.length < y.cuantas ? [`${x.nombre}: elige ${y.titulo.charAt(0).toLowerCase()}${y.titulo.slice(1)}`] : []; }),
  ...l.filter((x) => x.car && !x.car.de.includes(d.carOrigen?.[x.id] as Caracteristica)).map((x) => `${x.nombre}: elige la característica para lanzar sus conjuros`),
];

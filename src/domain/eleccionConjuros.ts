// Las elecciones que deciden qué conjuros da una subclase: la afinidad del Alma divina, el genio del brujo, la tierra del
// Círculo de la Tierra, la fase de la Hechicería lunar y el dominio del vestigio. Se eligen en la etapa Conjuros del
// creador (la regla lleva `enConjuros` en decisiones.ts), al subir de nivel y desde «Elegir conjuros» de la ficha; lo
// elegido se guarda como un rasgo más. Aquí se dice de qué parte de la tabla del rasgo sale lo de cada opción, y qué ha
// elegido un personaje. Los conjuros los pone en la ficha conjurosSubclase.ts. Puro.

import type { SubclaseCompendio } from './compendio';
import { origenDeRegla, reglasDe, type ReglaTexto } from './decisiones';
import type { DecisionesNivel } from './progresion';
import { slug } from './subclases';
import type { Personaje } from './tipos';

/**
 * De dónde sale lo de cada opción: la `fila` de la tabla que empieza por ella (Good | cure wounds), la `columna` con su
 * nombre (Dao Spells), la tabla con su `titulo` (Arctic) o la `fase` (todas las columnas se aprenden, y de la elegida se
 * lanza gratis un conjuro de nivel 1). El dominio del vestigio va aparte: su tabla está en la clase del clérigo.
 */
const DE_DONDE: Record<string, 'fila' | 'columna' | 'titulo' | 'fase'> = {
  'subclase:sorcerer-divine-soul-xge': 'fila',
  'subclase:warlock-genie-tce': 'columna',
  'subclase:druid-land': 'titulo',
  'subclase:druid-land-2024': 'titulo',
  'subclase:sorcerer-lunar-dsotdq': 'fase',
};
export const deDonde = (sub: Pick<SubclaseCompendio, 'id'>) => DE_DONDE[sub.id];

/** La subclase con lo elegido apuntado, para que las listas de conjurosSubclase.ts den solo lo suyo. */
export type SubclaseElegida = SubclaseCompendio & { opcionConjuros?: string };

/** La regla de la subclase que decide sus conjuros, si tiene una. */
export const reglaDeConjuros = (sub: SubclaseCompendio | null | undefined): ReglaTexto | undefined => reglasDe(sub).find((r) => r.enConjuros);

/** El rasgo de la ficha con lo elegido. */
export const rasgoElegido = (p: Pick<Personaje, 'habilidades'>, sub: SubclaseCompendio, regla: ReglaTexto) =>
  (p.habilidades ?? []).find((h) => h.compendioId?.startsWith(`${origenDeRegla(sub, regla)}:`));

/** La opción que tiene elegida un personaje, o undefined. */
export function opcionElegida(p: Pick<Personaje, 'habilidades'>, sub: SubclaseCompendio): string | undefined {
  const regla = reglaDeConjuros(sub);
  const h = regla && rasgoElegido(p, sub, regla);
  return h && regla.opciones.find((o) => h.compendioId === `${origenDeRegla(sub, regla)}:${slug(o)}`);
}

/** La subclase con la opción elegida: la que se está decidiendo ahora (`decisiones`) o la que ya tiene la ficha. */
export function subConEleccion(sub: SubclaseCompendio, p?: Pick<Personaje, 'habilidades'>, decisiones: DecisionesNivel[] = []): SubclaseElegida {
  const regla = reglaDeConjuros(sub);
  if (!regla) return sub;
  const nueva = decisiones.flatMap((d) => d.elecciones?.[regla.titulo] ?? [])[0]?.nombre;
  const opcionConjuros = nueva && regla.opciones.includes(nueva) ? nueva : p && opcionElegida(p, sub);
  return opcionConjuros ? { ...sub, opcionConjuros } : sub;
}

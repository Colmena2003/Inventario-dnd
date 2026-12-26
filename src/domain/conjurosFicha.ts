// Elegir conjuros desde la ficha, con el mismo selector que el creador: el plan de cada clase lanzadora se calcula con
// el personaje tal y como está AHORA (sus clases y niveles, multiclase incluida, y la subclase de cada una), así que
// sirve igual para quien se creó sin elegirlos, para quien acaba de subir de nivel y para quien cambia sus preparados
// tras un descanso largo. Lo que ya tiene en la ficha cuenta como elegido de la clase en cuya lista está (los que dan la
// raza, una dote o la subclase llevan `origen` o son «siempre preparados» y no ocupan cupo). Puro.

import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { PasoDeNivel, RecorridoClase } from './creador';
import { carDeClase, carsDeClases, claseDeConjuro, lanzaConInt, lanzaConSab } from './carDeClase';
import { vaAparte } from './conjuros';
import type { Catalogo } from './progresion';
import { gananciaDeNivel, nivelMaxConjuro } from './progresion';
import { conjurosElegibles, planDeConjuros, type PlanConjuros } from './seleccionConjuros';
import { claseDelCompendio } from './subclases';
import type { HabilidadPj, Personaje } from './tipos';
import { norm as normal } from './texto';

const esDeConjuro = (h: HabilidadPj) => !!h.conjuro || h.tipo === 'conjuro';

/** La ficha del compendio de un conjuro de la ficha: por su id y, si se escribió a mano o es de otra edición, por su nombre. */
export function entradaDeConjuro(cat: Pick<Catalogo, 'conjuros'>, h: Pick<HabilidadPj, 'compendioId' | 'nombre'>): EntradaConjuro | undefined {
  return cat.conjuros.find((x) => x.id === h.compendioId) ?? cat.conjuros.find((x) => normal(x.nombre) === normal(h.nombre));
}

/** Los ids del compendio de los conjuros que ya están en la ficha, vengan de donde vengan, menos los que solo se lanzan sin espacios (`vaAparte`). */
export function conjurosEnFicha(cat: Pick<Catalogo, 'conjuros'>, p: Pick<Personaje, 'habilidades'>): Set<string> {
  return new Set((p.habilidades ?? []).filter((h) => esDeConjuro(h) && !vaAparte(h)).map((h) => entradaDeConjuro(cat, h)?.id).filter((id): id is string => !!id));
}

/** El recorrido de una clase del personaje hasta su nivel actual, con lo que da cada nivel (solo cuenta lo de conjuros y la subclase). */
function recorridoDeFicha(cat: Catalogo, p: Personaje, indice: number): RecorridoClase | null {
  const c = p.clases[indice];
  const clase = claseDelCompendio(cat.clases, c, cat.edicion);
  if (!clase || c.nivel < 1) return null;
  const tope = nivelMaxConjuro(clase, c.nivel);
  const pasos = Array.from({ length: Math.min(20, c.nivel) }, (_, i): PasoDeNivel => ({
    nivel: i + 1, g: gananciaDeNivel(clase, i + 1, p, undefined, tope), falta: [], faltaConjuros: [], antes: p,
  }));
  return { indice, clase, nivel: c.nivel, pasos };
}

/**
 * Un plan por cada clase del personaje que lanza conjuros, con lo que ya tiene en la ficha como elegido. Cada conjuro
 * cuenta para la primera clase en cuya lista (o lista ampliada) está, salvo que `clasePara` diga otra (el índice en
 * `p.clases`: lo que se marca desde la pestaña de una clase cuenta para esa); los de raza, dote y subclase no cuentan.
 * El `indice` de cada plan es el de su clase en `p.clases`.
 */
export function planesDeFicha(cat: Catalogo, p: Personaje, clasePara: ReadonlyMap<string, number> = new Map()): PlanConjuros[] {
  const propios = (p.habilidades ?? []).filter((h) => esDeConjuro(h) && !h.origen).map((h) => entradaDeConjuro(cat, h)).filter((x): x is EntradaConjuro => !!x);
  const usados = new Set<string>();
  const planes: PlanConjuros[] = [];
  p.clases.forEach((_, i) => {
    const rec = recorridoDeFicha(cat, p, i);
    if (!rec?.clase) return;
    // Primero sin nada elegido, para saber su lista y lo que da siempre la subclase
    const vacio = planDeConjuros(cat, rec, () => ({}));
    if (!vacio) return;
    const lista = new Set(conjurosElegibles(cat, vacio).map((x) => x.id));
    const siempre = new Set(vacio.siempre.map((x) => x.id));
    const suyos = propios.filter((x) => !usados.has(x.id) && !siempre.has(x.id) && lista.has(x.id) && (clasePara.get(x.id) ?? i) === i).map((x) => x.id);
    suyos.forEach((id) => usados.add(id));
    planes.push(planDeConjuros(cat, rec, () => ({ conjuros: suyos }))!);
  });
  return planes;
}

/** Si los conjuros de esa clase salen ya preparados al añadirlos (los que preparan de su lista); el libro y los conocidos, no hace falta. */
export const salenPreparados = (plan: Pick<PlanConjuros, 'modo'>) => plan.modo === 'preparados' || plan.modo === 'lista';

/** Los rasgos de ficha de unos conjuros del compendio, sin repetir los que ya tiene. */
export function rasgosDeConjurosNuevos(cat: Pick<Catalogo, 'conjuros'>, p: Personaje, ids: string[], preparados: (x: EntradaConjuro) => boolean, nuevoId: () => string): HabilidadPj[] {
  const ya = conjurosEnFicha(cat, p);
  return [...new Set(ids)].filter((id) => !ya.has(id)).map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x)
    .map((x) => ({ ...rasgoDeEntrada(x, nuevoId()), ...(preparados(x) && x.conjuro.nivel > 0 ? { preparado: true } : {}) }));
}

/** Con varias clases que lanzan con distinta característica, la de la clase en cuya lista se eligió; si no, como estaba. */
export function conCarDe(p: Personaje, h: HabilidadPj, indice: number | undefined): HabilidadPj {
  const c = indice === undefined ? undefined : p.clases[indice], car = c && carsDeClases(p).length > 1 ? carDeClase(p, c) : undefined;
  return car && h.conjuro && !h.conjuro.caracteristica ? { ...h, conjuro: { ...h.conjuro, caracteristica: car } } : h;
}

/**
 * Los conjuros de un personaje con varias clases de los que no se sabe de cuál son (se apuntaron a mano o antes de guardar los niveles):
 * si solo están en la lista de una, son de esa. Los que podrían ser de dos se quedan con la característica de la ficha. Puro.
 */
export function conCarDeLista(cat: Pick<Catalogo, 'clases' | 'conjuros' | 'edicion'>, p: Personaje): Personaje {
  if (carsDeClases(p).length < 2) return p;
  const listas = p.clases.flatMap((c, i) => {
    if (!carDeClase(p, c)) return [];
    // El Caballero arcano y el Embaucador arcano lanzan de la lista del mago
    const nombre = lanzaConInt(c) ? 'Mago' : lanzaConSab(c) ? 'Hechicero' : claseDelCompendio(cat.clases, c, cat.edicion)?.nombre;
    return nombre ? [{ i, nombre }] : [];
  });
  let cambia = false;
  const habilidades = p.habilidades?.map((h) => {
    if (!h.conjuro || h.origen || h.fuente || h.conjuro.caracteristica || claseDeConjuro(p, h)) return h;
    const x = entradaDeConjuro(cat, h), suyas = listas.filter((l) => x?.clases.includes(l.nombre));
    if (suyas.length !== 1) return h;
    cambia = true;
    return conCarDe(p, h, suyas[0].i);
  });
  return cambia ? { ...p, habilidades } : p;
}

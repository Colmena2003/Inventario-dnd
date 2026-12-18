// Qué formas puede tomar un druida con Forma salvaje (formaSalvaje.ts) según su nivel, su edición y su círculo, con
// las bestias del compendio de criaturas (compendioCriaturas.ts, `valeComoForma`), y sus formas conocidas de 2024.
// Va aparte de formaSalvaje.ts porque el compendio lee velocidades de actor.ts, que lee la hoja, que lee la forma.

import { valeComoForma, type EntradaCriatura, type OpcionesForma } from './compendioCriaturas';
import { edicionPj, type Edicion } from './ediciones';
import { esLuna, esRasgoForma, fichaDeForma, formasConocidasMax, nivelDruida, usosForma } from './formaSalvaje';
import type { Estado, FormaSalvaje, HabilidadPj, Personaje } from './tipos';

/** Lo que el compendio necesita saber del druida para filtrar sus formas. */
export const opcionesFormaDe = (p: Pick<Personaje, 'clases'>, edicion: Edicion): OpcionesForma => ({ edicion, nivel: nivelDruida(p), luna: esLuna(p) });

/** [2014] Círculo de la Luna, nivel 10 (Elemental Wild Shape): los cuatro elementales, gastando dos usos. */
const ELEMENTAL = /^(air|earth|fire|water) elemental\|/;
export const esFormaElemental = (clave: string) => ELEMENTAL.test(clave);

/** Cuántos usos gasta: dos para un elemental (2014, Luna 10); uno lo demás. */
export const usosQueGasta = (clave: string) => (esFormaElemental(clave) ? 2 : 1);

/** El rasgo de Forma salvaje de la ficha, si lo tiene. */
export const rasgoForma = (p: Pick<Personaje, 'habilidades'>): HabilidadPj | undefined => (p.habilidades ?? []).find((h) => !h.conjuro && esRasgoForma(h.nombre));

/** Los usos que le quedan (lo apuntado en la ficha o, sin contador, los de su nivel). */
export function usosQuedan(p: Personaje, h: HabilidadPj, ed: Edicion): number {
  return h.usos ?? h.usosMax ?? usosForma(nivelDruida(p), ed);
}

/** Si esa entrada del compendio vale como forma suya (sin mirar sus formas conocidas). */
export const valeParaDruida = (en: Pick<EntradaCriatura, 'ficha' | 'etiquetas' | 'edicion'>, p: Pick<Personaje, 'clases'>, ed: Edicion) =>
  valeComoForma(en, opcionesFormaDe(p, ed));

/**
 * Las formas que puede tomar ahora: en 2014, todas las bestias de su límite; en 2024, solo sus formas conocidas (que
 * sigan valiendo a su nivel).
 */
export function formasDisponibles(lista: readonly EntradaCriatura[], p: Personaje, ed: Edicion): EntradaCriatura[] {
  const validas = lista.filter((en) => valeParaDruida(en, p, ed));
  if (ed === '2014') return validas;
  const conocidas = new Set(p.formasConocidas ?? []);
  return validas.filter((en) => conocidas.has(en.clave));
}

/** La forma que se guarda al transformarse con esa entrada del compendio. */
export const formaDeEntrada = (en: EntradaCriatura, ed: Edicion, habilidadId?: string): Omit<FormaSalvaje, 'pvPropio' | 'pvMax'> =>
  ({ clave: en.clave, ficha: fichaDeForma(en.ficha), edicion: ed, ...(habilidadId ? { habilidadId } : {}) });

/**
 * Por qué no se puede transformar en esa forma (o null). Mira lo que se puede mirar sin el compendio (la forma viaja con
 * la acción): que tenga el rasgo y usos, que no esté a 0 PV, que sea una bestia de su límite y, en 2024, que sea una
 * de sus formas conocidas.
 */
export function motivoNoForma(e: Estado, p: Personaje, habilidadId: string, forma: Omit<FormaSalvaje, 'pvPropio' | 'pvMax'>): string | null {
  const h = (p.habilidades ?? []).find((x) => x.id === habilidadId);
  if (!h || !esRasgoForma(h.nombre)) return 'Ese personaje no tiene Forma salvaje';
  const ed = edicionPj(e, p);
  if (forma.edicion !== ed) return `La forma es de las reglas de ${forma.edicion} y el personaje juega con las de ${ed}`;
  if (nivelDruida(p) < 2) return 'Forma salvaje pide nivel 2 de druida';
  if (p.pvActual <= 0) return 'A 0 PV no se puede transformar';
  if (usosQuedan(p, h, ed) < usosQueGasta(forma.clave)) return 'No quedan usos de Forma salvaje';
  const etiquetas = esFormaElemental(forma.clave) ? ['forma elemental'] : [];
  if (!valeParaDruida({ ficha: { ...forma.ficha, botin: [] }, etiquetas, edicion: forma.ficha.edicion ?? ed }, p, ed)) return `${forma.ficha.nombre} no es una forma que pueda tomar a su nivel`;
  if (ed === '2024' && !(p.formasConocidas ?? []).includes(forma.clave)) return `${forma.ficha.nombre} no está entre sus formas conocidas`;
  return null;
}

/**
 * [2024] Por qué no puede dejar así sus formas conocidas (o null). Puede llenar los huecos libres cuando quiera; cambiar
 * una que ya tenía por otra, solo una vez después de cada descanso largo (`formaCambiable`). Todas tienen que valer a
 * su nivel (`validas`: las claves del compendio que lo cumplen).
 */
export function motivoConocidas(p: Personaje, nuevas: string[], validas: ReadonlySet<string> | null): string | null {
  const max = formasConocidasMax(nivelDruida(p));
  if (new Set(nuevas).size !== nuevas.length) return 'Hay una forma repetida';
  if (nuevas.length > max) return `Puede conocer ${max} formas`;
  if (validas && nuevas.some((c) => !validas.has(c))) return 'Una de las formas no vale a su nivel';
  const antes = p.formasConocidas ?? [];
  const quitadas = antes.filter((c) => !nuevas.includes(c));
  // Quitar sin poner otra en su lugar es dejar el hueco libre: eso no cuenta como cambio
  const cambios = Math.min(quitadas.length, nuevas.filter((c) => !antes.includes(c)).length);
  if (cambios > 1) return 'Tras un descanso largo solo se puede cambiar una forma';
  if (cambios === 1 && !p.formaCambiable) return 'Para cambiar una forma conocida hay que terminar un descanso largo';
  return null;
}

/** Guarda sus formas conocidas; si ha cambiado una por otra, gasta el cambio del descanso largo. */
export function cambiarConocidas(e: Estado, pjId: string, nuevas: string[]): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p) => {
      if (p.id !== pjId) return p;
      const antes = p.formasConocidas ?? [];
      const cambia = antes.some((c) => !nuevas.includes(c)) && nuevas.some((c) => !antes.includes(c));
      const { formaCambiable: _x, ...sin } = p;
      void _x;
      const r = { ...(cambia ? sin : p), formasConocidas: [...nuevas] };
      return nuevas.length ? r : (({ formasConocidas: _y, ...z }) => (void _y, z))(r);
    }),
  };
}

/** [2024] Al terminar un descanso largo, cada druida con formas conocidas puede cambiar una. */
export function permitirCambioForma(e: Estado, ids: string[]): Estado {
  if (!ids.some((id) => e.personajes.some((p) => p.id === id && nivelDruida(p) >= 2))) return e;
  return {
    ...e,
    personajes: e.personajes.map((p) => (ids.includes(p.id) && nivelDruida(p) >= 2 && edicionPj(e, p) === '2024' && !p.formaCambiable ? { ...p, formaCambiable: true } : p)),
  };
}

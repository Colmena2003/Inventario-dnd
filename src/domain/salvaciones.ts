// Salvaciones de cualquier actor (personaje o criatura en combate) contra una CD, y las de varios objetivos a la vez
// (docs/vtt/ANALISIS.md, A2.8): un conjuro de área, cada objetivo tira la suya y quien la supera recibe la mitad (o
// nada). La tirada sale aquí, con el azar del navegador; lo que viaja en la acción es su resultado (acciones puras).

import { actorDe, instancia, modsCriatura, plantillaDe, rasgosDe } from './actor';
import { auraDeMando } from './apuntar';
import { salvaHerida } from './rasgosCriatura';
import { tiradaDeValor } from './ataques';
import { ABREV_CAR } from './catalogo';
import { efectosCondiciones } from './condiciones';
import { azar, crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, type Tirada } from './dados';
import { esquiva } from './economia';
import { edicionDe } from './ediciones';
import { aplicar, sumar, valor, type Valor } from './efectos';
import { hoja } from './hoja';
import { primerNombre } from './reglas';
import { criaturaAlSol } from './sol';
import type { Caracteristica, Estado } from './tipos';

/** Lo que dice una salvación de un conjuro o rasgo al superarla: la mitad del daño, nada, o todo (solo evita lo demás: los castigos de 2024). */
export type AlSuperar = 'mitad' | 'nada' | 'todo';

/**
 * «mitad de daño», «half as much damage» → mitad; cualquier otra cosa (o nada dicho) → nada, como en los conjuros sin
 * mitad (Llama sagrada: «no effect»). La misma regla que usa lanzamiento.ts con los aliados atrapados.
 */
export function alSuperarDe(exito?: string): AlSuperar {
  if (/recibe el daño igual/i.test(exito ?? '')) return 'todo';
  return /mitad|half/i.test(exito ?? '') ? 'mitad' : 'nada';
}

/** La salvación de alguien antes de tirarla: su bono con todo lo que le toca, su ventaja y si la falla sola. */
export function prepararSalvacion(e: Estado, actorId: string, car: Caracteristica, motivo: string, desventaja?: string, ventaja?: string) {
  const a = actorDe(e, actorId);
  if (!a) return null;
  const p = e.personajes.find((x) => x.id === actorId);
  let v: Valor;
  // [5e] Paralizado, Aturdido, Inconsciente, Petrificado: «automatically fails Strength and Dexterity saving throws»
  let fallaSola: string[];
  if (p) {
    const h = hoja(e, p);
    v = h.salvaciones[car];
    if (desventaja) v = { ...v, desv: [...(v.desv ?? []), desventaja] };
    if (ventaja) v = { ...v, vent: [...(v.vent ?? []), ventaja] };
    fallaSola = h.condiciones.fallaFueDes;
  } else {
    const i = instancia(e, actorId)!;
    const cond = efectosCondiciones(i, edicionDe(e), a.inmuneCondiciones);
    const sol = criaturaAlSol(e, actorId, 'salvacion');
    const desv = [...cond.desvSalv, ...(car === 'des' ? cond.desvSalvDes : []), ...(sol ? [sol] : [])];
    // Sus pasivas automáticas y sus efectos: ventaja en una salvación, +1d4 de Bendecir, −2…
    v = aplicar(valor(a.salvaciones[car] ?? 0, ABREV_CAR[car]), modsCriatura(plantillaDe(e, i), i), ['salv:todas', `salv:${car}`]);
    // [2024] «the roll is reduced by 2 times your Exhaustion level» (la edición de la campaña, como sus condiciones)
    if (car === 'des' && esquiva(e, actorId)) v = { ...v, vent: [...(v.vent ?? []), 'Esquivar'] };
    const propia = salvaHerida(rasgosDe(e, actorId), a) ?? auraDeMando(e, actorId);
    if (propia) v = { ...v, vent: [...(v.vent ?? []), propia] };
    if (ventaja) v = { ...v, vent: [...(v.vent ?? []), ventaja] };
    if (cond.penD20) v = sumar(v, `Agotamiento ${cond.agotamiento}`, -cond.penD20);
    const todas = [...desv, ...(desventaja ? [desventaja] : [])];
    if (todas.length) v = { ...v, desv: [...(v.desv ?? []), ...todas] };
    fallaSola = cond.fallaFueDes;
  }
  return { ...tiradaDeValor(v, motivo, { salvacion: true }), valor: v, falla: (car === 'fue' || car === 'des') && fallaSola.length > 0, fallaSola };
}

/**
 * La salvación de un actor contra una CD: la de su hoja si es un personaje; si es una criatura, la de su plantilla con la
 * desventaja de sus condiciones. null si el actor ya no está.
 */
export function tirarSalvacion(e: Estado, actorId: string, car: Caracteristica, cd: number, motivo: string,
  generar: (caras: number) => number = azar, desventaja?: string, ventaja?: string): { tirada: Tirada; total: number; supera: boolean } | null {
  const a = actorDe(e, actorId);
  const prep = prepararSalvacion(e, actorId, car, motivo, desventaja, ventaja);
  if (!a || !prep) return null;
  const { falla, fallaSola } = prep;
  const p = e.personajes.find((x) => x.id === actorId);
  const i = p ? undefined : instancia(e, actorId);
  const tirada = crearTirada({
    quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : a.nombre, estilo: p ? estiloDe(p) : ESTILO_DM,
    seleccion: prep.seleccion, modificador: prep.modificador,
    // El nombre de la criatura ya va en la tirada (`nombre`): en el motivo saldría repetido («Ogro · Salvación… · Ogro»)
    motivo: `${prep.motivo}${falla ? ` · falla sola (${fallaSola.join(', ')})` : ''}`,
    ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(i?.oculta ? { privada: true } : {}),
  }, generar);
  const t = total(tirada);
  return { tirada, total: t, supera: !falla && t >= cd };
}

/** El resultado de la salvación de un objetivo, tal como queda apuntado en la aplicación del registro. */
export interface SalvacionObjetivo { car: Caracteristica; cd: number; total: number; supera: boolean }

/** Las salvaciones de varios objetivos a la vez contra la misma CD. */
export function tirarSalvaciones(e: Estado, ids: string[], car: Caracteristica, cd: number, motivo: string,
  generar: (caras: number) => number = azar): Record<string, SalvacionObjetivo> {
  const r: Record<string, SalvacionObjetivo> = {};
  for (const id of ids) {
    const s = tirarSalvacion(e, id, car, cd, `Salvación de ${ABREV_CAR[car]} · ${motivo} (CD ${cd})`, generar);
    if (s) r[id] = { car, cd, total: s.total, supera: s.supera };
  }
  return r;
}

/** Lo que recibe un objetivo según su salvación: entero si falla; si la supera, la mitad (redondeando hacia abajo) o nada. */
export const segunSalvacion = (cantidad: number, s: SalvacionObjetivo | undefined, alSuperar: AlSuperar) =>
  (!s || !s.supera || alSuperar === 'todo' ? cantidad : alSuperar === 'nada' ? 0 : Math.floor(cantidad / 2));

/**
 * La salvación que pide la entrada del registro de la que sale un daño (la tarjeta de un conjuro o de un rasgo de
 * clase): característica, CD y qué pasa al superarla. null si no pide ninguna, no dice la CD o solo cuenta si impacta.
 */
export function salvacionDe(e: Estado, entradaId?: string, vueltas = 0): { car: Caracteristica; cd: number; alSuperar: AlSuperar; nombre: string } | null {
  if (!entradaId) return null;
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  // El daño tirado desde la tarjeta responde a ella: se sigue hasta el conjuro o rasgo (como danoMagico)
  if (x?.tipo === 'tirada' && x.respondeA && vueltas < 3) return salvacionDe(e, x.respondeA, vueltas + 1);
  if (x?.tipo !== 'lanzamiento') return null;
  const s = x.lanzamiento.salvacion;
  if (!s?.cd || s.soloSiImpacta) return null;
  return { car: s.car, cd: s.cd, alSuperar: alSuperarDe(s.exito), nombre: x.lanzamiento.nombre };
}

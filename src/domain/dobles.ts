// Los dobles de Mirror Image: cuando una criatura ataca a quien los lleva, la app tira si el golpe se lo lleva un doble y lo
// quita. Va tras la tirada de ataque y antes de que nadie reaccione (ataqueCriatura.ts). No engañan a quien está cegado ni a
// quien tiene vista ciega o visión verdadera. Los que quedan van en la nota de su efecto: así valen los ya lanzados. Puro.
//   [2014] «Each time a creature targets you with an attack […] roll a d20 […]. If you have three duplicates, you must roll a 6 or
//     higher to change the attack's target to a duplicate. With two duplicates, you must roll an 8 or higher. With one duplicate, you
//     must roll an 11 or higher. A duplicate's AC equals 10 + your Dexterity modifier. If an attack hits a duplicate, the duplicate is destroyed.»
//   [2024] «Each time a creature hits you with an attack roll during the spell's duration, roll a d6 for each of your remaining
//     duplicates. If any of the d6s rolls a 3 or higher, one of the duplicates is hit instead of you, and the duplicate is destroyed.»

import { actorDe } from './actor';
import { hoja } from './hoja';
import { condicionDe } from './condiciones';
import { edicionDeActor } from './ediciones';
import type { Actor } from './actor';
import type { EfectoTemporal, Estado } from './tipos';
import { quitarEfecto } from './uso';
import { sentidoSinOjos } from './visionMesa';

const CUANTOS = /^(\d) dobles?\b/;
const suyo = (a: Pick<Actor, 'efectos'> | undefined | null) => a?.efectos.find((ef) => /^mirror image$/i.test(ef.nombre) && ef.modificadores.some((m) => CUANTOS.test(m.texto ?? '')));
const cuantos = (ef: EfectoTemporal) => Number(CUANTOS.exec(ef.modificadores.find((m) => CUANTOS.test(m.texto ?? ''))!.texto!)![1]);

/** Los dobles que le quedan. */
export function doblesDe(e: Estado, id: string): number {
  const ef = suyo(actorDe(e, id));
  return ef ? cuantos(ef) : 0;
}

const modDes = (e: Estado, a: Actor) => {
  const p = e.personajes.find((x) => x.id === a.id);
  return p ? hoja(e, p).mod.des : Math.floor(((a.plantilla?.caracteristicas?.des ?? 10) - 10) / 2);
};

/** Lo que tiene que sacar el d20 de 2014 para que el ataque vaya a un doble, según los que queden. */
const LLEGA: Record<number, number> = { 3: 6, 2: 8, 1: 11 };

export interface GolpeADoble {
  /** El ataque no es para él. */
  desvia: boolean;
  /** El doble se deshace. */
  rompe: boolean;
  texto: string;
}

/**
 * Si el ataque se lo lleva un doble. `da`: ese ataque le daría a él. `llevan`: los dobles que ya ha roto esta misma acción.
 * null si no tiene dobles, no engañan a quien ataca o (2024) no le ha dado.
 */
export function golpeADoble(e: Estado, atacanteId: string, objetivoId: string, ataque: { total: number; critico: boolean; pifia: boolean; da: boolean }, generar: (caras: number) => number, llevan = 0, escenaId?: string): GolpeADoble | null {
  const a = actorDe(e, objetivoId), quedan = doblesDe(e, objetivoId) - llevan;
  if (!a || quedan <= 0) return null;
  if (actorDe(e, atacanteId)?.condiciones.some((c) => condicionDe(c) === 'cegado') || sentidoSinOjos(e, atacanteId, objetivoId, escenaId)) return null;
  const menos = `le ${quedan === 2 ? 'queda 1' : `quedan ${quedan - 1}`}`;
  if (edicionDeActor(e, objetivoId) === '2024') {
    if (!ataque.da) return null;
    const dados = Array.from({ length: quedan }, () => generar(6));
    const desvia = dados.some((x) => x >= 3);
    return { desvia, rompe: desvia, texto: `Mirror Image (${dados.join(', ')}): ${desvia ? `golpea a un doble, que se deshace; ${menos}` : 'ningún doble se lleva el golpe'}` };
  }
  const d20 = generar(20), pide = LLEGA[Math.min(3, quedan)];
  if (d20 < pide) return { desvia: false, rompe: false, texto: `Mirror Image (${d20} de ${pide}): el ataque va a por él` };
  const ca = 10 + modDes(e, a), rompe = ataque.critico || (!ataque.pifia && ataque.total >= ca);
  return { desvia: true, rompe, texto: `Mirror Image (${d20} de ${pide}): el ataque va a un doble (CA ${ca})${rompe ? ` y lo deshace; ${menos}` : ' y falla'}` };
}

/** Le quita dobles; sin ninguno, el conjuro acaba: «The spell ends when all three duplicates are destroyed». */
export function romperDobles(e: Estado, id: string, n: number): Estado {
  const ef = suyo(actorDe(e, id));
  if (!ef || n <= 0) return e;
  const quedan = cuantos(ef) - n;
  if (quedan <= 0) return quitarEfecto(e, id, ef.id);
  const poner = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T => (x.id !== id ? x : {
    ...x, efectos: x.efectos!.map((y) => (y.id !== ef.id ? y : { ...y, modificadores: y.modificadores.map((m) => (CUANTOS.test(m.texto ?? '') ? { ...m, texto: m.texto!.replace(CUANTOS, `${quedan} ${quedan === 1 ? 'doble' : 'dobles'}`) } : m)) })),
  });
  return { ...e, personajes: e.personajes.map(poner), ...(e.instancias ? { instancias: e.instancias.map(poner) } : {}) };
}

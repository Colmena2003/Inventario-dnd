// La luz en la mano desde el token del tablero (encargo de la dueña, 2026-12-20): la antorcha, la lámpara, las
// linternas y la vela se llevan en la mano libre (la segunda de «cuerpo a cuerpo»), y una vez puestas se encienden y se
// apagan sin quitarlas. Lo que alumbra lo calcula vision.ts (`lucesDeActor`): equipada y sin `apagada`.
//   · [5e] La antorcha va en una mano: con un arma a dos manos no cabe (reglas.ts, validarMovimiento); lo que hubiera en
//     la segunda mano (un escudo, otra arma) vuelve a la mochila.
//   · [5e] Encenderla con el yesquero: una acción en 2014 y una acción adicional en 2024 (la edición del personaje).
//     Apagarla no cuesta nada.

import { edicionPj, type Edicion } from './ediciones';
import { moverObjeto, objetosDe, primerNombre } from './reglas';
import { norm } from './texto';
import type { Estado, Objeto } from './tipos';

/** Las luces que se llevan en la mano, por su nombre (en inglés, el del compendio, o en español). */
const LUZ_DE_MANO = /\b(torch|antorcha|lamp|lampara|lantern|linterna|candle|vela)\b/;
export const esLuzDeMano = (nombre: string) => LUZ_DE_MANO.test(norm(nombre));

/** La segunda mano: donde va la luz. */
export const MANO_LUZ = { ranura: 'cuerpoACuerpo', indice: 1 } as const;

/** [5e] Lo que gasta encenderla en combate. */
export const gastoEncender = (ed: Edicion) => (ed === '2014' ? 'accion' : 'adicional');

/** Las luces que lleva en la mano (equipadas). */
export const lucesEnMano = (e: Estado, pjId: string): Objeto[] =>
  objetosDe(e, { tipo: 'personaje', id: pjId }).filter((o) => !!o.equipadoEn && esLuzDeMano(o.nombre));

/** Las que lleva en el inventario y puede ponerse (sin equipar). */
export const lucesEnMochila = (e: Estado, pjId: string): Objeto[] =>
  objetosDe(e, { tipo: 'personaje', id: pjId }).filter((o) => !o.equipadoEn && !o.contenedor && esLuzDeMano(o.nombre));

export type ModoLuz = 'poner' | 'encender' | 'apagar' | 'guardar';

/** Por qué no puede hacerlo (o null). Ponerla en la mano lo comprueba además el propio movimiento. */
export function motivoLuz(e: Estado, pjId: string, objetoId: string, modo: ModoLuz): string | null {
  const p = e.personajes.find((x) => x.id === pjId);
  if (!p) return 'Ese personaje ya no está';
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== pjId) return `${primerNombre(p.nombre)} ya no lleva eso`;
  if (!esLuzDeMano(o.nombre)) return `${o.nombre} no es una luz que se lleve en la mano`;
  if (modo === 'poner') return o.equipadoEn ? `${o.nombre} ya está en su mano` : null;
  if (!o.equipadoEn) return `${o.nombre} no está en su mano`;
  if (modo === 'encender' && !o.apagada) return `${o.nombre} ya está encendida`;
  if (modo === 'apagar' && o.apagada) return `${o.nombre} ya está apagada`;
  return null;
}

/** Lo hace (ya comprobado): ponerla (una de la pila) en la mano libre encendida, encenderla, apagarla o guardarla. */
export function aplicarLuz(e: Estado, pjId: string, objetoId: string, modo: ModoLuz, actor: string): Estado {
  const fijar = (x: Estado, id: string, apagada: boolean): Estado => ({
    ...x,
    objetos: x.objetos.map((o) => {
      if (o.id !== id) return o;
      if (apagada) return { ...o, apagada: true };
      const { apagada: _a, ...sin } = o;
      void _a;
      return sin;
    }),
  });
  if (modo === 'encender' || modo === 'apagar') return fijar(e, objetoId, modo === 'apagar');
  if (modo === 'guardar') return fijar(moverObjeto(e, objetoId, { propietario: { tipo: 'personaje', id: pjId } }, actor), objetoId, false);
  // Poner: una sola de la pila; la que queda en la mano puede tener otro id (si la pila se ha partido)
  const x = moverObjeto(e, objetoId, { propietario: { tipo: 'personaje', id: pjId }, equipar: { ...MANO_LUZ } }, actor, 1);
  const enMano = x.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pjId
    && o.equipadoEn?.ranura === MANO_LUZ.ranura && o.equipadoEn.indice === MANO_LUZ.indice);
  return enMano ? fijar(x, enMano.id, false) : x;
}

/** La edición que manda para encenderla: la del personaje. */
export const edicionLuz = (e: Estado, pjId: string): Edicion => {
  const p = e.personajes.find((x) => x.id === pjId);
  return p ? edicionPj(e, p) : '2024';
};

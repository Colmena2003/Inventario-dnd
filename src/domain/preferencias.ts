// Lo que cada personaje deja decidido de antemano para no repetirlo en cada golpe: los interruptores que van junto a la
// barra (pasivas.ts) y qué hace la app con cada una de sus reacciones. Va guardado en el personaje, así que vale igual en
// cualquier navegador y lo respeta también el del Máster, que es quien aplica los golpes de las criaturas.

import type { Estado, Personaje } from './tipos';

/** Sin apuntar: se pregunta, como siempre. `sola`: se usa en cuanto cambia el golpe. `nunca`: ni se ofrece ni hace esperar. */
export type ModoReaccion = 'preguntar' | 'sola' | 'nunca';

export type Preferencias = { pasivas?: Record<string, boolean>; reacciones?: Record<string, ModoReaccion> };

export const modoReaccion = (p: Pick<Personaje, 'reacciones'> | undefined, id: string): ModoReaccion => p?.reacciones?.[id] ?? 'preguntar';

/** ¿La ha apagado? Con el id del personaje, para lo que no lo tiene a mano. */
export const nuncaReacciona = (e: Estado, personajeId: string, id: string): boolean => modoReaccion(e.personajes.find((p) => p.id === personajeId), id) === 'nunca';

const ID = /^[a-z0-9:_-]{1,80}$/i;

/** Por qué no vale lo que viene en la acción (null si vale). */
export function motivoPreferencias(c: Preferencias): string | null {
  const pasivas = Object.entries(c.pasivas ?? {}), reacciones = Object.entries(c.reacciones ?? {});
  if (!pasivas.length && !reacciones.length) return 'No hay nada que cambiar';
  if (pasivas.some(([id, v]) => !ID.test(id) || typeof v !== 'boolean')) return 'Ese interruptor no vale';
  if (reacciones.some(([id, v]) => !ID.test(id) || !['preguntar', 'sola', 'nunca'].includes(v))) return 'Esa preferencia no vale';
  return null;
}

/** Guarda los cambios; lo que vuelve a «preguntar» se borra, para no arrastrar lo de siempre. Puro. */
export function cambiarPreferencias(e: Estado, personajeId: string, c: Preferencias): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p) => {
      if (p.id !== personajeId) return p;
      const { pasivas: pa, reacciones: re, ...resto } = p;
      const pasivas = { ...pa, ...c.pasivas };
      const reacciones = Object.fromEntries(Object.entries({ ...re, ...c.reacciones }).filter(([, v]) => v !== 'preguntar')) as NonNullable<Personaje['reacciones']>;
      return { ...resto, ...(Object.keys(pasivas).length ? { pasivas } : {}), ...(Object.keys(reacciones).length ? { reacciones } : {}) };
    }),
  };
}

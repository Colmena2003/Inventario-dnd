// Quién maneja la app en este navegador: el jugador de un personaje, el DM o un espectador. Sin cuentas
// (DECISIONES.md §2) es una elección de cada navegador, no una contraseña: los permisos evitan
// equivocaciones y ordenan la mesa (cada uno gestiona lo suyo y pide lo de los demás), pero no protegen
// contra quien quiera saltárselos.

import { nombreDeActor, personajeDelJugador, primerNombre } from './reglas';
import type { Estado, Objeto } from './tipos';

export type Rol = { tipo: 'jugador'; personajeId: string } | { tipo: 'dm' } | { tipo: 'espectador'; nombre?: string };

/** El nombre con el que firma en el historial: el primer nombre del personaje, «DM» o el del espectador. */
export function actorDe(e: Estado, rol: Rol | null): string {
  if (!rol) return '';
  if (rol.tipo === 'dm') return 'DM';
  if (rol.tipo === 'espectador') {
    // Un espectador que se llame como un personaje no puede hacerse pasar por él (bolsas privadas, fichas ocultas)
    const n = rol.nombre?.trim() || 'Espectador';
    return e.personajes.some((p) => nombreDeActor(e, p) === n || p.nombre === n) ? `${n} (espectador)` : n;
  }
  const p = e.personajes.find((x) => x.id === rol.personajeId);
  return p ? nombreDeActor(e, p) : '';
}

/** Quién es en el registro: el id de su personaje o «dm» (un espectador no es nadie: no recibe privados). */
export function identidadDe(rol: Rol | null): string | undefined {
  return rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
}

/** El rol de quien ya había elegido un nombre antes de que hubiera roles: su personaje o el DM. */
export function rolDesdeActor(e: Estado, actor: string | null): Rol | null {
  if (!actor) return null;
  if (actor === 'DM') return { tipo: 'dm' };
  const p = personajeDelJugador(e, actor);
  return p ? { tipo: 'jugador', personajeId: p.id } : null;
}

/** El rol sigue valiendo (su personaje existe). */
export const rolValido = (e: Estado, rol: Rol | null): rol is Rol =>
  !!rol && (rol.tipo !== 'jugador' || e.personajes.some((p) => p.id === rol.personajeId));

const nombre = (e: Estado, id: string) => primerNombre(e.personajes.find((p) => p.id === id)?.nombre ?? 'otro personaje');

/**
 * Por qué no puede hacer algo (o null si puede). El DM puede todo; un espectador, nada; un jugador, lo de
 * su personaje y lo del alijo. `personajeId`: el personaje al que afecta; `objeto`: el objeto que toca.
 */
export function motivoSinPermiso(e: Estado, rol: Rol | null, que: { personajeId?: string; objeto?: Objeto } = {}): string | null {
  if (!rol) return 'Elige quién eres para poder cambiar cosas';
  if (rol.tipo === 'espectador') return 'Modo espectador: solo puedes mirar';
  if (rol.tipo === 'dm') return null;
  if (que.personajeId && que.personajeId !== rol.personajeId) return `Eso es de ${nombre(e, que.personajeId)}: solo lo cambia su jugador`;
  const o = que.objeto;
  if (o && o.propietario.tipo === 'personaje' && o.propietario.id !== rol.personajeId) return `${o.nombre} es de ${nombre(e, o.propietario.id)}: pídeselo`;
  return null;
}

/** El objeto es de otro personaje (no del alijo ni del jugador): hay que pedírselo. */
export const esAjeno = (rol: Rol | null, o: Objeto) =>
  rol?.tipo === 'jugador' && o.propietario.tipo === 'personaje' && o.propietario.id !== rol.personajeId;

export const soloMirar = (rol: Rol | null) => !rol || rol.tipo === 'espectador';

/**
 * Crear objetos o monedas que no salen de ningún sitio («Recuperar» de la biblioteca, el «+» de una bolsa de monedas)
 * solo lo hace el Máster (decisión D1 de la dueña, 2026-12-26). Las jugadoras pasan, gastan, cambian, juntan y reparten
 * lo que ya tienen; lo que el Máster da en voz lo pone él. Lo miran la pantalla (para no ofrecerlo) y `motivoAccion`.
 */
export const SOLO_DM_CREAR = 'Solo el Máster crea objetos o monedas de la nada: pídeselo';
export const motivoCrearDeLaNada = (rol: Rol | null): string | null => (rol?.tipo === 'dm' ? null : SOLO_DM_CREAR);

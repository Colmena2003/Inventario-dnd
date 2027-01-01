// Bolsas, alforjas y cofres pequeños (contenedores). Una bolsa ocupa una casilla en la rejilla de su dueño y
// guarda otros objetos en la suya: los de dentro llevan `dentroDe` con el id de la bolsa y el mismo dueño que
// ella, así que cuentan para su carga, se usan y se comen igual que si estuvieran sueltos. Una bolsa nunca va
// dentro de otra: lo impiden el arrastre, `motivoNoCabe` (reglas.ts) y `repararContenedores`, que se pasa
// después de cada cambio por si dos jugadores han hecho a la vez cosas que juntas no valen.
//
// Privacidad sin cuentas (DECISIONES.md §2): el «jugador propietario» es el que eligió a ese personaje al
// entrar (personajeDelJugador). Es una cortesía de la interfaz, no seguridad: los datos de la party los puede
// leer cualquiera que tenga el código.

import { contenidoDe, mismoPropietario, moverObjeto, personajeDelJugador, primerNombre } from './reglas';
import type { Estado, Objeto } from './tipos';

export const esContenedor = (o: Objeto | undefined): o is Objeto & { contenedor: NonNullable<Objeto['contenedor']> } => !!o?.contenedor;

export const bolsaDe = (e: Estado, o: Objeto) => (o.dentroDe ? e.objetos.find((x) => x.id === o.dentroDe) : undefined);

/** Colores de bolsa para elegir (el borde de su casilla). */
export const COLORES_BOLSA = ['#c9a65a', '#e0534d', '#e0883a', '#9cc95e', '#4fb3a9', '#55a3ff', '#b874ff', '#d877b0', '#a9adb3'];

/** El personaje del jugador que maneja la app, si es uno de la party. */
export const yoEn = (e: Estado, actor: string) => personajeDelJugador(e, actor);

/** Puede ver lo que hay dentro: la bolsa no es privada o es el jugador al que se reservó. */
export const puedeVerContenido = (e: Estado, actor: string, bolsa: Objeto) =>
  !bolsa.privadaPara || yoEn(e, actor)?.id === bolsa.privadaPara;

/** Lo ve en la biblioteca: no está oculto o es el jugador al que se reservó. */
export const puedeVerOculto = (e: Estado, actor: string, para: string | undefined) => !para || yoEn(e, actor)?.id === para;

/** Lo puede ver quien maneja la app: no está dentro de una bolsa privada ajena. */
export function visiblePara(e: Estado, actor: string, o: Objeto) {
  const b = bolsaDe(e, o);
  return !b || puedeVerContenido(e, actor, b);
}

/**
 * A quién se reserva algo que se marca como privado u oculto: al personaje que lo lleva o, si está en el alijo,
 * al del jugador que lo marca. null si no hay a quién (el DM marcando algo del alijo).
 */
export function reservarPara(e: Estado, actor: string, o: Objeto): string | null {
  if (o.propietario.tipo === 'personaje') return o.propietario.id;
  return yoEn(e, actor)?.id ?? null;
}

export const nombreReservado = (e: Estado, id: string | undefined) => {
  const p = e.personajes.find((x) => x.id === id);
  return p ? primerNombre(p.nombre) : 'otro jugador';
};

/**
 * Deja coherente lo que hay dentro de bolsas: quita `dentroDe` a lo que apunta a algo que ya no es una bolsa,
 * a una bolsa de otro dueño, a las bolsas (no se anidan) y a lo equipado. Devuelve el mismo estado si no cambia nada.
 */
export function repararContenedores(e: Estado): Estado {
  const porId = new Map(e.objetos.map((o) => [o.id, o]));
  let cambia = false;
  const objetos = e.objetos.map((o) => {
    if (!o.dentroDe) return o;
    const b = porId.get(o.dentroDe);
    const vale = !!b && !!b.contenedor && !b.dentroDe && b.id !== o.id && !o.contenedor && !o.equipadoEn && mismoPropietario(b.propietario, o.propietario);
    if (vale) return o;
    cambia = true;
    const { dentroDe: _d, ...resto } = o;
    return { ...resto, posicion: undefined };
  });
  return cambia ? { ...e, objetos } : e;
}

/** Saca todo lo de una bolsa a la rejilla de su dueño, juntando pilas iguales. */
export function vaciarBolsa(e: Estado, bolsaId: string, actor: string): Estado {
  const b = e.objetos.find((x) => x.id === bolsaId);
  if (!b) throw new Error('Esa bolsa ya no existe');
  let r = e;
  for (const o of contenidoDe(e, bolsaId)) {
    // Sacar de una bolsa mágica puede pasarse de peso: entonces se saca igualmente (no se pierde nada)
    try { r = moverObjeto(r, o.id, { propietario: b.propietario }, actor); }
    catch { r = { ...r, objetos: r.objetos.map((x) => (x.id === o.id ? { ...x, dentroDe: undefined, posicion: undefined } : x)) }; }
  }
  return repararContenedores(r);
}

export type QueHacerContenido = 'vaciar' | 'borrar';

/** Elimina un objeto. Si es una bolsa, lo de dentro se saca a la rejilla de su dueño (`vaciar`) o se borra con ella. */
export function eliminarConContenido(e: Estado, id: string, contenido: QueHacerContenido = 'vaciar'): Estado {
  const o = e.objetos.find((x) => x.id === id);
  if (!o) return e;
  const dentro = new Set(contenidoDe(e, id).map((x) => x.id));
  if (contenido === 'borrar') return { ...e, objetos: e.objetos.filter((x) => x.id !== id && !dentro.has(x.id)) };
  return {
    ...e,
    objetos: e.objetos.filter((x) => x.id !== id).map((x) => (dentro.has(x.id) ? { ...x, dentroDe: undefined, posicion: undefined } : x)),
  };
}

/** Marca una bolsa como privada para un personaje, o la deja a la vista de todos (`para` null). */
export function cambiarPrivada(e: Estado, bolsaId: string, para: string | null): Estado {
  const b = e.objetos.find((x) => x.id === bolsaId);
  if (!b?.contenedor) throw new Error('Esa bolsa ya no existe');
  return { ...e, objetos: e.objetos.map((x) => (x.id === bolsaId ? { ...x, privadaPara: para ?? undefined } : x)) };
}

/**
 * Oculta una ficha de la biblioteca (y los objetos que salen de ella) para todos menos un personaje, o la muestra. `suyo`: un
 * jugador no cambia los ejemplares de otro (el servidor lo rechazaría todo); se ponen al día con lo siguiente que haga el Máster.
 */
export function cambiarOcultaFicha(e: Estado, fichaId: string, para: string | null, suyo?: (o: Objeto) => boolean): Estado {
  const v = para ?? undefined;
  return {
    ...e,
    biblioteca: (e.biblioteca ?? []).map((f) => (f.id === fichaId ? { ...f, ocultaPara: v } : f)),
    objetos: e.objetos.map((o) => (o.fichaId === fichaId && (!suyo || suyo(o)) ? { ...o, ocultoPara: v } : o)),
  };
}

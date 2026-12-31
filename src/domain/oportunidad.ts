// El ataque de oportunidad en el tablero: al salir una ficha del alcance de un enemigo, el aviso del registro lleva
// quién puede atacar y a quién (`EntradaRegistro.oportunidad`). De ahí sale la tarjeta de encima de la barra de mano, con
// el ataque ya listo. No guarda nada más: al gastar la reacción, al llegar su turno o al rato, deja de ofrecerse. Puro.

import { plantillaDe } from './plantilla';
import { actorDe, instancia } from './actor';

import { accionResoluble, datosAccionCriatura, motivoNoPuede } from './ataqueCriatura';
import { gastoDe } from './fichaCriatura';
import { hoja, type AtaqueArma } from './hoja';
import { fichasDe } from './fichas';
import { piesEntre } from './apuntar';
import { alcanceCuerpo } from './movimiento';
import { puedeAtaqueOportunidad } from './reacciones';
import type { Estado, HabilidadCriatura, Personaje } from './tipos';

/** Lo que tarda en dejar de ofrecerse si nadie hace nada. */
export const VIGENCIA_OPORTUNIDAD = 90_000;

export interface Oportunidad { id: string; atacante: string; objetivo: string }

/** ¿Vuelve a estar a su alcance? Entonces lo más probable es que se haya deshecho o corregido el movimiento. */
function aSuAlcance(e: Estado, atacante: string, objetivo: string): boolean {
  const suyas = fichasDe(e).filter((f) => f.actorId === atacante);
  return fichasDe(e).some((f) => f.actorId === objetivo && suyas.some((g) => g.escenaId === f.escenaId && piesEntre(e, g, f) <= alcanceCuerpo(e, atacante)));
}

/**
 * Los ataques de oportunidad que puede hacer ahora quien mira: un jugador, los de sus personajes; el Máster, los de las
 * criaturas. Uno por pareja (si sale dos veces de su alcance, el último).
 */
export function oportunidadesPendientes(e: Estado, quien: { esDm: boolean; personajes: readonly string[] }, ahora: number): Oportunidad[] {
  const enc = e.encuentro;
  if (!enc?.activo) return [];
  const vistas = new Set<string>();
  const r: Oportunidad[] = [];
  for (const x of e.registro ?? []) {
    if (ahora - x.fecha > VIGENCIA_OPORTUNIDAD) break;
    if (x.tipo !== 'mensaje' || !x.oportunidad) continue;
    const { atacante, objetivo } = x.oportunidad;
    const clave = `${atacante}>${objetivo}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    const suya = quien.esDm ? !!instancia(e, atacante) : quien.personajes.includes(atacante);
    // En su propio turno ya no es una reacción a nada
    if (!suya || enc.turno === atacante || !puedeAtaqueOportunidad(e, atacante, objetivo)) continue;
    const a = actorDe(e, objetivo);
    if (!a || a.pvActual <= 0) continue;
    if (aSuAlcance(e, atacante, objetivo)) continue;
    r.push({ id: x.id, atacante, objetivo });
  }
  return r;
}

/** [5e] Con qué puede hacerlo un personaje: sus armas cuerpo a cuerpo (cada una, una vez) o, sin ninguna, desarmado. */
export function armasOportunidad(e: Estado, p: Personaje): AtaqueArma[] {
  // [2024] El daño de más de Great Weapon Master es solo de la acción de Atacar de su turno
  const h = hoja(e, { ...p, pasivas: { ...p.pasivas, 'arma-pesada': false } });
  const vistas = new Set<string>();
  const cuerpo = [...h.ataques, ...h.naturales].filter((a) => {
    // Con una luz en la otra mano, el arma a dos manos no ataca (hoja.ts, `bloqueo`): queda el golpe desarmado
    if (a.bloqueo || (a.alcancePies && a.alcancePies.cuerpo === undefined)) return false;
    if (vistas.has(a.objeto.id)) return false;
    vistas.add(a.objeto.id);
    return true;
  });
  return cuerpo.length ? cuerpo : [h.desarmado];
}

/** Los ataques cuerpo a cuerpo de una criatura que valen como reacción (ni legendarios ni los que recarga). */
export function ataquesOportunidad(e: Estado, instanciaId: string): HabilidadCriatura[] {
  const i = instancia(e, instanciaId);
  const c = i && plantillaDe(e, i);
  if (!i || !c) return [];
  return c.habilidades.filter((h) => {
    if (!h.nombre || gastoDe(h) !== 'accion') return false;
    const d = datosAccionCriatura(c, h);
    return accionResoluble(d) && d.ataque !== undefined && d.alcance?.cuerpo !== undefined && !d.conjuro && !motivoNoPuede(e, i, comoReaccion(h));
  });
}

/** La misma acción, pero gastando la reacción en vez de la acción. */
export const comoReaccion = (h: HabilidadCriatura): HabilidadCriatura => ({ ...h, gasto: 'reaccion' });

/** El aviso del registro cuando `nombre` sale del alcance de otro. */
export const textoOportunidad = (nombre: string, atacante: string) => `${nombre} sale del alcance de ${atacante}: puede hacerle un ataque de oportunidad.`;


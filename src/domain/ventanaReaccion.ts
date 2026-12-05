// La ventana de reacción del tablero (B5, docs/vtt/ANALISIS.md; docs/hoja-de-ruta/PC1-MESA.md, M-6): cuando se da el
// caso (te atacan, te dañan, alguien lanza un conjuro, un enemigo sale de tu alcance), a quien puede reaccionar le sale
// «¿Usar Escudo?», «¿Contrahechizo?», «¿Ataque de oportunidad?», como en BG3. Cada personaje guarda qué quiere hacer
// con cada reacción (decisión de la dueña, 2026-12-05: por personaje, en la campaña): preguntar (por defecto), siempre
// (se usa sola) o nunca (no sale). Se guarda en `Personaje.reaccionesPref` con «cambiar-ficha» (sus campos), sin SQL.
//
// El motor de las reacciones es el de siempre (reacciones.ts, A2.9): aquí solo se decide a quién se le pregunta y qué
// se hace solo. Respeta el interruptor «Reacciones» de los automatismos (reaccionesDe ya lo mira). Puro.

import { actorDe } from './actor';
import type { CamposPersonaje } from './acciones';
import { automatico } from './automatismos';
import { avisosOportunidad, type AvisoOportunidad } from './movimiento';
import type { Ruta } from './movimiento';
import { REACCIONES, reaccionesDe, type Disparo, type ReaccionDisponible } from './reacciones';
import type { Estado, Personaje } from './tipos';

export type PreferenciaReaccion = 'preguntar' | 'siempre' | 'nunca';
export const PREFERENCIA_DEFECTO: PreferenciaReaccion = 'preguntar';
export const NOMBRE_PREFERENCIA: Record<PreferenciaReaccion, string> = { preguntar: 'Preguntar', siempre: 'Siempre', nunca: 'Nunca' };

/** El ataque de oportunidad no es un rasgo: lo tiene todo el mundo. Va con este id en las preferencias. */
export const OPORTUNIDAD = 'oportunidad';

/** Las reacciones que se pueden configurar: las de REACCIONES y el ataque de oportunidad. */
export const REACCIONES_CONFIGURABLES: { id: string; nombre: string }[] = [
  { id: OPORTUNIDAD, nombre: 'Ataque de oportunidad' },
  ...REACCIONES.map((r) => ({ id: r.id, nombre: r.nombre })),
];

export const preferenciaDe = (p: Pick<Personaje, 'reaccionesPref'> | undefined, reaccionId: string): PreferenciaReaccion =>
  p?.reaccionesPref?.[reaccionId] ?? PREFERENCIA_DEFECTO;

/** Los campos de «cambiar-ficha» para cambiar una preferencia (la de por defecto no se guarda). */
export function camposPreferencia(p: Personaje, reaccionId: string, pref: PreferenciaReaccion): CamposPersonaje {
  const resto = { ...(p.reaccionesPref ?? {}) };
  delete resto[reaccionId];
  const nuevas = pref === PREFERENCIA_DEFECTO ? resto : { ...resto, [reaccionId]: pref };
  return { reaccionesPref: Object.keys(nuevas).length ? nuevas : null };
}

/** Una reacción que la ventana ofrece (o usa sola, si `sola`). */
export interface Oferta {
  personajeId: string;
  /** El id de la reacción (el de REACCIONES u OPORTUNIDAD). */
  reaccionId: string;
  nombre: string;
  /** Lo que hace, para la ventana. */
  texto: string;
  /** El rasgo o conjuro con que se usa (no lo hay en el ataque de oportunidad). */
  disponible?: ReaccionDisponible;
  /** Preferencia «siempre»: se usa sin preguntar. */
  sola: boolean;
}

/**
 * Lo que la ventana ofrece ante un disparo (te atacan, te dañan, lanzan un conjuro) a cada personaje de la lista: las
 * reacciones que puede usar ahora, salvo las que tiene en «nunca».
 */
export function ofertasAnte(e: Estado, disparo: Disparo, personajes: readonly string[]): Oferta[] {
  return personajes.flatMap((id) => {
    const p = e.personajes.find((x) => x.id === id);
    return reaccionesDe(e, id, disparo).flatMap((r) => {
      const pref = preferenciaDe(p, r.def.id);
      if (pref === 'nunca') return [];
      return [{ personajeId: id, reaccionId: r.def.id, nombre: r.habilidad.nombre || r.def.nombre, texto: r.def.texto, disponible: r, sola: pref === 'siempre' }];
    });
  });
}

/**
 * [5e] Los ataques de oportunidad que provoca un movimiento, para la ventana: los de personajes (preguntan a su jugador
 * según su preferencia) y los de criaturas (preguntan al Máster; las criaturas no tienen preferencia). Retirarse, sin
 * reacción o con «Reacciones» apagado, ninguno (avisosOportunidad y el interruptor).
 */
export function ofertasOportunidad(e: Estado, fichaId: string, ruta: Ruta, o: { retirado?: boolean } = {}): (Oferta & { aviso: AvisoOportunidad })[] {
  if (!automatico(e, 'reacciones')) return [];
  return avisosOportunidad(e, fichaId, ruta, { ...o, esDm: true }).flatMap((aviso) => {
    const p = e.personajes.find((x) => x.id === aviso.actorId);
    const pref = p ? preferenciaDe(p, OPORTUNIDAD) : PREFERENCIA_DEFECTO;
    if (pref === 'nunca') return [];
    const quien = actorDe(e, aviso.actorId)?.nombre ?? aviso.nombre;
    return [{
      personajeId: aviso.actorId, reaccionId: OPORTUNIDAD, nombre: 'Ataque de oportunidad',
      texto: `${quien} puede atacar cuerpo a cuerpo a quien sale de su alcance (${aviso.alcance} pies).`, sola: pref === 'siempre', aviso,
    }];
  });
}

/** ¿Le toca contestar a quien mira? Al jugador, las de sus personajes; al Máster, las de las criaturas. */
export const esParaMi = (e: Estado, o: Pick<Oferta, 'personajeId'>, quien: { esDm: boolean; personajes: readonly string[] }) =>
  e.personajes.some((p) => p.id === o.personajeId) ? quien.personajes.includes(o.personajeId) : quien.esDm;

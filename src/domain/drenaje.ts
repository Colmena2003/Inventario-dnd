// Los golpes que drenan (el mordisco de un vampiro, el Life Drain de un espectro): bajan los PV máximos de quien los sufre hasta
// su descanso largo y, algunos, curan a quien los da. «The target's Hit Point maximum decreases by an amount equal to the Necrotic
// damage taken, and the vampire regains Hit Points equal to that amount». Se lee del texto. Puro.

import { actorDe, curarActor, fijarPvTemporalesActor, tipoDano } from './actor';
import { nombreDano } from './fichaCriatura';
import { hoja } from './hoja';
import type { Estado, HabilidadCriatura } from './tipos';
import { aplicarEfecto } from './uso';
import type { DetalleGolpe } from './ventanaRespuesta';

export interface Drenaje {
  /** Solo cuenta el daño de ese tipo; sin él, todo. */
  tipo?: string;
  /** Le baja los PV máximos tanto como el daño. */
  baja?: true;
  /** Quien golpea recupera tanto como el daño, o lo gana en PV temporales. */
  cura?: 'pv' | 'temporales';
}
/** El drenaje ya calculado para uno: cuánto, de quién y con qué. */
export interface DrenajeHecho extends Drenaje { n: number; de: string; nombre: string }

const BAJA = /\bhit point maximum (?:is (?:also )?reduced|decreases) by an amount equal to the (?:(\w+) )?damage taken/i;
const CURA = /\b(regains?|gains?) (?:a number of )?(temporary )?hit points equal to (?:that amount|(?:the )?(?:total )?(?:amount of )?damage (?:dealt|taken|the creature takes|that))/i;
/** En 2014, la salvación solo libra de que bajen: «must succeed on a DC 13 Constitution saving throw or its hit point maximum is reduced». */
const SI_FALLA = /\bsaving throw or (?:its|the target's) hit point maximum is reduced/i;

export function drenajeDe(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion'>): (Drenaje & { siFalla?: true }) | null {
  const t = h.descripcion ?? '', baja = BAJA.exec(t), cura = CURA.exec(t);
  if (h.tipo === 'rasgo' || (!baja && !cura)) return null;
  return {
    ...(baja?.[1] ? { tipo: tipoDano(baja[1]) } : {}), ...(baja ? { baja: true as const } : {}),
    ...(cura ? { cura: cura[2] ? 'temporales' as const : 'pv' as const } : {}), ...(SI_FALLA.test(t) ? { siFalla: true as const } : {}),
  };
}

/** Cuánto de ese daño, ya con sus defensas, cuenta. */
export const danoDrenado = (d: Drenaje, partes: readonly { tipo?: string; n: number }[]): number =>
  partes.reduce((s, p) => s + (!d.tipo || (p.tipo && tipoDano(p.tipo) === d.tipo) ? Math.max(0, p.n) : 0), 0);

/** Lo que dice la tarjeta. */
export const lemaDrenaje = (d: Drenaje): string => {
  const dano = `el daño${d.tipo ? ` ${nombreDano(d.tipo)}` : ''}`;
  return [d.baja ? `Sus PV máximos bajan tanto como ${dano}` : '', d.cura ? `${d.baja ? 'y quien golpea' : 'Quien golpea'} ${d.cura === 'pv' ? 'lo recupera' : 'lo gana en PV temporales'}` : ''].filter(Boolean).join(', ');
};

/** Lo aplica después del daño. A una criatura le baja el máximo su efecto, al acabar la acción (maximoCriatura.ts). */
export function aplicarDrenaje(e: Estado, aQuien: string, d: DrenajeHecho): Estado {
  if (d.n <= 0) return e;
  let r = e;
  const p = d.baja ? [...r.personajes, ...(r.instancias ?? [])].find((x) => x.id === aQuien) : undefined;
  if (p) {
    // Un segundo mordisco se suma al primero: es el mismo efecto, con más
    const ya = (p.efectos ?? []).find((x) => x.nombre === d.nombre)?.modificadores.find((m) => m.objetivo === 'pvMax')?.valor ?? 0;
    r = aplicarEfecto(r, [aQuien], { id: `drena:${d.nombre}`, nombre: d.nombre, modificadores: [{ objetivo: 'pvMax', valor: ya - d.n }], duracion: { tipo: 'descanso', descanso: 'largo' }, lanzadorId: d.de });
    r = { ...r, personajes: r.personajes.map((x) => (x.id === aQuien ? { ...x, pvActual: Math.min(x.pvActual, hoja(r, x).pvMax.total) } : x)) };
  }
  const yo = d.cura ? actorDe(r, d.de) : null;
  if (!yo || yo.caido) return r;
  return d.cura === 'pv' ? curarActor(r, d.de, d.n) : yo.pvTemporales < d.n ? fijarPvTemporalesActor(r, d.de, d.n) : r;
}

/** Los drenajes de un golpe ya resuelto, con el daño que al final ha llegado a cada uno. */
export const drenajesDe = (de: string, detalle: readonly DetalleGolpe[]): { actorId: string; d: DrenajeHecho }[] => detalle.flatMap((x) => {
  if (!x.drena) return [];
  const n = danoDrenado(x.drena, [...(x.impacta ? x.impacto : []), ...x.otro]);
  return n > 0 ? [{ actorId: x.actorId, d: { ...x.drena, n, de } }] : [];
});

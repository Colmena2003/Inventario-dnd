// Lo que cuesta cada icono de la barra de mano y si se puede pagar ahora, como en BG3: debajo de cada icono salen sus
// costes (acción, acción adicional, reacción) y, si falta alguno, el icono se oscurece. Si tiene varias del mismo (dos
// acciones con la Oleada, Acelerar…), no se oscurece hasta gastar la última. Los usos, cargas y espacios de conjuro ya
// los mira la barra aparte (sin usos, sin espacios): esto añade la economía del turno. Fuera de combate no se lleva la
// cuenta del turno, así que la economía nunca falta.

import { actorDe } from './actor';
import { costeDeRasgo } from './circulosDruida';
import { condicionDe, reglaDe } from './condiciones';
import { enCombate } from './accionesComunes';
import { edicionDeActor } from './ediciones';
import { atacando, costeObjeto, pagoAparte, pagoConjuro, pagoOrden, recursoDe, sigueMultiataque, vaPreparada, type ConArma, type RecursoTurno } from './economia';
import { idConjuro } from './multiataque';
import { gastoDe } from './fichaCriatura';
import { tipoAccion } from './habilidades';
import type { AtaqueArma } from './hoja';
import type { Estado, HabilidadCriatura, HabilidadPj, Objeto } from './tipos';

export interface CosteBarra {
  tipo: RecursoTurno;
  /** No le queda ninguna este turno. */
  falta: boolean;
}

/**
 * [5e] Incapacitado (también paralizado, aturdido, inconsciente o petrificado): «can't take actions or reactions» (2014),
 * «You can't take any action, Bonus Action, or Reaction» (2024). Con la Hold Person encima se podía seguir atacando.
 */
export function incapacitado(e: Estado, actorId: string): boolean {
  const x = actorDe(e, actorId);
  if (!x) return false;
  const ed = edicionDeActor(e, actorId);
  return x.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
}

/** ¿Le falta ese recurso este turno? Solo en combate. Incapacitado, le faltan todos. */
export function faltaRecurso(e: Estado, actorId: string, r: RecursoTurno): boolean {
  return enCombate(e, actorId) && (recursoDe(e, actorId, r).quedan <= 0 || incapacitado(e, actorId));
}

/** Lo que no mira `faltaRecurso` (lo que va dentro de Atacar, lo preparado, la mano secundaria): incapacitado, tampoco. */
const sinActuar = (e: Estado, actorId: string, cs: CosteBarra[]): CosteBarra[] =>
  (enCombate(e, actorId) && incapacitado(e, actorId) ? cs.map((c) => ({ ...c, falta: true })) : cs);

/** Fuera de su turno, con una acción preparada: se paga con la reacción. */
const PREPARADA: CosteBarra = { tipo: 'reaccion', falta: false };

const con = (e: Estado, actorId: string, tipos: (RecursoTurno | null | undefined)[]): CosteBarra[] =>
  sinActuar(e, actorId, tipos.filter((t): t is RecursoTurno => !!t).map((tipo) => (tipo === 'accion' && vaPreparada(e, actorId) ? PREPARADA : { tipo, falta: faltaRecurso(e, actorId, tipo) })));

/** Un rasgo o un conjuro: lo que diga su coste («Acción adicional», «1 reacción»). */
export const costesHabilidad = (e: Estado, actorId: string, h: Pick<HabilidadPj, 'coste'> & Partial<Pick<HabilidadPj, 'nombre' | 'conjuro' | 'descripcion'>>): CosteBarra[] => {
  const pago = pagoOrden(e, actorId, h);
  if (pago) return pago === 'nada' ? [] : pago === 'ataque' ? costesArma(e, actorId) : con(e, actorId, [pago]);
  const tipo = tipoAccion(costeDeRasgo(h));
  // En lugar de un ataque de la acción de Atacar que ya ha gastado (magiaDeGuerra.ts)
  if (tipo === 'accion' && h.conjuro && pagoConjuro(e, actorId, { coste: h.coste, conjuro: h.conjuro }) === 'dentro') return [{ tipo, falta: false }];
  // El conjuro que una criatura puede lanzar dentro de su Ataque múltiple ya empezado (multiataque.ts)
  if (tipo === 'accion' && h.conjuro && h.nombre && sigueMultiataque(e, actorId, idConjuro(h.nombre))) return [{ tipo, falta: false }];
  return con(e, actorId, [tipo]);
};

/** Un objeto: una acción, o lo que diga su texto (las pociones de 2024, adicional). */
export function costesObjeto(e: Estado, actorId: string, o: Partial<Pick<Objeto, 'nombre' | 'edicion' | 'descripcion' | 'notas'>>): CosteBarra[] {
  const r = costeObjeto(o, edicionDeActor(e, actorId));
  return r === 'objeto' ? [] : con(e, actorId, [r]);
}

/** Con qué ataca esa arma: la secundaria solo si vale para luchar con dos armas. */
export const conArma = (a: Pick<AtaqueArma, 'indice' | 'valido' | 'efectos'>): ConArma =>
  ({ arma: true, ...(a.indice === 1 && a.valido ? { secundaria: true as const, ...(a.efectos?.some((x) => x.id === 'maestria-nick') ? { nick: true as const } : {}) } : {}) });

/**
 * Un arma (o Empujar y Agarrar, que van dentro de la acción de Atacar): la acción. Si está a mitad de una acción de
 * Atacar (Ataque extra), los ataques que le quedan no la necesitan, así que no falta aunque ya esté gastada. El de la mano
 * secundaria y el de después de un conjuro van con la adicional (economia.ts, `pagoAparte`); con Nick, sin gastar nada.
 */
export function costesArma(e: Estado, actorId: string, con: ConArma = {}): CosteBarra[] {
  const aparte = pagoAparte(e, actorId, con);
  if (aparte) return aparte === 'nick' ? [] : sinActuar(e, actorId, [{ tipo: 'adicional', falta: false }]);
  if (vaPreparada(e, actorId)) return sinActuar(e, actorId, [PREPARADA]);
  return sinActuar(e, actorId, [{ tipo: 'accion', falta: !atacando(e, actorId) && faltaRecurso(e, actorId, 'accion') }]);
}

/** Una acción común (Correr, Esquivar…): la acción; las que van dentro de Atacar, como un arma. */
export const costesComun = (e: Estado, actorId: string, c?: { ataque?: boolean; suelta?: 'accion' | 'gratis' }): CosteBarra[] =>
  (c?.suelta === 'gratis' ? [] : c?.ataque ? costesArma(e, actorId) : con(e, actorId, ['accion']));

/** Una acción de criatura: la que diga su ficha (las legendarias van aparte, con sus marcas propias). */
export function costesCriatura(e: Estado, actorId: string, h: Pick<HabilidadCriatura, 'gasto' | 'tipo' | 'coste'> & Partial<Pick<HabilidadCriatura, 'id'>>): CosteBarra[] {
  const g = gastoDe(h);
  // Lo que le queda de su Ataque múltiple va en la acción que ya ha gastado
  if (g === 'accion' && h.id && sigueMultiataque(e, actorId, h.id)) return [{ tipo: g, falta: false }];
  return g === 'accion' || g === 'adicional' || g === 'reaccion' ? con(e, actorId, [g]) : [];
}

/** ¿Se oscurece? Si falta cualquiera de sus costes. */
export const sinPagar = (costes: CosteBarra[]) => costes.some((c) => c.falta);

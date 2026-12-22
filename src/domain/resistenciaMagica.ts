// [5e] «Advantage on saving throws against spells»: la Resistencia mágica de más de cien criaturas, la de yuan-ti, sátiros y
// gnomos, la de un objeto (Mantle of Spell Resistance) y la del abjurador. Aquí se
// dice si le vale en una salvación; su otra mitad, la resistencia al daño de los conjuros, está en actor.ts (`ajustarDano`).

import { instancia, plantillaDe } from './actor';
import { edicionPj } from './ediciones';
import { hoja } from './hoja';
import { MATAMAGOS } from './golpesDeClase';
import { piesActores } from './proteger';
import { norm } from './texto';
import { CAR_INGLES } from './compendioEfectos';
import type { Caracteristica, Estado } from './tipos';

/** «(on) saving throws against spells», «Intelligence, Wisdom, and Charisma saving throws against magic»: con qué características; null si no lo dice. */
export function contraMagia(texto: string): Caracteristica[] | 'todas' | null {
  const m = /advantage on (?:all )?((?:(?:strength|dexterity|constitution|intelligence|wisdom|charisma)(?:,? and |, )?)*)\s*saving throws (?:against|to resist) (?:spells|magic\b)/i.exec(texto);
  if (!m) return null;
  const cars = m[1].toLowerCase().match(/[a-z]{5,}/g)?.map((x) => CAR_INGLES[x.slice(0, 3)]).filter((x): x is Caracteristica => !!x) ?? [];
  return cars.length ? cars : 'todas';
}

/** Lo que le da ventaja en su salvación contra un conjuro de `lanzadorId`, si algo se la da. */
export function ventajaContraConjuros(e: Estado, actorId: string, car: Caracteristica, lanzadorId?: string): string | undefined {
  const vale = (texto: string) => { const c = contraMagia(texto); return c === 'todas' || !!c?.includes(car); };
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    // [2014] «You have advantage on saving throws against spells cast by creatures within 5 feet of you»: hace falta el mapa
    const cerca = edicionPj(e, p) === '2014' && lanzadorId && lanzadorId !== p.id ? p.habilidades?.find((h) => MATAMAGOS.test(norm(h.nombre))) : undefined;
    if (cerca && (piesActores(e, p.id, lanzadorId!) ?? Infinity) <= 5) return cerca.nombre;
    const rasgo = p.habilidades?.find((h) => !h.conjuro && (h.tipo === 'raza' || h.tipo === 'subclase') && vale(h.descripcion ?? ''));
    if (rasgo) return rasgo.nombre;
    return hoja(e, p).ventajas.find((v) => /salvaciones contra (?:los )?conjuros/.test(norm(v.texto)))?.origen;
  }
  const i = instancia(e, actorId);
  const c = i && plantillaDe(e, i);
  return c?.habilidades.find((h) => h.tipo === 'rasgo' && (/^(?:magic resistance|resistencia (?:a la magia|magica))/.test(norm(h.nombre ?? '')) || vale(h.descripcion ?? '')))?.nombre;
}

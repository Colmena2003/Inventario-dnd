// [5e] «Advantage on saving throws against spells»: la Resistencia mágica de más de cien criaturas, la de yuan-ti, sátiros y
// gnomos, la de un objeto (Mantle of Spell Resistance) y la del abjurador. Aquí se
// dice si le vale en una salvación; su otra mitad, la resistencia al daño de los conjuros, está en actor.ts (`ajustarDano`).

import { instancia, plantillaDe } from './actor';
import { edicionPj } from './ediciones';
import { hoja } from './hoja';
import { MATAMAGOS } from './golpesDeClase';
import { piesActores } from './proteger';
import { deFrase, noLeDuermeLaMagia } from './pasivasRaza';
import { pieFirme } from './rasgosCriatura';
import { condicionDe } from './condiciones';
import { norm } from './texto';
import { CAR_INGLES } from './compendioEfectos';
import type { Consecuencia } from './salvacionesPendientes';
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

// ── Contra una condición ─────────────────────────────────────────────

const QUEDAR: [RegExp, string][] = [
  [/hechizad/, 'hechizado'], [/asustad/, 'asustado'], [/envenenad/, 'envenenado'], [/paralizad/, 'paralizado'], [/aturdid/, 'aturdido'], [/cegad/, 'cegado'],
];

/** Lo que dice un «salvaciones contra…» de la hoja: las condiciones que nombra y si vale contra el veneno. */
function contraQue(texto: string): { condiciones: string[]; veneno: boolean } | null {
  const t = /salvaciones contra (.+)/.exec(norm(texto))?.[1];
  if (!t) return null;
  return { condiciones: QUEDAR.flatMap(([re, c]) => (re.test(t) ? [c] : [])), veneno: /\bveneno\b/.test(t) };
}

/**
 * [5e] «Advantage on saving throws against being charmed» (elfos), «to avoid or end the Frightened condition» (medianos),
 * «against poison» (enanos)…: lo que le da ventaja si lo que está en juego es alguna de esas condiciones, o daño de veneno.
 */
export function ventajaContraCondicion(e: Estado, actorId: string, condiciones: readonly string[], tiposDano: readonly (string | undefined)[] = []): string | undefined {
  const cs = condiciones.map((c) => condicionDe(c) ?? norm(c));
  const veneno = cs.includes('envenenado') || tiposDano.some((t) => /veneno/.test(norm(t ?? '')));
  if (!cs.length && !veneno) return undefined;
  const vale = (texto: string) => { const q = contraQue(texto); return !!q && (q.condiciones.some((c) => cs.includes(c)) || (q.veneno && veneno)); };
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) return hoja(e, p).ventajas.find((v) => vale(v.texto))?.origen;
  const i = instancia(e, actorId);
  const c = i && plantillaDe(e, i);
  const firme = cs.includes('derribado') ? pieFirme(c?.habilidades) : null;
  if (firme) return firme;
  // Fey Ancestry, Brave, Dwarven Resilience de los libros de criaturas: la misma frase
  return c?.habilidades.find((h) => h.tipo === 'rasgo' && (h.descripcion ?? '').split(/(?<=\.)\s+/).some((f) => deFrase(f).some((m) => vale(m.texto ?? ''))))?.nombre;
}

/** Lo que le pasa a quien falla (o a quien repite): sus condiciones, para mirar si algo le da ventaja contra ellas. */
export const condicionesDe = (c: Consecuencia | undefined): string[] =>
  (c ? [...(c.condiciones?.anadir ?? []), ...(c.mas ?? []).flatMap(condicionesDe)] : []);

/** El sueño mágico: Sleep y los que lo dicen con otro nombre no le hacen nada a un elfo. */
export const inmuneAlSueno = (e: Estado, actorId: string): string | null => {
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) return noLeDuermeLaMagia(p);
  const i = instancia(e, actorId);
  const c = i && plantillaDe(e, i);
  return c?.habilidades.find((h) => h.tipo === 'rasgo' && /magic can't put|can't be put to sleep/i.test(h.descripcion ?? ''))?.nombre ?? null;
};

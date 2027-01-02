// Lo que hacen solos los rasgos de una criatura en el combate, leído del texto de su libro (2014 y 2024). Los rasgos del
// bestiario llegan como texto: aquí se reconoce la frase, no el nombre, y así valen también en las criaturas que ya estaban
// en una campaña y en las del Máster escritas igual. Solo se lee; lo que hay en el mapa lo mira apuntar.ts.

import { tipoDano, type Actor } from './actor';
import type { HabilidadCriatura } from './tipos';

type Rasgo = Pick<HabilidadCriatura, 'id' | 'nombre' | 'descripcion' | 'tipo' | 'usosMax'>;
export type Rasgos = readonly Rasgo[] | undefined;

const nombreDe = (h: Rasgo) => h.nombre || 'Rasgo';
/** Uno que solo vale en una de sus formas («Flyby (Swan Form Only)»): la app no sabe en cuál está. */
const deUnaForma = (h: Rasgo) => /(?: only\)|forma )/i.test(h.nombre ?? '');
const conTexto = (hs: Rasgos, re: RegExp) => {
  for (const h of hs ?? []) {
    const m = h.tipo === 'rasgo' && !deUnaForma(h) ? re.exec(h.descripcion ?? '') : null;
    if (m) return { h, m };
  }
  return null;
};

/** [5e] Pack Tactics: «advantage on (an) attack roll(s) against a creature if at least one of its allies is within 5 feet of the creature». */
export const enManada = (hs: Rasgos): string | null => {
  const x = conTexto(hs, /advantage on (?:an )?attack rolls? against a creature if at least one of [^.]*? allies is within 5 feet/i);
  return x && nombreDe(x.h);
};

/** Contra quién y cómo está quien ataca: lo que hace falta saber para su ventaja. */
export interface Situacion {
  cac: boolean;
  yo: Pick<Actor, 'pvActual' | 'pvMax'>;
  objetivo: Pick<Actor, 'pvActual' | 'pvMax'>;
  /** El objetivo está asustado. */
  asustado?: boolean;
  /** Lo tiene agarrado él. */
  agarrado?: boolean;
  pies?: number;
}

/** [2024] Bloodied: «while it has half its Hit Points or fewer remaining». */
const ensangrentado = (a: Pick<Actor, 'pvActual' | 'pvMax'>) => a.pvMax > 0 && a.pvActual * 2 <= a.pvMax;

/** Lo que le da ventaja o desventaja al atacar por cómo están los dos. */
export function modoPorRasgos(hs: Rasgos, s: Situacion): { vent: string[]; desv: string[] } {
  const r = { vent: [] as string[], desv: [] as string[] };
  for (const h of hs ?? []) {
    if (h.tipo !== 'rasgo' || deUnaForma(h)) continue;
    const t = h.descripcion ?? '';
    const m = /advantage on (melee )?attack rolls/i.exec(t);
    if (m && (!m[1] || s.cac)) {
      const hasta = /while it has (\d+) hit points or fewer/i.exec(t);
      // Blood Frenzy · Bloodied Fury y Bloodied Frenzy · Wounded Fury · Terror Frenzy · Grappler
      const vale = (/against any creature that doesn't have all its hit points/i.test(t) && s.objetivo.pvActual < s.objetivo.pvMax)
        || (/while (?:it is )?bloodied/i.test(t) && ensangrentado(s.yo))
        || (!!hasta && s.yo.pvActual <= Number(hasta[1]))
        || (/against frightened creatures/i.test(t) && !!s.asustado)
        || (/against any creature grappled by it/i.test(t) && !!s.agarrado);
      if (vale) r.vent.push(nombreDe(h));
    }
    const lejos = /disadvantage on any attack roll against a target more than (\d+) feet away/i.exec(t);
    if (lejos && s.pies !== undefined && s.pies > Number(lejos[1])) r.desv.push(nombreDe(h));
  }
  return r;
}

/** [2024] Bloodied Frenzy: «While Bloodied, the berserker has Advantage on attack rolls and saving throws». */
export const salvaHerida = (hs: Rasgos, yo: Pick<Actor, 'pvActual' | 'pvMax'>): string | null => {
  const x = ensangrentado(yo) ? conTexto(hs, /while bloodied[^.]*advantage on [^.]*saving throws/i) : null;
  return x && nombreDe(x.h);
};

export interface AuraVentaja { nombre: string; pies: number; /** Vale también para quien la lleva. */ aSiMismo: boolean; /** Solo para los no muertos. */ noMuertos: boolean }

/** [2024] Aura of Authority (hobgoblin) y Marshal Undead (caballero de la muerte): ventaja en ataques y salvaciones a los suyos. */
export function auraVentaja(hs: Rasgos): AuraVentaja | null {
  const x = conTexto(hs, /\b(\d+)-foot emanation originating from [^.]*advantage on attack rolls and saving throws/i);
  if (!x) return null;
  const t = x.h.descripcion ?? '';
  return { nombre: nombreDe(x.h), pies: Number(x.m[1]), aSiMismo: !/excluding itself/i.test(t), noMuertos: /^undead creatures/i.test(t) };
}

/** Cómo se va del alcance de alguien. */
export interface Salida { modo?: string; altura?: number; velocidad: Partial<Record<string, number>> }

/**
 * [5e] Flyby: «doesn't provoke opportunity attacks when it flies out of an enemy's reach»; Agile, al moverse de cualquier
 * forma. Que vuela se sabe por la velocidad elegida o su altura; si nadie ha dicho nada, quien vuela más de lo que anda.
 */
export function saleSinProvocar(hs: Rasgos, s: Salida): string | null {
  const agil = conTexto(hs, /doesn't provoke (?:an )?opportunity attacks? (?:action )?when it moves out|its movement doesn't provoke opportunity attacks/i);
  if (agil) return nombreDe(agil.h);
  const vuela = s.modo === 'volar' || (s.altura ?? 0) > 0 || (s.velocidad.volar ?? 0) > (s.velocidad.caminar ?? 0);
  // El de la doncella cisne es de su forma de cisne, la única en la que vuela: aquí sí vale, si se ha elegido volar
  const h = (hs ?? []).find((x) => x.tipo === 'rasgo' && /doesn't provoke (?:an )?opportunity attacks? (?:action )?when it flies out/i.test(x.descripcion ?? ''));
  return h && (deUnaForma(h) ? s.modo === 'volar' || (s.altura ?? 0) > 0 : vuela) ? nombreDe(h) : null;
}

/** [5e] Avoidance: lo mismo que Evasión en cualquier salvación con mitad de daño. */
export const evitaMitad = (hs: Rasgos): string | null => {
  const x = conTexto(hs, /to take only half damage, it instead takes no damage if it succeeds/i);
  return x && nombreDe(x.h);
};

export interface ParteDano { tipo?: string; n: number }

/**
 * [5e] Absorción (gólems, montículo errante): «it takes no damage and instead regains a number of hit points equal to the
 * fire damage dealt» (el giant strider, la mitad). Cuánto se cura con ese daño, antes de sus defensas.
 */
export function absorbido(hs: Rasgos, partes: readonly ParteDano[]): { nombre: string; n: number } | null {
  const x = conTexto(hs, /whenever [^.]*? is subjected to (\w+) damage,[^.]*?regains a number of hit points equal to (half )?the/i);
  const tipo = x && tipoDano(x.m[1].toLowerCase());
  if (!x || !tipo) return null;
  const total = partes.reduce((s, p) => s + (tipoDano(p.tipo) === tipo ? Math.max(0, p.n) : 0), 0);
  const n = x.m[2] ? Math.floor(total / 2) : total;
  return n > 0 ? { nombre: nombreDe(x.h), n } : null;
}

/**
 * [5e] Undead Fortitude: «a Constitution saving throw with a DC of 5 + the damage taken, unless the damage is radiant or
 * from a critical hit. On a success, the zombie drops to 1 hit point instead». La CD, o null si no le toca.
 */
export function cdAguante(hs: Rasgos, dano: number, o: { tipos?: readonly (string | undefined)[]; critico?: boolean }): number | null {
  const x = conTexto(hs, /reduces [^.]*? to 0 hit points, it (?:must make|makes) a constitution saving throw (?:with a dc of|\(dc) (\d+) (?:\+|plus) the damage taken[^.]*unless the damage is radiant/i);
  if (!x || o.critico || o.tipos?.some((t) => tipoDano(t) === 'radiante')) return null;
  return Number(x.m[1]) + dano;
}
export const nombreAguante = (hs: Rasgos): string => conTexto(hs, /drops? to 1 hit point instead/i)?.h.nombre ?? 'Aguante';

/** [2014] Relentless (jabalíes): «If the boar takes 7 damage or less that would reduce it to 0 hit points, it is reduced to 1 hit point instead». */
export function sigueEnPie(hs: Rasgos, dano: number, usos: Record<string, number> | undefined): Rasgo | null {
  const x = conTexto(hs, /takes (\d+) damage or less that would reduce it to 0 hit points, it is reduced to 1 hit point instead/i);
  return x && dano <= Number(x.m[1]) && (usos?.[x.h.id] ?? 0) < (x.h.usosMax ?? 1) ? x.h : null;
}

/** Lo que un golpe le deja a quien lo recibe por sus rasgos, hasta el final de su próximo turno. */
export interface TrasHerida { id: string; nombre: string; texto: string; /** Desventaja en ataques y pruebas (si no, es que no regenera). */ torpe?: true; /** Pies que pierde de velocidad. */ frena?: number }

export const SIN_REGENERAR = 'sin-regenerar';

/**
 * [5e] Regeneration: «if the troll takes acid or fire damage, this trait doesn't function at the start of its next turn».
 * Fear of Fire, Aversion to Fire: «if the yeti takes fire damage, it has disadvantage on attack rolls and ability checks until
 * the end of its next turn». El agua bendita del vampiro no la sabe la app: la lleva el Máster.
 */
export function trasHerida(hs: Rasgos, tipos: readonly (string | undefined)[]): TrasHerida[] {
  const suyos = tipos.map((t) => tipoDano(t)).filter(Boolean), r: TrasHerida[] = [];
  const duele = (t: string) => t.toLowerCase().split(/\W+/).some((x) => suyos.includes(tipoDano(x)));
  const reg = conTexto(hs, /takes ([\w, ]+?) damage[^.]*, this trait doesn't function/i);
  if (reg && duele(reg.m[1])) r.push({ id: SIN_REGENERAR, nombre: `Sin ${nombreDe(reg.h)}`, texto: 'No regenera al empezar su próximo turno' });
  const miedo = conTexto(hs, /takes (\w+) damage, it has disadvantage on attack rolls and ability checks until the end of its next turn/i);
  if (miedo && duele(miedo.m[1])) r.push({ id: `tras-${miedo.h.id}`, nombre: nombreDe(miedo.h), texto: 'ataques y pruebas', torpe: true });
  // Freeze (elemental de agua): «If the elemental takes cold damage… its speed is reduced by 20 feet until the end of its next turn»
  const hielo = conTexto(hs, /takes (\w+) damage, (?:it partially freezes; )?its speed (?:is reduced|decreases) by (\d+) feet until the end of its next turn/i);
  if (hielo && duele(hielo.m[1])) r.push({ id: `tras-${hielo.h.id}`, nombre: nombreDe(hielo.h), texto: `−${hielo.m[2]} pies de velocidad`, frena: Number(hielo.m[2]) });
  return r;
}

/** [5e] Enjambres: «The swarm can't regain hit points or gain temporary hit points». */
export const noSeCura = (hs: Rasgos): boolean => !!conTexto(hs, /can't regain hit points or gain temporary hit points/i);

/** [5e] Sure-Footed: «advantage on Strength and Dexterity saving throws made against effects that would knock it prone». */
export const pieFirme = (hs: Rasgos): string | null => {
  const x = conTexto(hs, /advantage on strength and dexterity saving throws made against effects that would knock it prone/i);
  return x && nombreDe(x.h);
};

/** [2014] Magic Weapons: «The golem's weapon attacks are magical». */
export const armasMagicas = (hs: Rasgos): boolean => !!conTexto(hs, /weapon attacks are magical/i);

/** [5e] Keen Smell, Keen Hearing and Sight…: con qué sentidos percibe con ventaja, para ofrecerla al tirar. */
export function sentidoAgudo(hs: Rasgos): { nombre: string; sentidos: string } | null {
  const x = conTexto(hs, /advantage on wisdom \(perception\) checks that rely on ([\w, ]+)/i);
  if (!x) return null;
  const que = [[/smell/i, 'el olfato'], [/hearing/i, 'el oído'], [/sight/i, 'la vista']].flatMap(([re, es]) => ((re as RegExp).test(x.m[1]) ? [es as string] : []));
  return que.length ? { nombre: nombreDe(x.h), sentidos: que.join(' o ') } : null;
}

/** Cómo va el combate para quien ataca por sorpresa. */
export interface Sorpresa { ronda: number; /** El objetivo aún no ha tenido ningún turno. */ sinTurno: boolean; sorprendido: boolean }

/** [2014] Assassinate y Ambusher de las criaturas: ventaja y, el asesino contra un sorprendido, crítico. */
export function porSorpresa(hs: Rasgos, s: Sorpresa): { vent: string[]; critico: boolean } {
  const r = { vent: [] as string[], critico: false };
  const asesino = conTexto(hs, /advantage on attack rolls against any creature that hasn't taken a turn/i);
  if (asesino && s.ronda === 1 && s.sinTurno) r.vent.push(nombreDe(asesino.h));
  if (asesino && s.sorprendido && /against a surprised creature is a critical hit/i.test(asesino.h.descripcion ?? '')) r.critico = true;
  const embosca = conTexto(hs, /in the first round of a combat, [^.]*advantage on attack rolls against any creature it surprised/i);
  if (embosca && s.ronda === 1 && s.sorprendido) r.vent.push(nombreDe(embosca.h));
  return r;
}

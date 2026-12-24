// Maniobras del Maestro de batalla (Superioridad en combate), leídas de su texto (huecos de combate, A2.12). Reglas de
// las dos ediciones (Manual del Jugador 2014 y 2024, el mismo esquema): dados de superioridad d8 (d10 a nivel 10 y d12 a
// nivel 18), 4 dados (5 a nivel 7 y 6 a nivel 15) que vuelven con un descanso corto, y CD de las maniobras
// 8 + competencia + FUE o DES (la mayor). Cada maniobra que tiene el personaje es una opción de la receta
// «Superioridad en combate» (rasgosAuto.ts): gasta un dado, lo tira y, si el texto lo dice, pide la salvación.

import { normalizar } from './actor';
import { clasesDeRegla } from './reglas';
import { CARACTERISTICA_DE_NOMBRE } from './texto';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';
import { esMetamagia, esOpcionDisparo } from './disparosArcanos';

/** El dado psiónico según el nivel en la clase (Psi Warrior, Soulknife): d6, d8, d10 y d12. */
export const dadoPsi = (n: number) => `d${n >= 17 ? 12 : n >= 11 ? 10 : n >= 5 ? 8 : 6}`;
export const dadoSuperioridad = (nivelGuerrero: number) => `1d${nivelGuerrero >= 18 ? 12 : nivelGuerrero >= 10 ? 10 : 8}`;
export const dadosSuperioridad = (nivelGuerrero: number) => (nivelGuerrero >= 15 ? 6 : nivelGuerrero >= 7 ? 5 : 4);

/** El rasgo que da los dados: «Combat Superiority» / «Superioridad en combate» (o «Superiority Dice»). */
export const esSuperioridad = (nombre: string) => /^(combat superiority|superioridad en combate|superiority dice|dados? de superioridad)/.test(normalizar(nombre));

/** Las dotes y el estilo que dan un dado aparte: siempre d6 y uno solo, vuelva o no a tener los del Maestro de batalla. */
const DADO_SUELTO = /^(?:martial adept|superior technique|adepto marcial|tecnica superior)$/;
export const esDadoSuelto = (nombre: string) => DADO_SUELTO.test(normalizar(nombre));

export interface ReservaSuperioridad { h: HabilidadPj; max: number; /** «1d8». */ dado: string }
/** El dado de superioridad que se gastaría ahora: los del Maestro de batalla y, cuando se acaban, el d6 de Martial Adept o de Superior Technique. */
export function reservaSuperioridad(p: Pick<Personaje, 'habilidades' | 'clases'>): ReservaSuperioridad | null {
  const n = clasesDeRegla(p).reduce((t, c) => (/^(?:guerrero|fighter)$/.test(normalizar(c.clase)) ? t + c.nivel : t), 0);
  const todas = (p.habilidades ?? []).flatMap((h): ReservaSuperioridad[] => {
    if (h.conjuro) return [];
    if (esSuperioridad(h.nombre)) return [{ h, max: dadosSuperioridad(n), dado: dadoSuperioridad(n) }];
    return esDadoSuelto(h.nombre) || (esDadoSuelto(h.opcionElegida ?? '') && !p.habilidades!.some((x) => x.origen && x.origen === h.compendioId && esDadoSuelto(x.nombre))) ? [{ h, max: 1, dado: '1d6' }] : [];
  }).sort((a, b) => Number(b.dado.slice(2)) - Number(a.dado.slice(2)));
  return todas.find((r) => (r.h.usos ?? r.max) > 0) ?? todas[0] ?? null;
}

/** Una maniobra: su texto habla de gastar un dado de superioridad. */
export const esManiobra = (h: { nombre: string; descripcion?: string }) =>
  !esSuperioridad(h.nombre) && /expend (?:one|a) superiority die|gasta(?:s|r)? un dado de superioridad/i.test(h.descripcion ?? '');


export interface LecturaManiobra {
  /** Qué hace el dado: se suma al daño (o es el daño de otro, Ataque de barrido), u otra cosa (ataque, CA, una prueba). */
  dado: 'dano' | 'otra';
  /** A quién va: un enemigo (lo que golpea o salva), un aliado (Reunir, Golpe del comandante) o uno mismo. */
  objetivos: 'enemigo' | 'aliado' | 'yo';
  salvacion?: Caracteristica;
  /** Lo que le pasa a quien falla la salvación, en el texto («knocked Prone»…), corto. */
  alFallar?: string;
}

/** Lee lo que hace una maniobra de su texto (en el inglés de 5etools o en español). */
export function leerManiobra(descripcion: string): LecturaManiobra {
  const t = descripcion.replace(/\s+/g, ' ');
  const n = normalizar(t);
  const dano = /add (?:the|that|this) (?:superiority )?die(?: roll)? to (?:the|that|this|one|its|the attack's|the weapon's) (?:attack's |weapon's )?damage|to the attack's damage roll|damage equal to the number (?:you )?roll|add(?:ing)? the superiority die to (?:the|its) damage|suma el dado al dano/i.test(t);
  const s = t.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i) ?? n.match(/salvacion de (fuerza|destreza|constitucion|inteligencia|sabiduria|carisma)/);
  const alFallar = s ? (t.match(/saving throw(?:\.|,)?\s*(?:or\s+|On a failed save,?\s*)([^.]{3,120})/i)?.[1]?.trim()) : undefined;
  // Para uno mismo: lo que reduce el daño que recibe o suma a su CA, su ataque o una prueba
  const propio = /reduce the damage|to your AC|add (?:it|the die|that die) to the (?:attack )?roll|add it to the roll|add the (?:superiority )?die to the (?:check|roll|attack roll)|reduce el dano/i.test(t);
  const aliado = !dano && !s && !propio && /\b(?:companions?|comrades?|allies|ally)\b/i.test(t);
  const enemigo = !propio && (!!s || dano || /hit a creature|attack roll against a creature|misses you|feint|creature you can see moves/i.test(t));
  return {
    dado: dano ? 'dano' : 'otra',
    objetivos: aliado ? 'aliado' : enemigo ? 'enemigo' : 'yo',
    ...(s ? { salvacion: CARACTERISTICA_DE_NOMBRE[normalizar(s[1])] } : {}),
    ...(alFallar ? { alFallar: alFallar.slice(0, 120) } : {}),
  };
}

/**
 * Lo automatizado de una opción de clase que aplica una receta (al menos en parte: el dado, el daño y la salvación; lo
 * demás lo hace la mesa): las maniobras (Superioridad en combate), los Disparos arcanos y la metamagia (lo que gasta).
 */
export function automatizacionOpcionReceta<A extends string>(tipoOpcion: string, nombre: string, descripcion: string, antes: A): A | 'parcial' {
  if (antes !== 'texto') return antes;
  if (tipoOpcion === 'Maniobra' && esManiobra({ nombre, descripcion })) return 'parcial';
  if (tipoOpcion === 'Disparo arcano' && esOpcionDisparo({ nombre })) return 'parcial';
  if (tipoOpcion === 'Metamagia' && esMetamagia({ nombre })) return 'parcial';
  return antes;
}

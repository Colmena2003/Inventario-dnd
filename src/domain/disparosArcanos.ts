// Disparo arcano del Arquero arcano (huecos de combate, A2.12), leído del texto de cada opción. Reglas por edición
// (texto oficial en clases.json y opciones.json):
//   · 2014 (Xanathar): 2 usos por descanso corto o largo; cada opción dice su daño («2d6 psychic»), que sube a nivel 18
//     («increases to 4d6»); CD = 8 + competencia + INT.
//   · 2024: usos = modificador de INT (mínimo 1) por descanso corto o largo; el dado de disparo arcano es d6 (d8 a
//     nivel 10, d10 a 15 y d12 a 18) y cada opción tira uno o dos («two rolls of your Arcane Shot Die»); misma CD.
// Cada opción que tiene el personaje es una opción de la receta «Disparo arcano» (rasgosAuto.ts).

import { normalizar, tipoDano } from './actor';
import type { Edicion } from './ediciones';
import type { Caracteristica } from './tipos';

export const esDisparoArcanoRasgo = (nombre: string) => /^(arcane shot|disparo arcano)$/.test(normalizar(nombre));

/** Una opción de Disparo arcano: por su nombre, en las dos ediciones. */
export const esOpcionDisparo = (h: { nombre: string }) =>
  /^(banishing|beguiling|bursting|enfeebling|grasping|piercing|seeking|shadow) (arrow|shot)$/i.test(h.nombre.trim());

export const dadoDisparo2024 = (nivelGuerrero: number) => `d${nivelGuerrero >= 18 ? 12 : nivelGuerrero >= 15 ? 10 : nivelGuerrero >= 10 ? 8 : 6}`;

export const usosDisparo = (ed: Edicion, modInt: number) => (ed === '2014' ? 2 : Math.max(1, modInt));

const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };

export interface LecturaDisparo { dados?: string; tipoDano?: string; salvacion?: Caracteristica; alFallar?: string; mitad?: boolean }

/** Lo que hace una opción de Disparo arcano para un guerrero de ese nivel y esa edición. */
export function leerDisparo(descripcion: string, ed: Edicion, nivelGuerrero: number): LecturaDisparo {
  const t = descripcion.replace(/\s+/g, ' ');
  const r: LecturaDisparo = {};
  if (ed === '2024' || /Arcane Shot Die/.test(t)) {
    const m = t.match(/(\w+) damage equal to (one|two) rolls? of your Arcane Shot Die/i);
    if (m) { r.dados = `${m[2].toLowerCase() === 'two' ? 2 : 1}${dadoDisparo2024(nivelGuerrero)}`; const k = tipoDano(m[1]); if (k) r.tipoDano = k; }
  } else {
    // 2014: el primer daño que dice (salvo el que solo llega a nivel 18), y a nivel 18 el aumento
    const solo18 = t.split(/After you reach 18th level/i);
    const base = solo18[0].match(/(\d+d\d+) (\w+) damage/i);
    const al18 = (solo18[1] ?? '').match(/(\d+d\d+) (\w+) damage/i);
    const sube = t.match(/increases? to (\d+d\d+) when you reach 18th level/i);
    const m = base ?? (nivelGuerrero >= 18 ? al18 : null);
    if (m) {
      r.dados = nivelGuerrero >= 18 && sube ? sube[1] : m[1];
      const k = tipoDano(m[2]); if (k) r.tipoDano = k;
    }
  }
  const s = t.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i);
  if (s) {
    r.salvacion = CAR[s[1].toLowerCase()];
    const f = t.match(/saving throw,? (?:or (?:be |have |it is )?|On a failed save,? )([^.]{3,120})/i);
    if (f) r.alFallar = f[1].trim();
    if (/successful save,? (?:a |the )?(?:target|creature) takes half/i.test(t)) r.mitad = true;
  }
  return r;
}

// ── Metamagia (opciones del hechicero): lo que cuesta en puntos de hechicería, del texto ──

/** Una opción de metamagia, por su nombre (las mismas en las dos ediciones). */
export const esMetamagia = (h: { nombre: string }) =>
  /^(careful|distant|empowered|extended|heightened|quickened|seeking|subtle|transmuted|twinned) spell$/i.test(h.nombre.trim());

/** Puntos que cuesta: «spend 2 sorcery points»; null si depende del conjuro (Hechizo gemelo de 2014: su nivel). */
export function costeMetamagia(descripcion: string): number | null {
  const m = descripcion.match(/spend (\d+) (?:additional )?sorcery points?/i);
  return m && !/sorcery points? equal to/i.test(descripcion) ? Number(m[1]) : null;
}

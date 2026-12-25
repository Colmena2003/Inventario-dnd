// Trasfondos y condiciones de 5etools → entradas del compendio.
// - Un trasfondo trae sus competencias en habilidades y herramientas, sus idiomas y, en 2024, las tres
//   características entre las que se reparte la mejora y la dote de origen que da (enlazada a su ficha).
// - Una condición (Cegado, Derribado…) o un estado (Concentración, Sorprendido…) es texto de reglas; las condiciones
//   de la app se pueden poner a un personaje desde su ficha.

import type { EntradaCondicion, EntradaTrasfondo } from '../../src/domain/compendio';
import { CAR_INGLES } from '../../src/domain/compendioEfectos';
import type { Caracteristica, Habilidad, Modificador } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { HABILIDAD_INGLES } from './dotes';
import { aTexto, limpiar } from './texto';

const cap = (s: string) => s.replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase()).replace(/ (?:Of|The)\b/g, (m) => m.toLowerCase());

const IDIOMA_ES: Record<string, string> = { anyStandard: 'estándar a elegir', any: 'cualquiera a elegir', anyExotic: 'exótico a elegir' };
const HERRAMIENTA_ES: Record<string, string> = {
  anyGamingSet: 'un juego a elegir', anyArtisansTool: 'unas herramientas de artesano a elegir', anyMusicalInstrument: 'un instrumento a elegir', any: 'una a elegir',
};

/** «Insight, Religion»; los «elige N» van aparte. */
function habilidadesDe(x: Con): { fijas: Habilidad[]; elige: number } {
  const fijas: Habilidad[] = [];
  let elige = 0;
  for (const s of (x.skillProficiencies as Record<string, unknown>[] | undefined) ?? []) {
    for (const [k, v] of Object.entries(s)) {
      if (v === true && HABILIDAD_INGLES[k]) fijas.push(HABILIDAD_INGLES[k]);
      if (k === 'any' && typeof v === 'number') elige += v;
      if (k === 'choose') elige += (v as { count?: number }).count ?? 1;
    }
  }
  return { fijas, elige };
}

const listaDe = (l: unknown, nombres: Record<string, string>): string[] => ((l as Record<string, unknown>[] | undefined) ?? []).flatMap((o) => Object.entries(o).map(([k, v]) => {
  if (k === 'choose') return `uno de: ${((v as { from?: string[] }).from ?? []).join(', ')}`;
  if (typeof v === 'number') return `${v > 1 ? `${v} ` : ''}${nombres[k] ?? k}`;
  return cap(nombres[k] ?? k);
}));

/** Las tres características de 2024 (la primera opción de `ability`). */
function caracteristicasDe(x: Con): Caracteristica[] {
  const a = (x.ability as { choose?: { weighted?: { from: string[] } } }[] | undefined)?.[0];
  return (a?.choose?.weighted?.from ?? []).map((c) => CAR_INGLES[c]).filter(Boolean);
}

export interface CtxTrasfondo {
  nombreFuente: (s: string) => string;
  /** El id de la dote por su nombre en inglés y su edición. */
  dote: (nombre: string, edicion: string) => string | undefined;
}

export function trasfondoDe5e(x: Con, ctx: CtxTrasfondo): EntradaTrasfondo {
  const nombre = String(x.name);
  const { fijas, elige } = habilidadesDe(x);
  const herramientas = listaDe(x.toolProficiencies, HERRAMIENTA_ES);
  const idiomas = listaDe(x.languageProficiencies, IDIOMA_ES);
  const caracteristicas = caracteristicasDe(x);
  // Genie Touched no trae `feats`: la dote se lee de su texto («Feat: Magic Initiate (Wizard)»)
  const enTexto = x.edicion === '2024' ? /Feat: ([\w' ]+?)(?: \((\w+)\))?$/m.exec(aTexto(x.entries as never)) : null;
  const claveDote = Object.keys(((x.feats as Record<string, boolean>[] | undefined) ?? [])[0] ?? {})[0]
    ?? (enTexto ? enTexto.slice(1, 3).filter(Boolean).join('; ').toLowerCase() : undefined);
  // «magic initiate; cleric|xphb» → «Magic Initiate (Cleric)»
  const [base, variante] = (claveDote?.split('|')[0] ?? '').split(';').map((s) => s.trim());
  const dote = claveDote === 'anyFromCategory' ? { nombre: 'Un don oscuro a elegir' } : claveDote ? { nombre: cap(base) + (variante ? ` (${cap(variante)})` : ''), ...(ctx.dote(base, x.edicion) ? { id: ctx.dote(base, x.edicion) } : {}) } : undefined;
  const modificadores: Modificador[] = fijas.map((h) => ({ objetivo: 'compHab', texto: h }));
  const otraFuente = ['PHB', 'XPHB'].includes(x.source) ? '' : `-${x.source.toLowerCase()}`;
  return {
    id: `trasfondo:${slug(nombre)}${x.edicion === '2024' ? '-2024' : ''}${otraFuente}`,
    version: x.edicion, categoria: 'trasfondo', nombre, descripcion: aTexto(x.entries as never).replace(/:\./g, ':'),
    wiki: `https://5e.tools/backgrounds.html#${encodeURIComponent(nombre.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source), automatizacion: caracteristicas.length || fijas.length ? 'parcial' : 'texto',
    habilidades: fijas, ...(elige ? { eligeHabilidades: elige } : {}), modificadores,
    ...(herramientas.length ? { herramientas } : {}), ...(idiomas.length ? { idiomas } : {}),
    ...(caracteristicas.length ? { eleccion: { opciones: caracteristicas, puntos: 3, maxCada: 2 } } : {}),
    ...(dote ? { dote } : {}),
  };
}

/** Los nombres de la app para las condiciones y estados del manual. */
const CONDICION_ES: Record<string, string> = {
  blinded: 'Cegado', charmed: 'Hechizado', deafened: 'Ensordecido', exhaustion: 'Agotamiento', frightened: 'Asustado', grappled: 'Agarrado',
  incapacitated: 'Incapacitado', invisible: 'Invisible', paralyzed: 'Paralizado', petrified: 'Petrificado', poisoned: 'Envenenado', prone: 'Derribado',
  restrained: 'Apresado', stunned: 'Aturdido', unconscious: 'Inconsciente', bloodied: 'Ensangrentado', concentration: 'Concentración', surprised: 'Sorprendido',
};

export function condicionDe5e(x: Con, tipo: 'Condición' | 'Estado', nombreFuente: (s: string) => string): EntradaCondicion {
  const ingles = String(x.name);
  const nombre = CONDICION_ES[ingles.toLowerCase()] ?? ingles;
  return {
    id: `condicion:${slug(ingles)}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: 'condicion', nombre, ingles, tipoCondicion: tipo, descripcion: limpiar(aTexto(x.entries as never)),
    wiki: `https://5e.tools/conditionsdiseases.html#${encodeURIComponent(ingles.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: nombreFuente(x.source), automatizacion: 'texto',
  };
}

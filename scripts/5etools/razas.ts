// Razas (2014) y especies (2024) de 5etools → entradas del compendio. Lo que se elige al crear el personaje sale
// como entrada propia: cada subraza de 2014 fusionada con su raza («Elf (High)») y cada linaje o legado de 2024
// («Tiefling (Abyssal Legacy)», «Dragonborn (Black)»). De los datos estructurados salen tamaño, velocidades,
// mejora de característica, visión, resistencias, competencias y conjuros; la ficha curada
// (scripts/5etools/curadoRazas.ts) añade lo que solo cuenta el texto, como el arma de aliento.

import type { EntradaRaza } from '../../src/domain/compendio';
import type { Automatizacion } from '../../src/domain/compendioEfectos';
import type { MecanicaHabilidad, Modificador, SalvacionHab, Tamano, TiradaHab } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { CONDICION_ES, slug } from './conjuros';
import { corregirAumentos } from './curadoAumentosRaza';
import { corregirConjurosRaza } from './curadoConjurosRaza';
import { aplicarMod, type Mod } from './copias';
import { efectosDe } from './dotes';
import { aTexto, limpiar } from './texto';

const TAMANO: Record<string, Tamano> = { T: 'diminuto', S: 'pequeño', M: 'mediano', L: 'grande', H: 'enorme' };

type Bloque = { name?: string; data?: { overwrite?: string }; [k: string]: unknown };

/** Reemplaza `{{variable}}` en todo un objeto (las plantillas de las versiones de 5etools). */
function conVariables<T>(x: T, vars: Record<string, string>): T {
  return JSON.parse(JSON.stringify(x).replace(/\{\{(\w+)\}\}/g, (m, k: string) => vars[k] ?? m)) as T;
}

/** Aplica los cambios de una versión (o de su plantilla) sobre la raza base. */
function aplicarVersion(base: Con, v: Record<string, unknown>): Con {
  const { _mod, _abstract: _a, _implementations: _i, _variables: _v, ...propio } = v as Record<string, unknown> & { _mod?: Record<string, Mod | Mod[]> };
  const out: Record<string, unknown> = { ...base, ...propio };
  for (const [campo, mods] of Object.entries(_mod ?? {})) {
    for (const m of ([] as Mod[]).concat(mods)) out[campo] = aplicarMod(out[campo], m, campo, String(v.name));
  }
  delete out._versions;
  return out as Con;
}

/** «Tiefling; Abyssal Legacy» → «Tiefling (Abyssal Legacy)». */
const nombreVersion = (s: string) => s.replace(/^([^;]+);\s*(.+)$/, '$1 ($2)');

// Erratas de 5etools: las versiones del Shifter de MPMM rehacen «Shifting» y se comen la frase de cuántas veces se
// puede usar (la raza base sí la trae: tantas como el bonificador de competencia). Sin ella, el jugador no sabe sus usos
// (bug de Discord del 2026-12-13) y la ficha no le pone contador (src/domain/usosRaza.ts).
const SIN_USOS_SHIFTER = /(When you shift, you gain temporary hit points equal to 2 × your proficiency bonus(?: \+ [^,.]+)?), and you regain all expended uses/;
export const arreglarTexto = (t: string) =>
  t.replace(SIN_USOS_SHIFTER, '$1. You can shift a number of times equal to your proficiency bonus, and you regain all expended uses');

/** Una raza y sus versiones: si las tiene, solo las versiones (la base pide elegir una). */
export function expandirVersiones(x: Con): Con[] {
  const versiones = (x._versions as Record<string, unknown>[] | undefined) ?? [];
  if (!versiones.length) return [x];
  const out: Con[] = [];
  for (const v of versiones) {
    if (v._abstract) {
      for (const imp of (v._implementations as Record<string, unknown>[] | undefined) ?? []) {
        const plantilla = conVariables(v._abstract as Record<string, unknown>, (imp._variables as Record<string, string>) ?? {});
        const r = aplicarVersion(aplicarVersion(x, plantilla), imp);
        out.push({ ...r, name: nombreVersion(String(r.name)) });
      }
    } else {
      const r = aplicarVersion(x, v);
      out.push({ ...r, name: nombreVersion(String(r.name)) });
    }
  }
  return out;
}

/** Fusiona una subraza de 2014 con su raza, como hace 5etools al enseñarla. */
export function fusionarSubraza(raza: Con, sub: Con): Con {
  const out: Record<string, unknown> = { ...raza, source: sub.source, edicion: sub.edicion };
  out.name = sub.name ? `${raza.name} (${sub.name})` : raza.name;
  out.padre = raza.name;
  const concatenar = ['resist', 'immune', 'conditionImmune', 'skillProficiencies', 'languageProficiencies', 'weaponProficiencies', 'armorProficiencies', 'toolProficiencies', 'traitTags', 'feats'];
  for (const k of concatenar) if (sub[k]) out[k] = [...((raza[k] as unknown[] | undefined) ?? []), ...(sub[k] as unknown[])];
  // La mejora de 2014 son dos sumas (raza + subraza): se juntan en una
  if (sub.ability) {
    const suma: Record<string, unknown> = {};
    for (const a of [...((raza.ability as Record<string, unknown>[] | undefined) ?? []).slice(0, 1), ...(sub.ability as Record<string, unknown>[]).slice(0, 1)]) {
      for (const [k, v] of Object.entries(a)) suma[k] = typeof v === 'number' && typeof suma[k] === 'number' ? (suma[k] as number) + v : v;
    }
    out.ability = [suma];
  }
  for (const k of ['speed', 'darkvision', 'additionalSpells', 'size']) if (sub[k] != null) out[k] = sub[k];
  // Las entradas de la subraza van detrás; las que dicen `overwrite` sustituyen a la de la raza con ese nombre
  const entradas = [...((raza.entries as Bloque[] | undefined) ?? [])];
  for (const e of (sub.entries as Bloque[] | undefined) ?? []) {
    const i = e.data?.overwrite ? entradas.findIndex((x) => x.name === e.data!.overwrite) : -1;
    if (i >= 0) entradas.splice(i, 1, e); else entradas.push(e);
  }
  out.entries = entradas;
  delete out._versions;
  return out as Con;
}

// ── Conversión ────────────────────────────────────────────────────

export interface CuradaRaza {
  modificadores?: Modificador[];
  usosMax?: number;
  recarga?: string;
  mecanica?: MecanicaHabilidad;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
  parcial?: boolean;
}

export interface ContextoRaza {
  curada?: CuradaRaza;
  previo?: { id?: string; iconoUrl?: string; iconoArchivo?: string };
  nombreFuente: (src: string) => string;
}

/** Rasgos con nombre que ya cubren los datos estructurados o que no cambian nada en la hoja. */
const CUBIERTO = /^(age|size|speed|alignment|languages?|creature type|ability score (increase|increases)|darkvision|superior darkvision|.*\bresistance\b|.*\bresilience\b|keen senses|.*\bweapon training\b|.*\barmor training\b|tool proficiency|skill (versatility|proficiency)|.*\bproficiency\b|.*\bspellcasting\b|.*\bmagic\b|.*\blegacy\b|.*\blineage\b|.*\bancestry\b|.*\bheritage\b)/i;

const VELOCIDAD: Record<string, Modificador['objetivo']> = { fly: 'vel:volar', swim: 'vel:nadar', climb: 'vel:trepar', burrow: 'vel:excavar' };

/**
 * La visión en la oscuridad que dice el texto. 5etools a veces deja en una variante el número de otra (el Tiefling de
 * legado abisal de 2024 con 120 cuando su texto dice 60; el kithkin de Lorwyn con los 120 del de Shadowmoor, sin
 * Darkvision en su texto): si el texto da otro alcance, manda el texto; si no la menciona, no tiene.
 */
export function visionDelTexto(texto: string, dato: number | undefined): number | undefined {
  if (typeof dato !== 'number') return undefined;
  const parrafos = texto.split(/\n+/).filter((p) => /\bdarkvision\b/i.test(p));
  if (!parrafos.length) return undefined;
  const alcances = [...new Set(parrafos.flatMap((p) => [...p.matchAll(/(\d+)[- ](?:feet|foot|ft)\b/g)].map((m) => Number(m[1]))))];
  return alcances.length === 1 && alcances[0] !== dato ? alcances[0] : dato;
}

export function razaDe5e(x: Con, ctx: ContextoRaza): EntradaRaza {
  const e = efectosDe(x);
  const c = ctx.curada;
  const modificadores: Modificador[] = [...e.modificadores];
  const vision = visionDelTexto(arreglarTexto(aTexto(x.entries as never)), x.darkvision as number | undefined);
  if (vision) modificadores.push({ objetivo: 'sentido:oscuridad', valor: vision, fijar: true });
  for (const k of (x.conditionImmune as string[] | undefined) ?? []) modificadores.push({ objetivo: 'inmuneCondicion', texto: CONDICION_ES[k] ?? k });
  const vel = x.speed as number | Record<string, number | boolean> | undefined;
  const andar = typeof vel === 'number' ? vel : typeof vel?.walk === 'number' ? vel.walk : 30;
  if (vel && typeof vel === 'object') {
    for (const [k, v] of Object.entries(vel)) {
      if (!VELOCIDAD[k]) continue;
      // `true` es «igual que la de andar»
      modificadores.push({ objetivo: VELOCIDAD[k], valor: v === true ? andar : Number(v), fijar: true });
    }
  }
  const tamanos = ((x.size as string[] | undefined) ?? ['M']).map((t) => TAMANO[t]).filter(Boolean);
  if (tamanos.length > 1) modificadores.push({ objetivo: 'nota', texto: `Tamaño a elegir: ${tamanos.join(' o ')}` });
  modificadores.push(...(c?.modificadores ?? []));

  const rasgos = ((x.entries as Bloque[] | undefined) ?? []).filter((b) => b && typeof b === 'object' && b.name);
  const sinCubrir = rasgos.filter((b) => !CUBIERTO.test(String(b.name)));
  const descripcion = arreglarTexto(aTexto(x.entries as never));
  const conjuros = corregirConjurosRaza(x.name, x.edicion, descripcion, e.conjuros);
  const hay = modificadores.length > 0 || !!e.eleccion || !!e.eligeHabilidades || !!e.eligeResistencia || !!conjuros;
  // Una dote a elegir (humano variante; el humano de 2024, una de origen)
  const feats = (x.feats as { any?: number; anyFromCategory?: { category: string[] } }[] | undefined)?.[0];
  const dote = feats ? (feats.anyFromCategory?.category.includes('O') ? { tipo: 'Origen' } : {}) : undefined;
  let automatizacion: Automatizacion = !hay ? 'texto' : sinCubrir.length ? 'parcial' : 'completa';
  if (c) automatizacion = c.parcial ? 'parcial' : 'completa';

  const otraFuente = ['PHB', 'XPHB'].includes(x.source) ? '' : `-${x.source.toLowerCase()}`;
  const padre = (x.padre as string | undefined) ?? (/\(/.test(x.name) ? x.name.replace(/\s*\(.*$/, '') : undefined);
  return corregirAumentos(x.name, x.edicion, {
    id: ctx.previo?.id ?? `raza:${slug(x.name)}${x.edicion === '2024' ? '-2024' : ''}${otraFuente}`,
    version: x.edicion, categoria: 'raza', nombre: x.name,
    descripcion,
    wiki: `https://5e.tools/races.html#${encodeURIComponent(x.name.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion,
    ...(ctx.previo?.iconoUrl ? { iconoUrl: ctx.previo.iconoUrl } : {}), ...(ctx.previo?.iconoArchivo ? { iconoArchivo: ctx.previo.iconoArchivo } : {}),
    ...(padre && padre !== x.name ? { padre } : {}),
    velocidad: andar,
    tamano: tamanos.includes('mediano') ? 'mediano' : tamanos[0] ?? 'mediano',
    modificadores,
    ...(e.eleccion ? { eleccion: e.eleccion } : {}),
    ...(e.eligeHabilidades ? { eligeHabilidades: e.eligeHabilidades } : {}),
    ...(e.eligeResistencia ? { eligeResistencia: e.eligeResistencia } : {}),
    ...(c?.mecanica ? { mecanica: c.mecanica } : {}), ...(c?.tiradas ? { tiradas: c.tiradas } : {}), ...(c?.salvacion ? { salvacion: c.salvacion } : {}),
    ...(c?.usosMax ? { usosMax: c.usosMax, ...(c.recarga ? { recarga: c.recarga } : {}) } : {}),
    ...(conjuros ? { conjuros } : {}),
    ...(dote ? { dote } : {}),
  });
}

/** Todas las razas elegibles: subrazas fusionadas y versiones desplegadas. */
export function razasElegibles(razas: Con[], subrazas: Con[]): Con[] {
  const out: Con[] = [];
  for (const r of razas) {
    const subs = subrazas.filter((s) => s.raceName === r.name && s.raceSource === r.source);
    const base = subs.length ? subs.map((s) => fusionarSubraza(r, s)) : [r];
    for (const b of base) out.push(...expandirVersiones(b));
  }
  return out.map((x) => ({ ...x, name: limpiar(x.name) }));
}

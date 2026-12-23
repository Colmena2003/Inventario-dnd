// Lo que las razas dicen en su texto y la ficha tiene que hacer sola (bugs de Discord del 2026-12-12 y 13):
//  · La armadura natural (Tortle: CA 17; Lizardfolk, Autognome, Thri-kreen: 13 + DES; Loxodon: 12 + CON) y el +1 a la
//    CA del Warforged. Se lee del texto del rasgo de raza al calcular la hoja, así vale también para los personajes que
//    ya estaban hechos. La CA natural es otra forma de calcular la CA: cuenta si sale mejor (hoja.ts, `caBase`).
//  · Los rasgos raciales de usos limitados (Shifting, Breath Weapon, Relentless Endurance, Fey Gift…: 61 razas). Cada
//    uno pasa a ser un rasgo propio con su contador: cuántos usos tiene, de dónde salen (el bonificador de competencia o
//    uno por descanso) y cuándo vuelven. Los de «tantas veces como tu bonificador de competencia» suben con el nivel.
//  · Los que gastan una acción, una adicional o la reacción sin límite de usos (Nimble Escape, Aggressive, Lucky
//    Footwork, Shell Defense…) también van aparte, para que tengan su botón en la barra.
// Va en inglés porque el texto de las razas es el de 5etools.

import { bonoCompetencia, nivelTotal } from './reglas';
import type { Caracteristica, HabilidadPj, Modificador, Personaje } from './tipos';
import { norm } from './texto';

// ── Armadura natural ─────────────────────────────────────────────

const CAR_INGLES: Record<string, Caracteristica> = {
  strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car',
};

// «base AC of 17», «base AC is 13 + Dexterity modifier», «base Armor Class is 13 + your Dexterity modifier»,
// «your AC is 12 + your Constitution modifier»
const CA_BASE = /(?:base (?:AC|Armor Class)|your AC) (?:is|of) (\d+)(?:\s*\+\s*(?:your )?(strength|dexterity|constitution|intelligence|wisdom|charisma) modifier)?/i;
// El +1 del Warforged; los «+N a la CA mientras…» (Shell Defense, Beasthide) son de un momento y no cuentan
const CA_MAS = /^(?:•\s*)?(?:[A-Z][\w' ]{1,40}\.\s*)?You gain a \+(\d) bonus to (?:your )?Armor Class\./;

/** Lo que la raza hace con la CA, leído de su texto: otra CA base sin armadura y bonos fijos. */
export function modsCaDeTexto(texto: string | undefined): Modificador[] {
  if (!texto) return [];
  const r: Modificador[] = [];
  for (const parrafo of texto.split(/\n+/)) {
    const base = parrafo.match(CA_BASE);
    if (base && !r.some((m) => m.objetivo === 'caBase')) {
      const car = base[2] ? CAR_INGLES[base[2].toLowerCase()] : undefined;
      r.push({ objetivo: 'caBase', valor: Number(base[1]), ...(car ? { sumaCar: car } : {}) });
    }
    const mas = parrafo.match(CA_MAS);
    if (mas) r.push({ objetivo: 'ca', valor: Number(mas[1]) });
  }
  return r;
}

/** Los modificadores de CA que el rasgo de raza aún no lleva puestos (si el importador ya los trae, no se duplican). */
export function modsCaDeRaza(h: Pick<HabilidadPj, 'tipo' | 'descripcion' | 'modificadores'>): Modificador[] {
  if (h.tipo !== 'raza') return [];
  const ya = new Set((h.modificadores ?? []).map((m) => m.objetivo));
  return modsCaDeTexto(h.descripcion).filter((m) => !ya.has(m.objetivo));
}

// ── Rasgos de usos limitados ───────────────────────────────────

export interface UsoRaza {
  nombre: string;
  /** El párrafo del rasgo (y los que lo siguen sin título). */
  texto: string;
  /** Tantos usos como el bonificador de competencia; si no, `max`. */
  porCompetencia: boolean;
  max: number;
  recarga: 'Descanso largo' | 'Descanso corto';
  coste?: string;
  /** Sin límite de usos: solo gasta su acción. */
  libre?: true;
  /** El nivel de personaje al que llega (Draconic Flight, al 5); sin él, desde el principio. */
  desde?: number;
}

const POR_COMPETENCIA = /number of times equal to your proficiency bonus/i;
const UNA_VEZ = /(?:can't|cannot) (?:use it|use this \w+|do so|use (?:it|this \w+) again)[^.]*?until you (?:finish|complete) (?:a|1d4) (short or long|long|short) rest|once per (long|short) rest/i;
// Los conjuros de raza («You can cast…») ya llevan sus usos como conjuros (conjurosOtorgados.ts)
const CONJURO = /\bcast\b/i;
const TITULO = /^(?:•\s*)?([A-Z][^.\n]{1,60})\.\s+([\s\S]*)$/;

function recargaDe(texto: string): UsoRaza['recarga'] {
  return /(?:finish|complete) a (short or long|short) rest|once per short rest/i.test(texto) ? 'Descanso corto' : 'Descanso largo';
}

function costeDe(texto: string): string | undefined {
  if (/\bas a bonus action\b|\buse a bonus action\b|\b(?:take|with) a bonus action\b/i.test(texto)) return 'Acción adicional';
  if (/\bas a reaction\b|\buse your reaction\b|\btake a reaction\b/i.test(texto)) return 'Reacción';
  if (/\bas an action\b|\bas a magic action\b|\btake (?:a|the) magic action\b|\buse your action\b/i.test(texto)) return 'Acción';
  return undefined;
}

/** Se usan, pero ni gastan una acción ni cuentan usos: Feline Agility vuelve al pasar un turno quieto; Healing Machine, al recibir Mending; los aparatos del gnomo de las rocas cuestan 10 minutos. */
const SIN_COSTE = /^(?:Feline Agility|Healing Machine|Gnomish Lineage \(Rock Gnome\))$/;

/** «Searing light temporarily radiates from your eyes and mouth»: una frase larga en minúsculas no es el título de un rasgo. */
const esFrase = (titulo: string) => titulo.split(/\s+/).length > 5 && !/\(/.test(titulo);

const NIVEL_LLEGA = String.raw`(?:starting at|beginning at|when you reach|at) (?:character )?(?:level (\d+)|(\d+)(?:st|nd|rd|th) level)`;
const LLEGA_ENTERO = new RegExp(`^${NIVEL_LLEGA}`, 'i');
const LLEGA_FRASE = new RegExp(String.raw`\b${NIVEL_LLEGA}`, 'i');
const nivelDe = (m: RegExpMatchArray | null) => (m ? Number(m[1] ?? m[2]) : undefined);

/** El nivel al que llega un rasgo entero: solo si es lo primero que dice («Draconic Flight. When you reach character level 5, …»). */
const desdeDe = (nombre: string, texto: string) => nivelDe(texto.replace(/^•\s*/, '').slice(nombre.length + 1).trimStart().match(LLEGA_ENTERO));

/** Un rasgo de la raza que llega o mejora a un nivel. */
export interface RasgoPorNivel { nombre: string; desde: number; texto: string; /** Llega entero a ese nivel; si no, mejora el que ya tenía. */ nuevo: boolean }

/**
 * Lo que el texto de una raza dice que llega con el nivel de personaje: rasgos enteros (Large Form) y mejoras de los que
 * ya tenía (el Spider Climb del dhampir). Sin los conjuros (conjurosOtorgados.ts) ni los dados que suben (`formulaRazaAlNivel`).
 */
export function rasgosPorNivel(texto: string | undefined): RasgoPorNivel[] {
  return bloquesDeRaza(texto).flatMap(({ nombre, texto: t }): RasgoPorNivel[] => {
    const desde = desdeDe(nombre, t);
    if (desde) return CONJURO.test(t) ? [] : [{ nombre, desde, texto: t, nuevo: true }];
    return t.split(/\n+|(?<=[.;])\s+/).flatMap((frase) => {
      const n = /\b(?:cast|spells?|cantrips?)\b/i.test(frase) || /\bincreases? (?:to|by)\b/i.test(frase) ? undefined : nivelDe(frase.match(LLEGA_FRASE));
      return n && n > 1 ? [{ nombre, desde: n, texto: frase.trim(), nuevo: false }] : [];
    });
  });
}

export interface BloqueRaza { nombre: string; /** Su párrafo entero, con el título, y los que lo siguen sin título. */ texto: string }

/** El texto de una raza, partido en sus rasgos con nombre. Las opciones de una lista son del rasgo que la abre. */
export function bloquesDeRaza(texto: string | undefined): BloqueRaza[] {
  if (!texto) return [];
  const bloques: (BloqueRaza & { lista?: true })[] = [];
  for (const parrafo of texto.split(/\n\n+/)) {
    const ultimo = bloques[bloques.length - 1];
    // «…choose one of the following: • Cloud's Jaunt. …»: las opciones de una lista son del rasgo que la abre
    if (ultimo && /^\s*•/.test(parrafo) && (ultimo.lista || /:\s*$/.test(ultimo.texto))) {
      ultimo.texto += `\n\n${parrafo.trim()}`;
      ultimo.lista = true;
      continue;
    }
    const t = parrafo.match(TITULO);
    if (t && !/^(while|when|if|you|as|once|until|whenever)\b/i.test(t[1]) && !esFrase(t[1])) bloques.push({ nombre: t[1].trim(), texto: parrafo.trim() });
    else if (ultimo) ultimo.texto += `\n\n${parrafo.trim()}`;
  }
  return bloques;
}

/** Los rasgos que se usan de una raza (con usos contados o gastando una acción, una adicional o la reacción), en orden. */
export function rasgosDeRaza(texto: string | undefined): UsoRaza[] {
  return bloquesDeRaza(texto).flatMap(({ nombre, texto: entero }): UsoRaza[] => {
    if (SIN_COSTE.test(nombre)) return [{ nombre, texto: entero, porCompetencia: false, max: 0, recarga: 'Descanso largo', libre: true }];
    // Uno que además da conjuros en un punto de su lista (Eerie Token de 2024): ese punto ya va con los conjuros
    const t = entero.split('\n').filter((x) => !(/^\s*•/.test(x) && CONJURO.test(x))).join('\n').trim();
    const pb = POR_COMPETENCIA.test(t);
    const una = !pb && UNA_VEZ.test(t);
    if (CONJURO.test(t)) return [];
    const coste = costeDe(t), llega = desdeDe(nombre, t), desde = llega ? { desde: llega } : {};
    if (!pb && !una) return coste ? [{ nombre, texto: t, porCompetencia: false, max: 0, recarga: 'Descanso largo', coste, libre: true, ...desde }] : [];
    return [{ nombre, texto: t, porCompetencia: pb, max: pb ? 2 : 1, recarga: recargaDe(t), ...(coste ? { coste } : {}), ...desde }];
  });
}

/** Los de usos limitados. */
export const usosDeRaza = (texto: string | undefined): UsoRaza[] => rasgosDeRaza(texto).filter((u) => !u.libre);

/** Los que se separaron con el nombre de una de sus opciones, antes de leer la lista entera: conservan su id y sus usos. */
const ANTES: Record<string, string> = { 'metallic breath weapon': 'enervating-breath', 'eerie token': 'telepathic-message', 'vampiric bite': 'drain' };

/** El id fijo del rasgo separado: dos pestañas (o dos clientes) que lo separen a la vez dan el mismo. */
export const idUsoRaza = (raza: Pick<HabilidadPj, 'id'>, nombre: string) => `${raza.id}~${norm(nombre).replace(/[^a-z0-9]+/g, '-')}`;

/** La cuenta que se le enseña al jugador: cuántos usos, por qué y cuándo vuelven. */
export function explicarUsos(u: Pick<UsoRaza, 'porCompetencia' | 'max' | 'recarga'>, pb: number): string {
  const vuelve = u.recarga === 'Descanso corto' ? 'un descanso corto o largo' : 'un descanso largo';
  return u.porCompetencia
    ? `Usos: tu bonificador de competencia (+${pb}), así que ${pb}. Vuelven todos al acabar ${vuelve}.`
    : `Usos: 1. Vuelve al acabar ${vuelve}.`;
}

// «At 1st level, you are a Small creature. When you reach 5th level, you become a Medium creature.» (Verdan)
const CRECE = /At 1st level, you are a Small creature\. When you reach (\d+)\w+ level, you become a Medium creature/i;

/** El tamaño que le toca por su raza a ese nivel, si cambia con él. Un tamaño puesto a mano que no sea ninguno de los dos se queda. */
export function conTamanoDeNivel(p: Personaje): Personaje {
  const m = p.habilidades?.find((h) => h.tipo === 'raza' && CRECE.test(h.descripcion ?? ''))?.descripcion?.match(CRECE);
  if (!m || (p.tamano && p.tamano !== 'pequeño' && p.tamano !== 'mediano')) return p;
  const tamano = nivelTotal(p) >= Number(m[1]) ? 'mediano' : 'pequeño';
  return p.tamano === tamano ? p : { ...p, tamano };
}

// ── Usos por competencia de dotes y opciones de clase ──────────────

/** La frase de los usos por competencia que no es de lanzar un conjuro (esos los cuenta conjurosOtorgados.ts). */
export function fraseUsosPb(texto: string | undefined): string | null {
  for (const frase of (texto ?? '').split(/(?<=\.)\s+/)) if (POR_COMPETENCIA.test(frase) && !CONJURO.test(frase)) return frase;
  return null;
}

/**
 * [5e] Los usos de una dote o una opción de clase que dice «a number of times equal to your Proficiency Bonus» (Sharp
 * Eye, Tireless Reveler, los talismanes del brujo… unas 40): tantos como su bonificador, y suben con el nivel. Solo si
 * el rasgo aún no cuenta otros usos (los que ya tienen su contador curado, como el Gift of the Chromatic Dragon, se
 * quedan) o si ya los cuenta así (`usosPb`).
 */
export function usosPorCompetenciaDe(p: Pick<Personaje, 'clases'>, h: Pick<HabilidadPj, 'tipo' | 'compendioId' | 'descripcion' | 'usosMax' | 'usosPb'>): { max: number; recarga: string } | null {
  const deDoteUOpcion = h.tipo === 'dote' || (h.tipo === 'clase' && !!h.compendioId?.startsWith('opcion:'));
  if (!deDoteUOpcion || (!h.usosPb && h.usosMax != null)) return null;
  const texto = h.usosPb ? h.descripcion : fraseUsosPb(h.descripcion) && h.descripcion;
  if (!texto || !POR_COMPETENCIA.test(texto)) return null;
  // La recarga, de la frase de los usos (y la siguiente, que a veces la dice: «…and you regain all expended uses when…»)
  const i = texto.search(POR_COMPETENCIA);
  return { max: bonoCompetencia(nivelTotal(p as Personaje)), recarga: recargaDe(texto.slice(i, i + 300)) };
}

/** Los usos que le tocan ahora a un rasgo separado de la raza (los de competencia suben con el nivel). */
export function usosRazaDe(p: Pick<Personaje, 'clases'>, h: Pick<HabilidadPj, 'tipo' | 'id' | 'descripcion'>): { max: number; recarga: string } | null {
  if (h.tipo !== 'raza' || !h.id.includes('~')) return null;
  const [u] = usosDeRaza(h.descripcion);
  if (!u) return null;
  return { max: u.porCompetencia ? bonoCompetencia(nivelTotal(p as Personaje)) : u.max, recarga: u.recarga };
}

/**
 * Separa los rasgos de usos limitados de cada rasgo de raza del personaje en rasgos propios con su contador, si aún
 * no lo están. El rasgo de raza deja de contar usos (ahora los cuenta cada rasgo) y sus dados pasan al rasgo que los
 * tira (el aliento del dracónido, las manos curativas del aasimar). Los que llegan con el nivel (Draconic Flight, al 5)
 * se separan al alcanzarlo, y si se baja de él se van. Si no hay nada que separar, devuelve el mismo.
 */
export function separarUsosRaza(p: Personaje): Personaje {
  const nivel = nivelTotal(p);
  // Sin clases en la ficha no se sabe el nivel: no se le quita nada
  const aunNo = (u: UsoRaza) => nivel > 0 && (u.desde ?? 1) > nivel;
  const antesDeTiempo = new Set((p.habilidades ?? []).filter((h) => h.tipo === 'raza' && !h.id.includes('~'))
    .flatMap((h) => rasgosDeRaza(h.descripcion).filter(aunNo).flatMap((u) => [idUsoRaza(h, u.nombre), `${h.id}~${ANTES[norm(u.nombre)]}`])));
  const habs = (p.habilidades ?? []).filter((h) => !antesDeTiempo.has(h.id));
  const pb = bonoCompetencia(nivel);
  let cambia = habs.length !== (p.habilidades ?? []).length;
  const out: HabilidadPj[] = [];
  for (const h of habs) {
    if (h.tipo !== 'raza' || h.id.includes('~')) { out.push(h); continue; }
    const deAntes = (u: UsoRaza) => habs.find((x) => ANTES[norm(u.nombre)] && x.id === `${h.id}~${ANTES[norm(u.nombre)]}`);
    const usos = rasgosDeRaza(h.descripcion).filter((u) => !aunNo(u));
    const nuevos = usos.filter((u) => !deAntes(u) && !habs.some((x) => x.id === idUsoRaza(h, u.nombre) || norm(x.nombre) === norm(u.nombre)));
    if (!nuevos.length) { out.push(h); continue; }
    cambia = true;
    // ¿Qué rasgo tira los dados de la raza? El que habla de daño (dano) o de curar (curacion)
    const dueno = h.tiradas?.length
      ? nuevos.find((u) => !u.libre && (h.tiradas![0].tipo === 'curacion' ? /hit points|heal/i : /damage/i).test(u.texto))
      : undefined;
    const { usos: _u, usosMax: _m, recarga: _r, ...sinUsos } = h;
    out.push(dueno ? { ...sinUsos, mecanica: 'texto', tiradas: undefined, salvacion: undefined } : sinUsos);
    for (const u of nuevos) {
      const max = u.porCompetencia ? pb : u.max;
      if (u.libre) {
        out.push({ id: idUsoRaza(h, u.nombre), nombre: u.nombre.slice(0, 80), tipo: 'raza', descripcion: u.texto, ...(u.coste ? { coste: u.coste } : {}), mecanica: 'texto' });
        continue;
      }
      out.push({
        id: idUsoRaza(h, u.nombre), nombre: u.nombre.slice(0, 80), tipo: 'raza', descripcion: `${u.texto}\n\n${explicarUsos(u, pb)}`,
        usosMax: max, usos: max, recarga: u.recarga, ...(u.coste ? { coste: u.coste } : {}),
        mecanica: 'texto',
        ...(u === dueno ? { mecanica: h.mecanica ?? 'tirada', tiradas: h.tiradas, ...(h.salvacion ? { salvacion: h.salvacion } : {}) } : {}),
      });
    }
  }
  // El que se separó con el nombre de una opción (Enervating Breath) pasa a llevar el del rasgo y su texto entero
  for (const h of habs) {
    if (h.tipo !== 'raza' || h.id.includes('~')) continue;
    for (const u of rasgosDeRaza(h.descripcion)) {
      const i = ANTES[norm(u.nombre)] ? out.findIndex((x) => x.id === `${h.id}~${ANTES[norm(u.nombre)]}`) : -1;
      if (i < 0 || out[i].nombre === u.nombre) continue;
      cambia = true;
      out[i] = { ...out[i], nombre: u.nombre, descripcion: `${u.texto}\n\n${explicarUsos(u, pb)}`, ...(u.coste ? { coste: u.coste } : {}) };
    }
  }
  return cambia ? { ...p, habilidades: out } : p;
}

/**
 * Sin los rasgos de raza cuyos rasgos ya van aparte: «Goliath» y su «Stone's Endurance» son lo mismo, y el que cuenta los
 * usos es el separado.
 */
export const sinRazaSeparada = <T extends Pick<HabilidadPj, 'id' | 'tipo'>>(habs: readonly T[]): T[] =>
  habs.filter((h) => h.tipo !== 'raza' || h.id.includes('~') || !habs.some((x) => x.id.startsWith(`${h.id}~`)));

// ── Dados de raza que suben con el nivel ───────────────────────

// «The damage increases to 3d6 at 6th level, 4d6 at 11th level, and 5d6 at 16th level» (dracónido 2014)
const SUBE_A = /damage increases to ([^.]*?)\./i;
const PAR_A = /(\d+d\d+) at (\d+)(?:st|nd|rd|th)? level/gi;
// «This damage increases by 1d10 when you reach character levels 5 (2d10), 11 (3d10), and 17 (4d10)» (2024 y Fizban)
const SUBE_POR = /damage increases by \d+d\d+ when you reach ([^.]*?)\./i;
const PAR_POR = /(\d+)(?:st|nd|rd|th)?(?: level)? \((\d+d\d+)\)/gi;
// «roll a number of d4s equal to your proficiency bonus» (Manos sanadoras del aasimar, MPMM y 2024)
const DADOS_COMPETENCIA = /roll a number of d(\d+)s equal to your proficiency bonus/i;
// «regain hit points equal to your level» (Manos sanadoras del aasimar de Volo)
const IGUAL_NIVEL = /hit points equal to your level/i;

/**
 * La fórmula que toca a ese nivel según el texto del rasgo (el aliento del dracónido sube de 2d6 a 5d6, o de 1d10 a
 * 4d10; las Manos sanadoras tiran tantos d4 como la competencia). null si el texto no dice que cambie.
 */
export function formulaRazaAlNivel(texto: string | undefined, nivel: number, pb: number): string | null {
  if (!texto) return null;
  const pc = texto.match(DADOS_COMPETENCIA);
  if (pc) return `${pb}d${pc[1]}`;
  if (IGUAL_NIVEL.test(texto)) return String(nivel);
  const pares: [number, string][] = [];
  const a = texto.match(SUBE_A);
  if (a) for (const m of a[1].matchAll(PAR_A)) pares.push([Number(m[2]), m[1]]);
  const p = texto.match(SUBE_POR);
  if (p) for (const m of p[1].matchAll(PAR_POR)) pares.push([Number(m[1]), m[2]]);
  if (!pares.length) return null;
  const toca = pares.sort((x, y) => x[0] - y[0]).filter(([n]) => n <= nivel).pop();
  return toca?.[1] ?? null;
}

/** El texto de curar de un rasgo de raza que tira dados y aún no los lleva (las Manos sanadoras del aasimar de MPMM). */
const CURA_SIN_DADOS = (h: HabilidadPj) => !h.tiradas?.length && (DADOS_COMPETENCIA.test(h.descripcion ?? '') || IGUAL_NIVEL.test(h.descripcion ?? ''));

/**
 * Pone al día los dados de los rasgos de raza según el nivel (se llama al crear, al subir de nivel y al descansar):
 * cambia la fórmula de su primera tirada si el texto dice que sube y da sus dados a las Manos sanadoras que no los
 * tenían. Sin cambios, devuelve el mismo personaje.
 */
export function escalarDadosRaza(p: Personaje): Personaje {
  const nivel = nivelTotal(p);
  const pb = bonoCompetencia(nivel);
  let cambia = false;
  const habilidades = (p.habilidades ?? []).map((h) => {
    if (h.tipo !== 'raza') return h;
    // Solo el rasgo separado (o el de raza sin separar si no tiene usos): nunca dos con los mismos dados
    if (CURA_SIN_DADOS(h) && h.id.includes('~')) {
      const f = formulaRazaAlNivel(h.descripcion, nivel, pb)!;
      cambia = true;
      return { ...h, mecanica: 'tirada' as const, tiradas: [{ tipo: 'curacion' as const, formula: f }] };
    }
    if (!h.tiradas?.length) return h;
    const f = formulaRazaAlNivel(h.descripcion, nivel, pb);
    if (!f || h.tiradas[0].formula === f) return h;
    cambia = true;
    return { ...h, tiradas: h.tiradas.map((t, i) => (i === 0 ? { ...t, formula: f } : t)) };
  });
  return cambia ? { ...p, habilidades } : p;
}

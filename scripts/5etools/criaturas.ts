// Las criaturas de 5etools como fichas estructuradas de la app (fichaCriatura.ts): lo que la Mesa usa sola en combate.
// Cada número se comprueba al traducirlo: si el ataque que sale no da el mismo bono y el mismo daño que el bloque del
// libro, esa acción se queda como texto (la mesa la sigue leyendo de su texto) y sale en el informe. Nada se inventa.
//
// Los textos van en inglés, como el resto del compendio; las etiquetas (tipo, tamaño, velocidad, sentidos, defensas)
// en castellano, en el formato que leen actor.ts, vision.ts y fichaCriatura.ts.

import { pxPorDesafio } from '../../src/domain/bestiario';
import type { InvocacionCompendio } from '../../src/domain/compendioCriaturas';
import { HABILIDAD_INGLES } from '../../src/domain/catalogo';
import type { Edicion } from '../../src/domain/ediciones';
import {
  bonoAtaque, competenciaPorDesafio, escribirDefensas, formulaParte, textoPericias, textoSalvaciones, type DefensaTipo,
} from '../../src/domain/fichaCriatura';
import { modificador } from '../../src/domain/reglas';
import type {
  AtaqueCriatura, Caracteristica, Criatura, Habilidad, HabilidadCriatura, HabilidadPj, ImpactoCriatura, LanzadorCriatura, ParteDanoCriatura,
  SalvacionCriatura, Tamano, TipoHabilidad,
} from '../../src/domain/tipos';
import { DESCRIPCION_MAX } from '../../src/domain/registro';
import { aTexto, limpiar } from './texto';

export type Crudo5e = Record<string, unknown> & { name: string; source: string };

/** La ficha que sale: una criatura del bestiario sin lo de la campaña (id, fechas). */
export type FichaCompendio = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;

export interface Aviso { criatura: string; que: string }

// ── Vocabulario ────────────────────────────────────────────────────

const CAR_INGLES: Record<string, Caracteristica> = {
  str: 'fue', dex: 'des', con: 'con', int: 'int', wis: 'sab', cha: 'car',
  strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car',
};
const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const CAMPO_CAR: Record<Caracteristica, string> = { fue: 'str', des: 'dex', con: 'con', int: 'int', sab: 'wis', car: 'cha' };

export const TIPO_CRIATURA: Record<string, string> = {
  aberration: 'Aberración', beast: 'Bestia', celestial: 'Celestial', construct: 'Constructo', dragon: 'Dragón', elemental: 'Elemental',
  fey: 'Feérico', fiend: 'Infernal', giant: 'Gigante', humanoid: 'Humanoide', monstrosity: 'Monstruosidad', ooze: 'Cieno', plant: 'Planta',
  undead: 'Muerto viviente',
};

export const TAMANO_LETRA: Record<string, Tamano> = { T: 'diminuto', S: 'pequeño', M: 'mediano', L: 'grande', H: 'enorme', G: 'gargantuesco' };
const TAMANO_TEXTO: Record<Tamano, string> = {
  diminuto: 'Diminuto', 'pequeño': 'Pequeño', mediano: 'Mediano', grande: 'Grande', enorme: 'Enorme', gargantuesco: 'Gargantuesco',
};

const DANO: Record<string, string> = {
  slashing: 'cortante', piercing: 'perforante', bludgeoning: 'contundente', fire: 'fuego', cold: 'frío', lightning: 'relámpago',
  thunder: 'trueno', acid: 'ácido', poison: 'veneno', necrotic: 'necrótico', radiant: 'radiante', force: 'fuerza', psychic: 'psíquico',
};

export const CONDICION: Record<string, string> = {
  blinded: 'cegado', charmed: 'hechizado', deafened: 'ensordecido', exhaustion: 'agotamiento', frightened: 'asustado', grappled: 'agarrado',
  incapacitated: 'incapacitado', invisible: 'invisible', paralyzed: 'paralizado', petrified: 'petrificado', poisoned: 'envenenado',
  prone: 'derribado', restrained: 'apresado', stunned: 'aturdido', unconscious: 'inconsciente',
};

const ALINEAMIENTO: Record<string, string> = {
  L: 'legal', N: 'neutral', C: 'caótico', G: 'bueno', E: 'malvado', U: 'sin alineamiento', A: 'cualquier alineamiento',
};

const NUMERO: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twice: 2, thrice: 3,
};

const MOVIMIENTO: [string, string][] = [['walk', ''], ['burrow', 'excavar'], ['climb', 'trepar'], ['fly', 'volar'], ['swim', 'nadar']];

const SENTIDO: [RegExp, string][] = [
  [/^darkvision/i, 'visión en la oscuridad'], [/^blindsight/i, 'vista ciega'], [/^tremorsense/i, 'sentido de la vibración'],
  [/^truesight/i, 'visión verdadera'],
];

// ── Utilidades ─────────────────────────────────────────────────────

const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** El primer número de un valor: «+4 (+6 while in snake form)» → 4 (la nota no cuenta). */
const num = (s: string | number | undefined) => (typeof s === 'number' ? s : Number(String(s ?? '').match(/[+-]?\d+/)?.[0] ?? NaN));
const crudoDeEntradas = (x: unknown) => JSON.stringify(x ?? '');

/** «2d6 + 3» → { cantidad: 2, caras: 6, fijo: 3 }; «1» → { 0, 0, 1 }. null si no es una fórmula sencilla. */
export function leerFormula(f: string): { cantidad: number; caras: number; fijo: number } | null {
  const t = f.replace(/\s+/g, '').replace(/−/g, '-');
  const m = t.match(/^(?:(\d+)d(\d+))?([+-]\d+)?$/);
  if (!m || (!m[1] && !m[3])) {
    const solo = t.match(/^(\d+)$/);
    return solo ? { cantidad: 0, caras: 0, fijo: Number(solo[1]) } : null;
  }
  return { cantidad: m[1] ? Number(m[1]) : 0, caras: m[2] ? Number(m[2]) : 0, fijo: m[3] ? Number(m[3]) : 0 };
}

// ── Cabecera ───────────────────────────────────────────────────────

function tipoDe(m: Crudo5e): { tipo?: string; subtipo?: string } {
  const t = m.type as string | { type: string | { choose: string[] }; tags?: (string | { tag: string })[]; swarmSize?: string } | undefined;
  if (!t) return {};
  if (typeof t === 'string') return { tipo: TIPO_CRIATURA[t] ?? mayus(t) };
  const base = typeof t.type === 'string' ? TIPO_CRIATURA[t.type] ?? mayus(t.type) : t.type.choose.map((x) => TIPO_CRIATURA[x] ?? x).join(' o ');
  const ETIQUETA: Record<string, string> = {
    dinosaur: 'dinosaurio', cattle: 'ganado', demon: 'demonio', devil: 'diablo', shapechanger: 'cambiaformas', titan: 'titán',
    goblinoid: 'goblinoide', elf: 'elfo', human: 'humano', 'any race': 'cualquier raza', yugoloth: 'yugoloth', angel: 'ángel',
    chromatic: 'cromático', metallic: 'metálico', gem: 'gema', lycanthrope: 'licántropo', wizard: 'mago', cleric: 'clérigo',
    genie: 'genio', lizardfolk: 'hombre lagarto', orc: 'orco', dwarf: 'enano', gnome: 'gnomo', merfolk: 'tritón',
    beholder: 'contemplador', troglodyte: 'troglodita',
  };
  const tags = (t.tags ?? []).map((x) => (typeof x === 'string' ? x : x.tag)).map((x) => ETIQUETA[x.toLowerCase()] ?? x);
  const PLURAL: Record<string, string> = { T: 'diminutas', S: 'pequeñas', M: 'medianas', L: 'grandes', H: 'enormes', G: 'gargantuescas' };
  const enjambre = t.swarmSize ? `enjambre de criaturas ${PLURAL[t.swarmSize] ?? ''}`.trim() : '';
  const sub = [enjambre, ...tags].filter(Boolean).join(', ');
  return { tipo: base, ...(sub ? { subtipo: sub } : {}) };
}

function tamanoDe(m: Crudo5e): string | undefined {
  // Casi siempre una lista de letras; alguna criatura lo trae suelto
  const s = ([] as unknown[]).concat(m.size ?? []).filter((x): x is string => typeof x === 'string');
  return s.length ? s.map((x) => TAMANO_TEXTO[TAMANO_LETRA[x]] ?? x).join(' o ') : undefined;
}

export function alineamientoDe(m: Crudo5e): string | undefined {
  const a = m.alignment as (string | { alignment?: string[]; special?: string; chance?: number })[] | undefined;
  if (!a?.length) return undefined;
  if (a.every((x) => typeof x === 'string')) {
    const l = a as string[];
    if (l.length === 1) return ALINEAMIENTO[l[0]] ?? l[0];
    if (l.length === 2 && l.includes('N') && l.length === 2 && l[0] !== l[1]) return l.map((x) => ALINEAMIENTO[x]).join(' ');
    if (l.length >= 5) return l.includes('G') && !l.includes('E') ? 'cualquier alineamiento no malvado'
      : l.includes('E') && !l.includes('G') ? 'cualquier alineamiento no bueno'
        : l.includes('C') && !l.includes('L') ? 'cualquier alineamiento no legal'
          : l.includes('L') && !l.includes('C') ? 'cualquier alineamiento no caótico' : 'cualquier alineamiento';
    return l.map((x) => ALINEAMIENTO[x] ?? x).join(' ');
  }
  return (a as { alignment?: string[]; special?: string }[]).map((x) => x.special ?? (x.alignment ?? []).map((y) => ALINEAMIENTO[y] ?? y).join(' ')).join(' o ');
}

function caDe(m: Crudo5e): { ca?: number; caNota?: string } {
  const l = m.ac as (number | { ac: number; from?: string[]; condition?: string; special?: string })[] | undefined;
  if (!l?.length) return {};
  const [p, ...resto] = l;
  if (typeof p === 'number') return { ca: p, ...(resto.length ? { caNota: resto.map(notaCa).join('; ') } : {}) };
  const notas = [(p.from ?? []).map((x) => limpiar(x).replace(/^natural armor$/i, 'armadura natural')).join(', '), ...resto.map(notaCa)].filter(Boolean);
  return { ca: p.ac, ...(notas.length ? { caNota: notas.join('; ') } : {}) };
}
const notaCa = (x: number | { ac: number; from?: string[]; condition?: string }) =>
  (typeof x === 'number' ? String(x) : `${x.ac}${x.from?.length ? ` (${x.from.map(limpiar).join(', ')})` : ''}${x.condition ? ` ${limpiar(x.condition)}` : ''}`);

function velocidadDe(m: Crudo5e): string | undefined {
  const v = m.speed as Record<string, number | { number: number; condition?: string } | boolean> | undefined;
  if (!v) return undefined;
  const partes: string[] = [];
  for (const [k, nombre] of MOVIMIENTO) {
    const x = v[k];
    if (x == null || typeof x === 'boolean') { if (k === 'walk') partes.push('0 pies'); continue; }
    const n = typeof x === 'number' ? x : x.number;
    const cond = typeof x === 'object' && x.condition ? ` ${limpiar(x.condition).replace(/^\(hover\)$/i, '(flotar)')}` : '';
    const flota = k === 'fly' && v.canHover && !cond ? ' (flotar)' : '';
    partes.push(`${nombre ? `${nombre} ` : ''}${n} pies${cond}${flota}`);
  }
  return partes.join(', ');
}

function sentidosDe(m: Crudo5e): string | undefined {
  const partes = ((m.senses as string[] | undefined) ?? []).map((s) => {
    const t = limpiar(s).trim();
    const par = SENTIDO.find(([re]) => re.test(t));
    if (!par) return t;
    const n = t.match(/(\d+)\s*ft/)?.[1];
    const resto = t.replace(par[0], '').replace(/\d+\s*ft\.?/, '').trim()
      .replace(/^\(blind beyond this radius\)$/i, '(ciega más allá)');
    return `${par[1]} ${n ?? ''} pies${resto ? ` ${resto}` : ''}`.replace(/\s+/g, ' ');
  });
  // La percepción pasiva no se apunta: la ficha la calcula de su Percepción (fichaCriatura.ts)
  return partes.length ? partes.join(', ') : undefined;
}

function idiomasDe(m: Crudo5e): string | undefined {
  const l = (m.languages as string[] | undefined) ?? [];
  return l.length ? l.map(limpiar).join(', ') : undefined;
}

/** Las defensas de 5etools («resist», «immune», «vulnerable») en el texto de la app: un tipo por línea. */
export function defensasDe(lista: unknown, campo: 'resist' | 'immune' | 'vulnerable'): { texto?: string; condicional: string[] } {
  const tipos: DefensaTipo[] = [];
  const otras: string[] = [];
  const condicional: string[] = [];
  const ver = (x: unknown, nota?: string) => {
    if (typeof x === 'string') {
      const t = DANO[x.toLowerCase()];
      if (!t) { otras.push(limpiar(x)); return; }
      const n = (nota ?? '').toLowerCase();
      const noMagico = /nonmagical|non-magical/.test(n);
      const noPlateado = /silvered/.test(n);
      const adamantina = /adamantine/.test(n);
      if (nota && !noMagico && !noPlateado) { otras.push(`${t} (${limpiar(nota)})`); return; }
      if (adamantina) { otras.push(`${t} de ataques no mágicos que no sean de adamantina`); return; }
      tipos.push({ tipo: t, ...(noMagico ? { noMagico: true } : {}), ...(noPlateado ? { noPlateado: true } : {}) });
      return;
    }
    if (x && typeof x === 'object') {
      const o = x as Record<string, unknown> & { note?: string; preNote?: string; cond?: boolean; special?: string };
      if (o.special) { otras.push(limpiar(o.special)); return; }
      const dentro = o[campo] as unknown[] | undefined;
      // «from nonmagical attacks» también viene marcado como condición (`cond`): esa la sabe la mesa
      if (o.preNote || (o.cond && !/nonmagical|non-magical|silvered/i.test(o.note ?? ''))) {
        // «Resistencia mientras está en su guarida» o similar: no se aplica sola
        condicional.push(`${o.preNote ? `${limpiar(o.preNote)} ` : ''}${(dentro ?? []).map((y) => (typeof y === 'string' ? DANO[y] ?? y : '')).join(', ')}${o.note ? ` ${limpiar(o.note)}` : ''}`.trim());
        return;
      }
      for (const y of dentro ?? []) ver(y, o.note);
    }
  };
  for (const x of (lista as unknown[] | undefined) ?? []) ver(x);
  const texto = escribirDefensas(tipos, otras);
  return { ...(texto ? { texto } : {}), condicional };
}

function inmuneCondicionesDe(m: Crudo5e): string[] {
  const out: string[] = [];
  const ver = (x: unknown) => {
    if (typeof x === 'string') { const c = CONDICION[x.toLowerCase()]; if (c && !out.includes(c)) out.push(c); return; }
    if (x && typeof x === 'object') for (const y of ((x as { conditionImmune?: unknown[] }).conditionImmune ?? [])) ver(y);
  };
  for (const x of (m.conditionImmune as unknown[] | undefined) ?? []) ver(x);
  return out;
}

/** Competencia (y bono de más) de una salvación o habilidad a partir del bono del libro. */
function nivelDeBono(total: number, mod: number, pb: number): { nivel?: 1 | 2; bono?: number } | null {
  const dif = total - mod;
  if (dif === 0) return null;
  if (dif === pb) return { nivel: 1 };
  if (dif === 2 * pb) return { nivel: 2 };
  if (dif > pb) return { nivel: 1, bono: dif - pb };
  return { bono: dif };
}

// ── Nombres con coste: «Web (Recharge 5–6)», «Ink Cloud (1/Day)», «Wing Attack (Costs 2 Actions)» ──

interface NombreCoste { nombre: string; recarga?: string; usosMax?: number; coste?: string; gastoLegendario?: number }

export function leerNombre(nombreCrudo: string): NombreCoste {
  let n = nombreCrudo;
  const r: Omit<NombreCoste, 'nombre'> = {};
  const rec = n.match(/\{@recharge\s*(\d)?\}/);
  if (rec) { r.recarga = rec[1] && rec[1] !== '6' ? `${rec[1]}-6` : '6'; n = n.replace(rec[0], ''); }
  const dia = n.match(/\((\d+)\/Day(?:\s+each)?\)/i);
  if (dia) { r.usosMax = Number(dia[1]); r.coste = `${dia[1]}/día`; n = n.replace(dia[0], ''); }
  const descanso = n.match(/\(Recharges after a (Short or Long|Long) Rest\)/i);
  if (descanso) { r.usosMax = 1; r.coste = descanso[1].toLowerCase().startsWith('short') ? 'Se recupera con un descanso corto o largo' : 'Se recupera con un descanso largo'; n = n.replace(descanso[0], ''); }
  const cuesta = n.match(/\(Costs (\d+) Actions\)/i);
  if (cuesta) { r.gastoLegendario = Number(cuesta[1]); n = n.replace(cuesta[0], ''); }
  return { nombre: limpiar(n).replace(/\s+/g, ' ').trim(), ...r };
}

// ── Ataques ────────────────────────────────────────────────────────

interface Contexto {
  m: Crudo5e; c: FichaCompendio; pb: number; avisos: Aviso[];
  /** Sale de un conjuro y cambia con él: sus números del lanzador van con marcas (ver `paraLeer`). */
  invocacion?: { mitadNivel?: { mas: number } };
}

// ── Invocaciones: los números del lanzador y del nivel ─────────────
// Para leerlas con el mismo traductor, lo que depende de quien las trae se cambia por números marca que luego se recogen
// (`marcasInvocacion`): el ataque de conjuros vale 777 y la CD 888; en un daño (o en un «+3 plus PB to hit»), cada
// «+ nivel del conjuro» suma 1000, cada «+ PB» 10000 y cada «+ tu modificador» 100000. Así una misma cifra dice qué
// lleva: 110004 = 4 + PB + modificador.
export const MARCA_ATAQUE = 777;
export const MARCA_CD = 888;
export const MARCA_NIVEL = 1000;
export const MARCA_PB = 10000;
export const MARCA_MOD = 100000;
/** Un dado más por cada nivel del conjuro por encima del más bajo («(summonSpellLevel - 3)d12»). */
export const MARCA_DADOS = 1000000;

/** Lo que dice una cifra con marcas: la parte fija y qué se le suma. */
export function leerMarcas(n: number): { fijo: number; nivel: boolean; pb: boolean; mod: boolean; dados: boolean } {
  const dados = Math.floor(n / MARCA_DADOS) === 1;
  n %= MARCA_DADOS;
  const mod = Math.floor(n / MARCA_MOD);
  const pb = Math.floor((n % MARCA_MOD) / MARCA_PB);
  const nivel = Math.floor((n % MARCA_PB) / MARCA_NIVEL);
  return { fijo: n % MARCA_NIVEL, nivel: nivel === 1, pb: pb === 1, mod: mod === 1, dados };
}
const conMarcas = (n: number) => n >= MARCA_NIVEL - 100;

/** Recorre unos bloques de 5etools cambiando cada texto. */
const cadaTexto = (x: unknown, f: (s: string) => string): unknown =>
  (typeof x === 'string' ? f(x) : Array.isArray(x) ? x.map((y) => cadaTexto(y, f))
    : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'type' ? v : cadaTexto(v, f)])) : x);

/** «1d8 + 4» + marca → «1d8 + 1004». */
const sumarAFormula = (f: string, marca: number) => {
  const x = f.trim().match(/^(.*?)\s*\+\s*(\d+)$/);
  return x ? `${x[1]} + ${Number(x[2]) + marca}` : `${f.trim()} + ${marca}`;
};

/** El texto de una invocación con marcas en lugar de lo del lanzador, para leer sus números. */
export function paraLeer(s: string): string {
  return s
    .replace(/\{@hitYourSpellAttack[^}]*\}(?: to hit)?/g, `{@hit ${MARCA_ATAQUE}} to hit`)
    .replace(/your spell attack modifier to hit/gi, `{@hit ${MARCA_ATAQUE}} to hit`)
    .replace(/\{@hit (\d+)\} plus PB to hit/g, (_m, n: string) => `{@hit ${Number(n) + MARCA_PB}} to hit`)
    .replace(/\{@dcYourSpellSave[^}]*\}/g, `{@dc ${MARCA_CD}}`)
    .replace(/(\{@actSave \w+\})\s*(?:DC equals your spell save DC|Your spell save DC|your spell save DC)/g, `$1 {@dc ${MARCA_CD}}`)
    .replace(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw against your spell save DC/g, `{@dc ${MARCA_CD}} $1 saving throw`)
    .replace(/escape DC equals? (?:to )?your (?:spellcasting |spell )?save DC/g, `escape {@dc ${MARCA_CD}}`)
    // [2024] Animate Objects: «Force damage equal to {@damage (summonSpellLevel - 3)d12 + 3|2d12 + 3} + your spellcasting
    // ability modifier»: los dados del nivel más bajo, uno más por nivel, y el modificador
    .replace(/(\w+) damage equal to \{@damage \(summonSpellLevel - \d+\)d(\d+) \+ (\d+)\|(\d+)d\d+ \+ \d+\} \+ your spellcasting ability modifier/g,
      (_m, tipo: string, caras: string, bono: string, n: string) => `0 ({@damage ${n}d${caras} + ${Number(bono) + MARCA_MOD + MARCA_DADOS}}) ${tipo.toLowerCase()} damage`)
    // Lo que suma al daño: el nivel del conjuro, la competencia y el modificador (en el tag o detrás, «plus PB»)
    .replace(/\{@damage ([^}|]+?)\}(\s+plus (?:PB|your (?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier))?/g, (_m, f: string, mas?: string) => {
      let marca = 0;
      let formula = f;
      if (/\+\s*summonSpellLevel/.test(formula)) { marca += MARCA_NIVEL; formula = formula.replace(/\s*\+\s*summonSpellLevel/, ''); }
      if (/\+\s*PB\b/.test(formula)) { marca += MARCA_PB; formula = formula.replace(/\s*\+\s*PB\b/, ''); }
      if (mas) marca += /PB/.test(mas) ? MARCA_PB : MARCA_MOD;
      return `{@damage ${marca ? sumarAFormula(formula, marca) : formula}}`;
    })
    // «piercing damage {@damage + 1d6} force damage» (el espíritu feérico): otra parte del daño
    .replace(/\s*\{@damage \+\s*([^}|]+)\}/g, ' plus 0 ({@damage $1})')
    .replace(/(?<!\()\{@damage ([^}|]+)\}/g, '0 ({@damage $1})')
    // «Bludgeoning, Piercing, or Slashing damage (your choice…)»: a elegir, sin tipo fijo
    .replace(/\)\s+([A-Z]?[a-z]+(?:,\s*[A-Z]?[a-z]+)*,?\s+or\s+[A-Z]?[a-z]+)\s+damage/g, ') damage ($1)');
}

/** El texto de una invocación para leerlo en la ficha: lo del lanzador queda marcado y se rellena al lanzarla. */
export function paraVer(s: string): string {
  return s
    .replace(/\{@hitYourSpellAttack[^}]*\}/g, '{@hit ⟦ataque⟧}')
    .replace(/your spell attack modifier to hit/gi, '{@hit ⟦ataque⟧} to hit')
    .replace(/\{@dcYourSpellSave[^}]*\}/g, 'DC ⟦cd⟧')
    .replace(/DC equals your spell save DC|Your spell save DC|your spell save DC|DC equals? (?:to )?your spellcasting save DC/g, 'DC ⟦cd⟧')
    .replace(/\{@hit (\d+)\} plus PB to hit/g, '{@hit ⟦$1+pb⟧} to hit')
    .replace(/(\{@(?:damage|dice) [^}]*?)\s*\+\s*PB\}/g, '$1 + ⟦pb⟧}')
    .replace(/(\{@(?:damage|dice) [^}]*\})\s+plus PB\b/g, '$1 + ⟦pb⟧')
    .replace(/(\{@(?:damage|dice) [^}]*\})\s+plus your (?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier/g, '$1 + ⟦mod⟧');
}

/** Las partes de daño de un trozo de texto crudo: «7 ({@damage 2d4 + 2}) piercing damage plus 3 ({@damage 1d6}) fire damage». */
function partesDe(crudo: string): { formula: string; tipo?: string; media: number }[] {
  const out: { formula: string; tipo?: string; media: number }[] = [];
  const re = /(\d+)\s*\(\{@damage ([^}|]+)[^}]*\}\)\s*(\w+)?\s*damage|(?<![\d(])(\d+)\s+(\w+)\s+damage/gi;
  for (const x of crudo.matchAll(re)) {
    if (x[2]) out.push({ media: Number(x[1]), formula: x[2], tipo: DANO[(x[3] ?? '').toLowerCase()] });
    else if (DANO[(x[5] ?? '').toLowerCase()]) out.push({ media: Number(x[4]), formula: x[4], tipo: DANO[x[5].toLowerCase()] });
  }
  return out;
}

/** La característica y la competencia de una tirada de ataque que da `hit`: la que cuadra, prefiriendo FUE (cuerpo a cuerpo) o DES (a distancia). */
function tiradaDe(ctx: Contexto, hit: number, cac: boolean, conjuro: boolean): NonNullable<AtaqueCriatura['tirada']> {
  const cands: Caracteristica[] = conjuro ? ['int', 'sab', 'car', 'con', 'fue', 'des'] : cac ? ['fue', 'des'] : ['des', 'fue'];
  const mod = (k: Caracteristica) => modificador(ctx.c.caracteristicas?.[k] ?? 10);
  const exacta = cands.find((k) => mod(k) + ctx.pb === hit);
  const car = exacta ?? cands[0];
  const bono = hit - (mod(car) + ctx.pb);
  return { alcance: cac ? 'cac' : 'distancia', clase: conjuro ? 'conjuro' : 'arma', car, competente: true, ...(bono ? { bono } : {}) };
}

/** Una parte de daño en la ficha: con el modificador de la característica del ataque si cuadra; si no, el número fijo. */
function parteDe(ctx: Contexto, p: { formula: string; tipo?: string }, car: Caracteristica | undefined, primera: boolean): ParteDanoCriatura | null {
  const f = leerFormula(p.formula);
  if (!f) return null;
  const base = { cantidad: f.cantidad, caras: f.caras, ...(p.tipo ? { tipo: p.tipo } : {}) };
  const mod = car ? modificador(ctx.c.caracteristicas?.[car] ?? 10) : 0;
  if (primera && car && f.fijo === mod && mod !== 0) return { ...base, car };
  return { ...base, ...(f.fijo ? { bono: f.fijo } : {}) };
}

/** El trozo de una frase hasta su punto (sin contar los de «ft.» ni los de dentro de etiquetas). */
function hastaPunto(s: string): string {
  let prof = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{') prof++;
    else if (ch === '}') prof--;
    else if (ch === '.' && prof === 0 && !/\bft$/.test(s.slice(Math.max(0, i - 3), i)) && !/\d$/.test(s.slice(i - 1, i))) return s.slice(0, i);
  }
  return s;
}

/** Las frases de un texto crudo (cortando en los puntos de fuera de las etiquetas). */
function frases(crudo: string): string[] {
  const out: string[] = [];
  let resto = crudo;
  while (resto.trim()) {
    const f = hastaPunto(resto);
    out.push(f.trim());
    resto = resto.slice(f.length + 1);
  }
  return out.filter(Boolean);
}

/** «If the target is a Large or smaller creature,» o «If the target is a creature,»: lo único condicional que la mesa sabe mirar. */
const SI_TAMANO = /^If (?:the )?target is (?:a |an )?(Tiny|Small|Medium|Large|Huge)(?: or smaller)?(?: creature)?,/i;
const SI_CRIATURA = /^If the target is a creature,/i;

/**
 * ¿Depende la frase de algo que la mesa no sabe (una carga de 20 pies, quedarse a 0 PV, «mientras está agarrado»…)?
 * Entonces se queda como texto: mejor que el Máster lo aplique a mano que ponerlo siempre.
 */
function condicional(frase: string): boolean {
  const t = limpiar(frase);
  if (/\bmoved\b|immediately before|reduces the target to 0|\binstead\b|\balready\b|\bunless\b|\bfails? the (?:save|saving throw) by\b/i.test(t)) return true;
  if (SI_CRIATURA.test(t)) return false;
  const tam = t.match(SI_TAMANO);
  if (tam) return /,.*\band\b.*,/.test(t.slice(0, t.indexOf(',') + 1)) || /^If [^,]*\band\b/i.test(t);
  return /^(?:If|Until|While|When|Whenever|As long as|At the|Each time|On a)\b/i.test(t);
}

/** Tamaño máximo de «If the target is a Medium or smaller creature». */
const tamanoMaxDe = (frase: string): Tamano | undefined => {
  const m = limpiar(frase).match(SI_TAMANO);
  return m ? TAMANO_LETRA[m[1][0].toUpperCase()] : undefined;
};

/** Lo que dura una condición, en castellano: «hasta el inicio de su siguiente turno», «1 minuto». */
function duracionDe(frase: string): string | undefined {
  const t = limpiar(frase);
  if (/until the start of (?:the [\w' ]+?'s|its) next turn/i.test(t)) return /start of its next turn/i.test(t) ? 'hasta el inicio de su siguiente turno' : 'hasta el inicio del siguiente turno de la criatura';
  if (/until the end of (?:the [\w' ]+?'s|its) next turn/i.test(t)) return /end of its next turn/i.test(t) ? 'hasta el final de su siguiente turno' : 'hasta el final del siguiente turno de la criatura';
  const m = t.match(/for (1|\d+) (minute|hour|round)s?/i);
  if (m) return `${m[1]} ${({ minute: 'minuto', hour: 'hora', round: 'ronda' } as Record<string, string>)[m[2].toLowerCase()]}${m[1] === '1' ? '' : 's'}`;
  if (/until the web is destroyed|bursting the webbing/i.test(t)) return 'hasta que se rompa la telaraña';
  return undefined;
}

/** Cómo se libra: «escapar CD 13», «prueba de Fuerza CD 12». */
function escapeDe(texto: string): string | undefined {
  const t = limpiar(texto);
  const esc = t.match(/escape DC (\d+)/i);
  if (esc) return `escapar CD ${esc[1]}`;
  const prueba = t.match(/DC (\d+) (Strength|Dexterity) (?:check|\(Athletics\) check)/i);
  if (prueba) return `se libra con una prueba de ${prueba[2] === 'Strength' ? 'Fuerza' : 'Destreza'} CD ${prueba[1]}`;
  return undefined;
}

/** «repite la salvación al final de cada uno de sus turnos». */
const repiteDe = (texto: string) => (/repeat the saving throw at the end of each of its turns/i.test(limpiar(texto)) ? 'repite la salvación al final de cada uno de sus turnos'
  : /repeat the saving throw at the start of each of its turns/i.test(limpiar(texto)) ? 'repite la salvación al inicio de cada uno de sus turnos' : undefined);

/** La salvación que pide un texto de 2014: «must succeed on a DC 11 Strength saving throw or be knocked prone». */
function salvacion2014(ctx: Contexto, crudo: string, tieneAtaque: boolean): { s: SalvacionCriatura; ok: boolean } | null {
  const lista = frases(crudo);
  const k = lista.findIndex((f) => /\{@dc \d+\}\s*(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i.test(f));
  if (k < 0) return null;
  const frase = lista[k];
  // Una salvación que solo se pide a veces (tras una carga, si ya estaba agarrado…): no se automatiza
  if (condicional(frase)) return null;
  const m = frase.match(/\{@dc (\d+)\}\s*(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i)!;
  let tras = frase.slice((m.index ?? 0) + m[0].length);
  let siguiente = lista[k + 1] ?? '';
  // «…must make a DC 13 Strength saving throw. On a failure, a target takes 15 (3d8 + 2) bludgeoning damage…»
  if (!/\{@damage|\{@condition/.test(tras) && /^(?:On (?:a )?fail(?:ure|ed save)|An? (?:target|creature) takes)\b/i.test(limpiar(siguiente))) {
    tras = `${tras} ${siguiente}`;
    siguiente = lista[k + 2] ?? '';
  }
  const despues = lista.slice(k + 1).map(limpiar).join(' ');
  const mitad = /half as much damage|half damage/i.test(tras)
    || /(?:On a successful save|If the saving throw is successful|On a success),? (?:the target|a target|it) takes half/i.test(despues);
  const partes = partesDe(tras);
  const cond = tras.match(/\{@condition ([^}|]+)/)?.[1]?.toLowerCase();
  const pone = !!cond && !!CONDICION[cond] && (/or (?:be(?:come)?|be knocked|have the|has the|is|fall)\b[^.]*?\{@condition/i.test(tras)
    || /On (?:a )?fail(?:ure|ed save)\b[^.]*\band (?:is|be)\b[^.]*\{@condition/i.test(tras));
  const s: SalvacionCriatura = {
    car: CAR_INGLES[m[2].toLowerCase()], cd: Number(m[1]), alSuperar: mitad ? 'mitad' : 'nada',
    ...(tieneAtaque ? { soloSiImpacta: true } : {}),
    ...(pone ? { condicion: CONDICION[cond!] } : {}),
  };
  const danos = partes.map((p) => parteDe(ctx, p, undefined, false));
  if (danos.some((x) => !x)) return { s, ok: false };
  if (danos.length) s.danos = danos as ParteDanoCriatura[];
  const notas = [pone ? duracionDe(`${frase}. ${siguiente}`) : undefined, pone ? repiteDe(lista.slice(k).join('. ')) : undefined].filter(Boolean);
  const escape = s.condicion === 'agarrado' ? Number(limpiar(tras).match(/escape DC (\d+)/i)?.[1]) || undefined : undefined;
  if (escape) s.escapeCd = escape;
  if (notas.length) s.alFallar = notas.join('; ');
  else if (!pone && !danos.length) s.alFallar = limpiar(tras).replace(/^[,\s]*/, '').replace(/^or /i, '').trim().slice(0, 160);
  return { s, ok: true };
}

/** Las condiciones que pone un impacto sin salvación: «the target is {@condition grappled} (escape {@dc 13})». */
function impactosDe(trozo: string): ImpactoCriatura[] {
  const out: ImpactoCriatura[] = [];
  for (const frase of frases(trozo)) {
    // Las frases con salvación las lleva la salvación; las que dependen de algo que la mesa no sabe, texto
    if (/saving throw|\{@actSave/i.test(frase) || condicional(frase)) continue;
    const tamanoMax = tamanoMaxDe(frase);
    for (const x of frase.matchAll(/\{@condition ([^}|]+)[^}]*\}/gi)) {
      const c = CONDICION[x[1].toLowerCase()];
      if (!c) continue;
      // Solo las que le ponen al objetivo: «it has the Prone condition», «the target is grappled», «is knocked prone»
      const antes = limpiar(frase.slice(0, x.index)).trimEnd();
      if (!/(?:\bhas the|\bis|\bare|\bbe|\bknocked|\bbecomes?|\bgains? the)(?:\s+also)?$/i.test(antes)) continue;
      if (out.some((y) => y.condicion === c)) continue;
      const tras = frase.slice((x.index ?? 0) + x[0].length);
      const nota = [escapeDe(`${tras} ${trozo}`.slice(0, 400)), duracionDe(frase)].filter(Boolean).join('; ');
      const escape = c === 'agarrado' ? Number(limpiar(`${tras} ${trozo}`.slice(0, 400)).match(/escape DC (\d+)/i)?.[1]) || undefined : undefined;
      out.push({ condicion: c, ...(tamanoMax ? { tamanoMax } : {}), ...(nota ? { nota } : {}), ...(escape ? { escapeCd: escape } : {}) });
    }
  }
  return out;
}

/** Área y objetivos de un texto: «each creature in a 15-foot Cone» → «cono de 15 pies», todos. */
function areaDe(texto: string): { area?: string; objetivos?: number } {
  const t = limpiar(texto);
  const forma = t.match(/(\d+)-foot(?:-long,? (\d+)-foot-wide)?(?:-radius)?\s+(cone|cube|line|sphere|emanation|cylinder)(?: that is (\d+) feet wide)?/i);
  const radio = t.match(/within (\d+) (?:feet|ft\.?) of/i);
  const cada = /\beach creature\b|\beach other creature\b|\bany number of\b/i.test(t);
  const ancho = forma?.[2] ?? forma?.[4];
  const area = forma ? `${({ cone: 'cono', cube: 'cubo', line: 'línea', sphere: 'esfera', emanation: 'emanación', cylinder: 'cilindro' } as Record<string, string>)[forma[3].toLowerCase()]} de ${forma[1]} pies${ancho ? ` (${ancho} de ancho)` : ''}`
    : cada && radio ? `a ${radio[1]} pies o menos` : undefined;
  const dos = t.match(/\b(two|three|four|up to (?:two|three|four)) (?:creatures|targets)\b/i);
  const objetivos = cada ? 0 : dos ? NUMERO[dos[1].replace(/^up to /i, '').toLowerCase()] : undefined;
  return { ...(area ? { area } : {}), ...(objetivos != null ? { objetivos } : {}) };
}

/** Comprueba que el ataque traducido da lo mismo que el libro (bono y daño de cada parte). */
function cuadra(ctx: Contexto, a: AtaqueCriatura, hit: number | undefined, partes: { formula: string }[]): boolean {
  const c = { ...ctx.c, id: 'x', creada: 0, actualizada: 0 } as Criatura;
  if (hit !== undefined && bonoAtaque(c, a) !== hit) return false;
  const norma = (f: string) => f.replace(/\s+/g, '');
  return a.danos.length === partes.length && a.danos.every((p, i) => norma(formulaParte(c, p)) === norma(partes[i].formula));
}

/** Una acción con su ataque estructurado; null si no se entiende entera (se queda como texto). */
export function ataqueDe(ctx: Contexto, crudoEntradas: unknown[]): AtaqueCriatura | null {
  const crudo = (crudoEntradas.find((x) => typeof x === 'string') as string | undefined) ?? '';
  if (crudoEntradas.length !== 1 || typeof crudoEntradas[0] !== 'string') {
    // Listas o varios párrafos: solo si el primero trae el ataque entero y los demás son texto de apoyo
    if (!crudo) return null;
  }
  if (/hitYourSpellAttack|@summonSpellLevel|@dcYourSpellSave/.test(crudoDeEntradas(crudoEntradas))) return null;

  // «+5 (with Advantage if the target is Grappled), reach 10 ft.»: el paréntesis no corta el alcance
  const atk = crudo.match(/\{@atkr? ([a-z,]+)\}\s*\{@hit (-?\d+)\}(?: to hit)?(?:\s*\([^)]*\))?,?\s*(?:reach (\d+) (?:ft\.?|feet))?(?:\s*or\s*)?(?:range (\d+)(?:\/(\d+))? (?:ft\.?|feet))?/i);
  if (atk) {
    const clases = atk[1].split(',');
    const cac = clases.some((x) => x.startsWith('m'));
    const dist = clases.some((x) => x.startsWith('r'));
    if (cac && dist) return null; // lo parte quien llama: una de cada
    const conjuro = clases.some((x) => x.endsWith('s'));
    const hit = Number(atk[2]);
    const impacto = crudo.split('{@h}')[1];
    if (impacto === undefined) return null;
    // El daño del impacto: la primera frase, sin la alternativa a dos manos («, or 8 (1d10 + 2) slashing damage if…»)
    const primera = hastaPunto(impacto);
    // …y sin lo de la salvación que viene detrás («, and the target must make a DC 11 Constitution saving throw, taking…»)
    const principal = primera.split(/,?\s+or\s+\d+\s*\(\{@damage/)[0].split(/,?\s*(?:and\s+)?(?:the target|it|the creature) must\b|\{@dc /i)[0];
    const partes = partesDe(principal);
    const t = tiradaDe(ctx, hit, cac, conjuro);
    const danos = partes.map((p, i) => parteDe(ctx, p, t.car === 'magia' ? undefined : t.car, i === 0));
    if (danos.some((x) => !x)) return null;
    const objetivos = /\bone (?:target|creature)\b/i.test(crudo) || !/\btargets?\b/i.test(crudo.split('{@h}')[0]) ? 1 : undefined;
    const a: AtaqueCriatura = {
      tirada: t,
      ...(cac ? { alcancePies: atk[3] ? Number(atk[3]) : 5 } : {}),
      ...(!cac && atk[4] ? { rango: { normal: Number(atk[4]), ...(atk[5] ? { largo: Number(atk[5]) } : {}) } } : {}),
      ...(objetivos ? { objetivos } : {}),
      danos: danos as ParteDanoCriatura[],
    };
    if (!cuadra(ctx, a, hit, partes)) {
      // Puede que el modificador de la característica no fuera el del ataque: todo como número fijo
      a.danos = partes.map((p) => parteDe(ctx, p, undefined, false)!) as ParteDanoCriatura[];
      if (!cuadra(ctx, a, hit, partes)) return null;
    }
    const sal = salvacion2014(ctx, impacto, true);
    if (sal && !sal.ok) return null;
    if (sal) a.salvacion = sal.s;
    const imp = impactosDe(impacto);
    if (imp.length) a.impacto = imp;
    if (/\bmagical\b/i.test(limpiar(crudo)) && /magical weapon|weapon attacks are magical/i.test(limpiar(crudo))) a.magico = true;
    return a;
  }

  // 2024: «{@actSave dex} {@dc 13}, each creature in a 15-foot Cone. {@actSaveFail} 10 (3d6) Fire damage. {@actSaveSuccess} Half damage.»
  const act = crudo.match(/\{@actSave (\w+)\}\s*\{@dc (\d+)\}/);
  if (act) {
    const [antesFallo, tras] = crudo.split('{@actSaveFail}');
    if (tras === undefined) return null;
    const [fallo, exito = ''] = tras.split(/\{@actSaveSuccess(?:OrFail)?\}/);
    const partes = partesDe(fallo);
    const danos = partes.map((p) => parteDe(ctx, p, undefined, false));
    if (danos.some((x) => !x)) return null;
    const mitad = /half damage|half as much/i.test(exito);
    const { area, objetivos } = areaDe(antesFallo);
    // La condición que pone al fallar: la primera frase que la pone siempre (o según el tamaño del objetivo)
    let condicion: string | undefined;
    let notaCond: string | undefined;
    for (const f of frases(fallo)) {
      if (condicional(f)) continue;
      const x = f.match(/(?:has the|have the|is|be(?:comes)?)\s+\{@condition ([^}|]+)/i);
      if (x && CONDICION[x[1].toLowerCase()]) {
        condicion = CONDICION[x[1].toLowerCase()];
        notaCond = [duracionDe(f), escapeDe(f), tamanoMaxDe(f) ? `solo si es ${TAMANO_TEXTO[tamanoMaxDe(f)!].toLowerCase()} o más pequeño` : undefined].filter(Boolean).join('; ') || undefined;
        break;
      }
    }
    const a: AtaqueCriatura = {
      ...(area ? { area } : {}), objetivos: objetivos ?? 1,
      danos: [],
      salvacion: {
        car: CAR_INGLES[act[1].toLowerCase()], cd: Number(act[2]), alSuperar: mitad ? 'mitad' : 'nada',
        ...(danos.length ? { danos: danos as ParteDanoCriatura[] } : {}), ...(condicion ? { condicion } : {}),
        ...(notaCond ? { alFallar: notaCond } : !danos.length && !condicion ? { alFallar: limpiar(fallo).trim().slice(0, 160) } : {}),
        ...(condicion === 'agarrado' && limpiar(fallo).match(/escape DC (\d+)/i) ? { escapeCd: Number(limpiar(fallo).match(/escape DC (\d+)/i)![1]) } : {}),
      },
    };
    const rango = limpiar(antesFallo).match(/within (\d+) feet/i);
    if (rango && !area) a.rango = { normal: Number(rango[1]) };
    return a;
  }

  // 2014 sin tirada de ataque: «each creature within 5 feet… must make a DC 12 Dexterity saving throw, taking 10 (3d6)…»
  const todo = crudoEntradas.filter((x): x is string => typeof x === 'string').join(' ');
  const sal = salvacion2014(ctx, todo, false);
  if (sal?.ok && (sal.s.danos?.length || sal.s.condicion)) {
    const antes = todo.slice(0, todo.search(/\{@dc /));
    const { area, objetivos } = areaDe(antes);
    const rango = limpiar(antes).match(/within (\d+) (?:feet|ft)/i);
    const a: AtaqueCriatura = { ...(area ? { area } : {}), objetivos: objetivos ?? 1, danos: [], salvacion: sal.s };
    if (rango && !area) a.rango = { normal: Number(rango[1]) };
    return a;
  }
  return null;
}

// ── Ataque múltiple ────────────────────────────────────────────────

/**
 * Su Multiattack: cuántas cosas hace con la acción («makes two attacks», «makes one Bite attack and two Claw attacks»,
 * «makes one Bite attack and uses Constrict») y qué acciones que no son ataques entran (Constrict, o Roar en «It can
 * replace one attack with a use of Roar»).
 */
export function ataquesMultiples(texto: string): { n: number; usa: string[] } | null {
  const t = limpiar(texto).replace(/\s+/g, ' ');
  const usa: string[] = [];
  for (const x of t.matchAll(/\b(?:replace (?:one|any|two) (?:of the )?attacks? with (?:a use of |one use of )?(?:its )?|uses (?:its )?|use (?:its )?|replaced by (?:its )?)([A-Z][\w'-]*(?: [A-Z][\w'-]*)*)/g)) {
    if (!usa.includes(x[1].toLowerCase())) usa.push(x[1].toLowerCase());
  }
  // «The lampad attacks twice with its necrotic touch», «attacks three times»
  const veces = t.match(/\battacks (twice|three times|four times)\b/i);
  if (veces) return { n: ({ twice: 2, 'three times': 3, 'four times': 4 } as Record<string, number>)[veces[1].toLowerCase()], usa };
  const frase = t.split(/(?<=\.)\s/).find((f) => /\bmakes?\b[^.]*\battacks?\b/i.test(f));
  if (!frase) return null;
  const tras = frase.slice(frase.search(/\bmakes?\b/i));
  // Las que usa en la misma frase cuentan una cada una («and uses Constrict»); y la que usa antes en otra frase («The
  // dragon can use its Frightful Presence. It then makes three attacks»), una más
  const usosEnFrase = [...tras.matchAll(/\buses (?:its )?[A-Z]/g)].length
    + (/\bcan use (?:its )?[A-Z][\w' ]+?\.\s*(?:It|The [\w ]+?) then makes\b/i.test(t) ? 1 : 0);
  const total = tras.match(/makes? (\w+) (?:\w+ )?attacks?\s*(?::|,|\.|$|with|using|in any combination)/i);
  if (total && NUMERO[total[1].toLowerCase()] && !/\band (?:one|two|three|four)\b[^:]*attack/i.test(tras.slice(total.index! + total[0].length - 1).split(':')[0])) {
    return { n: NUMERO[total[1].toLowerCase()] + usosEnFrase, usa };
  }
  // «makes one Bite attack and two Claw attacks», «makes two attacks with its claws and one with its bite»
  let n = 0;
  for (const x of tras.matchAll(/\b(one|two|three|four|five|six)\b(?=[^,.;]*?\b(?:attacks?|with)\b)/gi)) n += NUMERO[x[1].toLowerCase()];
  return n + usosEnFrase > 0 ? { n: n + usosEnFrase, usa } : null;
}

// ── Habilidades ────────────────────────────────────────────────────

let contador = 0;
const idHab = (clave: string, tipo: string, nombre: string) => `h-${tipo}-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${clave}`.slice(0, 60);

function habilidadesDe(ctx: Contexto, campo: string, tipo: TipoHabilidad, gasto?: HabilidadCriatura['gasto']): HabilidadCriatura[] {
  const lista = (ctx.m[campo] as { name?: string; entries?: unknown[] }[] | undefined) ?? [];
  const out: HabilidadCriatura[] = [];
  // La versión de la criatura («Otherworldly Steed (Fiend)»): lo «(Fiend Only)» es suyo; lo de otra versión, no
  const version = ctx.m.name.match(/\(([^)]+)\)$/)?.[1];
  for (const x0 of lista) {
    if (!x0.name) continue;
    let x = x0;
    const solo = x.name.match(/\s*\(([^);]+?) Only(?:;\s*([^)]*))?\)/);
    // «(Yuan-ti Form Only)» no es una versión: la de «Yuan-ti Malison (Type 1)» también es suya
    if (solo && version && !/\bform$/i.test(solo[1])) {
      if (solo[1].toLowerCase() !== version.toLowerCase()) continue;
      x = { ...x, name: x.name.replace(solo[0], solo[2] ? ` (${solo[2]})` : '') };
    }
    // «of Radiant (Celestial), Psychic (Fey), or Necrotic (Fiend) damage»: el de su versión
    if (version) x = { ...x, entries: cadaTexto(x.entries ?? [], (t) => t.replace(/\bof ((?:[A-Z]\w+ \([^)]+\),?\s*(?:or\s+)?)+)damage/g, (m0, l: string) => {
      const elegido = [...l.matchAll(/([A-Z]\w+) \(([^)]+)\)/g)].find((y) => y[2].toLowerCase() === version.toLowerCase());
      return elegido ? `${elegido[1]} damage` : m0;
    })) as unknown[] };
    const nc = leerNombre(x.name);
    const entradas = (ctx.invocacion ? cadaTexto(x.entries ?? [], paraLeer) : x.entries ?? []) as unknown[];
    const descripcion = aTexto((ctx.invocacion ? cadaTexto(x.entries ?? [], paraVer) : x.entries ?? []) as never);
    const base: HabilidadCriatura = {
      id: idHab(String(++contador), tipo, nc.nombre), tipo, nombre: nc.nombre, descripcion,
      ...(nc.coste ? { coste: nc.coste } : {}), ...(nc.recarga ? { recarga: nc.recarga, coste: `Recarga ${nc.recarga}` } : {}),
      ...(nc.usosMax ? { usosMax: nc.usosMax } : {}), ...(nc.gastoLegendario ? { gastoLegendario: nc.gastoLegendario } : {}),
      ...(gasto ? { gasto } : {}),
    };
    if (tipo === 'rasgo') { out.push({ ...base, automatizacion: 'texto' }); continue; }
    if (/^multiattack$/i.test(nc.nombre)) {
      // La de las invocaciones: «a number of attacks equal to half this spell's level (rounded down), and it uses Breath Weapon»
      if (ctx.invocacion && /equal to half (?:this|the) (?:spell's level|level of the spell)/i.test(descripcion)) {
        const usa = ataquesMultiples(`${descripcion} makes one attack`)?.usa ?? [];
        ctx.invocacion.mitadNivel = { mas: usa.length };
        if (usa.length) ctx.c.multiataque = usa;
        out.push({ ...base, tipo: 'rasgo', automatizacion: 'texto', gasto: undefined });
        continue;
      }
      const r = ataquesMultiples(crudoDeEntradas(entradas));
      if (r && r.n > 1) {
        ctx.c.ataquesPorAccion = r.n;
        if (r.usa.length) ctx.c.multiataque = r.usa;
      }
      else ctx.avisos.push({ criatura: ctx.m.name, que: `Multiattack sin número claro: ${descripcion.slice(0, 120)}` });
      // Se queda en sus rasgos: dice qué ataques combina, y la barra ya deja hacer esos ataques con una acción
      out.push({ ...base, tipo: 'rasgo', automatizacion: 'texto', gasto: undefined });
      continue;
    }
    // «The dragon uses one of the following breath weapons.» + lista: una acción por cada una, con la recarga compartida
    const lista = entradas.find((e): e is { type: string; items: { name?: string; entry?: string; entries?: unknown[] }[] } => !!e && typeof e === 'object' && (e as { type?: string }).type === 'list');
    const opciones = lista?.items.filter((y) => y.name && (y.entry || y.entries)) ?? [];
    if (lista && opciones.length > 1 && /one of the following/i.test(String(entradas[0]))) {
      const grupo = `recarga-${nc.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const primera = String(entradas[0]);
      const cabecera = /\{@(?:atkr?|actSave|dc)\b/.test(primera) ? `${primera.replace(/\{@atkr?[^]*$/, (t) => t.replace(/[,.;]\s*[^,.;]*one of the following[^]*$/i, ''))}.`.replace(/:?\.$/, '.') : '';
      for (const y of opciones) {
        const suyo = (y.entry ? [y.entry] : y.entries) as unknown[];
        // «Melee Attack Roll: +9… Hit: 19 Slashing damage, and one of the following effects:»: cada una lleva el golpe entero delante
        const crudoY = cabecera && typeof suyo[0] === 'string' ? [`${cabecera} ${suyo[0]}`, ...suyo.slice(1)] : suyo;
        const nombreY = `${nc.nombre}: ${limpiar(y.name!).replace(/\.$/, '')}`;
        const hY: HabilidadCriatura = { ...base, id: idHab(String(++contador), tipo, nombreY), nombre: nombreY, descripcion: aTexto(crudoY as never), recargaGrupo: grupo };
        const a = ataqueDe(ctx, crudoY);
        out.push(a ? { ...hY, ataque: a } : hY);
      }
      continue;
    }
    const crudo = (entradas.find((e) => typeof e === 'string') as string | undefined) ?? '';
    // «Melee or Ranged Weapon Attack» (la jabalina, la daga): dos botones, uno de cada
    const doble = crudo.match(/\{@atkr? (mw,rw|m,r|ms,rs)\}/);
    if (doble) {
      const [m, r] = doble[1].split(',');
      const alcance = crudo.match(/reach (\d+) (?:ft\.?|feet)(?:\s*or\s*)?range (\d+)(?:\/(\d+))? (?:ft|feet)/i);
      const comoCac = crudo.replace(doble[0], `{@atk ${m}}`).replace(/\s*or\s*range \d+(?:\/\d+)? (?:ft\.?|feet)/i, '');
      const comoDist = crudo.replace(doble[0], `{@atk ${r}}`).replace(/reach \d+ (?:ft\.?|feet)\s*or\s*/i, '');
      const a1 = alcance ? ataqueDe(ctx, [comoCac]) : null;
      const a2 = alcance ? ataqueDe(ctx, [comoDist]) : null;
      if (a1 && a2) {
        out.push({ ...base, ataque: a1 });
        out.push({ ...base, id: idHab(String(++contador), tipo, `${nc.nombre} a distancia`), nombre: `${nc.nombre} (a distancia)`, ataque: { ...a2, tirada: { ...a2.tirada!, car: a2.tirada!.car } } });
        continue;
      }
      ctx.avisos.push({ criatura: ctx.m.name, que: `${nc.nombre}: cuerpo a cuerpo o a distancia sin entender` });
      out.push(base);
      continue;
    }
    const a = ataqueDe(ctx, entradas);
    if (a) out.push({ ...base, ataque: a });
    else {
      if (/\{@(atkr?|actSave|damage|dc)\b/.test(crudoDeEntradas(entradas))) ctx.avisos.push({ criatura: ctx.m.name, que: `${nc.nombre}: se queda como texto` });
      out.push(base);
    }
  }
  return out;
}

// ── Magia ──────────────────────────────────────────────────────────

/** Busca un conjuro del compendio por su nombre (y libro, si lo dice la etiqueta) y lo da como rasgo de la ficha. */
export type BuscarConjuro = (nombre: string, fuente: string | undefined, edicion: Edicion, id: string) => HabilidadPj | null;

/** «{@spell Fireball|XPHB} (level 4 version)» → nombre, libro y la nota. */
function refConjuro(s: string): { nombre: string; fuente?: string; nota: string } | null {
  const m = s.match(/\{@spell ([^}|]+)(?:\|([^}|]*))?[^}]*\}(.*)$/);
  return m ? { nombre: m[1].trim(), ...(m[2] ? { fuente: m[2] } : {}), nota: limpiar(m[3] ?? '').trim() } : null;
}

/**
 * Su magia (`spellcasting` de 5etools) como lanzadora (fichaCriatura.ts, `lanzador`): la característica, la CD y el ataque
 * del libro, los espacios por nivel y cada conjuro copiado del compendio. Los innatos («at will», «3/day each») van sin
 * espacio y con sus usos. Lo que no está en el compendio se avisa y se queda en el texto del rasgo.
 */
function lanzadorDe(ctx: Contexto, buscar: BuscarConjuro | undefined, edicion: Edicion): { lanzador?: LanzadorCriatura; rasgos: HabilidadCriatura[] } {
  const bloques = (ctx.m.spellcasting as Record<string, unknown>[] | undefined) ?? [];
  if (!bloques.length) return { rasgos: [] };
  const rasgos: HabilidadCriatura[] = [];
  const conjuros: HabilidadPj[] = [];
  const espacios: number[] = [];
  let car: Caracteristica | undefined;
  let cd: number | undefined;
  let ataque: number | undefined;
  let nivel: number | undefined;
  const meter = (ref: string, usos?: number) => {
    const r = refConjuro(ref);
    if (!r) return;
    const h = buscar?.(r.nombre, r.fuente, edicion, `cj${conjuros.length + 1}-${r.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 40));
    if (!h) { ctx.avisos.push({ criatura: ctx.m.name, que: `conjuro que no está en el compendio: ${r.nombre}` }); return; }
    if (conjuros.some((x) => x.compendioId === h.compendioId && x.conjuro?.innato === (usos !== undefined ? true : x.conjuro?.innato))) return;
    const innato = usos !== undefined;
    const nota = r.nota ? `${r.nota.replace(/^\(|\)$/g, '')}` : '';
    conjuros.push({
      // La nota («self only», «level 4 version») va delante de su descripción: el nombre se queda corto para la barra
      ...h, ...(nota ? { descripcion: `(${nota}.) ${h.descripcion ?? ''}`.slice(0, DESCRIPCION_MAX) } : {}),
      ...(innato ? { conjuro: { ...h.conjuro!, innato: true }, ...(usos > 0 ? { usosMax: usos, usos, recarga: 'Descanso largo' } : {}) } : {}),
    });
  };
  for (const b of bloques) {
    const cabecera = ((b.headerEntries as unknown[] | undefined) ?? []).map((x) => (typeof x === 'string' ? x : '')).join(' ');
    car ??= CAR_INGLES[String(b.ability ?? '').toLowerCase()];
    cd ??= Number(cabecera.match(/\{@dc (\d+)\}/)?.[1]) || undefined;
    ataque ??= Number(cabecera.match(/\{@hit (-?\d+)\}/)?.[1]) || undefined;
    nivel ??= Number(cabecera.match(/(\d+)(?:st|nd|rd|th)-level spellcaster/)?.[1]) || undefined;
    for (const ref of (b.will as string[] | undefined) ?? []) meter(ref, 0);
    for (const [k, lista] of Object.entries((b.daily as Record<string, string[]> | undefined) ?? {})) for (const ref of lista) meter(ref, Number(k.replace(/e$/, '')) || 1);
    for (const [k, nv] of Object.entries((b.spells as Record<string, { slots?: number; spells?: string[] }> | undefined) ?? {})) {
      if (Number(k) > 0 && nv.slots) espacios[Number(k) - 1] = nv.slots;
      for (const ref of nv.spells ?? []) meter(ref);
    }
    // El rasgo, para leerlo (la lista de conjuros ya va en la barra)
    const nombre = limpiar(String(b.name ?? 'Spellcasting'));
    rasgos.push({ id: idHab(String(++contador), 'rasgo', nombre), tipo: 'rasgo', nombre, descripcion: aTexto([cabecera, ...((b.footerEntries as never[] | undefined) ?? [])] as never), automatizacion: 'texto' });
  }
  if (!car) return { rasgos };
  for (let k = 0; k < espacios.length; k++) espacios[k] ??= 0;
  return { lanzador: { car, ...(nivel ? { nivel } : {}), ...(cd ? { cd } : {}), ...(ataque ? { ataque } : {}), espacios, conjuros }, rasgos };
}

// ── La ficha entera ────────────────────────────────────────────────

/** La URL de una imagen de 5etools (se enlaza, no se copia). */
export const URL_IMG = 'https://5e.tools/img/';

export function tokenDe(m: Crudo5e): string | undefined {
  if (m.tokenHref && typeof m.tokenHref === 'object' && (m.tokenHref as { path?: string }).path) return `${URL_IMG}${(m.tokenHref as { path: string }).path}`;
  if (!m.hasToken) return undefined;
  // Como 5etools: el nombre sin tildes ni comillas
  const nombre = m.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[Ææ]/g, 'AE').replace(/"/g, '');
  return `${URL_IMG}bestiary/tokens/${encodeURIComponent(m.source)}/${encodeURIComponent(nombre)}.webp`;
}

export interface CriaturaTraducida {
  ficha: FichaCompendio;
  avisos: Aviso[];
  /** Acciones con números que se han quedado como texto. */
  sinAutomatizar: string[];
  /** Si sale de un conjuro: lo que cambia con su nivel y su lanzador. */
  invocacion?: InvocacionCompendio;
}

export function criaturaDe5e(m: Crudo5e, edicion: Edicion, imagen?: string, buscarConjuro?: BuscarConjuro): CriaturaTraducida {
  const avisos: Aviso[] = [];
  const crObj = m.cr as string | { cr: string } | undefined;
  const desafio = typeof crObj === 'string' ? crObj : crObj?.cr;
  const pb = competenciaPorDesafio(desafio);
  const caracteristicas = Object.fromEntries(CARS.map((k) => [k, num(m[CAMPO_CAR[k]] as number)])) as Record<Caracteristica, number>;
  const { tipo, subtipo } = tipoDe(m);
  const hp = m.hp as { average?: number; formula?: string; special?: string } | undefined;
  const c: FichaCompendio = {
    nombre: m.name, actitud: 'desconocida', habilidades: [], botin: [], edicion, compendio: `${m.name}|${m.source}`.toLowerCase(),
    ...(tipo ? { tipo } : {}), ...(subtipo ? { subtipo } : {}),
    ...(tamanoDe(m) ? { tamano: tamanoDe(m) } : {}), ...(alineamientoDe(m) ? { alineamiento: alineamientoDe(m) } : {}),
    ...(desafio ? { desafio } : {}), ...(pxPorDesafio(desafio) != null ? { px: pxPorDesafio(desafio) } : {}),
    ...caDe(m),
    ...(hp?.average != null ? { pv: hp.average } : {}), ...(hp?.formula ? { pvDados: hp.formula.replace(/\s+/g, '') } : {}),
    ...(velocidadDe(m) ? { velocidad: velocidadDe(m) } : {}),
    caracteristicas,
    ...(sentidosDe(m) ? { sentidos: sentidosDe(m) } : {}), ...(idiomasDe(m) ? { idiomas: idiomasDe(m) } : {}),
  };
  const tk = tokenDe(m);
  if (tk) c.tokenUrl = tk;
  if (imagen) c.imagenUrl = imagen;

  // Salvaciones y habilidades: competencia y bonos de más, que sumen lo del libro
  const sal = (m.save as Record<string, string> | undefined) ?? {};
  c.salvacionesFicha = {};
  for (const [k, v] of Object.entries(sal)) {
    const car = CAR_INGLES[k];
    if (!car) continue;
    const n = nivelDeBono(num(v), modificador(caracteristicas[car]), pb);
    if (n) c.salvacionesFicha[car] = { ...(n.nivel ? { comp: true } : {}), ...(n.bono ? { bono: n.bono + (n.nivel === 2 ? pb : 0) } : n.nivel === 2 ? { bono: pb } : {}) };
  }
  const hab = (m.skill as Record<string, string | unknown> | undefined) ?? {};
  c.habilidadesFicha = {};
  for (const [k, v] of Object.entries(hab)) {
    const h = HABILIDAD_INGLES[k.toLowerCase()] as Habilidad | undefined;
    if (!h || typeof v !== 'string') continue;
    const carH: Caracteristica = ({ acrobacias: 'des', juegoDeManos: 'des', sigilo: 'des', atletismo: 'fue', arcanos: 'int', historia: 'int', investigacion: 'int', naturaleza: 'int', religion: 'int', engano: 'car', interpretacion: 'car', intimidacion: 'car', persuasion: 'car' } as Partial<Record<Habilidad, Caracteristica>>)[h] ?? 'sab';
    const n = nivelDeBono(num(v), modificador(caracteristicas[carH]), pb);
    if (n) c.habilidadesFicha[h] = { ...(n.nivel ? { nivel: n.nivel } : {}), ...(n.bono ? { bono: n.bono } : {}) };
  }

  const res = defensasDe(m.resist, 'resist');
  const inm = defensasDe(m.immune, 'immune');
  const vul = defensasDe(m.vulnerable, 'vulnerable');
  if (res.texto) c.resistencias = res.texto;
  if (inm.texto) c.inmunidades = inm.texto;
  if (vul.texto) c.vulnerabilidades = vul.texto;
  const condicionales = [...res.condicional.map((x) => `Resistencia: ${x}`), ...inm.condicional.map((x) => `Inmunidad: ${x}`), ...vul.condicional.map((x) => `Vulnerabilidad: ${x}`)];
  if (condicionales.length) c.notasDm = condicionales.join('\n');
  const ic = inmuneCondicionesDe(m);
  if (ic.length) c.inmuneCondiciones = ic;

  // El texto de siempre, a partir de lo estructurado (como el editor): lo leen la copia para la party y el bestiario
  const cc = { ...c, id: '', creada: 0, actualizada: 0 } as Criatura;
  if (textoSalvaciones(cc)) c.salvaciones = textoSalvaciones(cc);
  if (textoPericias(cc)) c.pericias = textoPericias(cc);

  const conjuro = typeof m.summonedBySpell === 'string' ? m.summonedBySpell.split('|')[0] : undefined;
  const clase = typeof m.summonedByClass === 'string' ? m.summonedByClass.split('|')[0] : undefined;
  const ctx: Contexto = { m, c, pb, avisos, ...(conjuro || clase ? { invocacion: {} } : {}) };
  const legendarias = habilidadesDe(ctx, 'legendary', 'legendaria', 'legendaria');
  const magia = lanzadorDe(ctx, buscarConjuro, edicion);
  if (magia.lanzador) c.lanzador = magia.lanzador;
  c.habilidades = [
    ...habilidadesDe(ctx, 'trait', 'rasgo'),
    ...magia.rasgos,
    ...habilidadesDe(ctx, 'action', 'accion', 'accion'),
    ...habilidadesDe(ctx, 'bonus', 'accion', 'adicional'),
    ...habilidadesDe(ctx, 'reaction', 'reaccion', 'reaccion'),
    ...legendarias,
  ];
  if (legendarias.length) c.recursos = { legendarias: num(m.legendaryActions as number) || 3 };
  // «Tail Attack: The dragon makes a tail attack», «Pounce: … it makes one Rend attack»: la legendaria usa ese ataque
  for (const h of c.habilidades.filter((x) => x.tipo === 'legendaria' && !x.ataque)) {
    const t = limpiar(h.descripcion ?? '');
    const q = (t.match(/\bmakes? (?:a|an|one) ([\w' ]+?) attack\b/i)?.[1] ?? t.match(/^The [\w ]+? uses (?:its )?([A-Z][\w' ]+?)\.?$/)?.[1])?.toLowerCase();
    const base = q && c.habilidades.find((x) => x.tipo === 'accion' && x.ataque && (x.nombre ?? '').toLowerCase() === q);
    if (base) h.ataque = structuredClone(base.ataque);
  }
  // Ids que no cambien entre importaciones: su posición
  c.habilidades = c.habilidades.map((h, i) => ({ ...h, id: `h${i + 1}-${h.id.split('-').slice(1, -1).join('-')}`.slice(0, 48) }));
  const sinAutomatizar = c.habilidades.filter((h) => h.tipo !== 'rasgo' && !h.ataque && /\d+\s*\(\d+d\d+|DC \d+|[+-]\d+ to hit|\+\d+, reach|⟦/i.test(h.descripcion ?? '')).map((h) => h.nombre ?? '');
  const inv = conjuro || clase ? marcasInvocacion(ctx, { conjuro, clase }, hp) : undefined;
  // Una de clase sin nada que dependa de quien la trae (el sabueso del hechicero) es una criatura normal
  const invocacion = inv && (inv.ca || inv.pv || inv.acciones.length || inv.vinculo || inv.multiataque || inv.competenciaLanzador) ? inv : undefined;
  return { ficha: c, avisos, sinAutomatizar, ...(invocacion ? { invocacion } : {}) };
}

const CLASE_ES: Record<string, string> = {
  Artificer: 'Artífice', Barbarian: 'Bárbaro', Bard: 'Bardo', Cleric: 'Clérigo', Druid: 'Druida', Fighter: 'Guerrero', Monk: 'Monje',
  Paladin: 'Paladín', Ranger: 'Explorador', Rogue: 'Pícaro', Sorcerer: 'Hechicero', Warlock: 'Brujo', Wizard: 'Mago',
};
const CAR_TEXTO: Record<string, Caracteristica> = { Strength: 'fue', Dexterity: 'des', Constitution: 'con', Intelligence: 'int', Wisdom: 'sab', Charisma: 'car' };

/**
 * Recoge las marcas de una invocación (`paraLeer`) y deja la ficha neutra (al nivel más bajo del conjuro): lo que depende
 * de quien la trae se rellena al añadirla (compendioCriaturas.ts, `fichaInvocada`).
 */
function marcasInvocacion(ctx: Contexto, origen: { conjuro?: string; clase?: string }, hp: { average?: number; special?: string } | undefined): InvocacionCompendio {
  const { m, c } = ctx;
  const nivelBase = origen.conjuro ? num(m.summonedBySpellLevel as number) || 1 : 0;
  const inv: InvocacionCompendio = {
    ...(origen.conjuro ? { conjuro: origen.conjuro } : {}), ...(origen.clase ? { clase: CLASE_ES[origen.clase] ?? origen.clase } : {}),
    nivelBase, acciones: [],
  };
  // La característica cuyo modificador suma («plus your Wisdom modifier»)
  const todo = JSON.stringify(m);
  const carMod = todo.match(/your (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier/)?.[1];
  if (carMod) inv.car = CAR_TEXTO[carMod];
  // CA: «11 + the level of the spell (natural armor)», «13 + PB», «13 plus your Wisdom modifier»
  const ac = (m.ac as ({ special?: string } | number)[] | undefined)?.[0];
  const esp = typeof ac === 'object' ? ac.special ?? '' : '';
  const caEsp = esp.match(/^(\d+) (?:\+|plus) (the level of the spell|the spell's level|1 per spell level|PB|your \w+ modifier)/);
  if (caEsp) {
    inv.ca = { base: Number(caEsp[1]), ...(/spell/.test(caEsp[2]) ? { nivel: true } : /PB/.test(caEsp[2]) ? { pb: true } : { mod: true }) };
    c.ca = inv.ca.base + (inv.ca.nivel ? nivelBase : 0) + (inv.ca.pb ? 2 : 0);
    if (/natural armor/.test(esp)) c.caNota = 'armadura natural';
  }
  // PV: «30 + 5 for each spell level above 2nd», «40», «5 + five times your ranger level», «2 + your Intelligence
  // modifier + five times your artificer level», «1 + your Intelligence modifier + your artificer level»
  const pvClase = hp?.special?.match(/^(\d+) (?:\+|plus) (your \w+ modifier (?:\+|plus) )?(?:(\w+) times )?your \w+ level/i);
  const pvEsp = hp?.special?.match(/^(\d+)(?: \+ (\d+) for each spell level above \d+)?/);
  // «5 + 10 per spell level» (la montura de Find Steed de 2024): al nivel más bajo, base + 10 × nivel
  const pvPorNivel = hp?.special?.match(/^(\d+) \+ (\d+) per spell level/);
  if (pvPorNivel) {
    inv.pv = { base: Number(pvPorNivel[1]) + Number(pvPorNivel[2]) * nivelBase, porNivel: Number(pvPorNivel[2]) };
    c.pv = inv.pv.base;
  } else if (pvClase) {
    inv.pv = { base: Number(pvClase[1]), porNivel: 0, porNivelClase: pvClase[3] ? NUMERO[pvClase[3].toLowerCase()] ?? 1 : 1, ...(pvClase[2] ? { mod: true } : {}) };
    c.pv = inv.pv.base + inv.pv.porNivelClase!;
  } else if (pvEsp) {
    inv.pv = { base: Number(pvEsp[1]), porNivel: Number(pvEsp[2] ?? 0) };
    c.pv = inv.pv.base;
  }
  if (ctx.invocacion?.mitadNivel) {
    inv.multiataque = ctx.invocacion.mitadNivel;
    const n = Math.floor(nivelBase / 2) + inv.multiataque.mas;
    if (n > 1) c.ataquesPorAccion = n;
  }
  if (m.pbNote && /your/i.test(String(m.pbNote))) inv.competenciaLanzador = true;
  // «Primal Bond», «Steel Bond»: suma tu competencia a sus pruebas y salvaciones
  const vinculo = c.habilidades.find((h) => h.tipo === 'rasgo' && /add your proficiency bonus to any ability check or saving throw/i.test(h.descripcion ?? ''));
  if (vinculo) inv.vinculo = vinculo.id;
  const cc = () => ({ ...c, id: '', creada: 0, actualizada: 0 }) as Criatura;
  for (const h of c.habilidades) {
    const a = h.ataque;
    if (!a) continue;
    const x: InvocacionCompendio['acciones'][number] = { id: h.id };
    if (a.tirada) {
      const b = bonoAtaque(cc(), a) ?? 0;
      if (b === MARCA_ATAQUE) x.ataque = true;
      else if (conMarcas(b)) { const r = leerMarcas(b); if (r.pb) x.ataquePb = r.fijo; }
      if (x.ataque || x.ataquePb !== undefined) {
        const { bono: _b, ...t } = a.tirada;
        a.tirada = { ...t, competente: false };
      }
    }
    const recoger = (ps: ParteDanoCriatura[] | undefined, en: 'danos' | 'salvacion') => {
      for (const [i, p] of (ps ?? []).entries()) {
        if (!conMarcas(p.bono ?? 0)) continue;
        const r = leerMarcas(p.bono!);
        if (r.fijo) p.bono = r.fijo; else delete p.bono;
        (x.ajustes ??= []).push({ en, i, ...(r.nivel ? { nivel: true } : {}), ...(r.pb ? { pb: true } : {}), ...(r.mod ? { mod: true } : {}), ...(r.dados ? { dados: true } : {}) });
      }
    };
    recoger(a.danos, 'danos');
    if (a.salvacion) {
      if (a.salvacion.cd === MARCA_CD) { x.salvacion = true; delete a.salvacion.cd; }
      recoger(a.salvacion.danos, 'salvacion');
      if (a.salvacion.alFallar) a.salvacion.alFallar = a.salvacion.alFallar.replace(String(MARCA_CD), '⟦cd⟧');
    }
    for (const y of a.impacto ?? []) if (y.nota) y.nota = y.nota.replace(String(MARCA_CD), '⟦cd⟧');
    // «escape DC equals your spell save DC»: la CD de escape es la del lanzador (se marca y se rellena al lanzarla)
    for (const y of a.impacto ?? []) if (y.escapeCd === MARCA_CD) { delete y.escapeCd; x.escapeLanzador = true; }
    if (a.salvacion?.escapeCd === MARCA_CD) { delete a.salvacion.escapeCd; x.escapeLanzador = true; }
    if (x.ataque || x.ataquePb !== undefined || x.ajustes || x.salvacion || x.escapeLanzador) inv.acciones.push(x);
    // Una marca que se haya quedado en otro sitio es un fallo del traductor: esa acción, mejor como texto
    if (JSON.stringify(a).match(new RegExp(`\\b(${MARCA_ATAQUE}|${MARCA_CD}|1\\d{3,5})\\b`))) {
      ctx.avisos.push({ criatura: m.name, que: `${h.nombre}: marca de invocación sin recoger; se queda como texto` });
      delete h.ataque;
      inv.acciones = inv.acciones.filter((y) => y.id !== h.id);
    }
  }
  return inv;
}

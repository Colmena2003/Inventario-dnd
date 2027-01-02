// [5e] El Ataque múltiple de una criatura (Multiattack): una sola acción con varios ataques dentro, y cuáles. Se lee del
// texto de su ficha, que vale para el compendio de las dos ediciones y para las criaturas ya guardadas:
//
//   «makes three attacks: one with its bite and two with its claws»          2014: esos tres, en el orden que quiera
//   «makes two ram attacks or two shortbow attacks»                          o unos u otros: dos, no cuatro
//   «makes two Rend attacks. It can replace one attack with a use of Roar»   2024: lo que puede cambiar
//
// De ahí sale una receta: las maneras de hacerlo (`variantes`), cada una con sus huecos y lo que cabe en cada hueco. Con
// lo que ya ha hecho se sabe qué le queda (`quedaPorHacer`) y si otra acción aún entra (`cabeEnMultiataque`). La cuenta
// del turno la lleva economia.ts. Si el texto no se entiende, no hay receta y manda `ataquesPorAccion`, como antes.

import { gastoDe } from './fichaCriatura';
import { ataqueEscrito } from './ataqueEscrito';
import type { Criatura, HabilidadCriatura } from './tipos';

/** Un hueco del Ataque múltiple: las acciones que valen para él (ids de su ficha, o `@conjuro`). */
export interface HuecoMultiataque {
  ids: string[];
  /** Puede hacerlo o no («can use its Frightful Presence», «if available»): no hace falta para acabar. */
  opcional?: true;
}
export interface RecetaMultiataque {
  /** Su rasgo Multiattack. */
  id: string;
  variantes: HuecoMultiataque[][];
  /** Cuántas cosas hace como mucho con esa acción, sin contar las que son opcionales. */
  total: number;
}
type Ficha = Pick<Criatura, 'habilidades' | 'ataquesPorAccion'>;

/** Un ataque de los de todos (Empujar, Agarrar), que ocupa el sitio de cualquiera de los suyos. */
export const ATAQUE_COMUN = '*';
/** Un conjuro dentro del Ataque múltiple («Spellcasting to cast Shatter»); sin nombre, cualquiera. */
export const idConjuro = (nombre = '') => `@${nombre.toLowerCase().trim()}`;

const NUMERO: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, once: 1, twice: 2 };
const N = '(?:an?|one|two|three|four|five|six|seven)';
const VERBO = '(?:makes?|uses?|casts?)';
const limpio = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/\s*[(:].*$/, '').replace(/\s+/g, ' ').trim();
const singular = (s: string) => limpio(s).split(' ').map((x) => (x.length > 3 ? x.replace(/(?:ae|s)$/, '') : x)).join(' ');

const esAtaque = (h: HabilidadCriatura) => (h.ataque ? !!h.ataque.tirada : ataqueEscrito(h).ataque !== undefined);
const cuerpoACuerpo = (h: HabilidadCriatura) => (h.ataque?.tirada ? h.ataque.tirada.alcance !== 'distancia' : !ataqueEscrito(h).alcance?.distancia);
const aDistancia = (h: HabilidadCriatura) => (h.ataque?.tirada ? h.ataque.tirada.alcance === 'distancia' || !!h.ataque.rango : !!ataqueEscrito(h).alcance?.distancia);

export const esMultiataque = (h: Pick<HabilidadCriatura, 'nombre'>) => /^(?:multiattack|ataques? m[úu]ltiples?|multiataque)(?![\p{L}])/iu.test(h.nombre ?? '');

/** Las acciones de su ficha que se llaman así: «claws» es Claw, «fist» es Rotting Fist y «Eye Rays», sus diez rayos. */
function conNombre(acciones: HabilidadCriatura[], nombre: string): string[] {
  const n = singular(nombre);
  if (!n) return [];
  const de = (f: (x: string) => boolean) => acciones.filter((h) => f(singular(h.nombre ?? ''))).map((h) => h.id);
  const igual = de((x) => x === n);
  if (igual.length) return igual;
  const dentro = de((x) => x.endsWith(` ${n}`) || x.startsWith(`${n} `));
  return dentro.length ? dentro : de((x) => n.endsWith(` ${x}`) || n.startsWith(`${x} `) || n === x);
}

/** Lo que valen unos nombres sueltos («its claws or trident», «Scratch or Hand Crossbow»). null si ninguno está en su ficha. */
function idsDe(acciones: HabilidadCriatura[], texto: string): string[] | null {
  const t = texto.replace(/\([AB]\)\s*/g, '').replace(/\bin any combination\b|\bor both\b|\bif available\b|\bif it can\b|\bif it's available\b/gi, '').trim();
  const ids: string[] = [];
  // «Spellcasting to cast Web or Dominate Person»
  const varios = t.match(/^spellcasting to cast (.+ or .+)$/i);
  if (varios) return varios[1].split(/\s+or\s+/).map(idConjuro);
  for (const parte of t.split(/\s*,\s*(?:or|and)\s+|\s*,\s*|\s+(?:or|and)\s+/)) {
    const p = parte.replace(/^(?:either|using|with)\s+/i, '').replace(/^(?:a|one) use of\s+/i, '').replace(/^(?:its|his|her|their|an?|the|one)\s+/i, '').replace(/\s+(?:melee |ranged )?attacks?$/i, '').replace(/[.\s]+$/, '');
    if (!p) continue;
    const conj = p.match(/^spellcasting(?:\s+to cast\s+([^(]+))?/i);
    if (conj) { ids.push(idConjuro(conj[1])); continue; }
    ids.push(...conNombre(acciones, p));
  }
  return ids.length ? [...new Set(ids)] : null;
}

interface Lectura { acciones: HabilidadCriatura[]; ataques: HabilidadCriatura[]; n: number }
const huecos = (n: number, ids: string[], opcional = false): HuecoMultiataque[] =>
  Array.from({ length: n }, () => ({ ids, ...(opcional ? { opcional: true as const } : {}) }));

/** Los ataques que dice una clase: «melee», «ranged» o cualquiera. */
const deClase = (l: Lectura, clase: string) => l.ataques.filter((h) => (/melee/i.test(clase) ? cuerpoACuerpo(h) : /ranged/i.test(clase) ? aDistancia(h) : true)).map((h) => h.id);

/** Una cosa de las que hace: «one with its bite», «two Claw attacks», «uses Constrict», «can use its Frightful Presence». */
function leerClausula(l: Lectura, c0: string): HuecoMultiataque[] | null {
  const c = c0.replace(/\s+/g, ' ').trim().replace(/[.,;:]+$/, '');
  const opcional = /\bcan (?:also )?(?:use|make)\b|\bif (?:it can|available|it's available|it is available)\b/i.test(c);
  const conj = c.match(/\bcasts? (?:one|a) spell/i);
  if (conj) return huecos(1, [idConjuro()], opcional);
  const usa = c.match(/\buses? (?:either )?(?:its |his |her )?(.+?)(?: (once|twice|(?:two|three) times))?(?:,? (?:either before|on it|if|against|before or)\b.*)?$/i);
  if (usa && !/^\s*(?:an?|one|two|three)\b/i.test(c)) {
    const ids = idsDe(l.acciones, usa[1]);
    return ids && huecos(NUMERO[(usa[2] ?? 'once').toLowerCase().split(' ')[0]] ?? 1, ids, opcional);
  }
  // «makes a number of Slam attacks equal to half this spell's level»: los que tenga con el nivel al que se lanzó
  const mitad = c.match(/a number of (.*?)attacks equal to half/i);
  if (mitad) { const ids = mitad[1].trim() ? idsDe(l.acciones, mitad[1]) : deClase(l, ''); return ids?.length ? huecos(l.n, ids) : null; }
  // La hidra, uno por cabeza: las cinco con las que empieza, y las que le salgan de más
  const cabezas = c.match(/as many (.+?) attacks as it has heads/i);
  if (cabezas) { const ids = idsDe(l.acciones, cabezas[1]); return ids && [...huecos(5, ids), ...huecos(5, ids, true)]; }
  const dado = c.match(/\b1d(\d) (.+?) attacks/i);
  if (dado) { const ids = idsDe(l.acciones, dado[2]); return ids && [...huecos(1, ids), ...huecos(Number(dado[1]) - 1, ids, true)]; }
  const veces = c.match(/\battacks (twice|(?:two|three|four) times)(?: with (.+))?$/i);
  if (veces) { const ids = veces[2] ? idsDe(l.acciones, veces[2]) : deClase(l, ''); return ids && huecos(NUMERO[veces[1].toLowerCase().split(' ')[0]], ids); }

  const m = c.match(new RegExp(`\\b(${N})\\b\\s*(.*)$`, 'i'));
  if (!m) return null;
  const n = NUMERO[m[1].toLowerCase()], resto = m[2];
  // «two attacks, only one of which can be a bite attack»
  const solo = resto.match(/^(.*?)attacks?, (?:but can(?: use)?|only one of which can be)(?: with)? (.+?)(?: attacks?)?(?: only once(?: each)?)?$/i);
  if (solo) {
    const una = idsDe(l.acciones, solo[2]), todos = deClase(l, solo[1]);
    if (!una || !todos.length) return null;
    const otros = todos.filter((id) => !una.includes(id));
    // Cada una de esas, una vez: un hueco para ella y los demás para el resto
    const cada = /only once each/i.test(resto) ? una.filter((id) => todos.includes(id)) : [];
    if (cada.length) return Array.from({ length: n }, (_, k) => ({ ids: k < cada.length ? [cada[k], ...otros] : otros }));
    return [...huecos(1, todos), ...huecos(n - 1, otros)];
  }
  if (/^unarmed strikes?$/i.test(resto)) { const ids = idsDe(l.acciones, 'unarmed strike'); return ids && huecos(n, ids, opcional); }
  // «two attacks with its claws», «one with its bite», «one to constrict», «two attacks, using Claw or Tail in any combination»
  // «two bite attacks using its snake arms» (el Malison de tipo 2): lo que va detrás no es otro ataque
  const nombrado = /^(?!(?:melee|ranged)\b)(\S.*?)\s+attacks?\s+(?:with|using)\b/i.exec(resto), suyos = nombrado && idsDe(l.acciones, nombrado[1]);
  if (suyos) return huecos(n, suyos, opcional);
  const con = resto.match(/^(.*?)(?:attacks?)?,?\s*(?:either |each of which can be )?(?:with|using|to|each of which can be)\s+(.+)$/i);
  if (con && (/attack/i.test(resto) || !con[1].trim())) {
    if (/different weapon/i.test(con[2])) return huecos(n, deClase(l, con[1]), opcional);
    const ids = idsDe(l.acciones, con[2].replace(/ \(.*$/, ''));
    if (!ids) return null;
    const clase = deClase(l, con[1]), dela = ids.filter((id) => clase.includes(id));
    return huecos(n, /melee|ranged/i.test(con[1]) && dela.length ? dela : ids, opcional);
  }
  const at = resto.match(/^(.*?)\s*attacks?\b/i);
  if (!at) return null;
  if (/^(?:other|more)?\s*(?:melee|ranged)?$/i.test(at[1])) { const ids = deClase(l, at[1]); return ids.length ? huecos(n, ids, opcional) : null; }
  const ids = idsDe(l.acciones, at[1]);
  return ids && huecos(n, ids, opcional);
}

/** Una manera de hacerlo: sus cosas, una detrás de otra. «three attacks: one with its bite and two with its claws» son tres, no seis. */
function leerManera(l: Lectura, t: string): HuecoMultiataque[] | null {
  const partes = t.split(new RegExp(`\\s*(?:,\\s*(?:and\\s+)?(?:then\\s+)?|\\s+and,?\\s+(?:then\\s+)?|:\\s*|—)\\s*(?=(?:if it can,\\s*)?(?:it\\s+)?(?:also\\s+)?(?:can\\s+)?(?:also\\s+)?(?:${VERBO}|${N})\\b)`, 'i')).filter((x) => x.trim());
  // Lo que resume lo que va detrás («three attacks:») no cuenta aparte
  const resumen = partes.length > 1 && /\b(?:melee |ranged )?attacks?$/i.test(partes[0].trim()) && new RegExp(`^(?:${N})\\s+(?:with|to|using)\\b`, 'i').test(partes[1].trim())
    && new RegExp(`\\b${N}\\s+(?:melee |ranged )?attacks?$`, 'i').test(partes[0].trim());
  const out: HuecoMultiataque[] = [];
  for (const p of resumen ? partes.slice(1) : partes) {
    const x = leerClausula(l, p);
    if (!x) return null;
    out.push(...x);
  }
  return out;
}

/** Las maneras de una frase: «two ram attacks or two shortbow attacks», «two Hurl Flame attacks, or it makes…». */
function leerFrase(l: Lectura, frase: string): HuecoMultiataque[][] | null {
  const f = frase.replace(/\beither (?=(?:two|three|four|one)\b)/i, '');
  const out: HuecoMultiataque[][] = [];
  for (const x of f.split(new RegExp(`\\s*(?:,|—)?\\s+or\\s+(?=(?:it\\s+)?(?:${VERBO}|two|three|four|five|six|one)\\b)|—or\\s+`, 'i'))) {
    const m = leerManera(l, x);
    if (!m) return null;
    out.push(m);
  }
  return out;
}

/** Lo que puede cambiar: «replace one attack with a use of Roar», «its claws in place of one other attack», «its Swallow instead of its bite». */
function leerCambio(l: Lectura, f: string): { quita: number | 'cualquiera'; de: string[] | null; pon: string[] } | null {
  const a = f.match(/replace (one|any|two|the)(?: of (?:the|those|these))?\s*(.*?)\s*attacks? with (.+?)\.?$/i);
  if (a) {
    const pon = idsDe(l.acciones, a[3].replace(/^one use of /i, ''));
    return pon && { quita: /any/i.test(a[1]) ? 'cualquiera' : /two/i.test(a[1]) ? 2 : 1, de: a[2].trim() ? idsDe(l.acciones, a[2]) : null, pon };
  }
  const b = f.match(/(?:^|\b)(.*?)attacks? can be replaced by (.+?)\.?$/i);
  if (b) { const pon = idsDe(l.acciones, b[2]); return pon && { quita: 1, de: idsDe(l.acciones, b[1]), pon }; }
  const c = f.match(/\b(?:use|make) (?:the |its |one |a )*(.+?)(?: attack)? (?:in place|instead) of (.+?)\.?$/i);
  if (c) {
    const breath = /^breath$/i.test(c[1].trim()) ? 'fire breath' : c[1];
    const pon = idsDe(l.acciones, breath);
    if (!pon) return null;
    const de = c[2].match(/^(any|one|two|its two|its)\s*(?:of (?:the|those) (?:attacks?)?)?\s*(.*?)\s*(?:attacks?)?$/i);
    const que = (de?.[2] ?? c[2]).replace(/^(?:other|melee|of the)\s*/i, '');
    return { quita: /any/i.test(de?.[1] ?? '') ? 'cualquiera' : /two/i.test(de?.[1] ?? '') ? 2 : 1, de: que ? idsDe(l.acciones, que) : null, pon };
  }
  return null;
}

/** «Replace one attack» cambia un ataque, no lo que usa además (el Engulf del Blob of Annihilation). */
function aplicarCambio(l: Lectura, variantes: HuecoMultiataque[][], c: { quita: number | 'cualquiera'; de: string[] | null; pon: string[] }): HuecoMultiataque[][] {
  const vale = (h: HuecoMultiataque) => !h.opcional && h.ids.some((id) => (c.de ? c.de.includes(id) : l.ataques.some((x) => x.id === id)));
  if (c.quita === 'cualquiera') return variantes.map((v) => v.map((h) => (vale(h) ? { ...h, ids: [...new Set([...h.ids, ...c.pon])] } : h)));
  const out = [...variantes];
  for (const v of variantes) {
    // Uno de cada clase de hueco: quitar una garra u otra da lo mismo
    const vistos = new Set<string>();
    v.forEach((h, k) => {
      const clave = h.ids.join();
      if (!vale(h) || vistos.has(clave)) return;
      vistos.add(clave);
      const fuera = new Set([k]);
      for (let j = 0; j < v.length && fuera.size < (c.quita as number); j++) if (j !== k && vale(v[j])) fuera.add(j);
      if (fuera.size < (c.quita as number)) return;
      out.push([...v.filter((_, j) => !fuera.has(j)), { ids: c.pon }]);
    });
  }
  return out;
}

const NUM_ES: Record<string, string> = { un: 'one', una: 'one', uno: 'one', dos: 'two', tres: 'three', cuatro: 'four', cinco: 'five', seis: 'six' };
const N_EN = 'one|two|three|four|five|six';
/** Lo que se escribe en español («hace tres ataques: uno con el mordisco y dos con las garras»), en las palabras del manual. */
function comoElManual(t: string): string {
  if (!/\b(?:hace|realiza|efectúa|ataca|usa|utiliza|puede)\b/i.test(t) || /\b(?:makes|uses|attacks)\b/i.test(t)) return t;
  return t
    .replace(/\b(un|una|uno|dos|tres|cuatro|cinco|seis)\b(?! vez)/gi, (x) => NUM_ES[x.toLowerCase()])
    .replace(/\b(?:puede )?(?:sustituir|reemplazar|cambiar) (one|two) (?:de (?:sus|los|esos) )?ataques? (?:por|con) (?:el |la |su |sus |un uso de |one uso de )?/gi, 'can replace $1 attack with ')
    .replace(/\bpuede (?:usar|utilizar)\b/gi, 'can use').replace(/\b(?:usa|utiliza)\b/gi, 'uses').replace(/\b(?:hace|realiza|efectúa)\b/gi, 'makes')
    .replace(/\bataca (one|two|three|four) veces\b/gi, (_m, n: string) => `attacks ${n === 'two' ? 'twice' : `${n} times`}`)
    .replace(new RegExp(`\\b(${N_EN}) ataques? cuerpo a cuerpo\\b`, 'gi'), '$1 melee attacks').replace(new RegExp(`\\b(${N_EN}) ataques? a distancia\\b`, 'gi'), '$1 ranged attacks')
    .replace(new RegExp(`\\b(${N_EN}) (?:ataques? )?de (?:la |el |las |los |su |sus )?(.+?)(?= (?:y|o|and|or) |[,.;:]|$)`, 'gi'), '$1 $2 attacks')
    .replace(/\bataques?\b/gi, 'attacks').replace(/\bcon (?:el|la|los|las|su|sus)\b/gi, 'with its').replace(/\bcon\b/gi, 'with')
    .replace(/ y (?=(?:one|two|three|four|five|six|uses|can|makes)\b)/gi, ' and ').replace(/ [ou] (?=(?:one|two|three|four|five|six|uses|makes)\b)/gi, ' or ').replace(/ [ou] /gi, ' or ')
    .replace(/\bsu (?=\p{L})/giu, 'its ')
    .replace(/(?<=\.\s+)\p{Ll}/gu, (x) => x.toUpperCase());
}

function leerReceta(c: Ficha): RecetaMultiataque | null {
  const h = c.habilidades.find(esMultiataque);
  if (!h?.descripcion) return null;
  const acciones = c.habilidades.filter((x) => x.id !== h.id && x.tipo !== 'rasgo' && x.nombre && gastoDe(x) === 'accion');
  const ataques = acciones.filter(esAtaque);
  const extras = /\band it uses\b/i.test(h.descripcion) ? 1 : 0;
  const l: Lectura = { acciones, ataques, n: Math.max(1, (c.ataquesPorAccion ?? 1) - extras) };
  let v: HuecoMultiataque[][] = [];
  const suma = (x: HuecoMultiataque[][]) => { v = v.length ? v.flatMap((a) => x.map((b) => [...a, ...b])) : x; };
  const texto = comoElManual(h.descripcion).replace(/[’]/g, "'").replace(/\s+/g, ' ').trim()
    // «three tentacle attacks, each of which it can replace with one use of Fling»
    .replace(/, each of which it can replace with /i, '. It can replace any attack with ').replace(/,? if it can, uses /i, ' can use ');
  for (const frase of texto.split(/(?<=\.)\s+(?=[A-Z])/)) {
    const f = frase.replace(/\.$/, '');
    if (/\breplace|in place of|instead of/i.test(f)) {
      const x = leerCambio(l, f);
      if (x && v.length) v = aplicarCambio(l, v, x);
      continue;
    }
    if (!new RegExp(`\\b${VERBO}\\b|\\battacks (?:twice|\\w+ times)\\b`, 'i').test(f) || /\bhas disadvantage\b|\bcan't make\b/i.test(f)) continue;
    const alterna = /^(?:Alternatively,|Or )/i.test(f), forma = /^In \w+ form,/i.test(f), si = /^If\b/i.test(f);
    const x = leerFrase(l, f.replace(/^(?:Alternatively,|Or |In \w+ form,|If [^,]*,)\s*/i, ''));
    if (!x) { if (v.length) continue; return null; }
    if ((alterna || forma) && v.length) v = [...v, ...x];
    else if (si && v.length) suma(x.map((y) => y.map((q) => ({ ...q, opcional: true as const }))));
    else suma(x);
  }
  const total = Math.max(0, ...v.map((x) => x.filter((q) => !q.opcional).length));
  return v.length && Math.max(...v.map((x) => x.length)) > 1 && total > 0 ? { id: h.id, variantes: v, total } : null;
}

const leidas = new WeakMap<object, RecetaMultiataque | null>();
/** Su Ataque múltiple, leído de su texto. null si no tiene o no se entiende. */
export function recetaMultiataque(c: Ficha | null | undefined): RecetaMultiataque | null {
  if (!c) return null;
  if (!leidas.has(c)) leidas.set(c, leerReceta(c));
  return leidas.get(c) ?? null;
}

/** Cuántas veces puede hacer esa acción en un solo Ataque múltiple (las dos garras del dragón); una si no tiene. */
export function vecesEnMultiataque(c: Ficha | null | undefined, id: string): number {
  const r = recetaMultiataque(c);
  if (!r) return Math.max(1, Math.floor(c?.ataquesPorAccion ?? 1));
  return Math.max(1, ...r.variantes.map((v) => v.filter((h) => !h.opcional && h.ids.includes(id)).length));
}

/** Cuántas cosas hace con esa acción: lo que dice su texto o, si no se entiende, lo apuntado en su ficha. */
export const ataquesDeFicha = (c: Ficha | null | undefined): number =>
  Math.max(1, recetaMultiataque(c)?.total ?? Math.floor(c?.ataquesPorAccion ?? 1));

const vale = (h: HuecoMultiataque, id: string) => (id === ATAQUE_COMUN ? !h.opcional : h.ids.includes(id) || (id.startsWith('@') && h.ids.includes('@')));

/** Los huecos que sobran al colocar lo hecho en esa manera, o null si no cabe. Prueba los obligatorios antes. */
function sobran(v: HuecoMultiataque[], hechos: readonly string[]): HuecoMultiataque[] | null {
  if (!hechos.length) return v;
  const [id, ...resto] = hechos;
  const orden = v.map((h, k) => ({ h, k })).filter((x) => vale(x.h, id)).sort((a, b) => Number(!!a.h.opcional) - Number(!!b.h.opcional) || a.h.ids.length - b.h.ids.length);
  for (const { k } of orden) {
    const r = sobran(v.filter((_, j) => j !== k), resto);
    if (r) return r;
  }
  return null;
}

/** ¿Entra esa acción en su Ataque múltiple, con lo que ya ha hecho en él? */
export const cabeEnMultiataque = (r: RecetaMultiataque, hechos: readonly string[], id: string): boolean =>
  r.variantes.some((v) => sobran(v, [...hechos, id]) !== null);

/** Lo que le queda, por la primera manera en la que cabe lo hecho; `puede`, todo lo que valdría ahora en cualquiera; `valido`, si lo hecho cabe. */
export function quedaPorHacer(r: RecetaMultiataque, hechos: readonly string[]): { huecos: HuecoMultiataque[]; puede: string[]; faltan: number; valido: boolean } {
  const libres = r.variantes.map((v) => sobran(v, hechos)).filter((x): x is HuecoMultiataque[] => !!x);
  const h = libres[0] ?? [];
  return { huecos: h, puede: [...new Set(libres.flatMap((x) => x.flatMap((q) => q.ids)))], faltan: h.filter((x) => !x.opcional).length, valido: libres.length > 0 };
}

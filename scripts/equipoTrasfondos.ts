// Completa src/data/compendio/equipoInicial.json con el equipo de los trasfondos que no son de los dos Manuales del Jugador.
// Lo lee del texto «Equipment: …» de trasfondos.json, así que no necesita fuentes/5etools. No toca las entradas que ya están:
// las de clases y Manuales las genera scripts/5etools/equipoInicial.cjs, que reescribe el archivo entero; después, este.
// Uso: npx tsx scripts/equipoTrasfondos.ts [--ver]

import { readFileSync, writeFileSync } from 'node:fs';
import type { DatosEquipo, ItemEq } from '../src/domain/equipoInicial';

const COMP = 'src/data/compendio';
const leer = <T>(f: string) => JSON.parse(readFileSync(`${COMP}/${f}.json`, 'utf8')) as T;
const objetos = leer<{ id: string; nombre: string; version: string }[]>('objetos');
const trasfondos = leer<{ id: string; nombre: string; version: '2014' | '2024'; descripcion: string }[]>('trasfondos');
const datos = leer<Record<string, DatosEquipo>>('equipoInicial');

const porNombre = new Map(objetos.map((o) => [`${o.version}|${o.nombre.toLowerCase()}`, o]));

/** Cómo llama el texto de un trasfondo a cosas que en el compendio tienen otro nombre. */
const ALIAS: [RegExp, string][] = [
  [/^(1 ounce of ink|bottle of (?:\w+ )?ink|ink)$/, 'ink (1-ounce bottle)'],
  [/^(ink )?pen$/, 'ink pen'],
  [/^(dark|dark-colored) common clothes|^commoner's clothes$|^common clothes in your/, 'common clothes'],
  [/^traveler's clothes/, "traveler's clothes"],
  [/^costume( clothes)?$/, 'costume clothes'],
  [/^(leather-bound )?diary$|^(blank |borrowed )?book\b|^tome of|^prayer book$/, 'book'],
  [/^bullseye lantern$/, 'lantern, bullseye'],
  [/^hooded lantern\b/, 'lantern, hooded'],
  [/^miner's pick$/, "pick, miner's"],
  [/^two-person tent$/, 'tent, two-person'],
  [/^wooden case containing a map/, 'map or scroll case'],
  [/^scroll case\b/, 'map or scroll case'],
  [/^winter blanket$/, 'blanket'],
  [/^flask of oil\b/, 'oil (flask)'],
  [/^vial of acid\b/, 'acid (vial)'],
  [/^monster hunter's pack\b/, "monster hunter's pack"],
  [/^(silk) rope$/, 'silk rope (50 feet)'],
  [/^50 feet of hempen rope$/, 'hempen rope (50 feet)'],
  [/^10-foot length of chain\b/, 'chain (10 feet)'],
  [/^belaying pin/, 'club'],
  [/^rusty manacles$/, 'manacles'],
  [/^well-loved carpenter's tools$/, "carpenter's tools"],
  [/^dagger that belonged/, 'dagger'],
  [/^house signet ring$/, 'signet ring'],
  [/^robes$/, 'robe'],
  [/^trinkets?\b/, 'trinket'],
];
const CATEGORIA: [RegExp, string][] = [
  [/^artisan's tools/, 'toolArtisan'], [/^musical instrument/, 'instrumentMusical'], [/^gaming set/, 'setGaming'],
];
const NUMERO: Record<string, number> = { a: 1, an: 1, one: 1, the: 1, two: 2, three: 3, five: 5, ten: 10 };
const PC = { sp: 10, gp: 100, pp: 1000 } as const;
/** «20 Arrows» es un paquete de 20, y «Oil (5 flasks)», cinco frascos. */
const PAQUETES: Record<string, string> = { arrows: 'arrows (20)', bolts: 'bolts (20)' };

const sinFicha = new Set<string>();
const buscar = (version: string, nombre: string) => {
  const n = nombre.toLowerCase();
  const formas = [n, n.replace(/s$/, ''), n.replace(/es$/, ''), n.replace(/^(\w+) (lantern)$/, '$2, $1'), n.replace(/^(\w+), (\w+)$/, '$2 $1'), n.replace(/ \(.*\)$/, '')];
  for (const f of formas) { const o = porNombre.get(`${version}|${f}`); if (o) return o; }
  return undefined;
};

/** Parte por comas (y por la «and» final), sin tocar las que van entre paréntesis. */
function partes(texto: string): string[] {
  const r: string[] = []; let nivel = 0, ini = 0;
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] === '(') nivel++; else if (texto[i] === ')') nivel--;
    else if (texto[i] === ',' && !nivel) { r.push(texto.slice(ini, i)); ini = i + 1; }
  }
  r.push(texto.slice(ini));
  return r.map((x) => x.trim().replace(/^and\b ?/, '')).filter(Boolean);
}

/** «A set of common clothes» → la ropa; «three trinkets (…)» → tres. */
function item(crudo: string, version: string): ItemEq {
  let t = crudo.trim(), n = 1;
  const num = /^(\d+|a|an|one|the|two|three|five|ten|any one) (?!ounce|feet)/i.exec(t);
  if (num) { t = t.slice(num[0].length); n = NUMERO[num[1].toLowerCase()] ?? (Number(num[1]) || 1); }
  const limpio = t.replace(/^set of /i, '');
  const cuantos = /\((\d+) (?:flasks?|sheets?|days' worth)\)/.exec(limpio) ?? /\((\d+) ?flasks?\)/.exec(limpio);
  const pelado = limpio.replace(/ ?\(.*?\)/g, '').trim().toLowerCase();
  if (cuantos) n = Number(cuantos[1]);
  const cat = CATEGORIA.find(([re]) => re.test(pelado));
  if (cat) return { tipo: 'cat', categoria: cat[1], n };
  if (PAQUETES[pelado]) { const o = buscar(version, PAQUETES[pelado]); if (o) return { tipo: 'obj', id: o.id, nombre: o.nombre, n: n / 20 }; }
  const alias = version === '2014' ? ALIAS.find(([re]) => re.test(pelado))?.[1] : undefined;
  const o = (alias && buscar(version, alias)) || buscar(version, pelado);
  if (o) return { tipo: 'obj', id: o.id, nombre: o.nombre, n };
  sinFicha.add(`${version} ${limpio}`);
  return { tipo: 'txt', texto: limpio, n };
}

/** La bolsa y el dinero que lleva: «a belt pouch containing 15 gp», «10 gp», «22 GP». */
function dinero(t: string, version: string): ItemEq[] | null {
  const m = /^(?:a )?(?:(?:belt |leather )?(pouch|purse) (?:containing|with) .*?)?\(?(\d+) (sp|gp|pp)\b/i.exec(t);
  if (!m || (!m[1] && !/^\d/.test(t))) return null;
  const oro: ItemEq = { tipo: 'oro', pc: Number(m[2]) * PC[m[3].toLowerCase() as keyof typeof PC] };
  const gema = /and (a gem worth \d+ gp)/.exec(t);
  const bolsa: ItemEq[] = !m[1] ? [] : m[1].toLowerCase() === 'pouch' ? [item('pouch', version)] : [{ tipo: 'txt', texto: 'purse', n: 1 }];
  return [...bolsa, oro, ...(gema ? [{ tipo: 'txt', texto: gema[1].slice(2), n: 1 } as ItemEq] : [])];
}

/** Las que no siguen la forma de las demás. */
const SUELTAS: [RegExp, (v: string) => Partial<DatosEquipo>][] = [
  [/^An inexpensive but unusual weapon/, (v) => ({ grupos: [{ opciones: [{ clave: 'A', items: [item('trident', v)] }, { clave: 'B', items: [item('net', v)] }] }] })],
  [/^the tool you choose for this background's/, () => ({ grupos: [{ opciones: [{ clave: 'A', items: [{ tipo: 'cat', categoria: 'setGaming', n: 1 }] }, { clave: 'B', items: [{ tipo: 'cat', categoria: 'instrumentMusical', n: 1 }] }] }] })],
];

function de2014(texto: string): DatosEquipo {
  const r: DatosEquipo = { fijo: [], grupos: [] };
  const lista = texto.replace(/\.$/, '').replace(/ and (a (?:belt )?pouch|leather)/, ', $1').replace(/weapon, such/, 'weapon such').replace('sweet, red', 'sweet red').replace(/signet, banner, or seal/, 'signet (banner or seal)');
  for (const t of partes(lista)) {
    const suelta = SUELTAS.find(([re]) => re.test(t));
    const oro = dinero(t, '2014');
    if (suelta) { const s = suelta[1]('2014'); r.fijo.push(...(s.fijo ?? [])); r.grupos.push(...(s.grupos ?? [])); }
    else if (oro) r.fijo.push(...oro);
    else {
      const fuera = t.replace(/\(.*?\)/g, (x) => x.replace(/ or /g, ' \u0000 '));
      const alternativas = fuera.split(/ or /).map((x) => x.replace(/\u0000/g, 'or'));
      const items = alternativas.length > 1 && !/ such as | containing /.test(t) ? alternativas.map((x) => item(x, '2014')) : [];
      // Solo se pregunta si alguna de las dos es una cosa con ficha; si no, se apunta la frase entera
      if (items.some((x) => x.tipo !== 'txt')) r.grupos.push({ opciones: items.map((x, i) => ({ clave: 'ABCD'[i], items: [x] })) });
      else r.fijo.push(item(t, '2014'));
    }
  }
  return r;
}

function de2024(texto: string): DatosEquipo | null {
  const m = /^Choose A or B: \(A\) (.*); or \(B\) (\d+) GP/.exec(texto);
  if (!m) return null;
  const items = partes(m[1].replace(/([a-z]) (\d+ GP)$/, '$1, $2')).flatMap((t) => dinero(t, '2024') ?? [item(t, '2024')]);
  return { fijo: [], grupos: [{ opciones: [{ clave: 'A', items }, { clave: 'B', items: [{ tipo: 'oro', pc: Number(m[2]) * 100 }] }] }] };
}

const textoDe = (t: { descripcion: string }) => /quipment: ?([^\n]*)/.exec(t.descripcion)?.[1].trim();
const delManual = new Map(trasfondos.filter((t) => datos[t.id]).map((t) => [`${t.version}|${textoDe(t)}`, datos[t.id]]));
let nuevos = 0;
for (const t of trasfondos) {
  const texto = textoDe(t);
  // «The equipment package from any background»: no hay uno que dar
  if (datos[t.id] || !texto || /^The equipment package from any/.test(texto)) continue;
  // Muchos copian el equipo de uno del Manual, palabra por palabra
  const e = delManual.get(`${t.version}|${texto}`) ?? (t.version === '2024' ? de2024(texto) : de2014(texto));
  if (!e) { console.warn('No se entiende:', t.nombre, texto); continue; }
  datos[t.id] = e; nuevos++;
  if (process.argv.includes('--ver') && !delManual.has(`${t.version}|${texto}`)) {
    const ver = (x: ItemEq) => (x.tipo === 'obj' ? `[${x.nombre}]${x.n > 1 ? `×${x.n}` : ''}` : x.tipo === 'cat' ? `<${x.categoria}>` : x.tipo === 'oro' ? `${x.pc / 100}po` : `"${x.texto}"${x.n > 1 ? `×${x.n}` : ''}`);
    console.log(`${t.version} ${t.nombre}: ${e.fijo.map(ver).join(' ')} ${e.grupos.map((g) => `{${g.opciones.map((o) => o.items.map(ver).join(' ')).join(' | ')}}`).join(' ')}`);
  }
}
if (!process.argv.includes('--ver')) writeFileSync(`${COMP}/equipoInicial.json`, JSON.stringify(datos));
console.log(`${nuevos} trasfondos más con equipo inicial`);
console.log(`Sin ficha (quedan como texto): ${[...sinFicha].sort().join(' · ')}`);

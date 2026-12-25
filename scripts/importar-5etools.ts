// Importador del compendio desde 5etools (solo libros oficiales, 2014 y 2024; textos en inglés).
//
// Los datos no van en el repositorio (texto que no es SRD): se clonan aparte, solo data/ y js/, en fuentes/5etools:
//
//   git clone --depth 1 --filter=blob:none --sparse https://github.com/5etools-mirror-3/5etools-src.git fuentes/5etools
//   git -C fuentes/5etools sparse-checkout set data js
//
// Para actualizarlos: git -C fuentes/5etools pull --depth 1
//
//   npx tsx scripts/importar-5etools.ts                       recuentos por edición, lo descartado y si queda algo sin traducir
//   npx tsx scripts/importar-5etools.ts --escribir conjuros   además genera src/data/compendio/hechizos.json

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EntradaConjuro, EntradaObjeto } from '../src/domain/compendio';
import { cargar5etools, RAIZ_5ETOOLS, type Con } from './5etools/cargar';
import { conjuroDe5e, firma, NOMBRE_BG3 } from './5etools/conjuros';
import { LANZAMIENTOS_2024 } from './5etools/curado2024';
import { conEleccion } from './5etools/eleccionesConjuro';
import { conEfectos } from './5etools/efectosConjuro';
import { TANDAS } from './5etools/tandas';
import { doteDe5e } from './5etools/dotes';
import { DOTES_CURADAS } from './5etools/curadoDotes';
import { claseDe5e, indexarRasgos } from './5etools/clases';
import { razaDe5e, razasElegibles, type CuradaRaza } from './5etools/razas';
import { conColorDraconido, sinResistenciaHeredada, curadaDraconido2024, curadaDraconidoFtd, curadaRaza, draconidos2014 } from './5etools/curadoRazas';
import { edicionFuente, fuenteAdmitida } from './5etools/fuentes';
import { aTexto } from './5etools/texto';
import { objetoDe5e } from './5etools/objetos';
import { basesDe, magicoDe5e, type CtxMagico, resolverTexto } from './5etools/magicos';
import { conMaestrias } from './5etools/maestrias';
import { condicionDe5e, trasfondoDe5e } from './5etools/trasfondos';
import { esOpcionDeClase, opcionDe5e } from './5etools/opciones';
import { OPCIONES_CURADAS } from './5etools/curadoOpciones';
import { LANZAMIENTOS } from './bg3/lanzamientos';

const d = cargar5etools();
const SALIDA = join(import.meta.dirname, '..', 'src', 'data', 'compendio');
const escribir = (() => {
  const i = process.argv.indexOf('--escribir');
  return new Set(i > 0 ? (process.argv[i + 1] ?? '').split(',') : []);
})();

const porEdicion = (l: Con[]) => {
  const c = { '2014': 0, '2024': 0 };
  for (const x of l) c[x.edicion]++;
  return `${String(l.length).padStart(5)}   2014: ${String(c['2014']).padStart(4)}   2024: ${String(c['2024']).padStart(4)}`;
};

const categorias: [string, Con[]][] = [
  ['Conjuros', d.conjuros], ['Clases', d.clases], ['Subclases', d.subclases], ['Rasgos de clase', d.rasgosClase],
  ['Rasgos de subclase', d.rasgosSubclase], ['Razas', d.razas], ['Subrazas', d.subrazas], ['Dotes', d.dotes],
  ['Trasfondos', d.trasfondos], ['Opciones de clase', d.opcionales], ['Objetos', d.objetos], ['Objetos mágicos', d.magicos], ['Variantes mágicas', d.variantesMagicas],
];

console.log('\nEntradas admitidas');
for (const [n, l] of categorias) console.log(`  ${n.padEnd(20)}${porEdicion(l)}`);

const fuentes = new Map<string, number>();
for (const [, l] of categorias) for (const x of l) fuentes.set(x.source, (fuentes.get(x.source) ?? 0) + 1);
console.log('\nLibros incluidos');
for (const [s, n] of [...fuentes].sort((a, b) => (d.meta.fecha[a[0]] ?? '').localeCompare(d.meta.fecha[b[0]] ?? ''))) {
  console.log(`  ${s.padEnd(10)}${(d.meta.fecha[s] ?? '').padEnd(12)}${String(n).padStart(5)}  ${d.meta.nombre[s] ?? ''}`);
}

console.log('\nDescartado');
const motivos = new Map<string, Map<string, number>>();
for (const x of d.descartes) {
  const m = motivos.get(x.motivo) ?? new Map<string, number>();
  m.set(x.categoria, (m.get(x.categoria) ?? 0) + 1);
  motivos.set(x.motivo, m);
}
for (const [m, cats] of motivos) console.log(`  ${m.padEnd(24)}${[...cats].map(([c, n]) => `${c}: ${n}`).join(', ')}`);
const lista = (motivo: string, categoria: string) => d.descartes.filter((x) => x.motivo === motivo && x.categoria === categoria).map((x) => `${x.nombre} (${x.fuente})`);
console.log(`\n  Clases fuera: ${d.descartes.filter((x) => x.categoria === 'clase').map((x) => `${x.nombre} (${x.fuente}, ${x.motivo})`).join(', ')}`);
console.log(`  Conjuros reimpresos dentro de su edición: ${lista('reimpreso', 'conjuro').join(', ')}`);

// Lo que el traductor de etiquetas no ha sabido limpiar.
const restos = new Map<string, number>();
let textos = 0;
for (const [, l] of categorias) {
  for (const x of l) {
    for (const campo of ['entries', 'entriesHigherLevel']) {
      if (!x[campo]) continue;
      textos++;
      const t = aTexto(x[campo] as never);
      for (const m of t.matchAll(/\{@\w+|\[object Object\]|undefined/g)) restos.set(m[0], (restos.get(m[0]) ?? 0) + 1);
    }
  }
}
console.log(`\nTextos convertidos: ${textos}. Sin traducir: ${restos.size ? [...restos].map(([r, n]) => `${r} ×${n}`).join(', ') : 'nada'}`);

// ── Conjuros ──────────────────────────────────────────────────────

if (escribir.has('conjuros')) {
  const ruta = join(SALIDA, 'hechizos.json');
  type Previo = { id: string; nombre: string; iconoUrl?: string; iconoArchivo?: string };
  // bg3.wiki escribe «Pass Without Trace»; el manual, «Pass without Trace».
  const n = (s: string) => (NOMBRE_BG3[s] ?? s).toLowerCase();
  // Ids e iconos de los conjuros que venían de bg3.wiki: las fichas ya creadas los siguen reconociendo.
  const bg3 = JSON.parse(readFileSync(join(import.meta.dirname, 'bg3', 'conjuros-bg3.json'), 'utf8')) as Previo[];
  const previos = new Map(bg3.map((x) => [n(x.nombre), x]));
  const propios = JSON.parse(readFileSync(join(import.meta.dirname, 'iconos', 'propios.json'), 'utf8')) as Record<string, { iconoUrl: string; iconoArchivo: string }>;
  const curadas = new Map(Object.entries(LANZAMIENTOS).map(([k, f]) => [n(k), f]));
  const de2014 = new Map(d.conjuros.filter((x) => x.edicion === '2014').map((x) => [x.name.toLowerCase(), x]));
  const edicionDe = (src: string) => (fuenteAdmitida(d.meta, src) ? edicionFuente(d.meta, src) : null);
  const revisar: string[] = [];

  const conjuros: EntradaConjuro[] = d.conjuros.map((x) => {
    const clave = x.name.toLowerCase();
    let curada = curadas.get(clave);
    if (curada && x.edicion === '2024') {
      const viejo = de2014.get(clave);
      if (!viejo || firma(viejo) !== firma(x)) {
        // La de 2024 cambia: manda su propia ficha (o la automática si es `null`); si no la tiene, hay que escribirla.
        if (x.name in LANZAMIENTOS_2024) curada = LANZAMIENTOS_2024[x.name] ?? undefined;
        else { revisar.push(x.name); curada = undefined; }
      }
    }
    // Las tandas mandan sobre todo: primero la de su edición, luego la común
    curada = TANDAS[`${x.name}@${x.edicion}`] ?? TANDAS[x.name] ?? curada;
    // La versión de 2024 de un conjuro de 2014 lleva su mismo icono, pero su propio id
    // Los iconos propios (scripts/iconos/, hechos por hojas) valen para las dos ediciones y mandan sobre los de BG3
    const bg = previos.get(clave);
    const propio = propios[x.name];
    const icono = propio ?? (bg ? { iconoUrl: bg.iconoUrl, iconoArchivo: bg.iconoArchivo } : undefined);
    const previo = bg && x.edicion === '2014' ? { ...bg, ...icono } : icono;
    // Lo que se elige al lanzarlo (tipo de daño, característica, forma): encima de todo
    return conEfectos(conEleccion(conjuroDe5e(x, { listas: d.listasConjuros, edicionDe, nombreFuente: (s) => d.meta.nombre[s] ?? s, curada, previo })));
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));

  const sinPareja = [...previos.keys()].filter((n) => !de2014.has(n));
  writeFileSync(ruta, `${JSON.stringify(conjuros, null, 1)}\n`);
  const cuenta = (a: string) => conjuros.filter((x) => x.automatizacion === a).length;
  console.log(`\nConjuros escritos: ${conjuros.length} (completa ${cuenta('completa')}, parcial ${cuenta('parcial')}, texto ${cuenta('texto')})`);
  console.log(`  De bg3.wiki sin pareja en el manual (se quitan): ${sinPareja.join(', ')}`);
  console.log(`  Curados de 2014 cuya versión de 2024 cambia (van con la automática): ${revisar.join(', ')}`);
}

// ── Dotes ─────────────────────────────────────────────────────────

if (escribir.has('dotes')) {
  // Ids de las dotes que venían de bg3.wiki: las fichas ya creadas las siguen reconociendo
  const BG3: Record<string, string> = {
    'Heavily Armoured': 'Heavily Armored', 'Heavy Armour Master': 'Heavy Armor Master', 'Lightly Armoured': 'Lightly Armored',
    'Medium Armour Master': 'Medium Armor Master', 'Moderately Armoured': 'Moderately Armored', 'Defensive Duellist': 'Defensive Duelist',
    'Magic Initiate: Wizard': 'Magic Initiate',
  };
  const bg3 = JSON.parse(readFileSync(join(import.meta.dirname, 'bg3', 'dotes-bg3.json'), 'utf8')) as { id: string; nombre: string }[];
  const previos = new Map(bg3.map((x) => [(BG3[x.nombre] ?? x.nombre).toLowerCase(), x.id]));
  const dotes = d.dotes.map((x) => {
    const curada = DOTES_CURADAS[`${x.name}@${x.edicion}`] ?? DOTES_CURADAS[x.name];
    const id = x.edicion === '2014' && x.source === 'PHB' ? previos.get(x.name.toLowerCase()) : undefined;
    return doteDe5e(x, { curada, previo: { id }, nombreFuente: (s) => d.meta.nombre[s] ?? s });
  });
  // En 2014 la mejora de característica no es una dote, pero la ficha la necesita para repartir los puntos al subir de nivel
  dotes.push({
    id: 'dote:ability-improvement', version: '2014', categoria: 'dote', nombre: 'Ability Score Improvement',
    descripcion: 'Increase one ability score of your choice by 2, or two ability scores of your choice by 1. You cannot increase an ability score above 20 using this feature.',
    wiki: 'https://5e.tools/classes.html', fuente: 'PHB', libro: d.meta.nombre.PHB, automatizacion: 'completa', modificadores: [],
    eleccion: { opciones: ['fue', 'des', 'con', 'int', 'sab', 'car'], puntos: 2 }, repetible: true,
  });
  dotes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'dotes.json'), `${JSON.stringify(dotes, null, 1)}\n`);
  const cuenta = (a: string) => dotes.filter((x) => x.automatizacion === a).length;
  console.log(`\nDotes escritas: ${dotes.length} (completa ${cuenta('completa')}, parcial ${cuenta('parcial')}, texto ${cuenta('texto')})`);
  const ids = new Set(dotes.map((x) => x.id));
  console.log(`  Ids de bg3.wiki que se pierden: ${bg3.filter((x) => !ids.has(x.id)).map((x) => x.nombre).join(', ')}`);
  const repes = dotes.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (repes.length) throw new Error(`Ids repetidos: ${repes.join(', ')}`);
}

// ── Razas y especies ──────────────────────────────────────────────

if (escribir.has('razas')) {
  // Ids e iconos de las razas que venían de bg3.wiki
  const BG3: Record<string, string> = {
    'High Elf': 'Elf (High)', 'Wood Elf': 'Elf (Wood)', 'Lolth-Sworn Drow': 'Elf (Drow)', 'High Half-Elf': 'Half-Elf', 'Lightfoot Halfling': 'Halfling (Lightfoot)',
    'Strongheart Halfling': 'Halfling (Stout)', 'Gold Dwarf': 'Dwarf (Hill)', 'Shield Dwarf': 'Dwarf (Mountain)', 'Forest Gnome': 'Gnome (Forest)', 'Rock Gnome': 'Gnome (Rock)',
    'Asmodeus Tiefling': 'Tiefling', 'Mephistopheles Tiefling': 'Tiefling (Mephistopheles)', 'Zariel Tiefling': 'Tiefling (Zariel)',
    ...Object.fromEntries(['Black', 'Blue', 'Brass', 'Bronze', 'Copper', 'Gold', 'Green', 'Red', 'Silver', 'White'].map((c) => [`${c} Dragonborn`, `Dragonborn (${c})`])),
  };
  type Previo = { id: string; nombre: string; iconoUrl?: string; iconoArchivo?: string };
  const bg3 = JSON.parse(readFileSync(join(import.meta.dirname, 'bg3', 'razas-bg3.json'), 'utf8')) as Previo[];
  const previos = new Map(bg3.map((x) => [BG3[x.nombre] ?? x.nombre, x]));
  const iconos = new Map(bg3.map((x) => [(BG3[x.nombre] ?? x.nombre).replace(/\s*\(.*$/, ''), x]));
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;

  const elegibles: { raza: Con; curada?: CuradaRaza }[] = razasElegibles(d.razas, d.subrazas).flatMap((x) => (x.name === 'Dragonborn' && x.source === 'PHB' ? draconidos2014(x) : [{ raza: sinResistenciaHeredada(conColorDraconido(x)) }]));
  const razas = elegibles.map(({ raza: x, curada }) => {
    const c = curada ?? curadaDraconidoFtd(x) ?? (x.name.startsWith('Dragonborn (') && x.edicion === '2024' ? curadaDraconido2024(x) : curadaRaza(x.name, x.padre as string | undefined, x.edicion));
    const exacto = x.edicion === '2014' && ['PHB', 'MPMM', 'MTF'].includes(x.source) ? previos.get(x.name) : undefined;
    // Las de 2024 y las variantes llevan el icono de su raza, sin heredar su id
    const icono = exacto ?? iconos.get(x.name.replace(/\s*\(.*$/, ''));
    const previo = exacto ?? (icono ? { iconoUrl: icono.iconoUrl, iconoArchivo: icono.iconoArchivo } : undefined);
    return razaDe5e(x, { curada: c, previo, nombreFuente });
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'razas.json'), `${JSON.stringify(razas, null, 1)}\n`);
  const cuenta = (a: string) => razas.filter((x) => x.automatizacion === a).length;
  console.log(`\nRazas escritas: ${razas.length} (2014 ${razas.filter((x) => x.version === '2014').length}, 2024 ${razas.filter((x) => x.version === '2024').length}; completa ${cuenta('completa')}, parcial ${cuenta('parcial')}, texto ${cuenta('texto')})`);
  const ids = new Set(razas.map((x) => x.id));
  console.log(`  Ids de bg3.wiki que se pierden: ${bg3.filter((x) => !ids.has(x.id)).map((x) => x.nombre).join(', ')}`);
  const repes = razas.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (repes.length) throw new Error(`Ids repetidos: ${repes.join(', ')}`);
}

// ── Clases y subclases ────────────────────────────────────────────

if (escribir.has('clases')) {
  type Previo = { id: string; ingles: string; iconoUrl?: string; iconoArchivo?: string };
  const bg3 = new Map((JSON.parse(readFileSync(join(import.meta.dirname, 'bg3', 'clases-bg3.json'), 'utf8')) as Previo[]).map((x) => [x.ingles, x]));
  const ind = indexarRasgos(d.rasgosClase, d.rasgosSubclase);
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;
  const clases = d.clases.map((x) => {
    const p = bg3.get(String(x.name));
    // La de 2014 conserva el id de la de bg3.wiki; las dos llevan su icono
    const previo = p ? (x.edicion === '2014' ? p : { iconoUrl: p.iconoUrl, iconoArchivo: p.iconoArchivo }) : undefined;
    const subclases = d.subclases.filter((s) => s.className === x.name && s.classSource === x.source);
    return claseDe5e(x, { ind, subclases, nombreFuente, previo, opciones: { opcionales: d.opcionales, dotes: d.dotes, nombreFuente } });
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.version.localeCompare(b.version));
  // Maestría con armas de 2024 (C-3): una elección con las armas de objetos.json (maestrias.ts)
  const armas = JSON.parse(readFileSync(join(SALIDA, 'objetos.json'), 'utf8')) as EntradaObjeto[];
  for (const c of clases) conMaestrias(c, armas);
  writeFileSync(join(SALIDA, 'clases.json'), `${JSON.stringify(clases)}\n`);
  // Los emblemas, aparte: los usa toda la ficha y no deben arrastrar el MB de rasgos al paquete principal
  const emblemas = [...new Map(clases.filter((c) => c.iconoUrl).map((c) => [c.nombre, { nombre: c.nombre, iconoUrl: c.iconoUrl }])).values()];
  writeFileSync(join(SALIDA, 'emblemasClases.json'), `${JSON.stringify(emblemas, null, 1)}\n`);
  const sinTexto = clases.flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)].filter((r) => !r.descripcion && !r.deSubclase).map((r) => `${c.ingles}: ${r.nombre}`));
  console.log(`\nClases escritas: ${clases.length}, con ${clases.reduce((n, c) => n + (c.subclases?.length ?? 0), 0)} subclases`);
  for (const c of clases) console.log(`  ${c.version} ${c.nombre.padEnd(10)} d${c.dadoGolpe} subclase a nivel ${c.nivelSubclase} · ${c.subclases?.length} subclases · ${c.rasgos?.length} rasgos · columnas: ${c.columnas?.join(', ')}`);
  console.log(`  Rasgos sin texto: ${sinTexto.length ? sinTexto.join(', ') : 'ninguno'}`);
  for (const c of clases) {
    const todas = [...(c.elecciones ?? []), ...(c.subclases ?? []).flatMap((s) => (s.elecciones ?? []).map((e) => ({ ...e, nombre: `${s.corto}: ${e.nombre}` })))];
    if (todas.length) console.log(`  ${c.version} ${c.nombre.padEnd(10)} ${todas.map((e) => `${e.nombre} (${e.opciones?.length ?? 0})`).join(' · ')}`);
  }
}

// ── Objetos no mágicos ────────────────────────────────────────────

if (escribir.has('objetos')) {
  // Los iconos de las armas y armaduras que venían de bg3.wiki, por su nombre en el manual
  type Previo = { nombre: string; iconoUrl?: string; iconoArchivo?: string };
  const bg3 = new Map((JSON.parse(readFileSync(join(import.meta.dirname, 'bg3', 'objetos-bg3.json'), 'utf8')) as Previo[]).map((x) => [x.nombre.toLowerCase(), x]));
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;
  const vistos = new Set<string>();
  const objetos = d.objetos.map((x) => objetoDe5e({ ...x, entries: resolverTexto(x.entries ?? [], x, { plantillas: d.plantillasObjeto }) }, {
    nombreFuente, maestrias: d.maestrias, icono: bg3.get(String(x.name).toLowerCase()),
    // «backpack|phb»; sin fuente, del PHB de 2014
    buscar: (ref) => { const [n, f = 'phb'] = ref.toLowerCase().split('|'); return d.objetosPorRef.get(`${n}|${f}`); },
  }))
    // Un mismo objeto en dos libros de la misma edición (la DMG repite parte del equipo del PHB): vale el primero
    .filter((x) => !vistos.has(x.id) && !!vistos.add(x.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'objetos.json'), `${JSON.stringify(objetos)}\n`);
  const por = (f: (x: (typeof objetos)[number]) => string) => [...objetos.reduce((m, x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1), new Map<string, number>())].map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`\nObjetos escritos: ${objetos.length} (${por((x) => x.version)}; ${por((x) => x.clase)})`);
  console.log(`  Grupos: ${por((x) => x.grupo)}`);
  console.log(`  Con icono de bg3.wiki: ${objetos.filter((x) => x.iconoUrl).length}. Sin pareja: ${[...bg3.keys()].filter((n) => !objetos.some((x) => x.nombre.toLowerCase() === n)).join(', ') || 'ninguno'}`);
}

/** El dibujo de cada objeto mágico: el suyo o, si no tiene, el del mismo objeto en otro libro (la otra edición). */
function imagenesMagicas(): CtxMagico['imagen'] {
  type Fluff = { name: string; source: string; images?: { href?: { path?: string } }[]; _copy?: { name: string; source: string } };
  const urls = JSON.parse(readFileSync(join(import.meta.dirname, 'iconos', 'magicos.json'), 'utf8')) as Record<string, string>;
  const fluff = (JSON.parse(readFileSync(join(RAIZ_5ETOOLS, 'data', 'fluff-items.json'), 'utf8')) as { itemFluff: Fluff[] }).itemFluff;
  const clave = (n: string, s: string) => `${n.toLowerCase()}|${s}`;
  const porClave = new Map(fluff.map((x) => [clave(x.name, x.source), x]));
  const de = (x: Fluff | undefined, vueltas = 0): string | undefined => {
    if (!x || vueltas > 5) return undefined;
    return urls[x.images?.[0]?.href?.path ?? ''] ?? (x._copy ? de(porClave.get(clave(x._copy.name, x._copy.source)), vueltas + 1) : undefined);
  };
  const porNombre = new Map<string, string>();
  for (const x of fluff) { const u = de(x); if (u && !porNombre.has(x.name.toLowerCase())) porNombre.set(x.name.toLowerCase(), u); }
  // Las variantes de una familia comparten dibujo: «Armor of Acid Resistance», «Crystal Ball of Telepathy», «Spell Scroll (1st Level)»
  const familia = (n: string) => [
    n.replace(/ \([^)]*\)$/, ''), n.replace(/\b(armor|ring) of \w+ resistance$/, '$1 of resistance'), n.replace(/^crystal ball of .*/, 'crystal ball'),
    n.replace(/^belt of \w+ giant strength$/, 'belt of giant strength'), n.replace(/^\+[123] armor$/, '+2 armor'), n.replace(/^(?:drow|mithral) (\+[123] (?:armor|weapon))$/, '$1').replace('+3 armor', '+2 armor'),
    n.replace(/^enspelled (armor|staff|weapon).*/, 'enspelled $1'), n.replace(/^ascendant (dragon's wrath weapon|scaled ornament)$/, '$1 (ascendant)'),
  ];
  return (n, s) => de(porClave.get(clave(n, s))) ?? porNombre.get(n.toLowerCase()) ?? familia(n.toLowerCase()).map((y) => porNombre.get(y)).find(Boolean);
}

// ── Objetos mágicos ───────────────────────────────────────────────

if (escribir.has('magicos')) {
  // Necesita objetos.json (las bases de «+1 Weapon») y hechizos.json (los conjuros que lanzan), ya generados
  const fichas = JSON.parse(readFileSync(join(SALIDA, 'objetos.json'), 'utf8')) as EntradaObjeto[];
  const hechizos = JSON.parse(readFileSync(join(SALIDA, 'hechizos.json'), 'utf8')) as EntradaConjuro[];
  const porNombre = new Map(hechizos.map((x) => [`${x.nombre.toLowerCase()}|${x.version}`, x]));
  const ctx: CtxMagico = {
    nombreFuente: (s) => d.meta.nombre[s] ?? s, maestrias: d.maestrias, plantillas: d.plantillasObjeto, bases: d.objetosBase,
    fichasBase: new Map(fichas.map((x) => [x.id, x])),
    conjuro: (n, ed) => porNombre.get(`${n}|${ed}`) ?? porNombre.get(`${n}|${ed === '2024' ? '2014' : '2024'}`),
    imagen: imagenesMagicas(),
  };
  const sinBase: string[] = [];
  const variantes = d.variantesMagicas.flatMap((x) => {
    const bases = basesDe(x, x.edicion, ctx);
    if (!bases.length) { sinBase.push(`${x.name} (${x.source})`); return []; }
    const forma = { ...(x.namePrefix ? { antes: String(x.namePrefix) } : {}), ...(x.nameSuffix ? { despues: String(x.nameSuffix) } : {}), ...(x.nameRemove ? { quita: String(x.nameRemove) } : {}) };
    return [magicoDe5e(x, ctx, { bases, forma })];
  });
  const usados = new Set(fichas.map((x) => x.id));
  const magicos = [...d.magicos.map((x) => magicoDe5e(x, ctx)), ...variantes].map((x) => {
    // Dos objetos distintos con el mismo nombre en dos libros de la misma edición: el segundo lleva su libro en el id
    let id = x.id;
    for (let i = 1; usados.has(id); i++) id = `${x.id}-${x.fuente!.toLowerCase()}${i > 1 ? i : ''}`;
    usados.add(id);
    return { ...x, id };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'magicos.json'), `${JSON.stringify(magicos)}\n`);
  const por = (f: (x: EntradaObjeto) => string) => [...magicos.reduce((m, x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1), new Map<string, number>())].map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`\nObjetos mágicos escritos: ${magicos.length} (${por((x) => x.version)}; ${por((x) => x.objeto.rareza)}; ${por((x) => x.automatizacion)})`);
  console.log(`  Grupos: ${por((x) => x.grupo)}`);
  console.log(`  Variantes sin objeto base en el compendio: ${sinBase.join(', ') || 'ninguna'}`);
}

// ── Opciones de clase ─────────────────────────────────────────────

if (escribir.has('opciones')) {
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;
  const fuera = d.opcionales.filter((x) => !esOpcionDeClase(x));
  const opciones = d.opcionales.filter(esOpcionDeClase)
    .map((x) => opcionDe5e(x, { curada: OPCIONES_CURADAS[`${x.name}@${x.edicion}`] ?? OPCIONES_CURADAS[x.name], nombreFuente }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'opciones.json'), `${JSON.stringify(opciones, null, 1)}
`);
  const cuenta = (a: string) => opciones.filter((x) => x.automatizacion === a).length;
  console.log(`
Opciones de clase escritas: ${opciones.length} (completa ${cuenta('completa')}, parcial ${cuenta('parcial')}, texto ${cuenta('texto')})`);
  console.log(`  Fuera (no son de clase): ${fuera.map((x) => `${x.name} (${x.source})`).join(', ')}`);
  const sinCurar = Object.keys(OPCIONES_CURADAS).filter((k) => !opciones.some((x) => x.nombre === k.split('@')[0]));
  if (sinCurar.length) console.log(`  Curadas que no casan con ninguna: ${sinCurar.join(', ')}`);
  const repes = opciones.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (repes.length) throw new Error(`Ids repetidos: ${repes.join(', ')}`);
}

// ── Trasfondos ────────────────────────────────────────────────────

if (escribir.has('trasfondos')) {
  // La dote de origen se enlaza con su ficha: por nombre y edición
  const dotes = JSON.parse(readFileSync(join(SALIDA, 'dotes.json'), 'utf8')) as { id: string; nombre: string; version: string }[];
  const dote = (nombre: string, edicion: string) => dotes.find((x) => x.nombre.toLowerCase() === nombre.toLowerCase() && x.version === edicion)?.id;
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;
  const trasfondos = d.trasfondos.map((x) => trasfondoDe5e(x, { nombreFuente, dote }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));
  const repes = trasfondos.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (repes.length) throw new Error(`Ids repetidos: ${repes.join(', ')}`);
  writeFileSync(join(SALIDA, 'trasfondos.json'), `${JSON.stringify(trasfondos)}\n`);
  console.log(`\nTrasfondos escritos: ${trasfondos.length} (2014 ${trasfondos.filter((x) => x.version === '2014').length}, 2024 ${trasfondos.filter((x) => x.version === '2024').length})`);
  console.log(`  Con dote sin ficha: ${trasfondos.filter((x) => x.dote && !x.dote.id).map((x) => `${x.nombre} (${x.dote!.nombre})`).join(', ') || 'ninguno'}`);
}

// ── Condiciones ───────────────────────────────────────────────────

if (escribir.has('condiciones')) {
  const nombreFuente = (s: string) => d.meta.nombre[s] ?? s;
  const condiciones = d.condiciones.map((x) => condicionDe5e(x, x._tipo as 'Condición' | 'Estado', nombreFuente))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.version.localeCompare(b.version));
  writeFileSync(join(SALIDA, 'condiciones.json'), `${JSON.stringify(condiciones, null, 1)}\n`);
  console.log(`\nCondiciones escritas: ${condiciones.length}: ${condiciones.map((x) => `${x.nombre} ${x.version}`).join(', ')}`);
}

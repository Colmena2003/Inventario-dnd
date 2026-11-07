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
import type { EntradaConjuro } from '../src/domain/compendio';
import { cargar5etools, type Con } from './5etools/cargar';
import { conjuroDe5e, firma, NOMBRE_BG3 } from './5etools/conjuros';
import { LANZAMIENTOS_2024 } from './5etools/curado2024';
import { TANDAS } from './5etools/tandas';
import { edicionFuente, fuenteAdmitida } from './5etools/fuentes';
import { aTexto } from './5etools/texto';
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
  ['Trasfondos', d.trasfondos], ['Opciones de clase', d.opcionales],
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
    const bg = previos.get(clave);
    const previo = !bg ? undefined : x.edicion === '2014' ? bg : { iconoUrl: bg.iconoUrl, iconoArchivo: bg.iconoArchivo };
    return conjuroDe5e(x, { listas: d.listasConjuros, edicionDe, nombreFuente: (s) => d.meta.nombre[s] ?? s, curada, previo });
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en') || a.version.localeCompare(b.version));

  const sinPareja = [...previos.keys()].filter((n) => !de2014.has(n));
  writeFileSync(ruta, `${JSON.stringify(conjuros, null, 1)}\n`);
  const cuenta = (a: string) => conjuros.filter((x) => x.automatizacion === a).length;
  console.log(`\nConjuros escritos: ${conjuros.length} (completa ${cuenta('completa')}, parcial ${cuenta('parcial')}, texto ${cuenta('texto')})`);
  console.log(`  De bg3.wiki sin pareja en el manual (se quitan): ${sinPareja.join(', ')}`);
  console.log(`  Curados de 2014 cuya versión de 2024 cambia (van con la automática): ${revisar.join(', ')}`);
}

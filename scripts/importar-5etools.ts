// Importador del compendio desde 5etools (solo libros oficiales, 2014 y 2024; textos en inglés).
//
// Los datos no van en el repositorio (texto que no es SRD): se clonan aparte, solo data/ y js/, en fuentes/5etools:
//
//   git clone --depth 1 --filter=blob:none --sparse https://github.com/5etools-mirror-3/5etools-src.git fuentes/5etools
//   git -C fuentes/5etools sparse-checkout set data js
//
// Para actualizarlos: git -C fuentes/5etools pull --depth 1
//
//   npx tsx scripts/importar-5etools.ts --informe    recuentos por edición, lo descartado y si queda algo sin traducir

import { cargar5etools, type Con } from './5etools/cargar';
import { aTexto } from './5etools/texto';

const d = cargar5etools();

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

// A2.12: pone en clases.json la resistencia que se elige en la ficha (RESISTENCIAS_RASGOS de mecanicasRasgos.ts) en los
// rasgos de subclase que la llevan, como lo hace el importador, sin tener a mano fuentes/5etools.
//   npx tsx scripts/5etools/resistenciasVariables.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { EntradaClase } from '../../src/domain/compendio';
import { RESISTENCIAS_RASGOS } from './mecanicasRasgos';

const ruta = new URL('../../src/data/compendio/clases.json', import.meta.url);
const texto = readFileSync(ruta, 'utf8');
const clases = JSON.parse(texto) as EntradaClase[];
let n = 0;
for (const c of clases) for (const s of c.subclases ?? []) for (const r of s.rasgos) {
  const v = RESISTENCIAS_RASGOS[`${s.id}|${r.nombre}`];
  if (v && JSON.stringify(r.resistenciaVariable) !== JSON.stringify(v)) { r.resistenciaVariable = v; n++; }
}
// El mismo formato que tiene (en una línea, sin espacios)
writeFileSync(ruta, JSON.stringify(clases) + texto.slice(texto.trimEnd().length));
console.log(`${n} rasgos con resistencia que se elige`);

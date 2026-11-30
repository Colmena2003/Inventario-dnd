// A2.12: pone en opciones.json lo curado en curadoOpciones.ts para las opciones que aún se quedaban en texto (runas,
// invocaciones, disciplinas, infusiones), como lo hace el importador, sin tener a mano fuentes/5etools. Solo toca las
// que estaban en «texto»: las demás ya llevan lo suyo del importador.
//   npx tsx scripts/5etools/opcionesCuradas.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { EntradaOpcion } from '../../src/domain/compendio';
import { OPCIONES_CURADAS } from './curadoOpciones';

const ruta = new URL('../../src/data/compendio/opciones.json', import.meta.url);
const texto = readFileSync(ruta, 'utf8');
const opciones = JSON.parse(texto) as EntradaOpcion[];
let n = 0;
const salida = opciones.map((x) => {
  const c = OPCIONES_CURADAS[`${x.nombre}@${x.version}`] ?? OPCIONES_CURADAS[x.nombre];
  if (!c || x.automatizacion !== 'texto') return x;
  n++;
  // En el orden en que las escribe el importador (opcionDe5e): automatizacion, …, modificadores, usosMax, recarga
  const r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x)) {
    r[k] = k === 'automatizacion' ? (c.parcial ? 'parcial' : 'completa') : k === 'modificadores' ? [...x.modificadores, ...(c.modificadores ?? [])] : v;
    if (k === 'modificadores' && c.usosMax) { r.usosMax = c.usosMax; if (c.recarga) r.recarga = c.recarga; }
  }
  return r;
});
const sangria = texto.startsWith('[\n {') ? 1 : texto.startsWith('[\n  {') ? 2 : 0;
writeFileSync(ruta, `${JSON.stringify(salida, null, sangria || undefined)}\n`);
console.log(`${n} opciones con lo curado`);

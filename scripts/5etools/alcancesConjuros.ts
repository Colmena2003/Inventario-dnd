// A2.7: guarda en hechizos.json el alcance y el área con número de cada conjuro (`alcancePies`), con la misma función que
// usa el importador (conjuros.ts). Sirve para el compendio ya importado sin tener a mano fuentes/5etools.
//   npx tsx scripts/5etools/alcancesConjuros.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { leerAlcance } from '../../src/domain/alcances';
import type { EntradaConjuro } from '../../src/domain/compendio';

const ruta = new URL('../../src/data/compendio/hechizos.json', import.meta.url);
const conjuros = JSON.parse(readFileSync(ruta, 'utf8')) as EntradaConjuro[];
const salida = conjuros.map((c) => {
  const { alcancePies: _antes, ...resto } = c;
  const alcancePies = leerAlcance(c.alcance, c.descripcion);
  // Justo después de `alcance`, como lo escribe el importador
  const r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(resto)) { r[k] = v; if (k === 'alcance') r.alcancePies = alcancePies; }
  if (!('alcancePies' in r)) r.alcancePies = alcancePies;
  return r;
});
writeFileSync(ruta, `${JSON.stringify(salida, null, 1)}\n`);
const conArea = salida.filter((c) => (c.alcancePies as { area?: unknown }).area).length;
console.log(`${salida.length} conjuros con alcance guardado; ${conArea} con área`);

// Sin fuentes/5etools a mano: pone en src/data/compendio/clases.json las mecánicas curadas de los rasgos de subclase
// (MECANICAS_RASGOS de mecanicasRasgos.ts), lo mismo que haría el importador. `npx tsx scripts/5etools/mecanicasCuradas.ts`

import { readFileSync, writeFileSync } from 'node:fs';
import type { EntradaClase } from '../../src/domain/compendio';
import { MECANICAS_RASGOS } from './mecanicasRasgos';

const ruta = new URL('../../src/data/compendio/clases.json', import.meta.url);
const texto = readFileSync(ruta, 'utf8');
const clases = JSON.parse(texto) as EntradaClase[];
let n = 0;
for (const c of clases) for (const s of c.subclases ?? []) for (const r of s.rasgos) {
  const m = MECANICAS_RASGOS[`${s.id}|${r.nombre}`];
  if (m && JSON.stringify(r.mecanicas) !== JSON.stringify(m)) { r.mecanicas = m; n++; }
}
writeFileSync(ruta, JSON.stringify(clases) + texto.slice(texto.trimEnd().length));
console.log(`${n} rasgos con mecánicas puestas al día`);

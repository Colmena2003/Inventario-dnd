// Vuelve a contar el Ataque múltiple de las criaturas de src/data/criaturas (scripts/5etools/multiataque.ts) sin bajar
// 5etools otra vez. El importador lo aplica también al generar los JSON. Es repetible.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { EntradaCriatura } from '../src/domain/compendioCriaturas';
import { conMultiataque } from './5etools/multiataque';

const carpeta = resolve(import.meta.dirname, '../src/data/criaturas');
for (const f of readdirSync(carpeta).filter((x) => x.endsWith('.json'))) {
  const ruta = join(carpeta, f), antes = JSON.parse(readFileSync(ruta, 'utf8')) as EntradaCriatura[];
  const ahora = antes.map(conMultiataque);
  writeFileSync(ruta, `${JSON.stringify(ahora)}\n`);
  console.log(`${f}: ${ahora.filter((x, k) => JSON.stringify(x) !== JSON.stringify(antes[k])).length} corregidas de ${ahora.length}`);
}

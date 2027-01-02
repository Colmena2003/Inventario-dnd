// Parte en dos las Antennae del Rust Monster (armadura o arma) en los JSON ya generados, sin bajar 5etools. Es repetible.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EntradaCriatura } from '../src/domain/compendioCriaturas';
import { conAntenas } from './5etools/antenas';

const ruta = resolve(import.meta.dirname, '../src/data/criaturas/manual.json');
const antes = JSON.parse(readFileSync(ruta, 'utf8')) as EntradaCriatura[];
const ahora = antes.map(conAntenas);
writeFileSync(ruta, `${JSON.stringify(ahora)}\n`);
console.log(`${ahora.filter((x, k) => x !== antes[k]).length} criaturas`);

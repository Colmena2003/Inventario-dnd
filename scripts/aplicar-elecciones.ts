// Aplica los parches de lo que se elige al lanzar (scripts/5etools/eleccionesConjuro.ts) y lo que la app ya hace sola
// (scripts/5etools/efectosConjuro.ts) a src/data/compendio/hechizos.json
// sin volver a bajar 5etools. El importador los aplica también al generar el JSON. Es repetible.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EntradaConjuro } from '../src/domain/compendio';
import { conEfectos } from './5etools/efectosConjuro';
import { conEleccion, ELECCIONES_CONJURO, parcheDe } from './5etools/eleccionesConjuro';

const ruta = resolve(import.meta.dirname, '../src/data/compendio/hechizos.json');
const hechizos = JSON.parse(readFileSync(ruta, 'utf8')) as EntradaConjuro[];
const usados = new Set(hechizos.flatMap((x) => (parcheDe(x) ? [ELECCIONES_CONJURO[`${x.nombre}@${x.version}`] ? `${x.nombre}@${x.version}` : x.nombre] : [])));
const sobran = Object.keys(ELECCIONES_CONJURO).filter((k) => !usados.has(k));
if (sobran.length) console.warn('Parches sin conjuro en el compendio:', sobran);
writeFileSync(ruta, `${JSON.stringify(hechizos.map(conEleccion).map(conEfectos), null, 1)}\n`);
console.log(`${hechizos.filter((x) => parcheDe(x)).length} conjuros con lo que se elige al lanzarlos`);

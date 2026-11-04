// Aplica la tabla de lanzamientos (scripts/bg3/lanzamientos.ts) a src/data/compendio/hechizos.json sin volver a
// bajar la wiki. El scraper la aplica también al generar el JSON, así que un lado no pisa al otro.
// Es repetible: la tabla manda sobre lo que ya haya en el JSON.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { conLanzamiento, LANZAMIENTOS } from './bg3/lanzamientos';

const ruta = resolve(import.meta.dirname, '../src/data/compendio/hechizos.json');
const hechizos = JSON.parse(readFileSync(ruta, 'utf8')) as Parameters<typeof conLanzamiento>[0][];

const nombres = new Set(hechizos.map((x) => x.nombre));
const sobran = Object.keys(LANZAMIENTOS).filter((n) => !nombres.has(n));
const faltan = hechizos.filter((x) => !LANZAMIENTOS[x.nombre]).map((x) => x.nombre);
if (sobran.length) console.warn('En la tabla pero no en el compendio:', sobran);
if (faltan.length) console.warn('En el compendio pero no en la tabla:', faltan);

const nuevos = hechizos.map(conLanzamiento);
writeFileSync(ruta, `${JSON.stringify(nuevos, null, 1)}\n`);
console.log(`${nuevos.length} conjuros: ${nuevos.filter((x) => x.automatizacion === 'completa').length} del todo automáticos, ${nuevos.filter((x) => x.automatizacion === 'parcial').length} con algo para la mesa`);

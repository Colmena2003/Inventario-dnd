// Huecos de combate (A2.12): marca en opciones.json las opciones que aplica una receta (maniobras, Disparos arcanos), con
// la misma regla que el importador (automatizacionOpcionReceta). Para el compendio ya importado sin fuentes/5etools.
//   npx tsx scripts/5etools/opcionesConReceta.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { automatizacionOpcionReceta } from '../../src/domain/maniobras';

const ruta = new URL('../../src/data/compendio/opciones.json', import.meta.url);
const texto = readFileSync(ruta, 'utf8');
const opciones = JSON.parse(texto) as { nombre: string; tipoOpcion: string; descripcion: string; automatizacion: string }[];
let n = 0;
for (const x of opciones) {
  const nueva = automatizacionOpcionReceta(x.tipoOpcion, x.nombre, x.descripcion, x.automatizacion);
  if (nueva !== x.automatizacion) { x.automatizacion = nueva; n++; }
}
// Mismo formato que el importador
const sangria = texto.startsWith('[\n {') ? 1 : texto.startsWith('[\n  {') ? 2 : 0;
writeFileSync(ruta, `${JSON.stringify(opciones, null, sangria || undefined)}\n`);
console.log(`${n} opciones marcadas como automatizadas en parte`);

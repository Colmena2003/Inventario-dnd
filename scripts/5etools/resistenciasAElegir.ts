// A2.12: pasa a menú la «Resistencia a un daño a elegir» del compendio ya importado, como lo hace ahora el importador
// (dotes.ts, `eligeResistencia`), sin tener a mano fuentes/5etools. Quita la nota y pone en su sitio la elección: cuántas
// (dos en Boon of Energy Resistance, según su texto) y, en Scion of the Outer Planes, la que da cada plano. En Draconblood
// y Ravenite solo quita la nota: su texto no da resistencia (curadoRazas.ts, `sinResistenciaHeredada`).
//   npx tsx scripts/5etools/resistenciasAElegir.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { RESISTENCIA_SEGUN_LISTA } from './dotes';

const NOTA = /^Resistencia a un daño a elegir: (.+)$/;
const SIN_RESISTENCIA = new Set(['raza:dragonborn-draconblood-egw', 'raza:dragonborn-ravenite-egw']);
type Entrada = { id: string; nombre: string; descripcion: string; modificadores?: { objetivo: string; texto?: string }[] } & Record<string, unknown>;

for (const archivo of ['dotes', 'razas']) {
  const ruta = new URL(`../../src/data/compendio/${archivo}.json`, import.meta.url);
  const lista = JSON.parse(readFileSync(ruta, 'utf8')) as Entrada[];
  let cambiadas = 0;
  const salida = lista.map((x) => {
    const nota = x.modificadores?.find((m) => m.objetivo === 'nota' && NOTA.test(m.texto ?? ''));
    if (!nota) return x;
    cambiadas++;
    const modificadores = x.modificadores!.filter((m) => m !== nota);
    if (SIN_RESISTENCIA.has(x.id)) return { ...x, modificadores };
    const de = NOTA.exec(nota.texto!)![1].split(', ');
    const cuantas = /Resistance to two\b/i.test(x.descripcion) ? 2 : 1;
    const segunLista = RESISTENCIA_SEGUN_LISTA[x.nombre];
    const eligeResistencia = { de, cuantas, ...(segunLista ? { segunLista } : {}) };
    // Justo después de `modificadores` (o de `eleccion`/`eligeHabilidades`, si los hay), como lo escribe el importador
    const r: Record<string, unknown> = {};
    const tras = 'eligeHabilidades' in x ? 'eligeHabilidades' : 'eleccion' in x ? 'eleccion' : 'modificadores';
    for (const [k, v] of Object.entries({ ...x, modificadores })) { r[k] = v; if (k === tras) r.eligeResistencia = eligeResistencia; }
    return r;
  });
  writeFileSync(ruta, `${JSON.stringify(salida, null, 1)}\n`);
  console.log(`${archivo}: ${cambiadas} con resistencia a elegir`);
}

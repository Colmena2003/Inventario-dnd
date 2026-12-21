// A2.12: pone en dotes.json, razas.json y opciones.json lo curado (curadoDotes.ts, curadoRazas.ts) para las fichas que aún se
// quedaban en texto, como lo hace el importador, sin tener a mano fuentes/5etools. Solo toca las que estaban en «texto».
//   npx tsx scripts/5etools/dotesYRazasCuradas.ts
import { readFileSync, writeFileSync } from 'node:fs';
import type { Modificador } from '../../src/domain/tipos';
import { DOTES_CURADAS } from './curadoDotes';
import { curadaRaza } from './curadoRazas';
import { OPCIONES_CURADAS } from './curadoOpciones';

type Ficha = { nombre: string; version: string; padre?: string; automatizacion: string; modificadores: Modificador[] } & Record<string, unknown>;
type Curada = { modificadores?: Modificador[]; usosMax?: number; recarga?: string; parcial?: boolean; resistenciaVariable?: unknown; eligeOpcion?: unknown };

function aplicar(archivo: string, curadaDe: (x: Ficha) => Curada | undefined) {
  const ruta = new URL(`../../src/data/compendio/${archivo}.json`, import.meta.url);
  const lista = JSON.parse(readFileSync(ruta, 'utf8')) as Ficha[];
  let n = 0;
  const salida = lista.map((x) => {
    const c = x.automatizacion === 'texto' ? curadaDe(x) : undefined;
    if (!c) return x;
    n++;
    const r: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) {
      r[k] = k === 'automatizacion' ? (c.parcial ? 'parcial' : 'completa') : k === 'modificadores' ? [...x.modificadores, ...(c.modificadores ?? [])] : v;
      if (k === 'modificadores' && c.resistenciaVariable) r.resistenciaVariable = c.resistenciaVariable;
      if (k === 'modificadores' && c.usosMax) { r.usosMax = c.usosMax; if (c.recarga) r.recarga = c.recarga; }
    }
    if (c.eligeOpcion) r.eligeOpcion = c.eligeOpcion;
    return r;
  });
  writeFileSync(ruta, `${JSON.stringify(salida, null, 1)}\n`);
  console.log(`${archivo}: ${n} con lo curado`);
}

aplicar('dotes', (x) => DOTES_CURADAS[`${x.nombre}@${x.version}`] ?? DOTES_CURADAS[x.nombre]);
aplicar('razas', (x) => curadaRaza(x.nombre, x.padre, x.version));
aplicar('opciones', (x) => OPCIONES_CURADAS[`${x.nombre}@${x.version}`] ?? OPCIONES_CURADAS[x.nombre]);

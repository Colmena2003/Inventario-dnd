// El SQL de supabase/ se escribe desde dos ordenadores a la vez (docs/hoja-de-ruta). Muchas funciones del servidor
// (aplicar_accion, nivel_fila, pasar_a_tablas…) se redefinen ENTERAS en cada archivo que las cambia, así que si dos
// archivos parten de la misma versión y se aplican los dos, el último borra lo que añadió el otro sin avisar.
// Esta prueba lo impide desde el archivo 16:
//   1. Cada archivo se llama NN-nombre.sql y ningún número se repite (si dos ramas cogen el mismo, la segunda en
//      fusionarse cambia el suyo por el siguiente libre).
//   2. Si un archivo redefine una función que ya estaba en otro anterior, lo dice con una línea
//      `-- redefine <función> desde <archivo>.sql`, y ese archivo tiene que ser el ÚLTIMO anterior que la definía.
//      Si al traer main aparece otro más nuevo, hay que rehacer la función encima de ese y cambiar la línea.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(__dirname, '../../supabase');
const DESDE = 16;

type Archivo = { nombre: string; n: number; funciones: Set<string>; redefine: Map<string, string> };

function leer(): Archivo[] {
  return readdirSync(DIR)
    .filter((f) => /^\d+-.*\.sql$/.test(f))
    .map((nombre) => {
      const texto = readFileSync(join(DIR, nombre), 'utf8');
      const funciones = new Set(
        [...texto.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?([a-z_0-9]+)"?/gi)].map((m) => m[1].toLowerCase()),
      );
      const redefine = new Map(
        [...texto.matchAll(/^--\s*redefine\s+([a-z_0-9]+)\s+desde\s+(\S+\.sql)/gim)].map((m) => [m[1].toLowerCase(), m[2]] as [string, string]),
      );
      return { nombre, n: Number(nombre.split('-')[0]), funciones, redefine };
    })
    .sort((a, b) => a.n - b.n);
}

describe('cadena del SQL de supabase/', () => {
  const archivos = leer();

  it('cada archivo tiene número y nombre (NN-nombre.sql) y ningún número se repite', () => {
    for (const a of archivos) expect(a.nombre).toMatch(/^\d{2,3}-[a-z0-9-]+\.sql$/);
    const repetidos = archivos.filter((a, i) => archivos.findIndex((b) => b.n === a.n) !== i).map((a) => a.nombre);
    expect(repetidos, 'números repetidos: renumera el tuyo con el siguiente libre').toEqual([]);
  });

  it(`desde el ${DESDE}, quien redefine una función parte de su última versión`, () => {
    const fallos: string[] = [];
    for (const a of archivos.filter((x) => x.n >= DESDE)) {
      for (const f of a.funciones) {
        const anterior = [...archivos].reverse().find((b) => b.n < a.n && b.funciones.has(f));
        if (!anterior) continue; // función nueva
        const dice = a.redefine.get(f);
        if (!dice) fallos.push(`${a.nombre}: redefine ${f} sin la línea «-- redefine ${f} desde ${anterior.nombre}»`);
        else if (dice !== anterior.nombre) fallos.push(`${a.nombre}: ${f} parte de ${dice}, pero la última es ${anterior.nombre}: rehazla encima de esa`);
      }
    }
    expect(fallos).toEqual([]);
  });
});

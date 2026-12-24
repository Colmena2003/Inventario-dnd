import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { A_MANO, NARRA, documentoCobertura, filaDote, nombresDotes } from './coberturaDotesPrueba';
import { DOTES } from './dotePrueba';

const filas = DOTES.map(filaDote);

it('ninguna dote se queda solo descrita, y las parciales no suben', () => {
  expect(filas.filter((f) => f.estado === 'Solo descrita').map((f) => `${f.ed} ${f.nombre}`)).toEqual([]);
  expect(filas.filter((f) => f.estado === 'Parcial').length).toBeLessThanOrEqual(69);
});
it('lo que se declara a mano es de dotes que existen, y ninguna está repetida', () => {
  const claves = new Set(DOTES.map((x) => `${x.version} ${x.nombre.replace(/'/g, '’')}`));
  expect([...Object.keys(A_MANO), ...Object.keys(NARRA)].filter((k) => !claves.has(k))).toEqual([]);
  expect(nombresDotes().repetidas).toEqual([]);
});
it('el documento está al día (npx tsx scripts/cobertura-dotes.ts)', () => {
  expect(readFileSync('docs/creador/COBERTURA-DOTES.md', 'utf8')).toBe(documentoCobertura());
});

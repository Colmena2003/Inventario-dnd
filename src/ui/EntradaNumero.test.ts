import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('las casillas de número usan EntradaNumero: a secas, el número cambia mientras se escribe', () => {
  const sueltas = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('EntradaNumero.tsx'))
    .filter((f) => readFileSync(`src/${f}`, 'utf8').includes('type="number"'));
  expect(sueltas).toEqual([]);
});

// Auditoría jugable (2026-12-26): en PixiJS 8, `contenedor.destroy({ children: true })` destruye los Graphics hijos con
// opciones, y entonces no liberan su contexto (la geometría y sus búferes en la GPU) salvo que se pida `context: true`.
// Cada repintado de la niebla y de la visión dejaba así decenas de contextos: la memoria de una jugadora subía de 19 a
// 82 MB en 30 cambios de mapa (e2e/auditoria/memoria.ts). Esta prueba impide volver a escribirlo.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const carpetas = ['src/tablero', 'src/ui/mesa'];
const archivos = carpetas.flatMap((c) => readdirSync(c).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts')).map((f) => join(c, f)));

describe('el lienzo no deja geometría en la GPU', () => {
  it('cada destroy con children lleva también context', () => {
    const malos = archivos.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f, i: i + 1, l }))
      .filter(({ l }) => /\.destroy\(\{[^}]*children:\s*true[^}]*\}\)/.test(l) && !/context:\s*true/.test(l)));
    expect(malos.map(({ f, i }) => `${f}:${i}`)).toEqual([]);
  });
});

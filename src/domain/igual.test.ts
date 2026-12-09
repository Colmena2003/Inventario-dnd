import { describe, expect, it } from 'vitest';
import { igualDatos } from './igual';

describe('igualDatos', () => {
  it('no se fija en el orden de los campos (el servidor los reordena)', () => {
    expect(igualDatos({ tipo: 'personaje', id: 'nerys' }, { id: 'nerys', tipo: 'personaje' })).toBe(true);
    expect(igualDatos({ a: { b: 1, c: [1, { d: 2, e: 3 }] } }, { a: { c: [1, { e: 3, d: 2 }], b: 1 } })).toBe(true);
  });
  it('distingue lo que de verdad cambia', () => {
    expect(igualDatos({ tipo: 'personaje', id: 'nerys' }, { tipo: 'personaje', id: 'brom' })).toBe(false);
    expect(igualDatos({ tipo: 'alijo' }, { tipo: 'alijo', id: 'x' })).toBe(false);
    expect(igualDatos([1, 2], [2, 1])).toBe(false);
    expect(igualDatos([1], [1, 2])).toBe(false);
    expect(igualDatos({}, [])).toBe(false);
    expect(igualDatos(null, undefined)).toBe(false);
    expect(igualDatos(0, '0')).toBe(false);
  });
  it('se comporta como JSON con lo que no tiene valor', () => {
    expect(igualDatos({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(igualDatos([undefined], [null])).toBe(true);
    expect(igualDatos(undefined, undefined)).toBe(true);
    // Los mismos resultados que comparar JSON cuando el orden es el mismo
    for (const [a, b] of [[{ x: 1 }, { x: 1 }], [{ x: null }, {}], [{ x: [] }, { x: {} }], ['a', 'a'], [1, 2]] as const) {
      expect(igualDatos(a, b)).toBe(JSON.stringify(a) === JSON.stringify(b));
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  cambiarFilas, colocarBarra, contenidoBarra, devolverEntrada, DISPOSICION_INICIAL, divisoresIniciales, esAccionDeBarra, esConjuroDeBarra,
  FILAS_MAX, leerDisposicion, moverACasilla, moverDivisor, quitarEntrada, type DisposicionBarra, type GrupoBarra,
} from './barraMano';
import type { HabilidadPj, Objeto } from './tipos';

const hab = (x: Partial<HabilidadPj> & { id: string }): HabilidadPj => ({ nombre: x.id, ...x });
const obj = (x: Record<string, unknown> & { id: string }): Objeto => ({ nombre: x.id, propietario: { tipo: 'personaje', id: 'pj' }, equipadoEn: null, ...x } as unknown as Objeto);
const nivel = (n: number) => ({ nivel: n }) as HabilidadPj['conjuro'];
const d0 = (x: Partial<DisposicionBarra> = {}): DisposicionBarra => ({ filas: 2, pos: {}, divisores: [3, 6], quitados: [], ...x });
const e = (id: string, grupo: GrupoBarra) => ({ id, grupo });

describe('qué va en la barra de mano', () => {
  it('acciones: los rasgos que se usan; no los de solo texto ni los conjuros', () => {
    expect(esAccionDeBarra(hab({ id: 'furia', usosMax: 3 }))).toBe(true);
    expect(esAccionDeBarra(hab({ id: 'segundo', coste: 'Acción adicional' }))).toBe(true);
    expect(esAccionDeBarra(hab({ id: 'vision', descripcion: 'Ves en la oscuridad' }))).toBe(false);
    expect(esAccionDeBarra(hab({ id: 'bola', tipo: 'conjuro', usosMax: 1 }))).toBe(false);
  });

  it('conjuros: trucos, preparados y los que siempre tiene; no los aprendidos sin preparar', () => {
    const truco = hab({ id: 'luz', tipo: 'conjuro', conjuro: nivel(0) });
    const prep = hab({ id: 'escudo', tipo: 'conjuro', preparado: true, conjuro: nivel(1) });
    const sinPrep = hab({ id: 'sueno', tipo: 'conjuro', conjuro: nivel(1) });
    const deRasgo = hab({ id: 'marca', tipo: 'conjuro', origen: 'Cazador', conjuro: nivel(1) });
    expect([truco, prep, sinPrep, deRasgo].map(esConjuroDeBarra)).toEqual([true, true, false, true]);
  });

  it('el contenido: conjuros de menor a mayor nivel y solo sus objetos usables sin equipar', () => {
    const c = contenidoBarra(
      [hab({ id: 'bola', tipo: 'conjuro', preparado: true, conjuro: nivel(3) }), hab({ id: 'furia', usosMax: 2 }), hab({ id: 'luz', tipo: 'conjuro', conjuro: nivel(0) })], [],
      [obj({ id: 'pocion', tipo: 'pocion' }), obj({ id: 'ajena', tipo: 'pocion', propietario: { tipo: 'alijo' } }), obj({ id: 'espada', tipo: 'arma' })], 'pj',
    );
    expect(c.acciones.map((x) => x.id)).toEqual(['furia']);
    expect(c.conjuros.map((x) => x.id)).toEqual(['luz', 'bola']);
    expect(c.objetos.map((o) => o.id)).toEqual(['pocion']);
  });
});

describe('la rejilla libre', () => {
  it('lee lo guardado, arregla lo roto y olvida lo de la versión con orden', () => {
    expect(leerDisposicion(null)).toEqual(DISPOSICION_INICIAL);
    expect(leerDisposicion('{roto')).toEqual(DISPOSICION_INICIAL);
    const d = leerDisposicion(JSON.stringify({ filas: 9, orden: { conjuros: ['h:a'] }, pos: { 'h:a': [1, 4], 'h:b': [-1, 2], 'h:c': 'x' }, divisores: [5, 3], quitados: ['o:p', 2] }));
    expect(d).toEqual({ filas: FILAS_MAX, pos: { 'h:a': [1, 4] }, divisores: DISPOSICION_INICIAL.divisores, quitados: ['o:p'] });
    expect(divisoresIniciales(22)).toEqual([7, 17]);
  });

  it('lo que no tiene casilla cae solo en su zona, fila a fila', () => {
    const c = colocarBarra([e('a1', 'acciones'), e('c1', 'conjuros'), e('c2', 'conjuros'), e('o1', 'objetos')], d0(), 8);
    expect(c.columnas).toBe(12); // nunca menos de las mínimas
    expect(c.celdas[0].slice(0, 7)).toEqual(['a1', null, null, 'c1', 'c2', null, 'o1']);
  });

  it('respeta las casillas guardadas y, con la zona llena, usa cualquier hueco', () => {
    const d = d0({ pos: { c1: [1, 0] } });
    const c = colocarBarra([e('c1', 'conjuros'), e('a1', 'acciones'), e('a2', 'acciones'), e('a3', 'acciones'), e('a4', 'acciones'), e('a5', 'acciones'), e('a6', 'acciones')], d, 12);
    expect(c.celdas[1][0]).toBe('c1');
    expect(c.celdas[0].slice(0, 3)).toEqual(['a1', 'a2', 'a3']);
    expect(c.celdas[1].slice(1, 3)).toEqual(['a4', 'a5']);
    expect(c.celdas[0][3]).toBe('a6');
  });

  it('sin sitio y quitados se apartan', () => {
    const muchos = Array.from({ length: 30 }, (_, i) => e(`x${i}`, 'conjuros' as GrupoBarra));
    const c = colocarBarra([...muchos, e('q', 'objetos')], d0({ filas: 1, quitados: ['q'] }), 12);
    expect(c.sinSitio.length).toBe(18);
    expect(c.quitados).toEqual(['q']);
  });

  it('mover a una casilla vacía o cambiar con la que está; desde la bandeja, el otro vuelve a caer solo', () => {
    const entradas = [e('a1', 'acciones'), e('c1', 'conjuros')];
    let d = d0();
    let c = colocarBarra(entradas, d, 12);
    d = moverACasilla(d, c, 'a1', [1, 10]);
    expect(d.pos.a1).toEqual([1, 10]);
    expect(d.pos.c1).toEqual([0, 3]);
    c = colocarBarra(entradas, d, 12);
    d = moverACasilla(d, c, 'c1', [1, 10]);
    expect(d.pos.c1).toEqual([1, 10]);
    expect(d.pos.a1).toEqual([0, 3]);
    d = quitarEntrada(d, colocarBarra(entradas, d, 12), 'a1');
    expect(d.quitados).toEqual(['a1']);
    expect(d.pos.a1).toBeUndefined();
    d = moverACasilla(d, colocarBarra(entradas, d, 12), 'a1', [1, 10]);
    expect(d.pos.a1).toEqual([1, 10]);
    expect(d.pos.c1).toBeUndefined();
    expect(d.quitados).toEqual([]);
    expect(devolverEntrada({ ...d, quitados: ['z'] }, 'z').quitados).toEqual([]);
  });

  it('los separadores se mueven sin cruzarse ni salirse, y lo de la derecha va con ellos', () => {
    const entradas = [e('a1', 'acciones'), e('c1', 'conjuros')];
    const d = d0();
    const c = colocarBarra(entradas, d, 12);
    const m = moverDivisor(d, c, 0, 1);
    expect(m.divisores).toEqual([1, 6]);
    expect(m.pos).toEqual({ a1: [0, 0], c1: [0, 1] });
    const r = moverDivisor(d, c, 0, 9);
    expect(r.divisores).toEqual([5, 6]);
    expect(r.pos).toEqual({ a1: [0, 0], c1: [0, 5] });
    expect(moverDivisor(d, c, 1, 40).divisores).toEqual([3, 11]);
    expect(moverDivisor(d, c, 1, 6)).toBe(d);
  });

  it('una zona encoge solo hasta que le quepa lo que tiene, y lo que no cabe se recoloca en ella', () => {
    // objetos: de la columna 6 a la 11; tres iconos en la fila de arriba
    const entradas = [e('o1', 'objetos'), e('o2', 'objetos'), e('o3', 'objetos'), e('c1', 'conjuros')];
    const d = d0({ filas: 1, pos: { o1: [0, 6], o2: [0, 8], o3: [0, 11], c1: [0, 5] } });
    const c = colocarBarra(entradas, d, 12);
    // a la derecha, con una fila, la zona de objetos no baja de 3 columnas
    const m = moverDivisor(d, c, 1, 11);
    expect(m.divisores).toEqual([3, 9]);
    expect(m.pos.c1).toEqual([0, 5]);
    expect(new Set([m.pos.o1, m.pos.o2, m.pos.o3].map((x) => x[1]))).toEqual(new Set([9, 10, 11]));
    // con dos filas caben en dos columnas
    const d2 = d0({ filas: 2, pos: d.pos });
    expect(moverDivisor(d2, colocarBarra(entradas, d2, 12), 1, 11).divisores).toEqual([3, 10]);
    // a la izquierda, conjuros (un icono) no baja de una columna y los objetos van con el separador
    const l = moverDivisor(d, c, 1, 2);
    expect(l.divisores).toEqual([3, 4]);
    expect(l.pos.c1).toEqual([0, 3]);
    expect(l.pos.o1).toEqual([0, 4]);
    expect(l.pos.o3).toEqual([0, 9]);
    // ir y volver desde la misma colocación deja todo como estaba
    expect(moverDivisor(d, c, 1, 6).divisores).toEqual([3, 6]);
  });

  it('filas de 1 a 5, y lo colocado se queda', () => {
    const c = colocarBarra([e('a1', 'acciones')], d0(), 12);
    expect(cambiarFilas(d0(), c, 1)).toMatchObject({ filas: 3, pos: { a1: [0, 0] } });
    expect(cambiarFilas(d0({ filas: 5 }), null, 1).filas).toBe(5);
    expect(cambiarFilas(d0({ filas: 1 }), null, -1).filas).toBe(1);
  });
});

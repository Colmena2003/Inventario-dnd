import { describe, expect, it } from 'vitest';
import {
  cambiarFilas, columnasGrupo, contenidoBarra, devolverEntrada, DISPOSICION_INICIAL, esAccionDeBarra, esConjuroDeBarra, FILAS_MAX,
  leerDisposicion, moverEntrada, ordenarGrupo, quitarEntrada,
} from './barraMano';
import type { HabilidadPj, Objeto } from './tipos';

const hab = (x: Partial<HabilidadPj> & { id: string }): HabilidadPj => ({ nombre: x.id, ...x });
const obj = (x: Record<string, unknown> & { id: string }): Objeto => ({ nombre: x.id, propietario: { tipo: 'personaje', id: 'pj' }, equipadoEn: null, ...x } as unknown as Objeto);
const nivel = (n: number) => ({ nivel: n }) as HabilidadPj['conjuro'];

describe('qué va en la barra de mano', () => {
  it('acciones: los rasgos que se usan; no los de solo texto ni los conjuros', () => {
    expect(esAccionDeBarra(hab({ id: 'furia', usosMax: 3 }))).toBe(true);
    expect(esAccionDeBarra(hab({ id: 'segundo', coste: 'Acción adicional' }))).toBe(true);
    expect(esAccionDeBarra(hab({ id: 'aliento', salvacion: { car: 'des' } as unknown as HabilidadPj['salvacion'] }))).toBe(true);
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

  it('el contenido de un personaje: conjuros de menor a mayor nivel y solo sus objetos usables sin equipar', () => {
    const bola = hab({ id: 'bola', tipo: 'conjuro', preparado: true, conjuro: nivel(3) });
    const luz = hab({ id: 'luz', tipo: 'conjuro', conjuro: nivel(0) });
    const furia = hab({ id: 'furia', usosMax: 2 });
    const pocion = obj({ id: 'pocion', tipo: 'pocion' });
    const ajena = obj({ id: 'ajena', tipo: 'pocion', propietario: { tipo: 'alijo' } });
    const espada = obj({ id: 'espada', tipo: 'arma' });
    const varita = obj({ id: 'varita', cargasMax: 7, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } });
    const c = contenidoBarra([bola, furia, luz], [], [pocion, ajena, espada, varita], 'pj');
    expect(c.acciones.map((x) => x.id)).toEqual(['furia']);
    expect(c.conjuros.map((x) => x.id)).toEqual(['luz', 'bola']);
    expect(c.objetos.map((o) => o.id)).toEqual(['pocion']);
  });
});

describe('colocar la barra', () => {
  it('lee lo guardado y arregla lo roto (filas de 1 a 5)', () => {
    expect(leerDisposicion(null)).toEqual(DISPOSICION_INICIAL);
    expect(leerDisposicion('{roto')).toEqual(DISPOSICION_INICIAL);
    expect(leerDisposicion(JSON.stringify({ filas: 9, orden: { conjuros: ['h:a', 3], otro: ['x'] }, quitados: ['o:p', null] })))
      .toEqual({ filas: FILAS_MAX, orden: { conjuros: ['h:a'] }, quitados: ['o:p'] });
    expect(leerDisposicion(JSON.stringify({ filas: 0 })).filas).toBe(1);
  });

  it('respeta el orden guardado, olvida lo que ya no está y pone lo nuevo detrás; aparta lo quitado', () => {
    const d = { filas: 2, orden: { conjuros: ['h:c', 'h:viejo', 'h:a'] }, quitados: ['h:b'] };
    expect(ordenarGrupo(['h:a', 'h:b', 'h:c', 'h:d'], d, 'conjuros')).toEqual({ visibles: ['h:c', 'h:a', 'h:d'], quitados: ['h:b'] });
  });

  it('mover, quitar, devolver y cambiar filas', () => {
    const d = DISPOSICION_INICIAL;
    expect(moverEntrada(d, 'acciones', ['a', 'b', 'c'], 'c', 'a').orden.acciones).toEqual(['c', 'a', 'b']);
    expect(moverEntrada(d, 'acciones', ['a', 'b', 'c'], 'a', 'c').orden.acciones).toEqual(['b', 'c', 'a']);
    expect(moverEntrada(d, 'acciones', ['a', 'b'], 'a', 'x')).toBe(d);
    const q = quitarEntrada(d, 'o:p');
    expect(q.quitados).toEqual(['o:p']);
    expect(quitarEntrada(q, 'o:p')).toBe(q);
    expect(devolverEntrada(q, 'o:p').quitados).toEqual([]);
    expect(cambiarFilas(d, 1).filas).toBe(3);
    expect(cambiarFilas({ ...d, filas: 5 }, 1).filas).toBe(5);
    expect(cambiarFilas({ ...d, filas: 1 }, -1).filas).toBe(1);
  });

  it('columnas: las justas para las filas y al menos una', () => {
    expect(columnasGrupo(0, 2)).toBe(1);
    expect(columnasGrupo(5, 2)).toBe(3);
    expect(columnasGrupo(5, 5)).toBe(1);
  });
});

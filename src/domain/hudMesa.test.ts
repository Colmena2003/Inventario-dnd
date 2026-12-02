import { describe, expect, it } from 'vitest';
import { afiliacionDe, reordenarIniciativa, tonoEfecto } from './hudMesa';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

const cri = (id: string, actitud: Criatura['actitud']) => ({ id, nombre: id, actitud, habilidades: [], botin: [], creada: 0, actualizada: 0 }) as Criatura;
const e = {
  personajes: [{ id: 'aldric' }],
  bestiario: [cri('lobo', 'agresiva'), cri('perro', 'no agresiva'), cri('ermitano', 'desconocida')],
  instancias: [
    { id: 'i1', criaturaId: 'lobo' }, { id: 'i2', criaturaId: 'perro' }, { id: 'i3', criaturaId: 'ermitano' }, { id: 'i4' },
  ],
} as unknown as Estado;

describe('afiliación', () => {
  it('party, enemigo, aliado y neutral según el personaje o la actitud de su plantilla', () => {
    expect(afiliacionDe(e, 'aldric')).toBe('party');
    expect(afiliacionDe(e, 'i1')).toBe('enemigo');
    expect(afiliacionDe(e, 'i2')).toBe('aliado');
    expect(afiliacionDe(e, 'i3')).toBe('neutral');
    expect(afiliacionDe(e, 'i4')).toBe('neutral');
    expect(afiliacionDe(e, 'nadie')).toBe('neutral');
  });
});

const P = (id: string, iniciativa: number): PuestoIniciativa => ({ id, tipo: 'criatura', iniciativa, desempate: 0 });

describe('reordenar la iniciativa a mano', () => {
  const orden = [P('a', 21), P('b', 20), P('c', 17), P('d', 8)];
  it('cada uno toma la tirada del hueco en el que cae', () => {
    expect(reordenarIniciativa(orden, ['c', 'a', 'b', 'd'])).toEqual([
      { id: 'c', iniciativa: 21 }, { id: 'a', iniciativa: 20 }, { id: 'b', iniciativa: 17 },
    ]);
  });
  it('el mismo orden no cambia nada', () => {
    expect(reordenarIniciativa(orden, ['a', 'b', 'c', 'd'])).toEqual([]);
  });
  it('deshace los empates bajando al de detrás', () => {
    const empate = [P('a', 15), P('b', 15), P('c', 10)];
    expect(reordenarIniciativa(empate, ['b', 'a', 'c'])).toEqual([{ id: 'a', iniciativa: 14 }]);
  });
  it('rechaza un orden que no tiene a todos o que no cabe', () => {
    expect(reordenarIniciativa(orden, ['a', 'b'])).toBeNull();
    expect(reordenarIniciativa(orden, ['a', 'a', 'b', 'c'])).toBeNull();
    expect(reordenarIniciativa([P('a', -10), P('b', -10)], ['b', 'a'])).toBeNull();
  });
});

describe('tono de los efectos', () => {
  it('malo si quita o hace daño cada turno; bueno si suma o cura', () => {
    expect(tonoEfecto({ modificadores: [{ objetivo: 'desventaja' }] } as never)).toBe('malo');
    expect(tonoEfecto({ modificadores: [{ objetivo: 'ca', valor: -2 }] } as never)).toBe('malo');
    expect(tonoEfecto({ modificadores: [], porTurno: { momento: 'inicio', formula: '2d6' } } as never)).toBe('malo');
    expect(tonoEfecto({ modificadores: [{ objetivo: 'ataque', dado: '1d4' }] } as never)).toBe('bueno');
    expect(tonoEfecto({ modificadores: [], porTurno: { momento: 'inicio', formula: '10', cura: true } } as never)).toBe('bueno');
    expect(tonoEfecto({ modificadores: [{ objetivo: 'nota', texto: 'brilla' }] } as never)).toBe('neutro');
  });
});

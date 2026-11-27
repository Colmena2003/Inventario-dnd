import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { espaciosMax, gastarEspacio, opcionesLanzamiento } from './conjuros';
import { cambiarEdicion, type Edicion } from './ediciones';
import type { Estado, Personaje } from './tipos';

// [5e] Paladín y explorador: en 2014 lanzan desde nivel 2 y en multiclase cuentan la mitad hacia abajo; en 2024, desde
// nivel 1 y la mitad hacia arriba. Cada personaje cuenta con su edición; si no la trae, con la de la campaña.
const e0: Estado = estadoInicial();
const pj = (edicion: Edicion | undefined, ...cl: [string, number][]): Personaje => {
  const { edicion: _fuera, ...base } = e0.personajes[0];
  return { ...base, ...(edicion ? { edicion } : {}), espaciosMax: undefined, espaciosUsados: [], clases: cl.map(([clase, nivel]) => ({ clase, nivel })) };
};

describe('espacios de conjuro según la edición de cada personaje', () => {
  it('paladín y explorador de 2024 tienen 2 espacios de nivel 1 a nivel 1; los de 2014, ninguno', () => {
    expect(espaciosMax(pj('2024', ['Paladín', 1]))).toEqual([2]);
    expect(espaciosMax(pj('2024', ['Explorador', 1]))).toEqual([2]);
    expect(espaciosMax(pj('2014', ['Paladín', 1]))).toEqual([]);
    expect(espaciosMax(pj('2014', ['Explorador', 1]))).toEqual([]);
  });

  it('a partir de nivel 2 las dos ediciones dan lo mismo con una sola clase', () => {
    for (const n of [2, 3, 5, 9, 20]) expect(espaciosMax(pj('2024', ['Paladín', n]))).toEqual(espaciosMax(pj('2014', ['Paladín', n])));
    expect(espaciosMax(pj('2024', ['Paladín', 5]))).toEqual([4, 2]);
  });

  it('en multiclase, 2014 redondea la mitad hacia abajo y 2024 hacia arriba', () => {
    expect(espaciosMax(pj('2014', ['Mago', 3], ['Paladín', 3]))).toEqual([4, 3]);
    expect(espaciosMax(pj('2024', ['Mago', 3], ['Paladín', 3]))).toEqual([4, 3, 2]);
    expect(espaciosMax(pj('2014', ['Clérigo', 1], ['Explorador', 1]))).toEqual([2]);
    expect(espaciosMax(pj('2024', ['Clérigo', 1], ['Explorador', 1]))).toEqual([3]);
  });

  it('la edición del personaje manda sobre la de la campaña; sin la suya, cuenta la de la campaña', () => {
    expect(espaciosMax(pj('2014', ['Paladín', 1]), '2024')).toEqual([]);
    expect(espaciosMax(pj('2024', ['Paladín', 1]), '2014')).toEqual([2]);
    expect(espaciosMax(pj(undefined, ['Paladín', 1]), '2024')).toEqual([2]);
    expect(espaciosMax(pj(undefined, ['Paladín', 1]))).toEqual([]);
  });

  it('los espacios puestos a mano se respetan', () => {
    expect(espaciosMax({ ...pj('2024', ['Paladín', 1]), espaciosMax: [1] })).toEqual([1]);
  });

  it('un paladín de 2024 a nivel 1 puede gastar sus espacios (y lanzar con ellos)', () => {
    const p = { ...pj(undefined, ['Paladín', 1]), id: 'p-prueba' };
    const e2024 = cambiarEdicion({ ...e0, personajes: [...e0.personajes, p] }, '2024');
    const r = gastarEspacio(e2024, p.id, 1, 1);
    expect(r.personajes.find((x) => x.id === p.id)?.espaciosUsados).toEqual([1]);
    expect(opcionesLanzamiento(p, 1, [], '2024').map((o) => o.nivel)).toEqual([1]);
    const e2014 = cambiarEdicion({ ...e0, personajes: [...e0.personajes, p] }, '2014');
    expect(() => gastarEspacio(e2014, p.id, 1, 1)).toThrow();
  });
});

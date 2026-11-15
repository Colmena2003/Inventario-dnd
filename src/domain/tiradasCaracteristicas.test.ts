import { describe, expect, it } from 'vitest';
import { baseDeMetodo, borradorVacio, pendientes, puntuaciones, type Borrador } from './creador';
import { asignar, faltaEnTiradas, MAX_TIRADAS, puntuacionesDeTiradas, resolver4d6, tirar4d6, type Tirada4d6 } from './tiradasCaracteristicas';
import { estadoInicial } from '../data/semilla';
import { catalogoDe } from './progresion';

describe('tiradas de 4d6', () => {
  it('descarta el dado más bajo y suma los otros tres', () => {
    expect(resolver4d6([6, 3, 5, 2])).toEqual({ dados: [6, 3, 5, 2], descartado: 3, total: 14 });
    expect(resolver4d6([1, 6, 6, 6]).total).toBe(18);
    expect(resolver4d6([1, 1, 1, 1]).total).toBe(3);
  });

  it('con empate en el más bajo descarta solo uno (el primero)', () => {
    const t = resolver4d6([2, 4, 2, 6]);
    expect(t.descartado).toBe(0);
    expect(t.total).toBe(12);
  });

  it('rechaza dados que no son d6', () => {
    expect(() => resolver4d6([1, 2, 3])).toThrow();
    expect(() => resolver4d6([1, 2, 3, 7])).toThrow();
  });

  it('tira con el generador que se le da: los números salen de ahí', () => {
    const cola = [4, 1, 6, 3];
    const t = tirar4d6(() => cola.shift()!);
    expect(t.dados).toEqual([4, 1, 6, 3]);
    expect(t.total).toBe(13);
  });

  it('el generador real da siempre d6 válidos', () => {
    for (let i = 0; i < 200; i++) {
      const t = tirar4d6();
      expect(t.dados.every((d) => d >= 1 && d <= 6)).toBe(true);
      expect(t.total).toBe(t.dados.reduce((s, d) => s + d, 0) - Math.min(...t.dados));
      expect(t.total).toBeGreaterThanOrEqual(3);
      expect(t.total).toBeLessThanOrEqual(18);
    }
  });
});

const seis: Tirada4d6[] = [[6, 6, 5, 1], [5, 4, 3, 2], [6, 6, 6, 6], [1, 1, 2, 3], [4, 4, 4, 4], [3, 3, 3, 3]].map(resolver4d6);

describe('reparto de las tiradas', () => {
  it('no se puede usar dos veces la misma tirada: asignarla la intercambia', () => {
    let a = asignar({}, 'fue', 0);
    a = asignar(a, 'des', 1);
    a = asignar(a, 'des', 0);
    expect(a).toEqual({ fue: 1, des: 0 });
    expect(new Set(Object.values(a)).size).toBe(Object.keys(a).length);
  });

  it('quitar una tirada de una característica la deja libre', () => {
    expect(asignar({ fue: 2 }, 'fue', null)).toEqual({});
  });

  it('exige seis tiradas y las seis repartidas', () => {
    expect(faltaEnTiradas(seis.slice(0, 3), {})[0]).toMatch(/3 de 6/);
    expect(faltaEnTiradas(seis, { fue: 0, des: 1 })[0]).toMatch(/faltan 4/);
    expect(faltaEnTiradas(seis, { fue: 0, des: 1, con: 2, int: 3, sab: 4, car: 5 })).toEqual([]);
    expect(faltaEnTiradas(seis, { fue: 0, des: 0, con: 2, int: 3, sab: 4, car: 5 })[0]).toMatch(/dos veces/);
    expect(MAX_TIRADAS).toBe(6);
  });

  it('las puntuaciones salen de la tirada asignada a cada característica', () => {
    const p = puntuacionesDeTiradas(seis, { fue: 2, des: 0, con: 1, int: 4, sab: 5, car: 3 });
    expect(p).toEqual({ fue: 18, des: 17, con: 12, int: 12, sab: 9, car: 6 });
  });

  it('el borrador con método de tiradas usa lo repartido y avisa de lo que falta', () => {
    const e = estadoInicial();
    const cat = catalogoDe([], '2024');
    const b: Borrador = { ...borradorVacio(e), edicion: '2024', tiradas: seis.slice(0, 2), asignadas: { fue: 0 } };
    expect(puntuaciones(b).fue).toBe(seis[0].total);
    expect(puntuaciones(b).des).toBe(10);
    expect(pendientes(e, b, cat).caracteristicas[0]).toMatch(/2 de 6/);
    const completo: Borrador = { ...b, tiradas: seis, asignadas: { fue: 0, des: 1, con: 2, int: 3, sab: 4, car: 5 } };
    expect(pendientes(e, completo, cat).caracteristicas).toEqual([]);
    expect(baseDeMetodo('manual').fue).toBe(10);
  });
});

describe('suma y reinicio de las tiradas', () => {
  it('la suma es la de los seis resultados, repartidos o no, y el reinicio vuelve al estado inicial', async () => {
    const { sumaTiradas, TIRADAS_INICIALES, resolver4d6 } = await import('./tiradasCaracteristicas');
    const ts = [[6, 5, 4, 1], [3, 3, 3, 3], [6, 6, 6, 6], [1, 1, 1, 1], [2, 3, 4, 5], [6, 1, 2, 3]].map((d) => resolver4d6(d));
    expect(ts.map((t) => t.total)).toEqual([15, 9, 18, 3, 12, 11]);
    expect(sumaTiradas(ts)).toBe(68);
    expect(sumaTiradas(ts.slice(0, 2))).toBe(24);
    expect(sumaTiradas([])).toBe(0);
    expect(TIRADAS_INICIALES).toEqual({ tiradas: [], asignadas: {} });
  });
});

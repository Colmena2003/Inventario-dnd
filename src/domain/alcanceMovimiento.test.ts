import { describe, expect, it } from 'vitest';
import { alcanzables, manchaDe } from './alcanceMovimiento';
import type { Punto } from './movimiento';

const uno = { ancho: 1, alto: 1 };
const O = { x: 10, y: 10 };
const tiene = (l: Punto[], x: number, y: number) => l.some((p) => p.x === x && p.y === y);

describe('alcanzables', () => {
  it('sin pies no llega a ningún sitio, y donde está no cuenta', () => {
    expect(alcanzables(O, 0, { regla: '5', tam: uno })).toEqual([]);
    expect(tiene(alcanzables(O, 10, { regla: '5', tam: uno }), 10, 10)).toBe(false);
  });
  it('con diagonales a 5 es un cuadrado: 30 pies, 6 casillas a cada lado', () => {
    const l = alcanzables(O, 30, { regla: '5', tam: uno });
    expect(l).toHaveLength(13 * 13 - 1);
    expect(tiene(l, 16, 16)).toBe(true);
    expect(tiene(l, 17, 10)).toBe(false);
  });
  it('con 5-10-5 las esquinas se acortan: con 30 pies, cuatro diagonales', () => {
    const l = alcanzables(O, 30, { regla: '5-10-5', tam: uno });
    expect(tiene(l, 14, 14)).toBe(true);
    expect(tiene(l, 15, 15)).toBe(false);
    expect(tiene(l, 16, 10)).toBe(true);
  });
  it('el terreno difícil cuesta el doble', () => {
    const l = alcanzables(O, 15, { regla: '5', tam: uno, dificil: [{ x: 11, y: 0, ancho: 10, alto: 30 }] });
    expect(tiene(l, 11, 10)).toBe(true);
    expect(tiene(l, 12, 10)).toBe(false);
    expect(tiene(l, 7, 10)).toBe(true);
  });
  it('rodea lo que corta el paso y paga el rodeo (cuatro pasos)', () => {
    // Una pared entre las columnas 10 y 11, de la fila 9 a la 11
    const para = (a: Punto, b: Punto) => Math.min(a.x, b.x) === 10 && Math.max(a.x, b.x) === 11 && a.y >= 9 && a.y <= 11 && b.y >= 9 && b.y <= 11;
    expect(tiene(alcanzables(O, 5, { regla: '5', tam: uno, para }), 11, 10)).toBe(false);
    expect(tiene(alcanzables(O, 15, { regla: '5', tam: uno, para }), 11, 10)).toBe(false);
    expect(tiene(alcanzables(O, 20, { regla: '5', tam: uno, para }), 11, 10)).toBe(true);
  });
  it('una ficha diminuta va de media en media casilla', () => {
    expect(tiene(alcanzables({ x: 1.5, y: 1 }, 5, { regla: '5', tam: { ancho: 0.5, alto: 0.5 } }), 2, 1)).toBe(true);
  });
});

describe('manchaDe', () => {
  it('dos casillas juntas no llevan raya en medio', () => {
    const { relleno, borde } = manchaDe([{ x: 0, y: 0 }, { x: 1, y: 0 }], uno, (p) => p);
    expect(relleno.match(/Z/g)).toHaveLength(2);
    expect(borde.match(/M/g)).toHaveLength(6);
  });
});

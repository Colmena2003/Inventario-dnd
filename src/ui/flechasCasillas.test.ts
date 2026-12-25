import { describe, expect, it } from 'vitest';
import { vecina } from './flechasCasillas';

// Una rejilla de 3×2 y, a su derecha, otra casilla suelta algo más abajo
const cajas = [[0, 0], [50, 0], [100, 0], [0, 50], [50, 50], [100, 50], [300, 60]].map(([x, y]) => ({ x, y }));

describe('moverse entre casillas con las flechas', () => {
  it('va a la de al lado, en su fila o su columna', () => {
    expect(vecina(cajas[0], cajas, 'ArrowRight')).toBe(1);
    expect(vecina(cajas[4], cajas, 'ArrowUp')).toBe(1);
    expect(vecina(cajas[2], cajas, 'ArrowDown')).toBe(5);
    expect(vecina(cajas[5], cajas, 'ArrowLeft')).toBe(4);
  });
  it('en el borde salta a la rejilla de al lado, y si no hay nada se queda', () => {
    expect(vecina(cajas[5], cajas, 'ArrowRight')).toBe(6);
    expect(vecina(cajas[0], cajas, 'ArrowLeft')).toBe(-1);
    expect(vecina(cajas[1], cajas, 'ArrowUp')).toBe(-1);
  });
});

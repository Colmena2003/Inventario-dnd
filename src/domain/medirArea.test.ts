import { describe, expect, it } from 'vitest';
import { dentro } from './areasMesa';
import { esFormaMedida, plantillaMedida, rotuloMedida } from './medirArea';

describe('medir con forma', () => {
  it('la línea es la regla de siempre: no hay plantilla', () => {
    expect(plantillaMedida('linea', { x: 0, y: 0 }, { x: 3, y: 0 }, 15)).toBeNull();
  });

  it('el círculo sale del centro de la casilla de partida con el radio que mide la regla', () => {
    const r = plantillaMedida('circulo', { x: 10, y: 10 }, { x: 14, y: 10 }, 20)!;
    expect(r.pies).toBe(20);
    expect(r.plantilla).toEqual({ forma: 'circulo', c: { x: 10.5, y: 10.5 }, r: 4 });
  });

  it('nunca mide menos de 5 pies (soltar en la misma casilla)', () => {
    expect(plantillaMedida('circulo', { x: 2, y: 2 }, { x: 2, y: 2 }, 0)!.pies).toBe(5);
    expect(plantillaMedida('cono', { x: 2, y: 2 }, { x: 2, y: 2 }, 0)!.pies).toBe(5);
  });

  it('el cuadrado va de la esquina de partida hacia el puntero, con el lado más largo', () => {
    const abajo = plantillaMedida('cuadrado', { x: 5, y: 5 }, { x: 7, y: 6 }, 10)!;
    expect(abajo).toEqual({ plantilla: { forma: 'cuadrado', c: { x: 6.5, y: 6.5 }, lado: 3 }, pies: 15 });
    // Hacia arriba y a la izquierda: la casilla de partida es la esquina de abajo a la derecha
    const arriba = plantillaMedida('cuadrado', { x: 5, y: 5 }, { x: 3, y: 3 }, 10)!;
    expect(arriba.plantilla).toEqual({ forma: 'cuadrado', c: { x: 4.5, y: 4.5 }, lado: 3 });
  });

  it('el cono apunta al puntero y se abre tanto como es de largo', () => {
    const { plantilla, pies } = plantillaMedida('cono', { x: 0, y: 0 }, { x: 3, y: 0 }, 15)!;
    expect(pies).toBe(15);
    // Sale del borde de la casilla: a 3 casillas del centro lleva 2,5 de largo y se abre 1,25 a cada lado
    expect(plantilla).toMatchObject({ o: { x: 1, y: 0.5 } });
    expect(dentro(plantilla, 0.5 + 3, 0.5 + 1.2)).toBe(true);
    expect(dentro(plantilla, 0.5 + 3, 0.5 + 2)).toBe(false);
    // La casilla de partida no queda dentro (quien lo lanza no se quema)
    expect(dentro(plantilla, 0.5, 0.5)).toBe(false);
  });

  it('el haz es una línea de 5 pies de ancho', () => {
    const { plantilla } = plantillaMedida('haz', { x: 0, y: 0 }, { x: 0, y: 6 }, 30)!;
    expect(plantilla).toMatchObject({ forma: 'linea', largo: 6, ancho: 1, d: { x: 0, y: 1 } });
  });

  it('rótulos y formas válidas (lo que llega de otro navegador se comprueba)', () => {
    expect(rotuloMedida('cono', 15)).toBe('Cono de 15 pies');
    expect(rotuloMedida('circulo', 20)).toBe('Círculo de 20 pies de radio');
    expect(esFormaMedida('haz')).toBe(true);
    expect(esFormaMedida('estrella')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { calcularEncuentro, multiplicador2014, repartirPx } from './dificultad';
import { migrar } from './objetos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

describe('calculadora de encuentro (A3.8)', () => {
  it('[2014] multiplicador por número de monstruos y tamaño de la party', () => {
    expect(multiplicador2014(1, 4)).toBe(1);
    expect(multiplicador2014(2, 4)).toBe(1.5);
    expect(multiplicador2014(4, 4)).toBe(2);
    expect(multiplicador2014(8, 4)).toBe(2.5);
    expect(multiplicador2014(15, 4)).toBe(4);
    expect(multiplicador2014(1, 2)).toBe(1.5); // party pequeña: un paso más
    expect(multiplicador2014(4, 6)).toBe(1.5); // party grande: un paso menos
  });

  it('[2014] cuatro de nivel 3 contra cuatro goblins (VD 1/4): 200 PX ajustados a 400, fácil', () => {
    const r = calcularEncuentro([3, 3, 3, 3], ['1/4', '1/4', '1/4', '1/4'], '2014');
    expect(r).toMatchObject({ px: 200, pxDificultad: 400, multiplicador: 2, dificultad: 'facil', nombre: 'Fácil' });
    expect(r.umbrales.map((u) => u.px)).toEqual([300, 600, 900, 1600]);
  });

  it('[2014] un dragón joven (VD 10) contra cuatro de nivel 5: mortal', () => {
    expect(calcularEncuentro([5, 5, 5, 5], ['10'], '2014').dificultad).toBe('mortal');
  });

  it('[2024] presupuesto por personaje, sin multiplicador', () => {
    const r = calcularEncuentro([3, 3, 3, 3], ['1/4', '1/4', '1/4', '1/4'], '2024');
    expect(r).toMatchObject({ px: 200, pxDificultad: 200, multiplicador: 1 });
    expect(r.umbrales.map((u) => u.px)).toEqual([600, 900, 1600]);
    expect(r.dificultad).toBe('trivial');
    expect(calcularEncuentro([3, 3, 3, 3], ['2', '2'], '2024').dificultad).toBe('moderada');
    expect(calcularEncuentro([1], ['5'], '2024').dificultad).toBe('por-encima');
  });

  it('los monstruos sin desafío no cuentan, pero se avisa', () => {
    expect(calcularEncuentro([3], ['1', undefined], '2014')).toMatchObject({ px: 200, sinDesafio: 1 });
  });

  it('los PX se reparten a partes iguales y se suman en la ficha (solo el DM)', () => {
    const e0 = migrar(estadoInicial());
    const ids = e0.personajes.slice(0, 3).map((p) => p.id);
    const reparto = repartirPx(1000, ids);
    expect(Object.values(reparto)).toEqual([333, 333, 333]);
    const e = aplicarAccion(e0, accion({ tipo: 'repartir-px', porPersonaje: reparto }, dm));
    expect(e.personajes[0].px).toBe((e0.personajes[0].px ?? 0) + 333);
    expect(e.personajes[3].px).toBe(e0.personajes[3].px);
    expect(motivoAccion(e0, { tipo: 'repartir-px', porPersonaje: reparto, quien: { rol: { tipo: 'jugador', personajeId: ids[0] }, actor: 'x' } })).toBe('Solo el DM reparte los PX');
    expect(() => aplicarAccion(e0, accion({ tipo: 'repartir-px', porPersonaje: { nadie: 5 } }, dm))).toThrow('no válido');
  });
});

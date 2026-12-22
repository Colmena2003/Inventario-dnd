import { describe, expect, it } from 'vitest';
import hechizosJson from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { probabilidadLlegar } from './apuntar';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { conjuroPorNombre } from './conjurosSubclase';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { probabilidadConjuro } from './probabilidadConjuro';
import { tirarSalvacion } from './salvaciones';
import type { Estado } from './tipos';

const lista = hechizosJson as unknown as EntradaConjuro[];
const conjuro = (n: string, version: '2014' | '2024') => rasgoDeEntrada(conjuroPorNombre(lista.filter((y) => y.version === version), n)!, n);

const mesa = (condiciones: string[] = []): Estado => {
  const e = migrar(estadoInicial());
  return {
    ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, clases: [{ clase: 'Mago', nivel: 5 }], int: 18, efectos: [], condiciones: [] })),
    bestiario: [{ id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, caracteristicas: { fue: 12, des: 15, con: 12, int: 3, sab: 12, car: 6 }, habilidades: [], botin: [], creada: 1, actualizada: 1 }] as never,
    instancias: [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones, creada: 1 }] as never,
  };
};

describe('la probabilidad de un conjuro antes de lanzarlo', () => {
  it('la de llegar a una CD: sin nada especial en el 1 ni en el 20', () => {
    expect(probabilidadLlegar(2, 15)).toBeCloseTo(0.4);
    expect(probabilidadLlegar(2, 15, { modo: 'ventaja' })).toBeCloseTo(0.64);
    expect(probabilidadLlegar(20, 15)).toBe(1);
    expect(probabilidadLlegar(-10, 15)).toBe(0);
  });

  it.each(['2014', '2024'] as const)('%s: un ataque contra la CA y una salvación, solo para quien conoce el dato', (v) => {
    const e = mesa();
    const p = e.personajes[0];
    const ataque = hoja(e, p).conjuros!.ataque.total, cd = hoja(e, p).conjuros!.cd.total;
    expect(probabilidadConjuro(e, p, 'lobo-1', conjuro('Fire Bolt', v), { esDm: true })).toMatchObject({ tipo: 'ataque', p: expect.closeTo((21 - (13 - ataque)) / 20) });
    expect(probabilidadConjuro(e, p, 'lobo-1', conjuro('Fire Bolt', v), { esDm: false })).toBeNull();
    expect(probabilidadConjuro(e, p, 'lobo-1', conjuro('Fireball', v), { esDm: true })).toMatchObject({ tipo: 'salvacion', p: expect.closeTo(1 - (21 - (cd - 2)) / 20) });
    // Un jugador sí la ve contra uno de la party
    expect(probabilidadConjuro(e, p, e.personajes[1].id, conjuro('Fireball', v), { esDm: false })?.tipo).toBe('salvacion');
    // Los que no atacan ni piden salvación no tienen
    expect(probabilidadConjuro(e, p, 'lobo-1', conjuro('Magic Missile', v), { esDm: true })).toBeNull();
  });

  it('paralizado falla sola la de Destreza, y la tirada de verdad hace lo mismo', () => {
    const e = mesa(['Paralizado']);
    expect(probabilidadConjuro(e, e.personajes[0], 'lobo-1', conjuro('Fireball', '2014'), { esDm: true })?.p).toBe(1);
    expect(tirarSalvacion(e, 'lobo-1', 'des', 5, 'x', () => 20)?.supera).toBe(false);
  });
});

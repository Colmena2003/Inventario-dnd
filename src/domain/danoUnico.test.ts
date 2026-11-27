import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { ajustarDano, danarActor } from './actor';
import { hoja } from './hoja';
import { danoRecibido } from './lanzamiento';
import type { EfectoTemporal, Estado } from './tipos';

// Un solo cálculo de daño [5e]: el del registro o a mano (actor.ts) y el de los conjuros (lanzamiento.ts) dan lo mismo.
// Resistencia y vulnerabilidad juntas: primero la mitad (hacia abajo) y luego el doble (2014: «resistance and then
// vulnerability»; 2024: el orden de aplicación y su ejemplo, 23 → 11 → 22).
const vulnerableFuego: EfectoTemporal = { id: 'ef-vul', nombre: 'Maldición de prueba', duracion: { tipo: 'tiempo', segundos: 600 }, modificadores: [{ objetivo: 'vulnerabilidad', texto: 'fuego' }] };
const base = estadoInicial();
const e: Estado = {
  ...base,
  personajes: [
    { ...base.personajes[0], resistencias: [], efectos: [] },
    { ...base.personajes[1], resistencias: ['fuego'], efectos: [vulnerableFuego] },
    { ...base.personajes[2], resistencias: ['fuego y frío'], efectos: [] },
    { ...base.personajes[3], resistencias: ['cortante de ataques no mágicos'], efectos: [] },
  ],
};
const [normal, ambas, escrita, noMagico] = e.personajes;
const conjuro = (i: number, n: number, tipo: string) => danoRecibido(hoja(e, e.personajes[i]), tipo, n);

describe('resistencia y vulnerabilidad a la vez', () => {
  it('primero la mitad hacia abajo y luego el doble', () => {
    const a = { resistencias: ['fuego'], inmunidades: [], vulnerabilidades: ['fuego'] };
    expect(ajustarDano(a, 23, 'fuego').dano).toBe(22); // el ejemplo de 2024
    expect(ajustarDano(a, 11, 'fuego').dano).toBe(10);
    expect(ajustarDano(a, 10, 'fuego').dano).toBe(10);
    expect(ajustarDano(a, 1, 'fuego').dano).toBe(0);
  });

  it('con una sola defensa, igual que siempre', () => {
    expect(ajustarDano({ resistencias: ['fuego'], inmunidades: [], vulnerabilidades: [] }, 11, 'fuego').dano).toBe(5);
    expect(ajustarDano({ resistencias: [], inmunidades: [], vulnerabilidades: ['fuego'] }, 11, 'fuego').dano).toBe(22);
  });
});

describe('el mismo daño quita lo mismo se aplique desde donde se aplique', () => {
  it('registro o a mano (daño mágico) y tarjeta del conjuro coinciden', () => {
    for (const [i, tipo] of [[0, 'fuego'], [1, 'fuego'], [2, 'fuego'], [2, 'frío'], [3, 'cortante'], [1, 'frío']] as const) {
      const p = e.personajes[i];
      for (const n of [1, 7, 10, 11, 23]) expect(conjuro(i, n, tipo)).toBe(danarActor(e, p.id, n, { tipo, magico: true }).dano);
    }
  });

  it('los casos que antes salían distintos', () => {
    expect(danarActor(e, ambas.id, 11, { tipo: 'fuego' }).dano).toBe(10);
    expect(conjuro(1, 11, 'fuego')).toBe(10);
    expect(conjuro(2, 10, 'fuego')).toBe(5);
    expect(conjuro(0, 10, 'fuego')).toBe(10);
  });

  it('el daño de un conjuro es mágico: no lo frena una resistencia a ataques no mágicos', () => {
    expect(conjuro(3, 10, 'cortante')).toBe(10);
    expect(danarActor(e, noMagico.id, 10, { tipo: 'cortante' }).dano).toBe(5);
    expect(normal).toBeTruthy();
    expect(escrita).toBeTruthy();
  });
});

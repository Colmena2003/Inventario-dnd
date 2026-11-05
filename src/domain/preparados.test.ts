import { describe, expect, it } from 'vitest';
import { esConjuro, nivelDeConjuro, prepararConjuro, preparadosMax } from './conjuros';
import type { Estado, Personaje } from './tipos';

const clases = (clase: string, nivel: number) => ({ clases: [{ clase, nivel }] });

describe('preparadosMax', () => {
  it('[5e] suma el modificador y el nivel de quien prepara', () => {
    expect(preparadosMax(clases('Clérigo', 5), '2014', 3)).toBe(8);
    expect(preparadosMax(clases('Paladín', 20), '2014', 3)).toBe(13);
  });
  it('[5e] nunca baja de 1', () => {
    expect(preparadosMax(clases('Mago', 1), '2014', -3)).toBe(1);
  });
  it('[5e] quien conoce sus conjuros no prepara', () => {
    expect(preparadosMax(clases('Bardo', 5), '2014', 3)).toBeNull();
    expect(preparadosMax(clases('Brujo', 5), '2014', 3)).toBeNull();
  });
  it('[5.5e] sale de la tabla de la clase, sin el modificador', () => {
    expect(preparadosMax(clases('Mago', 5), '2024', 5)).toBe(9);
    expect(preparadosMax(clases('Bardo', 5), '2024', 0)).toBe(9);
    expect(preparadosMax(clases('Paladín', 20), '2024', 3)).toBe(15);
    expect(preparadosMax(clases('Brujo', 1), '2024', 3)).toBe(2);
  });
  it('quien no lanza conjuros no prepara en ninguna edición', () => {
    expect(preparadosMax(clases('Guerrero', 10), '2014', 2)).toBeNull();
    expect(preparadosMax(clases('Guerrero', 10), '2024', 2)).toBeNull();
  });
  it('en multiclase suma lo de cada clase', () => {
    expect(preparadosMax({ clases: [{ clase: 'Mago', nivel: 3 }, { clase: 'Clérigo', nivel: 2 }] }, '2014', 2)).toBe(5 + 4);
  });
});

describe('esConjuro y nivelDeConjuro', () => {
  it('reconoce los del compendio y los escritos a mano', () => {
    expect(esConjuro({ tipo: 'conjuro' })).toBe(true);
    expect(esConjuro({ tipo: 'clase', conjuro: { nivel: 2 } })).toBe(true);
    expect(esConjuro({ tipo: 'clase' })).toBe(false);
  });
  it('saca el nivel de sus datos o de su coste', () => {
    expect(nivelDeConjuro({ conjuro: { nivel: 0 }, coste: 'Nivel 3' })).toBe(0);
    expect(nivelDeConjuro({ coste: 'Acción · Nivel 3' })).toBe(3);
    expect(nivelDeConjuro({ coste: 'Truco' })).toBe(0);
    expect(nivelDeConjuro({})).toBe(1);
  });
});

describe('prepararConjuro', () => {
  const pj = { id: 'a', habilidades: [{ id: 'h', nombre: 'Bless', tipo: 'conjuro' }, { id: 'o', nombre: 'Aid', tipo: 'conjuro' }] } as unknown as Personaje;
  const e = { personajes: [pj] } as unknown as Estado;
  const hab = (x: Estado, id: string) => x.personajes[0].habilidades!.find((h) => h.id === id)!;

  it('marca solo ese conjuro y lo desmarca sin dejar rastro', () => {
    const e1 = prepararConjuro(e, 'a', 'h', true);
    expect(hab(e1, 'h').preparado).toBe(true);
    expect(hab(e1, 'o').preparado).toBeUndefined();
    expect('preparado' in hab(prepararConjuro(e1, 'a', 'h', false), 'h')).toBe(false);
  });
});

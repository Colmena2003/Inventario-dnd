import { describe, expect, it } from 'vitest';
import { listaCon } from './texto';

describe('listaCon', () => {
  it('pone «e» delante de i, y «y» en lo demás', () => {
    expect(listaCon([])).toBe('');
    expect(listaCon(['Fuerza'])).toBe('Fuerza');
    expect(listaCon(['Constitución', 'Inteligencia'])).toBe('Constitución e Inteligencia');
    expect(listaCon(['Fuerza', 'Destreza', 'Carisma'])).toBe('Fuerza, Destreza y Carisma');
    expect(listaCon(['nieve', 'hielo'])).toBe('nieve y hielo');
  });
});

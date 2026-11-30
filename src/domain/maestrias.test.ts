import { describe, expect, it } from 'vitest';
import { idMaestria, maestriasDe, tipoDeArma } from './maestrias';

describe('maestría con armas (2024)', () => {
  it('cada maestría elegida es un rasgo que dice de qué arma es', () => {
    expect(idMaestria({ arma: 'Hand Crossbow' })).toBe('maestria:hand-crossbow');
    expect(idMaestria({})).toBeUndefined();
    const p = { habilidades: [
      { id: 'a', nombre: 'Longsword (Sap)', compendioId: 'maestria:longsword' },
      { id: 'b', nombre: 'Second Wind', compendioId: 'clase:fighter-2024:second-wind' },
    ] };
    expect([...maestriasDe(p)]).toEqual(['longsword']);
  });

  it('el tipo de arma de un objeto: su armaBase o el principio de su nombre', () => {
    const tipos = ['light-crossbow', 'light-hammer', 'longsword', 'dagger'];
    expect(tipoDeArma({ nombre: 'Longsword' }, tipos)).toBe('longsword');
    expect(tipoDeArma({ nombre: 'Light Crossbow +1' }, tipos)).toBe('light-crossbow');
    expect(tipoDeArma({ nombre: 'Hoja del Alba', armaBase: 'Longsword' }, tipos)).toBe('longsword');
    // Con armaBase manda ella, aunque el nombre parezca otra arma
    expect(tipoDeArma({ nombre: 'Dagger of Doom', armaBase: 'Shortsword' }, tipos)).toBeNull();
    expect(tipoDeArma({ nombre: 'Daggerfall' }, tipos)).toBeNull();
    expect(tipoDeArma({ nombre: 'Espada larga' }, tipos)).toBeNull();
  });
});

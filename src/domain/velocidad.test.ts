import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import type { Estado, Personaje } from './tipos';

// [5e] Enanos, medianos y gnomos: 25 pies en 2014 y 30 en 2024 (compendio: PHB y XPHB). Al dividir, se redondea hacia
// abajo (2014 y 2024, «Round Down»): la velocidad a la mitad de 25 es 12.
const base = estadoInicial();
const pj = (raza: string, ed: Edicion, extra: Partial<Personaje> = {}): { e: Estado; p: Personaje } => {
  const p: Personaje = { ...base.personajes[0], raza, edicion: ed, velocidad: undefined, agotamiento: 0, saciedad: 7, ...extra };
  // Sin objetos: que la carga no reste
  return { e: cambiarEdicion({ ...base, personajes: [p], objetos: [] }, ed), p };
};
const vel = (x: { e: Estado; p: Personaje }) => hoja(x.e, x.p).velocidad.caminar.total;

describe('velocidad', () => {
  it('razas lentas: 25 en 2014 y 30 en 2024; las demás, 30', () => {
    for (const raza of ['Enano', 'Mediano', 'Gnomo']) {
      expect(vel(pj(raza, '2014'))).toBe(25);
      expect(vel(pj(raza, '2024'))).toBe(30);
    }
    expect(vel(pj('Humano', '2014'))).toBe(30);
  });

  it('la velocidad escrita en la ficha se respeta', () => {
    expect(vel(pj('Enano', '2024', { velocidad: 25 }))).toBe(25);
  });

  it('a la mitad, sin decimales: hacia abajo', () => {
    expect(vel(pj('Enano', '2014', { agotamiento: 2 }))).toBe(12);
    expect(vel(pj('Humano', '2014', { agotamiento: 2 }))).toBe(15);
    expect(Number.isInteger(vel(pj('Enano', '2014', { agotamiento: 2, saciedad: 0 })))).toBe(true);
  });
});

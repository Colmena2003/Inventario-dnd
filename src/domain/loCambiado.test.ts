import { expect, it } from 'vitest';
import { loCambiado, sobreLoDeAhora } from './loCambiado';

it('solo se manda lo que se ha tocado', () => {
  expect(loCambiado({ titulo: 'Carta', texto: 'vieja', sello: 'ojo' }, { titulo: 'Carta', texto: 'nueva', sello: 'ojo' })).toEqual({ texto: 'nueva' });
  expect(loCambiado({ titulo: 'Carta' }, { titulo: '' })).toEqual({ titulo: '' });
  expect(loCambiado<{ l: number[] }>({ l: [1, 2] }, { l: [1, 2] })).toEqual({});
});

it('dos personas apuntan a la vez en la misma criatura: se queda lo de las dos', () => {
  type C = { nombre: string; ca?: number; pv?: number; velocidad?: string; encuentros?: number };
  const alAbrir: C = { nombre: 'Huargo', ca: 13, velocidad: '50 pies' };
  const ahora: C = { ...alAbrir, pv: 26, encuentros: 1 };
  expect(sobreLoDeAhora<C>(alAbrir, ahora, { nombre: 'Huargo', ca: 14 })).toEqual({ nombre: 'Huargo', ca: 14, pv: 26, encuentros: 1 });
});

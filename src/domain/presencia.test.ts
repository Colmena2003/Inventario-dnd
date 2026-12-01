import { describe, expect, it } from 'vitest';
import { anotarEfimero, anotarPuntero, COLOR_MASTER, colorValido, ESCRIBIENDO_MS, presentesDe, PUNTERO_MS, textoEscribiendo, type Escribiendo } from './presencia';

describe('canal efímero: «está escribiendo…»', () => {
  it('sale mientras llegan avisos y caduca solo', () => {
    let l: Escribiendo[] = [];
    l = anotarEfimero(l, { tipo: 'escribiendo', quien: 'nerys', nombre: 'Nerys' }, 1000);
    expect(textoEscribiendo(l, 1000)).toBe('Nerys está escribiendo…');
    l = anotarEfimero(l, { tipo: 'escribiendo', quien: 'brom', nombre: 'Brom' }, 2000);
    expect(textoEscribiendo(l, 2000)).toBe('Nerys y Brom están escribiendo…');
    expect(textoEscribiendo(l, 1000 + ESCRIBIENDO_MS + 1)).toBe('Brom está escribiendo…');
    l = anotarEfimero(l, { tipo: 'dejo-de-escribir', quien: 'brom' }, 2500);
    expect(textoEscribiendo(l, 2500)).toBe('Nerys está escribiendo…');
    l = anotarEfimero(anotarEfimero(l, { tipo: 'escribiendo', quien: 'a', nombre: 'A' }, 2600), { tipo: 'escribiendo', quien: 'b', nombre: 'B' }, 2600);
    expect(textoEscribiendo(l, 2600)).toBe('Varios están escribiendo…');
  });
});

describe('presencia', () => {
  it('uno por usuario aunque tenga dos pestañas, y descarta lo que no se entiende', () => {
    const l = presentesDe({
      x: [{ usuario: 'u1', nombre: 'DM', rol: 'dm', escena: null, desde: 20 }],
      y: [{ usuario: 'u1', nombre: 'DM', rol: 'dm', escena: null, desde: 10 }, { usuario: 'u2', nombre: 'Nerys', rol: 'jugador', personajeId: 'nerys', escena: null, desde: 15 }],
      z: [{ basura: true }],
    });
    expect(l.map((p) => [p.usuario, p.desde])).toEqual([['u1', 10], ['u2', 15]]);
    expect(l[1].personajeId).toBe('nerys');
  });
});

describe('punteros del tablero (M-1e)', () => {
  const pt = (quien: string, x: number | null, escena: string | null = 'e1', color = '#6f8fb8') =>
    ({ tipo: 'puntero' as const, quien, nombre: quien, color, escena, x, y: x });

  it('se apuntan los de mi escena, uno por persona, y caducan', () => {
    let l = anotarPuntero([], pt('ana', 10), 'e1', 0);
    l = anotarPuntero(l, pt('ana', 20), 'e1', 100);
    expect(l).toEqual([{ quien: 'ana', nombre: 'ana', color: '#6f8fb8', x: 20, y: 20, hasta: 100 + PUNTERO_MS }]);
    // De otra escena: no se ve (y quita el anterior de esa persona)
    expect(anotarPuntero(l, pt('ana', 30, 'e2'), 'e1', 200)).toEqual([]);
    // Sale del tablero
    expect(anotarPuntero(l, pt('ana', null), 'e1', 200)).toEqual([]);
    // Caducado
    expect(anotarPuntero(l, pt('bo', 5), 'e1', 100 + PUNTERO_MS + 1).map((p) => p.quien)).toEqual(['bo']);
  });

  it('un color que no es #rrggbb pasa a latón', () => {
    expect(anotarPuntero([], pt('x', 1, 'e1', 'red;background:url(x)'), 'e1', 0)[0].color).toBe(COLOR_MASTER);
    expect(colorValido('#A1b2C3')).toBe('#A1b2C3');
  });

  it('los avisos del tablero no tocan el «está escribiendo…»', () => {
    const l: Escribiendo[] = [{ quien: 'ana', nombre: 'Ana', hasta: 5000 }];
    expect(anotarEfimero(l, pt('ana', 10), 0)).toBe(l);
  });
});

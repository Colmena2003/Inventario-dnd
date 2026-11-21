import { describe, expect, it } from 'vitest';
import { anotarEfimero, ESCRIBIENDO_MS, presentesDe, textoEscribiendo, type Escribiendo } from './presencia';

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

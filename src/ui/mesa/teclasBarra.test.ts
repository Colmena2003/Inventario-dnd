// Las teclas de la barra de mano, la ficha que lleva el Máster en ella y la vida escrita en el menú de una ficha.

import { describe, expect, it } from 'vitest';
import { actorDeBarra } from '../../store/enMano';
import { cuantasAlTeclear, leerVida } from './CapaFichas';
import { teclaDeColumna, teclaPedida } from './teclasBarra';

const tecla = (code: string, mas: Partial<KeyboardEvent> = {}) => teclaPedida({ code, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...mas });

describe('teclas de la barra de mano', () => {
  it('las diez primeras casillas de la fila de arriba, del 1 al 0', () => {
    expect([0, 8, 9, 10].map((c) => teclaDeColumna(0, c))).toEqual(['1', '9', '0', undefined]);
    expect(teclaDeColumna(1, 0)).toBeUndefined();
  });
  it('con Mayús son las armas; con Ctrl, Alt o mantenida, nada', () => {
    expect(tecla('Digit3')).toEqual({ arma: false, n: '3' });
    expect(tecla('Digit1', { shiftKey: true })).toEqual({ arma: true, n: '1' });
    expect(tecla('Digit1', { ctrlKey: true })).toBeNull();
    expect(tecla('Digit1', { repeat: true })).toBeNull();
    expect(tecla('KeyA')).toBeNull();
  });
});

describe('la ficha en mano del Máster', () => {
  it('vale para el turno en que se eligió y luego vuelve a quien actúa', () => {
    expect(actorDeBarra({ actorId: 'lobo', turno: 'ana' }, 'ana')).toBe('lobo');
    expect(actorDeBarra({ actorId: 'lobo', turno: 'ana' }, 'bea')).toBe('bea');
    expect(actorDeBarra({ actorId: 'lobo', turno: null }, null)).toBe('lobo');
    expect(actorDeBarra(null, null)).toBeNull();
  });
});

describe('la vida escrita en el menú', () => {
  it('una cifra es daño y con + es curación', () => {
    expect([leerVida('7'), leerVida('-7'), leerVida(' + 5 ')]).toEqual([-7, -7, 5]);
    expect([leerVida(''), leerVida('0'), leerVida('2d6'), leerVida('12345')]).toEqual([null, null, null, null]);
  });
});

describe('cuántas criaturas, tecleando', () => {
  it('junta cifras hasta veinte y, si se pasa, empieza de nuevo', () => {
    expect([cuantasAlTeclear('', '5'), cuantasAlTeclear('1', '2'), cuantasAlTeclear('2', '0'), cuantasAlTeclear('2', '5'), cuantasAlTeclear('', '0'), cuantasAlTeclear('5', '0')])
      .toEqual(['5', '12', '20', '5', '', '5']);
  });
});

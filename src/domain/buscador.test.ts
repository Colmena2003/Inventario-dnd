import { describe, expect, it } from 'vitest';
import { buscar } from './buscador';

const x = (texto: string, claves?: string) => ({ id: texto, texto, ...(claves ? { claves } : {}) });
const nombres = (l: { texto: string }[]) => l.map((y) => y.texto);

describe('buscar (Ctrl + K)', () => {
  it('sin nada escrito no encuentra nada', () => {
    expect(buscar([x('Sigilo')], '  ')).toEqual([]);
  });
  it('no mira mayúsculas ni acentos', () => {
    expect(nombres(buscar([x('Percepción'), x('Sigilo')], 'PERCEPCION'))).toEqual(['Percepción']);
  });
  it('primero lo que empieza por lo buscado, luego otra palabra, luego por dentro y al final las claves', () => {
    const l = [x('Aturdir', 'fuego'), x('Contrafuego'), x('Bola de fuego'), x('Fuego feérico')];
    expect(nombres(buscar(l, 'fuego'))).toEqual(['Fuego feérico', 'Bola de fuego', 'Contrafuego', 'Aturdir']);
  });
  it('tienen que estar todas las palabras, en cualquier orden', () => {
    expect(nombres(buscar([x('Salvación de Destreza'), x('Destreza')], 'des salv'))).toEqual(['Salvación de Destreza']);
  });
  it('respeta el tope y el orden de llegada a igualdad', () => {
    expect(nombres(buscar([x('Lobo 1'), x('Lobo 2'), x('Lobo 3')], 'lobo', 2))).toEqual(['Lobo 1', 'Lobo 2']);
  });
});

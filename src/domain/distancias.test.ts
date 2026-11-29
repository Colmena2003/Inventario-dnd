import { describe, expect, it } from 'vitest';
import { casillasDe, piesDe, tamanoDe, textoEnPies } from './distancias';

describe('distancias en pies', () => {
  it('pasa metros a pies como en el manual', () => {
    expect(piesDe(1.5)).toBe(5);
    expect(piesDe(18)).toBe(60);
    expect(piesDe(36)).toBe(120);
  });

  it('cambia las distancias de un texto y deja lo demás', () => {
    expect(textoEnPies('18 m')).toBe('60 pies');
    expect(textoEnPies('1,5 m')).toBe('5 pies');
    expect(textoEnPies('1.5 m')).toBe('5 pies');
    expect(textoEnPies('6/18 m')).toBe('20/60 pies');
    expect(textoEnPies('Personal (cono de 4,5 m)')).toBe('Personal (cono de 15 pies)');
    expect(textoEnPies('Te teletransportas hasta 9 m')).toBe('Te teletransportas hasta 30 pies');
    expect(textoEnPies('1,5 km')).toBe('1 milla');
    expect(textoEnPies('Toque')).toBe('Toque');
    expect(textoEnPies('60 pies')).toBe('60 pies');
    expect(textoEnPies('2 minutos')).toBe('2 minutos');
    expect(textoEnPies('2d8 radiante y 1d8 más por nivel')).toBe('2d8 radiante y 1d8 más por nivel');
    expect(textoEnPies('a 3 m, 1d8 m')).toBe('a 10 pies, 1d8 m');
  });
});

describe('tamaño y espacio en el tablero', () => {
  it('casillas de 5 pies por tamaño, gargantuesco incluido', () => {
    const lado = (t: Parameters<typeof casillasDe>[0]) => casillasDe(t).ancho;
    expect(lado('diminuto')).toBe(0.5);
    expect(lado('mediano')).toBe(1);
    expect(lado('grande')).toBe(2);
    expect(lado('enorme')).toBe(3);
    expect(casillasDe('gargantuesco')).toEqual({ ancho: 4, largo: 4 });
  });
  it('lee el tamaño de textos del bestiario y de 5etools', () => {
    expect(tamanoDe('Gargantuesco')).toBe('gargantuesco');
    expect(tamanoDe('Huge')).toBe('enorme');
    expect(tamanoDe('G')).toBe('gargantuesco');
    expect(tamanoDe('Mediana o pequeña')).toBe('mediano');
    expect(tamanoDe('dragón')).toBeNull();
    expect(tamanoDe(undefined)).toBeNull();
  });
});

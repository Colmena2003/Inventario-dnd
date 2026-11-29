import { describe, expect, it } from 'vitest';
import { casillasDe, casillasEspacio, espacioDe, espacioDeTexto, piesDe, tamanoDe, textoEnPies, textoEspacio } from './distancias';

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
    expect(casillasDe('diminuto')).toBe(0.5);
    expect(casillasDe('mediano')).toBe(1);
    expect(casillasDe('grande')).toBe(2);
    expect(casillasDe('enorme')).toBe(3);
    expect(casillasDe('gargantuesco')).toBe(4);
  });
  it('el espacio propio pasa del 4×4 del gargantuesco', () => {
    expect(espacioDe('gargantuesco')).toEqual({ ancho: 20, largo: 20 });
    expect(espacioDe('gargantuesco', { ancho: 30, largo: 30 })).toEqual({ ancho: 30, largo: 30 });
    expect(casillasEspacio(espacioDe('gargantuesco', { ancho: 30, largo: 30 }))).toEqual({ ancho: 6, largo: 6 });
    expect(casillasEspacio({ ancho: 40, largo: 40 })).toEqual({ ancho: 8, largo: 8 });
    expect(casillasEspacio({ ancho: 20, largo: 60 })).toEqual({ ancho: 4, largo: 12 });
    expect(espacioDe(null)).toEqual({ ancho: 5, largo: 5 });
    expect(espacioDe('diminuto')).toEqual({ ancho: 2.5, largo: 2.5 });
  });
  it('lee el espacio de un texto en español o en inglés', () => {
    expect(espacioDeTexto('30')).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeTexto('30 pies')).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeTexto('20 × 40 pies')).toEqual({ ancho: 20, largo: 40 });
    expect(espacioDeTexto('40 x 20')).toEqual({ ancho: 20, largo: 40 });
    expect(espacioDeTexto('30 por 30 pies')).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeTexto('The kraken occupies a 30-by-30-foot space.')).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeTexto('Ocupa un espacio de 40 pies de lado.')).toEqual({ ancho: 40, largo: 40 });
    expect(espacioDeTexto('2,5 pies')).toEqual({ ancho: 2.5, largo: 2.5 });
    expect(espacioDeTexto('')).toBeNull();
    expect(espacioDeTexto('Mordisco. Alcance 10 pies.')).toBeNull();
    expect(espacioDeTexto('99999')).toBeNull();
    expect(textoEspacio({ ancho: 20, largo: 40 })).toBe('20 × 40 pies');
    expect(textoEspacio({ ancho: 30, largo: 30 })).toBe('30 pies');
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

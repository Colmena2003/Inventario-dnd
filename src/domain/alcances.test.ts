import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { leerAlcance, textoArea } from './alcances';

type H = { nombre: string; version: string; alcance?: string; descripcion?: string };
const lista = hechizos as unknown as H[];
const de = (nombre: string, version = '2024') => { const h = lista.find((x) => x.nombre === nombre && x.version === version)!; return leerAlcance(h.alcance, h.descripcion); };

describe('alcances y áreas con número (A2.7)', () => {
  it('los conjuros de siempre', () => {
    expect(de('Fireball')).toEqual({ tipo: 'distancia', pies: 150, area: { forma: 'esfera', pies: 20 } });
    expect(de('Lightning Bolt')).toEqual({ tipo: 'personal', area: { forma: 'linea', pies: 100, ancho: 5 } });
    expect(de('Burning Hands')).toEqual({ tipo: 'personal', area: { forma: 'cono', pies: 15 } });
    expect(de('Moonbeam')).toEqual({ tipo: 'distancia', pies: 120, area: { forma: 'cilindro', pies: 5, alto: 40 } });
    expect(de('Spirit Guardians')).toEqual({ tipo: 'personal', area: { forma: 'emanacion', pies: 15 } });
    expect(de('Spirit Guardians', '2014')).toEqual({ tipo: 'personal', area: { forma: 'radio', pies: 15 } });
    expect(de('Cloudkill', '2014')).toEqual({ tipo: 'distancia', pies: 120, area: { forma: 'esfera', pies: 20 } });
  });

  it('el área de la descripción en inglés, también la línea con su ancho', () => {
    expect(leerAlcance('120 pies', 'A stroke of lightning forming a line 100 feet long and 5 feet wide blasts out.')).toEqual({ tipo: 'distancia', pies: 120, area: { forma: 'linea', pies: 100, ancho: 5 } });
    expect(leerAlcance('1 milla')).toEqual({ tipo: 'distancia', pies: 5280 });
    expect(leerAlcance('Toque').tipo).toBe('toque');
  });

  it('se escribe en pies', () => {
    expect(textoArea({ forma: 'esfera', pies: 20 })).toBe('esfera de 20 pies de radio');
    expect(textoArea({ forma: 'linea', pies: 100, ancho: 5 })).toBe('línea de 100 × 5 pies');
    expect(textoArea({ forma: 'cilindro', pies: 5, alto: 40 })).toBe('cilindro de 5 pies de radio y 40 de alto');
    expect(textoArea({ forma: 'radio', pies: 5280 * 5 })).toBe('radio de 5 millas');
  });

  it('todo el compendio: cada alcance se entiende y muchos conjuros traen área', () => {
    const leidos = lista.map((h) => ({ h, a: leerAlcance(h.alcance, h.descripcion) }));
    const raros = leidos.filter(({ h, a }) => a.tipo === 'especial' && !/especial|special/i.test(h.alcance ?? ''));
    expect(raros.map(({ h }) => `${h.nombre}: ${h.alcance}`)).toEqual([]);
    expect(leidos.filter(({ a }) => a.tipo === 'distancia').every(({ a }) => (a.pies ?? 0) > 0)).toBe(true);
    // Trinquete: no debe bajar (hoy, 266 con área)
    expect(leidos.filter(({ a }) => a.area).length).toBeGreaterThanOrEqual(266);
  });
});

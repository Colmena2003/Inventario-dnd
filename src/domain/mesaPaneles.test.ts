import { describe, expect, it } from 'vitest';
import { alternarPanel, leerPaneles, margenesLienzo, MEDIDAS, MEDIDAS_COMPACTO, PANELES, PANELES_INICIALES } from './mesaPaneles';

describe('paneles de la Mesa (A5.1)', () => {
  it('la primera vez, todo abierto menos el diario', () => {
    expect(leerPaneles(null)).toEqual(PANELES_INICIALES);
    expect(PANELES_INICIALES.diario).toBe(false);
  });

  it('lee lo guardado y rellena lo que falte o esté mal', () => {
    expect(leerPaneles(JSON.stringify({ iniciativa: false, diario: true }))).toEqual({ ...PANELES_INICIALES, iniciativa: false, diario: true });
    expect(leerPaneles(JSON.stringify({ grupo: 'si', barra: 0, otro: true }))).toEqual(PANELES_INICIALES);
    expect(leerPaneles('{roto')).toEqual(PANELES_INICIALES);
    expect(leerPaneles('[true]')).toEqual(PANELES_INICIALES);
  });

  it('alternar cambia solo ese panel y no toca el original', () => {
    const p = { ...PANELES_INICIALES };
    const q = alternarPanel(p, 'barra');
    expect(q.barra).toBe(false);
    expect(p.barra).toBe(true);
    expect(alternarPanel(q, 'barra')).toEqual(p);
  });

  it('cada panel tiene su lado', () => {
    expect(new Set(PANELES.map((x) => x.id)).size).toBe(PANELES.length);
    expect(PANELES.find((x) => x.id === 'iniciativa')?.lado).toBe('arriba');
    expect(PANELES.find((x) => x.id === 'barra')?.lado).toBe('abajo');
  });

  it('el lienzo crece al plegar; la derecha solo se pliega con grupo y diario cerrados', () => {
    const abierto = margenesLienzo(PANELES_INICIALES);
    expect(abierto).toEqual({ arriba: MEDIDAS.iniciativa.abierto, izquierda: MEDIDAS.herramientas.abierto, derecha: MEDIDAS.derecha.abierto, abajo: MEDIDAS.barra.abierto });
    const cerrado = margenesLienzo({ iniciativa: false, herramientas: false, grupo: false, diario: false, barra: false });
    expect(cerrado).toEqual({ arriba: 30, izquierda: 30, derecha: 30, abajo: 30 });
    expect(margenesLienzo({ ...PANELES_INICIALES, grupo: false, diario: true }).derecha).toBe(MEDIDAS.derecha.abierto);
  });

  it('en tableta la derecha no quita sitio al lienzo y la barra es más alta', () => {
    const c = margenesLienzo(PANELES_INICIALES, true);
    expect(c.derecha).toBe(MEDIDAS_COMPACTO.derecha.abierto);
    expect(c.derecha).toBeLessThan(MEDIDAS.derecha.abierto);
    expect(c.abajo).toBe(MEDIDAS_COMPACTO.barra.abierto);
    expect(c.abajo).toBeGreaterThan(MEDIDAS.barra.abierto);
    expect(margenesLienzo(PANELES_INICIALES, false)).toEqual(margenesLienzo(PANELES_INICIALES));
  });
});

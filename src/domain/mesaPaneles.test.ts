import { describe, expect, it } from 'vitest';
import { ALTO_BARRA, ALTO_BARRA_COMPACTO, alternarPanel, altoBarra, leerPaneles, ordenDesdeTurno, PANELES, PANELES_INICIALES } from './mesaPaneles';

describe('composición del tablero (A5.1)', () => {
  it('la primera vez, la barra abierta y la cuadrícula a la vista', () => {
    expect(leerPaneles(null)).toEqual(PANELES_INICIALES);
    expect(PANELES_INICIALES).toEqual({ barra: true, cuadricula: true });
  });

  it('lee lo guardado y rellena lo que falte o esté mal (también lo de la versión de paneles)', () => {
    expect(leerPaneles(JSON.stringify({ barra: false }))).toEqual({ ...PANELES_INICIALES, barra: false });
    expect(leerPaneles(JSON.stringify({ iniciativa: false, grupo: true, diario: true, barra: false }))).toEqual({ barra: false, cuadricula: true });
    expect(leerPaneles(JSON.stringify({ cuadricula: 'no', barra: 0 }))).toEqual(PANELES_INICIALES);
    expect(leerPaneles('{roto')).toEqual(PANELES_INICIALES);
    expect(leerPaneles('[true]')).toEqual(PANELES_INICIALES);
  });

  it('alternar cambia solo ese y no toca el original', () => {
    const p = { ...PANELES_INICIALES };
    const q = alternarPanel(p, 'barra');
    expect(q).toEqual({ barra: false, cuadricula: true });
    expect(p.barra).toBe(true);
    expect(alternarPanel(q, 'barra')).toEqual(p);
    expect(new Set(PANELES.map((x) => x.id)).size).toBe(PANELES.length);
  });

  it('plegar la barra le da su sitio al mapa; en tableta es más alta', () => {
    expect(altoBarra(PANELES_INICIALES)).toBe(ALTO_BARRA.abierta);
    expect(altoBarra({ ...PANELES_INICIALES, barra: false })).toBe(ALTO_BARRA.plegada);
    expect(ALTO_BARRA.plegada).toBeLessThan(ALTO_BARRA.abierta);
    expect(altoBarra(PANELES_INICIALES, true)).toBe(ALTO_BARRA_COMPACTO.abierta);
    expect(ALTO_BARRA_COMPACTO.abierta).toBeGreaterThan(ALTO_BARRA.abierta);
  });
});

describe('la cinta de iniciativa avanza con el turno', () => {
  const orden = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const ids = (r: { item: { id: string }; vuelta: boolean }[]) => r.map((x) => `${x.item.id}${x.vuelta ? '*' : ''}`).join(' ');

  it('empieza por quien actúa; los que ya actuaron, tras la ronda siguiente', () => {
    expect(ids(ordenDesdeTurno(orden, 'c'))).toBe('c d a* b*');
    expect(ids(ordenDesdeTurno(orden, 'd'))).toBe('d a* b* c*');
  });

  it('con el primero, sin turno o con un turno desconocido, el orden tal cual', () => {
    expect(ids(ordenDesdeTurno(orden, 'a'))).toBe('a b c d');
    expect(ids(ordenDesdeTurno(orden, null))).toBe('a b c d');
    expect(ids(ordenDesdeTurno(orden, 'x'))).toBe('a b c d');
    expect(ordenDesdeTurno([], 'a')).toEqual([]);
  });
});

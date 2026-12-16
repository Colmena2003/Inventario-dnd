import { describe, expect, it } from 'vitest';
import { NOVEDADES, ordenarNovedades, type Novedad } from './novedades';

// Las entradas sueltas con la ruta de su archivo, para comprobar que el nombre es el id
const ARCHIVOS = import.meta.glob<Novedad>('./novedades/*.ts', { eager: true, import: 'default' });

describe('novedades', () => {
  it('van de la más nueva a la más vieja', () => {
    expect(NOVEDADES.map((n) => n.id)).toEqual(ordenarNovedades(NOVEDADES).map((n) => n.id));
  });

  it('ningún id se repite', () => {
    const ids = NOVEDADES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('cada entrada tiene título y al menos un cambio', () => {
    for (const n of NOVEDADES) {
      expect(n.titulo.trim(), n.id).not.toBe('');
      expect(n.cambios.length, n.id).toBeGreaterThan(0);
    }
  });

  it('cada archivo suelto se llama como su id, con fecha y hora', () => {
    for (const [ruta, n] of Object.entries(ARCHIVOS)) {
      expect(n.id, ruta).toMatch(/^\d{4}-\d{2}-\d{2}-\d{4}$/);
      expect(ruta).toBe(`./novedades/${n.id}.ts`);
    }
  });

  it('una entrada suelta de hoy queda por encima de las de antes', () => {
    const vieja: Novedad = { id: '2026-11-30z', titulo: 'a', cambios: [] };
    const nueva: Novedad = { id: '2026-12-01-0900', titulo: 'b', cambios: [] };
    expect(ordenarNovedades([vieja, nueva]).map((n) => n.id)).toEqual(['2026-12-01-0900', '2026-11-30z']);
  });
});

describe('ids de novedades para el punto de Ajustes', () => {
  it('son los de las entradas sueltas, de la más nueva a la más vieja', async () => {
    const { default: ids } = await import('virtual:ids-novedades');
    expect(ids).toEqual(ordenarNovedades(Object.values(ARCHIVOS)).map((n) => n.id));
    expect(ids[0]).toBe(NOVEDADES[0].id);
  });
});

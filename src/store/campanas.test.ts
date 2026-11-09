import { beforeEach, describe, expect, it, vi } from 'vitest';
import { conocidas, guardarRol, idsCompartidos, listarCampanas, olvidarConocida, recordarConocida } from './campanas';

/** Supabase de mentira: solo hace falta saber qué códigos se piden. */
const pedidos = vi.hoisted(() => [] as string[][]);
vi.mock('./sincro', () => ({
  supabaseDisponible: true,
  listarParties: async (ids: string[]) => {
    pedidos.push(ids);
    return ids.map((id) => ({ id, actualizado: '2026-11-09T10:00:00Z', party: { nombre: `Campaña ${id}` }, personajes: [] }));
  },
}));

/** Un localStorage de mentira (las pruebas corren en Node). */
function almacenFalso() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    clear: () => m.clear(),
  };
}

beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = almacenFalso();
});

describe('campañas que conoce este navegador', () => {
  it('quita repetidas, huecos y las que solo están en este navegador', () => {
    expect(idsCompartidos(['ABC123', 'local-1a2b3c4d', 'ABC123'], [null, undefined, 'XYZ789'])).toEqual(['ABC123', 'XYZ789']);
  });

  it('un navegador nuevo no conoce ninguna: las de los demás no le salen', () => {
    expect(conocidas()).toEqual([]);
  });

  it('la primera vez recuerda aquellas en las que ya había elegido quién era', () => {
    guardarRol('ABC123', { tipo: 'dm' });
    guardarRol('local-1a2b3c4d', { tipo: 'dm' });
    localStorage.setItem('cofre:party', JSON.stringify('QWE456'));
    expect(conocidas().sort()).toEqual(['ABC123', 'QWE456']);
  });

  it('recuerda la campaña al entrar con su código y la olvida al quitarla', () => {
    recordarConocida('ABC123');
    recordarConocida('ABC123');
    recordarConocida('XYZ789');
    expect(conocidas()).toEqual(['ABC123', 'XYZ789']);
    guardarRol('XYZ789', { tipo: 'espectador' });
    olvidarConocida('XYZ789');
    expect(conocidas()).toEqual(['ABC123']);
    expect(localStorage.getItem('cofre:rol:XYZ789')).toBeNull();
  });

  it('la pantalla de inicio pide solo las suyas y la del enlace de invitación', async () => {
    pedidos.length = 0;
    recordarConocida('ABC123');
    const l = await listarCampanas('INV999');
    expect(pedidos).toEqual([['ABC123', 'INV999']]);
    expect(l.map((c) => c.id).sort()).toEqual(['ABC123', 'INV999']);
  });

  it('sin campañas ni invitación no pide nada a Supabase', async () => {
    pedidos.length = 0;
    expect(await listarCampanas(null)).toEqual([]);
    expect(pedidos).toEqual([[]]);
  });
});

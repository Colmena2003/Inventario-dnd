import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Estado } from '../domain/tipos';

/** Una tabla `parties` de mentira: guarda solo si la versión coincide, como la de verdad. */
function tablaFalsa() {
  const fila = { estado: { party: { nombre: 'x' }, personajes: [], n: 0 } as unknown as Estado, version: 1 };
  const guardados: Estado[] = [];
  let fallar = false;
  const from = () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => (fallar ? { data: null, error: { message: 'red' } } : { data: { ...fila }, error: null }) }) }),
    update: (v: { estado: Estado; version: number }) => ({
      eq: () => ({
        eq: (_c: string, version: number) => ({
          select: async () => {
            if (fallar) return { data: null, error: { message: 'red' } };
            if (version !== fila.version) return { data: [], error: null };
            fila.estado = v.estado; fila.version = v.version; guardados.push(v.estado);
            return { data: [{ version: v.version }], error: null };
          },
        }),
      }),
    }),
  });
  const canal = { on: () => canal, subscribe: () => canal, send: async () => {} };
  return {
    fila, guardados, fallar: (si: boolean) => { fallar = si; },
    cliente: { from, channel: () => canal, removeChannel: async () => {}, storage: { from: () => ({ list: async () => ({ data: [], error: null }) }) } },
  };
}

const suma = (n: number) => (e: Estado) => ({ ...e, n: (e as unknown as { n: number }).n + n }) as unknown as Estado;
const n = (e: Estado) => (e as unknown as { n: number }).n;

describe('Sala', () => {
  let t: ReturnType<typeof tablaFalsa>;
  const escuchadores: Record<string, () => void> = {};

  beforeEach(() => {
    vi.resetModules();
    t = tablaFalsa();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://falso.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'clave');
    vi.doMock('@supabase/supabase-js', () => ({ createClient: () => t.cliente }));
    vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' });
    vi.stubGlobal('window', { addEventListener: (k: string, f: () => void) => { escuchadores[k] = f; }, removeEventListener: () => {} });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  const abrir = async (emitir: (e: Estado, c: string, d?: boolean) => void = () => {}) => {
    const { Sala } = await import('./sincro');
    return (await Sala.abrir('ABC', emitir, (e) => e))!;
  };
  const esperarQue = async (si: () => boolean) => { for (let i = 0; i < 200 && !si(); i++) await new Promise((ok) => setTimeout(ok, 1)); };

  it('junta en un guardado lo que se pulsa mientras otro está en camino', async () => {
    const s = await abrir();
    for (let i = 0; i < 10; i++) s.aplicar(suma(1));
    await esperarQue(() => n(t.fila.estado) === 10);
    expect(n(t.fila.estado)).toBe(10);
    expect(t.guardados.length).toBeLessThanOrEqual(2);
    s.cerrar();
  });

  it('un cambio que ya no vale se descarta sin perder los demás', async () => {
    const descartes: boolean[] = [];
    const s = await abrir((_e, _c, d) => { if (d) descartes.push(true); });
    s.aplicar(suma(1));
    s.aplicar(() => { throw new Error('ya no vale'); });
    s.aplicar(suma(2));
    await esperarQue(() => n(t.fila.estado) === 3);
    expect(n(t.fila.estado)).toBe(3);
    expect(descartes.length).toBe(1);
    s.cerrar();
  });

  it('si otro guarda antes, repite sus cambios sobre lo nuevo', async () => {
    const s = await abrir();
    t.fila.estado = suma(100)(t.fila.estado);
    t.fila.version = 5;
    s.aplicar(suma(1));
    await esperarQue(() => n(t.fila.estado) === 101);
    expect(n(t.fila.estado)).toBe(101);
    expect(t.fila.version).toBe(6);
    s.cerrar();
  });

  it('un cambio que no cambia nada no gasta un guardado', async () => {
    const s = await abrir();
    s.aplicar((e) => e);
    await new Promise((ok) => setTimeout(ok, 5));
    expect(t.guardados).toHaveLength(0);
    expect(t.fila.version).toBe(1);
    s.cerrar();
  });

  it('un cambio sin red sigue pendiente y sale una sola vez al volver', async () => {
    const s = await abrir();
    t.fallar(true);
    s.aplicar(suma(1));
    await new Promise((ok) => setTimeout(ok, 5));
    expect(t.guardados).toHaveLength(0);
    t.fallar(false);
    escuchadores.online();
    // Lo que estuviera esperando el reintento de 3 s no se envía dos veces
    await new Promise((ok) => setTimeout(ok, 3300));
    expect(n(t.fila.estado)).toBe(1);
    expect(t.guardados).toHaveLength(1);
    s.cerrar();
  }, 10_000);
});

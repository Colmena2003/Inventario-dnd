import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FichaPnj } from '../domain/pnj';
import { borrarPnj, guardarPnj, leerPnj, listarPnj } from './pnj';

const local = { id: 'campana-local', local: true };
const otra = { id: 'otra-local', local: true };
const ficha = (nombre: string) => ({ via: 'creador', nombre, personaje: {}, equipo: [], borrador: {} }) as unknown as FichaPnj;

beforeEach(() => {
  const datos = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => { datos.set(k, v); },
  });
});

describe('PNJ en una campaña de este navegador', () => {
  it('crea, lista por nombre y lee cada ficha solo en su campaña', async () => {
    await guardarPnj(local, 'b', ficha('Vigía'));
    await guardarPnj(local, 'a', ficha('Ácaro gigante'));
    expect(await listarPnj(local)).toEqual([{ id: 'a', nombre: 'Ácaro gigante' }, { id: 'b', nombre: 'Vigía' }]);
    expect((await leerPnj(local, 'b')).version).toBe(1);
    expect(await listarPnj(otra)).toEqual([]);
    await expect(leerPnj(otra, 'b')).rejects.toThrow('Ficha no disponible');
  });

  it('en la lista, quien no tiene retrato lleva su token', async () => {
    const con = (nombre: string, personaje: object) => ({ ...ficha(nombre), personaje }) as unknown as FichaPnj;
    await guardarPnj(local, 'a', con('Capitana', { tokenUrl: 'https://x/t.webp' }));
    await guardarPnj(local, 'b', con('Herrero', { tokenUrl: 'https://x/t.webp', imagenUrl: 'https://x/i.webp' }));
    expect(await listarPnj(local)).toEqual([{ id: 'a', nombre: 'Capitana', tokenUrl: 'https://x/t.webp' }, { id: 'b', nombre: 'Herrero', imagenUrl: 'https://x/i.webp' }]);
  });

  it('solo actualiza desde la versión leída y no deja crear dos veces el mismo id', async () => {
    const f = ficha('Vigía');
    await guardarPnj(local, 'x', f);
    await expect(guardarPnj(local, 'x', f)).rejects.toThrow('versión');
    await guardarPnj(local, 'x', { ...f, nombre: 'Vigía de piedra' }, 1);
    await expect(guardarPnj(local, 'x', f, 1)).rejects.toThrow('versión');
    const fila = await leerPnj(local, 'x');
    expect(fila.version).toBe(2);
    expect(fila.ficha.nombre).toBe('Vigía de piedra');
  });

  it('borra una ficha sin tocar las demás', async () => {
    await guardarPnj(local, 'a', ficha('Tabernera'));
    await guardarPnj(local, 'b', ficha('Herrero'));
    await borrarPnj(local, 'a');
    expect(await listarPnj(local)).toEqual([{ id: 'b', nombre: 'Herrero' }]);
  });
});

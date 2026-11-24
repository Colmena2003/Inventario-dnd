import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fichaRapidaVacia } from '../domain/enemigos';
import { guardarEnemigo, leerEnemigo, listarEnemigos } from './enemigos';

const local = { id: 'campana-local', local: true };
const otra = { id: 'otra-local', local: true };

beforeEach(() => {
  const datos = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => { datos.set(k, v); },
  });
});

describe('fichas de enemigos en una campaña de este navegador', () => {
  it('crea, lista por nombre y lee cada ficha solo en su campaña', async () => {
    await guardarEnemigo(local, 'b', { ...fichaRapidaVacia(), nombre: 'Vigía' });
    await guardarEnemigo(local, 'a', { ...fichaRapidaVacia(), nombre: 'Ácaro gigante' });
    expect(await listarEnemigos(local)).toEqual([{ id: 'a', nombre: 'Ácaro gigante' }, { id: 'b', nombre: 'Vigía' }]);
    expect((await leerEnemigo(local, 'b')).version).toBe(1);
    expect(await listarEnemigos(otra)).toEqual([]);
    await expect(leerEnemigo(otra, 'b')).rejects.toThrow('Ficha no disponible');
  });

  it('solo actualiza desde la versión leída y no deja crear dos veces el mismo id', async () => {
    const f = { ...fichaRapidaVacia(), nombre: 'Vigía' };
    await guardarEnemigo(local, 'x', f);
    await expect(guardarEnemigo(local, 'x', f)).rejects.toThrow('versión');
    await guardarEnemigo(local, 'x', { ...f, nombre: 'Vigía de piedra' }, 1);
    await expect(guardarEnemigo(local, 'x', f, 1)).rejects.toThrow('versión');
    const fila = await leerEnemigo(local, 'x');
    expect(fila.version).toBe(2);
    expect(fila.ficha.nombre).toBe('Vigía de piedra');
  });
});

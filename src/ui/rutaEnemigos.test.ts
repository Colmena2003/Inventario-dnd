import { describe, expect, it } from 'vitest';
import type { Rol } from '../domain/roles';
import { accesoEnemigos } from './rutaEnemigos';

const dm: Rol = { tipo: 'dm' };
const jugador: Rol = { tipo: 'jugador', personajeId: 'pj-1' };
const compartida = { codigo: 'A', activa: { id: 'A', local: false }, cuentas: { esDm: true, rol: dm, hayDm: true } };

describe('acceso a la sección y a las rutas de fichas de enemigos', () => {
  it('exige el permiso y el rol activo de máster en la campaña abierta', () => {
    expect(accesoEnemigos(dm, compartida)).toBe(true);
    expect(accesoEnemigos(jugador, compartida)).toBe(false);
    expect(accesoEnemigos(dm, { ...compartida, cuentas: { ...compartida.cuentas, rol: jugador } })).toBe(false);
    expect(accesoEnemigos(dm, { ...compartida, cuentas: { ...compartida.cuentas, esDm: false } })).toBe(false);
  });
  it('deniega el acceso sin identidad verificada, en otra campaña y en modo local', () => {
    expect(accesoEnemigos(dm, { ...compartida, cuentas: null })).toBe(false);
    expect(accesoEnemigos(dm, { ...compartida, codigo: 'B' })).toBe(false);
    expect(accesoEnemigos(dm, { ...compartida, activa: { id: 'A', local: true } })).toBe(false);
  });
});

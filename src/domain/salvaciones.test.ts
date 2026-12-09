// A2.8: salvaciones de varios objetivos a la vez y la mitad (o nada) al superarlas.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { prepararInstancias } from './encuentro';
import { alSuperarDe, salvacionDe, segunSalvacion, tirarSalvacion, tirarSalvaciones } from './salvaciones';
import type { Estado } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const fijo = (n: number) => () => n;

const base = (): Estado => {
  const e = estadoInicial();
  e.bestiario = [{ id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', habilidades: [], botin: [], ca: 15, pv: 7, salvaciones: 'Des +4', creada: 1, actualizada: 1 }] as never;
  const r = prepararInstancias(e, 'c-gob', 2, { idBase: 'i-gob', modo: 'media' });
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, accion({ tipo: 'crear-instancias', instancias: r.instancias }, dm));
};

describe('salvaciones de varios objetivos (A2.8)', () => {
  it('lee qué pasa al superarla', () => {
    expect(alSuperarDe('mitad de daño')).toBe('mitad');
    expect(alSuperarDe('half as much damage')).toBe('mitad');
    expect(alSuperarDe('ningún daño')).toBe('nada');
    expect(alSuperarDe(undefined)).toBe('nada');
  });

  it('la mitad redondea hacia abajo; nada es 0', () => {
    expect(segunSalvacion(25, { car: 'des', cd: 15, total: 15, supera: true }, 'mitad')).toBe(12);
    expect(segunSalvacion(25, { car: 'des', cd: 15, total: 14, supera: false }, 'mitad')).toBe(25);
    expect(segunSalvacion(25, { car: 'des', cd: 15, total: 20, supera: true }, 'nada')).toBe(0);
  });

  it('cada objetivo con su bono: el personaje con su hoja, la criatura con su plantilla', () => {
    const e = base();
    const [pj] = e.personajes;
    const gob = e.instancias![0];
    const r = tirarSalvaciones(e, [pj.id, gob.id], 'des', 15, 'Bola de fuego', fijo(10));
    expect(r[gob.id]).toMatchObject({ car: 'des', cd: 15, total: 14, supera: false }); // 10 + 4
    expect(r[pj.id].total).toBe(10 + (tirarSalvacion(e, pj.id, 'des', 15, 'x', fijo(0))!.total));
    expect(Object.keys(r)).toHaveLength(2);
  });

  it('la tirada de una criatura lleva su nombre una vez (no también al final del motivo)', () => {
    const e = base();
    const gob = e.instancias![0];
    const s = tirarSalvacion(e, gob.id, 'des', 15, 'Salvación de DES · Telaraña (CD 15)', fijo(10))!;
    expect(s.tirada.nombre).toBe(gob.nombre);
    expect(s.tirada.motivo).toBe('Salvación de DES · Telaraña (CD 15)');
  });

  it('la aplicación guarda la salvación de cada uno y aplica lo que le toca', () => {
    const e = base();
    const [g1, g2] = e.instancias!;
    const s1 = { car: 'des' as const, cd: 15, total: 18, supera: true };
    const s2 = { car: 'des' as const, cd: 15, total: 9, supera: false };
    const despues = aplicarAccion(e, accion({ tipo: 'aplicar-dano', entradaId: 'apl-1', peticion: {
      tipoDano: 'fuego', objetivos: [{ id: g1.id, cantidad: segunSalvacion(6, s1, 'mitad'), salvacion: s1 }, { id: g2.id, cantidad: 6, salvacion: s2 }],
    } } as never, dm));
    const ap = despues.registro!.find((x) => x.id === 'apl-1') as { objetivos: { id: string; salvacion?: unknown; hecho?: number }[] };
    expect(ap.objetivos.map((o) => [o.hecho, (o.salvacion as { supera: boolean }).supera])).toEqual([[3, true], [6, false]]);
    // Una salvación imposible no vale
    expect(() => aplicarAccion(e, accion({ tipo: 'aplicar-dano', entradaId: 'apl-2', peticion: {
      objetivos: [{ id: g1.id, cantidad: 3, salvacion: { car: 'des', cd: 15, total: 9, supera: true } }],
    } } as never, dm))).toThrow(/salvación no vale/);
  });

  it('la salvación sale de la tarjeta del conjuro, si dice la CD', () => {
    const e: Estado = { ...base(), registro: [{ id: 'l1', fecha: 1, autor: 'x', tipo: 'lanzamiento', lanzamiento: { nombre: 'Bola de fuego', salvacion: { car: 'des', cd: 15, exito: 'mitad de daño' } } } as never] };
    expect(salvacionDe(e, 'l1')).toEqual({ car: 'des', cd: 15, alSuperar: 'mitad', nombre: 'Bola de fuego' });
    expect(salvacionDe(e, 'otra')).toBeNull();
    // El daño tirado desde la tarjeta
    const conDano: Estado = { ...e, registro: [{ id: 't1', fecha: 2, autor: 'x', tipo: 'tirada', respondeA: 'l1', tirada: {} } as never, ...e.registro!] };
    expect(salvacionDe(conDano, 't1')?.cd).toBe(15);
  });
});

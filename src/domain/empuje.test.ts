import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { esPlanEmpuje, planEmpuje } from './empuje';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const bicho = (id: string, tamano: string): Criatura => ({
  id, nombre: id, actitud: 'agresiva', tamano, pv: 30, botin: [], creada: 0, actualizada: 0, desafio: '1',
  caracteristicas: { fue: 14, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [],
});
const base = migrar(estadoInicial());
const [a, b] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

/** El brujo en (2,2), el lobo a 3 casillas a su derecha (5,2), el gigante abajo y el compañero lejos. */
function mesa(fichas: { fichaId: string; actorId: string; x: number; y: number }[] = []): Estado {
  let e: Estado = { ...base, bestiario: [bicho('lobo', 'Mediano'), bicho('gigante', 'Enorme')] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const l = prepararInstancias(e, 'lobo', 1, { idBase: 'l', ahora: 1 }), g = prepararInstancias(e, 'gigante', 1, { idBase: 'g', ahora: 1 });
  if (!l.ok || !g.ok) throw new Error('instancias');
  return hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: [...l.instancias, ...g.instancias], fichas: [
    { fichaId: 'fa', actorId: a.id, x: 2, y: 2 }, { fichaId: 'fl', actorId: 'l:0', x: 5, y: 2 }, { fichaId: 'fg', actorId: 'g:0', x: 2, y: 8 }, ...fichas,
  ] });
}
const plan = (e: Estado, objetivo: string, pies = 10, extra = {}) => planEmpuje(e, 'esc', a.id, objetivo, { pies, ...extra });

describe('empujar en línea recta (Explosión repulsiva, Push)', () => {
  it('10 pies hacia fuera son dos casillas en la misma dirección', () => {
    const p = plan(mesa(), 'l:0');
    expect(esPlanEmpuje(p) && p).toMatchObject({ de: { x: 5, y: 2 }, a: { x: 7, y: 2 }, camino: [{ x: 6, y: 2 }, { x: 7, y: 2 }], pies: 10 });
  });

  it('en diagonal sigue la línea (cada casilla 5 pies)', () => {
    const e = mesa([{ fichaId: 'fb', actorId: b.id, x: 4, y: 4 }]);
    const p = plan(e, b.id);
    expect(esPlanEmpuje(p) && p.a).toEqual({ x: 6, y: 6 });
  });

  it('atraer lo acerca y se para al llegar a ti', () => {
    const p = plan(mesa(), 'l:0', 20, { atraer: true });
    expect(esPlanEmpuje(p) && p).toMatchObject({ a: { x: 3, y: 2 }, pies: 10, motivo: 'Llega hasta ti: se mueve 10 pies' });
  });

  it('se para delante de otra ficha', () => {
    const e = mesa([{ fichaId: 'fb', actorId: b.id, x: 7, y: 2 }]);
    const p = plan(e, 'l:0');
    expect(esPlanEmpuje(p) && p).toMatchObject({ a: { x: 6, y: 2 }, pies: 5, motivo: 'Choca con otra criatura: se mueve 5 pies' });
  });

  it('se para en una pared', () => {
    let e = mesa();
    e = hacer(e, { tipo: 'poner-muros', escenaId: 'esc', muros: [{ id: 'm', p: [7, 0, 7, 10] } as never] });
    const p = plan(e, 'l:0');
    expect(esPlanEmpuje(p) && p).toMatchObject({ a: { x: 6, y: 2 }, pies: 5, motivo: 'Choca con una pared: se mueve 5 pies' });
  });

  it('2024: no a una criatura más grande que Grande', () => {
    expect(plan(mesa(), 'g:0', 10, { tamanoMax: 'grande' })).toEqual({ motivo: 'gigante 1 es demasiado grande' });
  });
});

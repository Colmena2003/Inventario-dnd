import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { costeHabilidad, economiaDe } from './economia';
import { migrar } from './objetos';
import { prepararRasgo } from './rasgosAuto';
import type { Estado, PuestoIniciativa } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = () => hacer(hacer(e0, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }), { tipo: 'empezar-combate' });

describe('economía de acción (A2.6)', () => {
  it('se marca y desmarca a mano; el movimiento, en pies enteros', () => {
    let e = hacer(combate(), { tipo: 'gastar', actorId: pj1.id, recurso: 'accion', gastado: true }, jug);
    e = hacer(e, { tipo: 'moverse', actorId: pj1.id, pies: 17.4 }, jug);
    expect(economiaDe(e, pj1.id)).toEqual({ accion: true, pies: 17 });
    e = hacer(e, { tipo: 'gastar', actorId: pj1.id, recurso: 'accion', gastado: false }, jug);
    e = hacer(e, { tipo: 'moverse', actorId: pj1.id, pies: 0 }, jug);
    expect(e.personajes[0].economia).toBeUndefined();
  });

  it('cada uno la suya; la de las criaturas, el DM', () => {
    const c: CuerpoAccion = { tipo: 'gastar', actorId: pj2.id, recurso: 'reaccion', gastado: true };
    expect(motivoAccion(e0, { ...c, quien: jug })).not.toBeNull();
    expect(motivoAccion(e0, { ...c, quien: dm })).toBeNull();
  });

  it('se recupera todo al empezar su turno (también la reacción gastada fuera de él)', () => {
    let e = combate();
    e = hacer(e, { tipo: 'gastar', actorId: pj1.id, recurso: 'accion', gastado: true });
    e = hacer(e, { tipo: 'gastar', actorId: pj1.id, recurso: 'reaccion', gastado: true });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(economiaDe(e, pj1.id)).toEqual({ accion: true, reaccion: true });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj2.id });
    expect(e.encuentro!.turno).toBe(pj1.id);
    expect(economiaDe(e, pj1.id)).toEqual({});
  });

  it('al acabar el combate nadie lleva nada gastado', () => {
    const e = hacer(hacer(combate(), { tipo: 'gastar', actorId: pj2.id, recurso: 'adicional', gastado: true }), { tipo: 'terminar-combate' });
    expect(e.personajes.every((p) => !p.economia)).toBe(true);
  });

  it('usar un rasgo con coste en combate lo gasta solo; fuera de combate, no', () => {
    const aldric = e0.personajes.find((p) => p.id === 'aldric')!;
    const imposicion = aldric.habilidades!.find((h) => h.nombre === 'Imposición de manos')!;
    const conCoste = (e: Estado): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === 'aldric' ? { ...p, habilidades: p.habilidades!.map((h) => (h.id === imposicion.id ? { ...h, coste: '1 acción' } : h)) } : p)) });
    expect(costeHabilidad(conCoste(e0), 'aldric', imposicion.id)).toBe('accion');
    const usar = (e0: Estado) => {
      const e = conCoste(e0);
      const herido = { ...e, personajes: e.personajes.map((p) => (p.id === pj2.id ? { ...p, pvActual: 1 } : p)) };
      const r = prepararRasgo(herido, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: pj2.id, puntos: 1 });
      if (!r.ok) throw new Error(r.motivo);
      return hacer(herido, { tipo: 'usar-rasgo', plan: r.plan, entrada: { id: 'x', fecha: 1, autor: 'Aldric', tipo: 'accion', texto: '' } });
    };
    expect(economiaDe(usar(combate()), 'aldric')).toEqual({ accion: true });
    expect(economiaDe(usar(e0), 'aldric')).toEqual({});
  });
});

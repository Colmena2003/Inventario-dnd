import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { automatico } from './automatismos';
import { migrar } from './objetos';
import { pendientesTurno } from './turnos';
import type { Estado, PuestoIniciativa } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const P = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = (e: Estado) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [P(pj1.id, 20), P(pj2.id, 10)] }), { tipo: 'empezar-combate' });

describe('ajustes de automatización (A5.7)', () => {
  it('todo encendido por defecto; se apaga uno a uno y solo lo decide el DM', () => {
    expect(automatico(e0, 'turnos')).toBe(true);
    const e = hacer(e0, { tipo: 'automatismo', cual: 'turnos', si: false });
    expect(automatico(e, 'turnos')).toBe(false);
    expect(automatico(e, 'concentracion')).toBe(true);
    expect(automatico(hacer(e, { tipo: 'automatismo', cual: 'turnos', si: true }), 'turnos')).toBe(true);
    expect(motivoAccion(e0, { tipo: 'automatismo', cual: 'turnos', si: false, quien: { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'x' } })).not.toBeNull();
  });

  it('sin la herramienta «Reglas automáticas», ninguno', () => {
    const e = hacer(e0, { tipo: 'herramientas', seleccion: { ...Object.fromEntries(Object.keys(e0.party.reglas?.herramientas ?? {}).map((k) => [k, true])), automatizacion: false } as never });
    expect(automatico(e, 'concentracion')).toBe(false);
  });

  it('con «lo que acaba en cada turno» apagado, nada acaba solo al pasar el turno', () => {
    let e = combate(hacer(e0, { tipo: 'automatismo', cual: 'turnos', si: false }));
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: { id: 'ef', nombre: 'Guía', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [] } });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj2.id });
    expect(e.personajes.find((p) => p.id === pj1.id)!.efectos!.map((x) => x.nombre)).toContain('Guía');
  });

  it('con «pedir las salvaciones del turno» apagado, no se piden', () => {
    const conCond = (e: Estado) => hacer(e, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['Paralizado'], detalle: { desde: 1, salvacion: { car: 'sab', cd: 15, cuando: 'fin' } } });
    expect(pendientesTurno(conCond(combate(e0)))).toHaveLength(1);
    expect(pendientesTurno(conCond(combate(hacer(e0, { tipo: 'automatismo', cual: 'pendientesTurno', si: false }))))).toHaveLength(0);
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { automatico, modoAutomatismo } from './automatismos';
import { gastoAPreguntar, gastarPorHabilidad, economiaDe } from './economia';
import { crearTirada } from './dados';
import { migrar } from './objetos';
import { pendientesTurno } from './turnos';
import { pierdeConcentracion } from './pedidas';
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

  it('«pedir confirmación» solo donde se puede preguntar; vuelve a «sola» sin guardar nada', () => {
    let e = hacer(e0, { tipo: 'automatismo', cual: 'concentracion', modo: 'confirmar' });
    expect(modoAutomatismo(e, 'concentracion')).toBe('confirmar');
    expect(automatico(e, 'concentracion')).toBe(false);
    expect(() => hacer(e, { tipo: 'automatismo', cual: 'turnos', modo: 'confirmar' })).toThrow('no puede pedir confirmación');
    e = hacer(e, { tipo: 'automatismo', cual: 'concentracion', modo: 'auto' });
    expect(e.party.reglas?.automatismos).toEqual({});
    expect(modoAutomatismo(hacer(e0, { tipo: 'automatismo', cual: 'gastoAccion', modo: 'apagado' }), 'gastoAccion')).toBe('apagado');
  });

  it('el gasto de la acción, preguntando: se pregunta en combate y se gasta solo si dice que sí', () => {
    const conCoste = (e: Estado): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, habilidades: [...(p.habilidades ?? []), { id: 'h-x', nombre: 'Golpe', tipo: 'rasgo', coste: '1 acción adicional' }] } : p)) } as Estado);
    const e = conCoste(combate(hacer(e0, { tipo: 'automatismo', cual: 'gastoAccion', modo: 'confirmar' })));
    expect(gastoAPreguntar(e, pj1.id, 'h-x')).toBe('adicional');
    expect(gastoAPreguntar(conCoste(combate(e0)), pj1.id, 'h-x')).toBeNull();
    expect(economiaDe(gastarPorHabilidad(e, pj1.id, 'h-x', false), pj1.id)).toEqual({});
    expect(economiaDe(gastarPorHabilidad(e, pj1.id, 'h-x', true), pj1.id)).toEqual({ adicional: true });
  });

  it('la salvación de concentración, preguntando: la pide su propio jugador (otra cosa, no) y se ve si la falla', () => {
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Jugadora' };
    const datos = { que: { tipo: 'salvacion' as const, car: 'con' as const }, cd: 12, a: [pj1.id], motivo: 'Concentración en Bendecir', concentracion: 'Bendecir' };
    expect(motivoAccion(e0, { tipo: 'pedir-tirada', entradaId: 'p', datos, quien: jug })).toBeNull();
    expect(motivoAccion(e0, { tipo: 'pedir-tirada', entradaId: 'p', datos: { ...datos, a: [pj2.id] }, quien: jug })).not.toBeNull();
    expect(motivoAccion(e0, { tipo: 'pedir-tirada', entradaId: 'p', datos: { ...datos, concentracion: undefined }, quien: jug })).not.toBeNull();
    expect(() => hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p', datos: { ...datos, que: { tipo: 'salvacion', car: 'sab' } } })).toThrow('salvación de CON');
    let e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p', datos }, jug);
    const x = e.registro!.find((y) => y.id === 'p')!;
    expect(x).toMatchObject({ tipo: 'pedida', concentracion: 'Bendecir', quien: pj1.id, autor: 'Jugadora', cd: 12 });
    const tirada = crearTirada({ quien: pj1.id, nombre: 'X', seleccion: { 20: 1 }, modificador: 0, motivo: 'Salvación de CON' } as never, () => 5);
    e = hacer(e, { tipo: 'responder-tirada', entradaId: 'p', personajeId: pj1.id, tirada }, jug);
    const y = e.registro!.find((z) => z.id === 'p')!;
    expect(y.tipo === 'pedida' && pierdeConcentracion(y, pj1.id)).toBe(true);
  });
});

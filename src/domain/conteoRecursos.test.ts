// Lo que gasta cada cosa en combate (economía de acción): atacar con un arma, lanzar un conjuro a mano, gastar un uso
// de un rasgo, usar un objeto; que la Oleada de acción no se quede si los turnos van a mano; que rehacer un turno ya
// jugado no devuelva la acción; y que Correr y compañía se puedan deshacer.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { costeObjeto, economiaDe, gastarPorObjeto, recursoDe } from './economia';
import { DESHACIBLES } from './deshacer';
import { migrar } from './objetos';
import type { EfectoTemporal, Estado, HabilidadPj, PuestoIniciativa } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = (e = e0) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }), { tipo: 'empezar-combate' });

const conHabilidad = (e: Estado, h: HabilidadPj): Estado => ({
  ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, habilidades: [...(p.habilidades ?? []), h] } : p)),
});
const rasgo: HabilidadPj = { id: 'h-prueba', nombre: 'Rasgo de prueba', coste: 'Acción adicional', usosMax: 2 };
const conjuro = { id: 'h-conjuro', nombre: 'Conjuro de prueba', coste: '1 acción', usosMax: 2, conjuro: { nivel: 1, innato: true } } as HabilidadPj;

describe('conteo de recursos en combate', () => {
  it('el primer ataque con arma del turno gasta la acción; los siguientes van dentro de la misma', () => {
    let e = combate();
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(recursoDe(e, pj1.id, 'accion').gastadas).toBe(1);
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(recursoDe(e, pj1.id, 'accion').gastadas).toBe(1);
    expect(economiaDe(e, pj1.id).ataques).toBe(2);
    // Fuera de combate no se lleva la cuenta
    expect(economiaDe(hacer(e0, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' }), pj1.id)).toEqual({});
    expect(DESHACIBLES.has('atacar-arma')).toBe(true);
  });

  it('gastar un uso a mano gasta lo que cuesta el rasgo; devolverlo no toca la acción', () => {
    let e = combate(conHabilidad(e0, rasgo));
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: rasgo.id, delta: -1 });
    expect(recursoDe(e, pj1.id, 'adicional').gastadas).toBe(1);
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: rasgo.id, delta: 1 });
    expect(recursoDe(e, pj1.id, 'adicional').gastadas).toBe(1);
  });

  it('lanzar un conjuro a mano gasta su acción', () => {
    let e = combate(conHabilidad(e0, conjuro));
    e = hacer(e, { tipo: 'gastar-conjuro', personajeId: pj1.id, habilidadId: conjuro.id, con: { nivel: 1 } });
    expect(recursoDe(e, pj1.id, 'accion').gastadas).toBe(1);
  });

  it('usar un objeto: una acción, o la adicional si lo dice su texto (pociones de 2024)', () => {
    expect(costeObjeto({ descripcion: 'You regain 2d4 + 2 hit points when you drink this potion.' })).toBe('accion');
    expect(costeObjeto({ descripcion: 'As a Bonus Action, you can drink it or administer it to another creature.' })).toBe('adicional');
    const e = gastarPorObjeto(combate(), pj1.id, { descripcion: 'As a Bonus Action, you can drink it.' } as never);
    expect(recursoDe(e, pj1.id, 'adicional').gastadas).toBe(1);
    expect(recursoDe(e, pj1.id, 'accion').gastadas).toBe(0);
  });

  it('la Oleada de acción acaba al empezar su turno aunque los turnos vayan a mano', () => {
    const aMano: Estado = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, automatismos: { ...e0.party.reglas?.automatismos, turnos: false } } } };
    const oleada: EfectoTemporal = { id: 'ef-oleada', nombre: 'Oleada de acción', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'acciones', valor: 1 }] } as EfectoTemporal;
    let e = combate(aMano);
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, efectos: [...(p.efectos ?? []), oleada] } : p)) };
    expect(recursoDe(e, pj1.id, 'accion').max).toBe(2);
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj2.id });
    expect(recursoDe(e, pj1.id, 'accion').max).toBe(1);
  });

  it('volver un turno atrás y otra vez adelante no devuelve lo gastado', () => {
    let e = combate();
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    e = hacer(e, { tipo: 'gastar', actorId: pj2.id, recurso: 'reaccion', gastado: true });
    e = hacer(e, { tipo: 'gastar', actorId: pj2.id, recurso: 'accion', gastado: true });
    e = hacer(e, { tipo: 'cambiar-turno', dir: -1, desde: pj2.id });
    expect(e.encuentro?.turno).toBe(pj1.id);
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(e.encuentro?.turno).toBe(pj2.id);
    expect(recursoDe(e, pj2.id, 'accion').gastadas).toBe(1);
    // Un turno nuevo de verdad sí lo recupera todo
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj2.id });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(e.encuentro?.ronda).toBe(2);
    expect(recursoDe(e, pj2.id, 'accion').gastadas).toBe(0);
  });

  it('Correr, Esquivar y las demás acciones comunes se pueden deshacer', () => {
    expect(DESHACIBLES.has('accion-comun')).toBe(true);
  });
});

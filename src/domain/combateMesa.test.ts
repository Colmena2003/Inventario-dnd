import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES } from './deshacer';
import { actoresParaCombate, centroDeActor, criaturasConGuarida, cruzaGuarida, esperandoDe, huecoGuarida, pendientesPara, salvacionesAlAcabar, tiempoRestante, turnosHasta } from './combateMesa';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, habilidades: [], botin: [], creada: 0, actualizada: 0 };
const dragon: Criatura = {
  id: 'dragon', nombre: 'Dragón rojo', actitud: 'agresiva', tamano: 'Enorme', pv: 200, botin: [], creada: 0, actualizada: 0,
  habilidades: [{ id: 'g', tipo: 'legendaria', nombre: 'Acciones de guarida', descripcion: 'En la iniciativa 20…' }],
};
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo, dragon] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

function preparada(): Estado {
  const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  const p = prepararInstancias(e, 'lobo', 2, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 2, y: 3 },
      { fichaId: 'f2', actorId: pj2.id, x: 3, y: 3 },
      { fichaId: 'l1', actorId: 'i:0', x: 10, y: 4 },
      { fichaId: 'l2', actorId: 'i:1', x: 11, y: 4, oculta: true },
    ],
  });
}

const puesto = (id: string, iniciativa: number, tipo: PuestoIniciativa['tipo'] = 'personaje'): PuestoIniciativa => ({ id, tipo, iniciativa, desempate: 0 });

describe('combate en el tablero (M-4)', () => {
  it('añadir al combate: de fichas a actores, sin repetir y separando los que ya están', () => {
    const e = preparada();
    const conOrden = { ...e, encuentro: { activo: false, ronda: 0, turno: null, orden: [puesto(pj1.id, 12)] } };
    expect(actoresParaCombate(conOrden, ['f1', 'l1', 'l1', 'nada', 'f2'])).toEqual({ nuevos: ['i:0', pj2.id], yaEstan: [pj1.id] });
  });

  it('la cámara va al centro de la ficha, salvo que quien mira no pueda verla', () => {
    const e = preparada();
    expect(centroDeActor(e, 'esc', pj1.id, false)).toEqual({ x: 2.5, y: 3.5 });
    expect(centroDeActor(e, 'esc', 'i:1', false)).toBeNull();
    expect(centroDeActor(e, 'esc', 'i:1', true)).toEqual({ x: 11.5, y: 4.5 });
    expect(centroDeActor(e, 'otra', pj1.id, true)).toBeNull();
    expect(centroDeActor(e, 'esc', null, true)).toBeNull();
  });

  it('lo pendiente: el jugador solo ve lo de sus personajes', () => {
    const e = preparada();
    const conPendiente: Estado = {
      ...e,
      personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, pvActual: 0, muerte: { exitos: 0, fallos: 0 } } : p)),
      encuentro: { activo: true, ronda: 1, turno: pj1.id, turnoDesde: 5, orden: [puesto(pj1.id, 12), puesto(pj2.id, 8)] },
    };
    const todo = pendientesPara(conPendiente, { esDm: true, personajes: [] });
    expect(todo.map((p) => p.tipo)).toContain('muerte');
    expect(pendientesPara(conPendiente, { esDm: false, personajes: [pj1.id] })).toEqual(todo);
    expect(pendientesPara(conPendiente, { esDm: false, personajes: [pj2.id] })).toEqual([]);
  });

  it('la guarida: se ve sola por el bloque de la criatura', () => {
    let e = preparada();
    const p = prepararInstancias(e, 'dragon', 1, { idBase: 'd', ahora: 1000 });
    if (!p.ok) throw new Error(p.motivo);
    e = { ...e, instancias: [...(e.instancias ?? []), ...p.instancias] };
    const dId = p.instancias[0].id;
    e = { ...e, encuentro: { activo: true, ronda: 1, turno: null, orden: [puesto(dId, 22, 'criatura'), puesto('i:0', 15, 'criatura')] } };
    expect(criaturasConGuarida(e)).toEqual([dId]);
  });

  it('la guarida actúa en el 20 y pierde los empates; el aviso sale al cruzarlo', () => {
    const orden = [puesto('a', 23), puesto('b', 20), puesto('c', 14), puesto('d', 3)];
    expect(huecoGuarida(orden)).toBe(2);
    expect(huecoGuarida([puesto('x', 25)])).toBe(1);
    expect(cruzaGuarida(orden, 'a', 'b')).toBe(false);
    expect(cruzaGuarida(orden, 'b', 'c')).toBe(true);
    expect(cruzaGuarida(orden, 'c', 'd')).toBe(false);
    expect(cruzaGuarida(orden, 'd', 'a')).toBe(false);
    expect(cruzaGuarida(orden, null, 'a')).toBe(false);
    expect(cruzaGuarida(orden, 'c', 'c')).toBe(false);
    // Todos por debajo de 20: la guarida va la primera de cada ronda
    const bajos = [puesto('c', 14), puesto('d', 3)];
    expect(cruzaGuarida(bajos, null, 'c')).toBe(true);
    expect(cruzaGuarida(bajos, 'd', 'c')).toBe(true);
    expect(cruzaGuarida(bajos, 'c', 'd')).toBe(false);
  });

  it('al combate: quedan a la espera hasta tirar; sin repetir; el jugador no puede', () => {
    let e = preparada();
    e = hacer(e, { tipo: 'al-combate', actorIds: ['i:0', pj1.id, 'i:1', 'i:0'] });
    expect(e.encuentro).toMatchObject({ activo: false, orden: [], esperando: ['i:0', pj1.id, 'i:1'] });
    expect(esperandoDe(e, true)).toEqual(['i:0', pj1.id, 'i:1']);
    const escondida = { ...e, instancias: e.instancias!.map((i) => (i.id === 'i:1' ? { ...i, oculta: true } : i)) };
    expect(esperandoDe(escondida, false)).toEqual(['i:0', pj1.id]);
    // Al tirar, sale de la espera sin tocarla (el orden manda)
    const tirada = { ...e, encuentro: { ...e.encuentro!, orden: [puesto(pj1.id, 15)] } };
    expect(esperandoDe(tirada, true)).toEqual(['i:0', 'i:1']);
    expect(hacer(tirada, { tipo: 'al-combate', actorIds: [pj1.id] })).toBe(tirada);
    e = hacer(e, { tipo: 'fuera-del-combate', actorIds: ['i:1'] });
    expect(e.encuentro!.esperando).toEqual(['i:0', pj1.id]);
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
    expect(motivoAccion(e, accion({ tipo: 'al-combate', actorIds: [pj1.id] }, jug, 1))).toMatch(/Máster/);
    expect(() => hacer(e, { tipo: 'al-combate', actorIds: ['nadie'] })).toThrow();
    expect(DESHACIBLES.has('al-combate')).toBe(true);
  });

  it('cuántos turnos faltan: salta a los derrotados, no delata a las escondidas y da la vuelta a la ronda', () => {
    const base = preparada();
    const con = (turno: string, orden: string[], inst: (i: NonNullable<Estado['instancias']>[number]) => object = () => ({})): Estado => ({
      ...base, instancias: base.instancias!.map((i) => ({ ...i, ...inst(i) })),
      encuentro: { activo: true, ronda: 2, turno, orden: orden.map((id, n) => puesto(id, 20 - n, id.startsWith('i:') ? 'criatura' : 'personaje')) },
    });
    const orden = [pj1.id, 'i:0', 'i:1', pj2.id];
    expect(turnosHasta(con(pj1.id, orden), pj1.id)).toEqual({ faltan: 0 });
    expect(turnosHasta(con(pj1.id, orden), pj2.id)).toEqual({ faltan: 3, tras: 'i:1' });
    expect(turnosHasta(con('i:1', orden), pj2.id)).toEqual({ faltan: 1, tras: 'i:1' });
    expect(turnosHasta(con(pj2.id, orden), pj1.id)).toEqual({ faltan: 1, tras: pj2.id });
    expect(turnosHasta(con(pj1.id, orden, (i) => (i.id === 'i:0' ? { pvActual: 0 } : {})), pj2.id)).toEqual({ faltan: 2, tras: 'i:1' });
    expect(turnosHasta(con(pj1.id, orden, (i) => (i.id === 'i:1' ? { oculta: true } : {})), pj2.id)).toEqual({ faltan: 2, tras: 'i:0' });
    expect(turnosHasta(con(pj1.id, [pj1.id]), pj2.id)).toBeNull();
    expect(turnosHasta(base, pj1.id)).toBeNull();
  });

  it('el reloj del turno: lo pone y lo quita el Máster, con límites', () => {
    let e = hacer(preparada(), { tipo: 'al-combate', actorIds: [pj1.id] });
    e = hacer(e, { tipo: 'reloj-turno', segundos: 60 });
    expect(e.encuentro!.reloj).toBe(60);
    expect(() => hacer(e, { tipo: 'reloj-turno', segundos: 5 })).toThrow();
    expect(hacer(e, { tipo: 'reloj-turno', segundos: null }).encuentro!.reloj).toBeUndefined();
    expect(() => hacer(e0, { tipo: 'reloj-turno', segundos: 60 })).toThrow();
  });

  it('el temporizador: lo que queda del turno, o nada si está apagado', () => {
    expect(tiempoRestante(1000, 31_000, 60)).toBe(30);
    expect(tiempoRestante(1000, 71_500, 60)).toBe(-10);
    expect(tiempoRestante(1000, 31_000, 0)).toBeNull();
    expect(tiempoRestante(undefined, 31_000, 60)).toBeNull();
  });
});

describe('antes de pasar el turno', () => {
  it('dice las salvaciones que se repiten al acabarlo y no se han tirado, solo las de quien actúa', () => {
    const det = { paralizado: { desde: 0, duracion: { tipo: 'tiempo' as const, segundos: 60 }, salvacion: { car: 'con' as const, cd: 10, cuando: 'fin' as const } } };
    const con = (id: string): Estado => ({ ...e0, personajes: e0.personajes.map((p) => (p.id === id ? { ...p, condiciones: ['paralizado'], detalleCondiciones: det } : p)), encuentro: { activo: true, ronda: 1, turno: pj1.id, turnoDesde: 1, orden: [puesto(pj1.id, 12), puesto(pj2.id, 5)] } });
    expect(salvacionesAlAcabar(con(pj1.id))).toEqual(['CON contra paralizado']);
    expect(salvacionesAlAcabar(con(pj2.id))).toEqual([]);
    const tirada = hacer(con(pj1.id), { tipo: 'salvar-condicion', actorId: pj1.id, clave: 'paralizado', exito: false, turno: 1 });
    expect(salvacionesAlAcabar(tirada)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { total } from './dados';
import type { Edicion } from './ediciones';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { hoja } from './hoja';
import {
  bonoIniciativa, ordenar, ordenVisible, prepararIniciativa, puestoFijo, siguienteTurno, sinIniciativa,
} from './iniciativa';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

const goblin: Criatura = {
  id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 7, pvDados: '2d6', velocidad: '30 pies',
  caracteristicas: { fue: 8, des: 14, con: 10, int: 10, sab: 8, car: 8 }, habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const conEdicion = (e: Estado, edicion: Edicion): Estado => ({ ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } } });
const base0: Estado = { ...migrar(estadoInicial()), bestiario: [goblin] };
const [pj1, pj2] = base0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const motivo = (e: Estado, c: CuerpoAccion, q: Quien) => motivoAccion(e, { ...c, quien: q } as never);

function conGoblins(n = 2, o: { oculta?: boolean; edicion?: Edicion } = {}): Estado {
  const b = conEdicion(base0, o.edicion ?? '2014');
  const r = prepararInstancias(b, goblin.id, n, { idBase: 'g', ahora: 10, oculta: o.oculta });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(b, r.instancias);
}
const puesto = (id: string, iniciativa: number, extra: Partial<PuestoIniciativa> = {}): PuestoIniciativa =>
  ({ id, tipo: id.startsWith('g:') ? 'criatura' : 'personaje', iniciativa, desempate: 0, ...extra });
/** Un generador que devuelve estos números en orden (y luego 10). */
const secuencia = (...n: number[]) => () => n.shift() ?? 10;

describe('tirar la iniciativa (A3.2)', () => {
  it('la del personaje sale de su hoja; la de la criatura, de su DES', () => {
    const e = conGoblins(1);
    const plan = prepararIniciativa(e, [pj1.id, 'g:0'], { generar: () => 10 });
    // Cada puesto lleva su desglose, que cuadra con el número (iniciativaDetalle.test.ts)
    // Aldric tira con desventaja (agotamiento): dos d20
    expect(plan.puestos.map((p) => p.detalle?.d20)).toEqual([[10, 10], [10]]);
    expect(plan.puestos.map(({ detalle: _d, ...p }) => p)).toEqual([
      { id: pj1.id, tipo: 'personaje', iniciativa: 10 + hoja(e, pj1).iniciativa.total, desempate: hoja(e, pj1).mod.des },
      { id: 'g:0', tipo: 'criatura', iniciativa: 12, desempate: 2 },
    ]);
    expect(plan.tiradas.map((t) => [t.quien, t.motivo, total(t)])).toEqual([
      [pj1.id, 'Iniciativa', plan.puestos[0].iniciativa], ['dm', 'Iniciativa · Goblin 1', 12],
    ]);
    // Sin crítico: un 20 natural en la iniciativa no es un golpe crítico
    expect(plan.tiradas.every((t) => t.sinCritico)).toBe(true);
  });

  it('la de una criatura escondida es privada (solo la ve el DM)', () => {
    const plan = prepararIniciativa(conGoblins(1, { oculta: true }), ['g:0']);
    expect(plan.tiradas[0].privada).toBe(true);
  });

  it('las condiciones dan ventaja o desventaja también a las criaturas', () => {
    const e = conGoblins(1, { edicion: '2024' });
    const incap = { ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones: ['Incapacitado'] })) };
    expect(bonoIniciativa(incap, 'g:0')?.valor.desv?.length).toBeGreaterThan(0);
    const plan = prepararIniciativa(incap, ['g:0'], { generar: secuencia(18, 3) });
    expect(plan.tiradas[0].modo).toBe('desventaja');
    expect(plan.puestos[0].iniciativa).toBe(5);
  });

  it('sorpresa en 2024: desventaja en la tirada', () => {
    const plan = prepararIniciativa(conGoblins(1, { edicion: '2024' }), ['g:0'], { sorprendidos: ['g:0'], generar: secuencia(18, 3) });
    expect(plan.tiradas[0].modo).toBe('desventaja');
    expect(plan.puestos[0]).toMatchObject({ iniciativa: 5, sorprendido: true });
  });

  it('sorpresa en 2014: tira normal, pero no actúa en la primera ronda', () => {
    const e = conGoblins(1, { edicion: '2014' });
    const plan = prepararIniciativa(e, ['g:0', pj1.id], { sorprendidos: ['g:0'], generar: secuencia(20, 1) });
    expect(plan.tiradas[0].modo).toBeUndefined();
    let x = hacer(e, { tipo: 'iniciativa', puestos: plan.puestos });
    x = hacer(x, { tipo: 'empezar-combate' });
    // El goblin sacó más, pero está sorprendido: empieza el personaje
    expect(x.encuentro).toMatchObject({ activo: true, ronda: 1, turno: pj1.id });
    x = hacer(x, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(x.encuentro).toMatchObject({ ronda: 2, turno: 'g:0' });
  });

  it('empates: gana el de más DES; si siguen, los personajes', () => {
    const r = ordenar([puesto('g:0', 15, { desempate: 2 }), puesto(pj1.id, 15, { desempate: 1 }), puesto('g:1', 12), puesto(pj2.id, 15, { desempate: 2 })]);
    expect(r.map((p) => p.id)).toEqual([pj2.id, 'g:0', pj1.id, 'g:1']);
  });

  it('agrupadas: las criaturas iguales tiran una vez y comparten el resultado', () => {
    const e = conGoblins(3);
    const plan = prepararIniciativa(e, [pj1.id, 'g:0', 'g:1', 'g:2'], { agrupar: true, generar: () => 15 });
    expect(plan.tiradas.map((t) => t.motivo)).toEqual(['Iniciativa', 'Iniciativa · Goblin (todas)']);
    expect(plan.puestos.filter((p) => p.tipo === 'criatura').map((p) => p.iniciativa)).toEqual([17, 17, 17]);
    // Sin agrupar, cada una la suya
    expect(prepararIniciativa(e, ['g:0', 'g:1', 'g:2']).tiradas).toHaveLength(3);
  });

  it('una iniciativa puesta a mano conserva el desempate', () => {
    const e = conGoblins(1);
    expect(puestoFijo(e, 'g:0', 17)).toEqual({ id: 'g:0', tipo: 'criatura', iniciativa: 17, desempate: 2, detalle: { como: 'total', base: 17, por: 'dm' } });
    expect(puestoFijo(e, 'nadie', 17)).toBeNull();
  });
});

describe('turnos (A3.3)', () => {
  const preparado = (o: { oculta?: boolean } = {}) => {
    const e = conGoblins(2, o);
    return hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 18), puesto('g:0', 15), puesto(pj2.id, 12), puesto('g:1', 8)] });
  };

  it('sin empezar no hay turno; al empezar le toca al primero en la primera ronda', () => {
    const e = preparado();
    expect(e.encuentro).toMatchObject({ activo: false, turno: null });
    expect(() => hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: null })).toThrow('El combate no ha empezado');
    expect(hacer(e, { tipo: 'empezar-combate' }).encuentro).toMatchObject({ activo: true, ronda: 1, turno: pj1.id });
    expect(() => hacer(base0, { tipo: 'empezar-combate' })).toThrow('Tirad antes la iniciativa');
  });

  it('siguiente da la vuelta y suma ronda; anterior la deshace y no baja de la primera', () => {
    let e = hacer(preparado(), { tipo: 'empezar-combate' });
    const turnos: string[] = [];
    for (let k = 0; k < 4; k++) {
      e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });
      turnos.push(`${e.encuentro!.ronda}:${e.encuentro!.turno}`);
    }
    expect(turnos).toEqual([`1:g:0`, `1:${pj2.id}`, '1:g:1', `2:${pj1.id}`]);
    e = hacer(e, { tipo: 'cambiar-turno', dir: -1, desde: pj1.id });
    expect(e.encuentro).toMatchObject({ ronda: 1, turno: 'g:1' });
    const inicio = hacer(preparado(), { tipo: 'empezar-combate' });
    expect(() => hacer(inicio, { tipo: 'cambiar-turno', dir: -1, desde: pj1.id })).toThrow('Es el primer turno');
  });

  it('si el turno ya ha cambiado, pasarlo otra vez no vale (dos clics a la vez no saltan a dos)', () => {
    const e = hacer(preparado(), { tipo: 'empezar-combate' });
    const a = accion({ tipo: 'cambiar-turno', dir: 1, desde: pj1.id }, dm);
    const una = aplicarAccion(e, a);
    expect(() => aplicarAccion(una, accion({ tipo: 'cambiar-turno', dir: 1, desde: pj1.id }, dm))).toThrow('El turno ya ha cambiado');
  });

  it('se salta a las criaturas derrotadas, pero no al personaje a 0 PV (tira salvaciones de muerte)', () => {
    let e = hacer(preparado(), { tipo: 'empezar-combate' });
    e = { ...e, instancias: e.instancias!.map((i) => (i.id === 'g:0' ? { ...i, pvActual: 0 } : i)), personajes: e.personajes.map((p) => (p.id === pj2.id ? { ...p, pvActual: 0 } : p)) };
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(e.encuentro!.turno).toBe(pj2.id);
  });

  it('el jugador termina su turno, pero no el de otro ni cuando no le toca', () => {
    const e = hacer(preparado(), { tipo: 'empezar-combate' });
    expect(motivo(e, { tipo: 'terminar-turno', actorId: pj1.id }, jugador)).toBeNull();
    expect(hacer(e, { tipo: 'terminar-turno', actorId: pj1.id }, jugador).encuentro!.turno).toBe('g:0');
    expect(motivo(e, { tipo: 'terminar-turno', actorId: pj2.id }, jugador)).not.toBeNull();
    const luego = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(() => hacer(luego, { tipo: 'terminar-turno', actorId: pj1.id }, jugador)).toThrow('Ya no es su turno');
  });

  it('el DM siempre puede pasar el turno de un jugador, también en lugar de él', () => {
    const e = hacer(preparado(), { tipo: 'empezar-combate' });
    expect(e.encuentro!.turno).toBe(pj1.id);
    // Con el botón de pasar turno del DM
    expect(motivo(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id }, dm)).toBeNull();
    expect(hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id }).encuentro!.turno).toBe('g:0');
    // Y terminando el turno del personaje por él
    expect(motivo(e, { tipo: 'terminar-turno', actorId: pj1.id }, dm)).toBeNull();
    const porEl = hacer(e, { tipo: 'terminar-turno', actorId: pj1.id });
    expect(porEl.encuentro!.turno).toBe('g:0');
    // Al pasar guarda hasta dónde se ha llegado (la `cumbre` que el servidor acepta desde 23-turnos-cumbre.sql)
    expect(porEl.encuentro!.cumbre).toEqual({ ronda: 1, turno: 'g:0' });
  });

  it('el jugador tira la iniciativa de su personaje; la de las criaturas y lo demás, solo el DM', () => {
    const e = preparado();
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 3)] }, jugador)).toBeNull();
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 3)] }, jugador)).not.toBeNull();
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puesto('g:0', 3)] }, jugador)).toBe('Solo el DM tira la iniciativa de las criaturas');
    for (const c of [{ tipo: 'empezar-combate' }, { tipo: 'cambiar-turno', dir: 1, desde: null }, { tipo: 'terminar-combate' }, { tipo: 'quitar-de-iniciativa', ids: ['g:0'] }] as CuerpoAccion[]) {
      expect(motivo(e, c, jugador)).not.toBeNull();
    }
  });

  it('volver a tirar mueve el puesto sin duplicarlo y el turno sigue siendo de quien era', () => {
    let e = hacer(preparado(), { tipo: 'empezar-combate' });
    const j2: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: pj2.nombre };
    // Con la regla por defecto, empezado el combate el jugador ya no la cambia (INC-12 n.º 2); el Máster sí
    expect(() => hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 25)] }, j2)).toThrow(/solo el Máster/);
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 25)] });
    expect(e.encuentro!.orden.map((p) => p.id)).toEqual([pj2.id, pj1.id, 'g:0', 'g:1']);
    expect(e.encuentro!.turno).toBe(pj1.id);
  });

  it('al sacar o retirar criaturas salen del orden; si le tocaba, pasa al siguiente', () => {
    let e = hacer(preparado(), { tipo: 'empezar-combate' });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    expect(e.encuentro!.turno).toBe('g:0');
    e = hacer(e, { tipo: 'quitar-instancias', ids: ['g:0'] });
    expect(e.encuentro).toMatchObject({ turno: pj2.id, ronda: 1 });
    expect(e.encuentro!.orden.map((p) => p.id)).toEqual([pj1.id, pj2.id, 'g:1']);
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: 'g:1', delta: -50 });
    e = hacer(e, { tipo: 'retirar-derrotadas' });
    expect(e.encuentro!.orden.map((p) => p.id)).toEqual([pj1.id, pj2.id]);
  });

  it('terminar el combate lo olvida todo', () => {
    const e = hacer(hacer(preparado(), { tipo: 'empezar-combate' }), { tipo: 'terminar-combate' });
    expect(e.encuentro).toBeUndefined();
  });

  it('el jugador no ve las escondidas en el orden, pero el turno no se las salta', () => {
    let e = hacer(preparado({ oculta: true }), { tipo: 'empezar-combate' });
    expect(ordenVisible(e, true).map((p) => p.id)).toEqual([pj1.id, 'g:0', pj2.id, 'g:1']);
    expect(ordenVisible(e, false).map((p) => p.id)).toEqual([pj1.id, pj2.id]);
    expect(sinIniciativa(conGoblins(1, { oculta: true }), false)).toEqual(base0.personajes.map((p) => p.id));
    // Lo que le llega a un jugador con tablas: sin las escondidas, pero con el orden entero
    const visto = juntar(filasPara(repartir(e), { esDm: false, personajes: [pj1.id] }));
    expect(visto.instancias).toBeUndefined();
    expect(visto.encuentro!.orden).toHaveLength(4);
    // Al terminar su turno, en su navegador el siguiente es la escondida (no se la salta aunque no la conozca)
    e = hacer(visto, { tipo: 'terminar-turno', actorId: pj1.id }, jugador);
    expect(e.encuentro!.turno).toBe('g:0');
    expect(siguienteTurno(visto, visto.encuentro!, 1)).toEqual({ turno: 'g:0', ronda: 1 });
  });

  it('dar de baja a un personaje en pleno combate lo saca de la iniciativa y pasa el turno; si lo hace su jugador, el orden no se toca', () => {
    const e = hacer(preparado(), { tipo: 'empezar-combate' });
    const turno = e.encuentro!.turno!;
    const quien = turno.startsWith('g:') ? pj1.id : turno;
    const baja = hacer(e, { tipo: 'eliminar-personaje', personajeId: quien });
    expect(baja.encuentro!.orden.some((p) => p.id === quien)).toBe(false);
    expect(baja.encuentro!.orden.some((p) => p.id === baja.encuentro!.turno)).toBe(true);
    // El servidor no deja a un jugador cambiar el orden (27-iniciativa.sql): su puesto queda vacío y se salta al avanzar
    const suya = hacer(e, { tipo: 'eliminar-personaje', personajeId: pj1.id }, jugador);
    expect(suya.encuentro).toEqual(e.encuentro);
    expect(siguienteTurno(suya, suya.encuentro!, 1)!.turno).not.toBe(pj1.id);
  });

  it('el encuentro viaja en su propia fila de la party y vuelve igual', () => {
    const e = hacer(preparado(), { tipo: 'empezar-combate' });
    const filas = repartir(e);
    expect(filas.find((f) => f.t === 'party' && f.id === 'encuentro')?.d).toEqual(e.encuentro);
    expect(juntar(filas).encuentro).toEqual(e.encuentro);
    expect(repartir(base0).some((f) => f.id === 'encuentro')).toBe(false);
  });
});

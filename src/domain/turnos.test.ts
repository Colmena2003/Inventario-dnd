import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { prepararSalvacionMuerte } from './automatizacion';
import { crearEntrada } from './registro';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { avisosVisibles, pendientesTurno, prepararSalvacionCondicion } from './turnos';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';
import { textoDuracion } from './uso';

const goblin: Criatura = {
  id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 7, pvDados: '2d6', velocidad: '30 pies',
  caracteristicas: { fue: 8, des: 14, con: 10, int: 10, sab: 8, car: 8 }, habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const base0: Estado = { ...migrar(estadoInicial()), bestiario: [goblin] };
const [pj1, pj2] = base0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
let reloj = 1000;
/** Cada acción, un poco después de la anterior (como en la mesa). */
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q, (reloj += 10)));
const puesto = (id: string, iniciativa: number): PuestoIniciativa => ({ id, tipo: id.startsWith('g:') ? 'criatura' : 'personaje', iniciativa, desempate: 0 });
const turno = (e: Estado) => `${e.encuentro!.ronda}:${e.encuentro!.turno}`;
const siguiente = (e: Estado) => hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });

/** pj1 (18), goblin 1 (15), pj2 (12); goblin 2 escondido (8). Empezado: le toca a pj1. */
function combate(): Estado {
  const r = prepararInstancias(base0, goblin.id, 2, { idBase: 'g', ahora: 10 });
  if (!r.ok) throw new Error(r.motivo);
  let e = anadirInstancias(base0, r.instancias.map((i, k) => (k === 1 ? { ...i, oculta: true } : i)));
  e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 18), puesto('g:0', 15), puesto(pj2.id, 12), puesto('g:1', 8)] });
  return hacer(e, { tipo: 'empezar-combate' });
}
const efecto = (nombre: string, duracion: Extract<CuerpoAccion, { tipo: 'aplicar-efecto' }>['efecto']['duracion']) =>
  ({ id: `ef-${nombre}`, nombre, duracion, modificadores: [] });
const efectos = (e: Estado, id: string) => [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === id)!.efectos?.map((x) => x.nombre) ?? [];
const condiciones = (e: Estado, id: string) => [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === id)!.condiciones;

describe('duraciones ligadas al turno (A3.4)', () => {
  it('«hasta el final de su próximo turno» puesto en su turno no acaba al terminarlo, sino al terminar el siguiente', () => {
    let e = combate();
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: efecto('Esquivar', { tipo: 'turno', momento: 'fin' }) });
    e = siguiente(e); // acaba el turno de pj1 en el que se puso
    expect(efectos(e, pj1.id)).toContain('Esquivar');
    while (turno(e) !== `2:${pj1.id}`) e = siguiente(e);
    expect(efectos(e, pj1.id)).toContain('Esquivar');
    e = siguiente(e);
    expect(efectos(e, pj1.id)).not.toContain('Esquivar');
    expect(e.encuentro!.avisos!.map((a) => a.texto).join()).toContain('Esquivar');
  });

  it('«hasta el final de este turno» puesto en el turno de otro acaba al final de ESE turno (Ataque furtivo en una reacción)', () => {
    let e = siguiente(combate()); // turno del goblin 1: pj1 usa su furtivo en un ataque de oportunidad
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: efecto('Usado: Sneak Attack', { tipo: 'turno', momento: 'fin', enTurno: -1 }) });
    expect(efectos(e, pj1.id)).toContain('Usado: Sneak Attack');
    expect(textoDuracion(e.personajes.find((p) => p.id === pj1.id)!.efectos!.find((x) => x.nombre === 'Usado: Sneak Attack')!.duracion)).toBe('hasta el final de este turno');
    e = siguiente(e); // acaba el turno del goblin
    expect(efectos(e, pj1.id)).not.toContain('Usado: Sneak Attack');
  });

  it('«hasta el final de este turno» puesto en su propio turno acaba al terminarlo', () => {
    let e = combate();
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: efecto('Usado: Sneak Attack', { tipo: 'turno', momento: 'fin', enTurno: -1 }) });
    e = siguiente(e);
    expect(efectos(e, pj1.id)).not.toContain('Usado: Sneak Attack');
  });

  it('«hasta el inicio de su próximo turno» acaba cuando empieza su turno', () => {
    let e = siguiente(combate()); // turno del goblin 1
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj2.id], efecto: efecto('Guía', { tipo: 'turno', momento: 'inicio' }) });
    expect(efectos(e, pj2.id)).toContain('Guía');
    e = siguiente(e); // empieza pj2
    expect(e.encuentro!.turno).toBe(pj2.id);
    expect(efectos(e, pj2.id)).not.toContain('Guía');
  });

  it('una condición «hasta el final del próximo turno de» quien la pone (Golpe aturdidor)', () => {
    let e = combate();
    // El reloj de quien la pone puede ir atrasado: cuenta el turno en que se pone, no la hora
    e = hacer(e, { tipo: 'condiciones', personajeId: 'g:0', anadir: ['Aturdido'], detalle: { desde: 0, origen: pj1.id, duracion: { tipo: 'turno', momento: 'fin', de: pj1.id } } }, jugador);
    expect(e.instancias![0].detalleCondiciones!.aturdido.duracion).toMatchObject({ enTurno: e.encuentro!.turnoDesde });
    e = siguiente(e);
    expect(condiciones(e, 'g:0')).toEqual(['Aturdido']);
    while (turno(e) !== `2:${pj1.id}`) e = siguiente(e);
    expect(condiciones(e, 'g:0')).toEqual(['Aturdido']);
    e = siguiente(e);
    expect(condiciones(e, 'g:0')).toEqual([]);
  });

  it('al dar la vuelta pasa una ronda (6 s): bajan los efectos y condiciones con tiempo', () => {
    let e = combate();
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj2.id], efecto: efecto('Bendecir', { tipo: 'tiempo', segundos: 60 }) });
    e = hacer(e, { tipo: 'condiciones', personajeId: 'g:0', anadir: ['Asustado'], detalle: { desde: reloj, duracion: { tipo: 'tiempo', segundos: 6 } } });
    e = siguiente(siguiente(e)); // goblin 1, pj2
    expect(condiciones(e, 'g:0')).toEqual(['Asustado']);
    e = siguiente(siguiente(e)); // goblin 2 (escondido) y vuelta: ronda 2
    expect(turno(e)).toBe(`2:${pj1.id}`);
    expect(condiciones(e, 'g:0')).toEqual([]);
    expect(e.personajes.find((p) => p.id === pj2.id)!.efectos![0].duracion).toEqual({ tipo: 'tiempo', segundos: 54 });
  });

  it('hacia atrás solo se corrige el turno: no pasa nada ni acaba nada', () => {
    let e = siguiente(combate());
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: efecto('Guía', { tipo: 'turno', momento: 'inicio' }) });
    e = hacer(e, { tipo: 'cambiar-turno', dir: -1, desde: 'g:0' });
    expect(e.encuentro!.turno).toBe(pj1.id);
    expect(efectos(e, pj1.id)).toContain('Guía');
  });

  it('el jugador no ve en los avisos lo que acaba en una criatura escondida', () => {
    let e = combate();
    e = hacer(e, { tipo: 'condiciones', personajeId: 'g:1', anadir: ['Invisible'], detalle: { desde: reloj, duracion: { tipo: 'turno', momento: 'inicio' } } });
    e = hacer(e, { tipo: 'condiciones', personajeId: pj2.id, anadir: ['Asustado'], detalle: { desde: reloj, duracion: { tipo: 'turno', momento: 'fin', de: 'g:1' } } });
    while (e.encuentro!.turno !== 'g:1') e = siguiente(e);
    expect(avisosVisibles(e, true)).toEqual([`Invisible (Goblin 2)`]);
    expect(avisosVisibles(e, false)).toEqual([]);
    e = siguiente(e);
    expect(avisosVisibles(e, false)[0]).toMatch(/^Asustado/);
  });

  it('se lee en la ficha', () => {
    expect(textoDuracion({ tipo: 'turno', momento: 'fin' })).toBe('hasta el final de su próximo turno');
    expect(textoDuracion({ tipo: 'turno', momento: 'inicio', de: 'x' }, () => 'Aldric')).toBe('hasta el inicio del próximo turno de Aldric');
  });
});

describe('lo que se tira en el turno (A3.4)', () => {
  const conParalisis = () => {
    const e = combate();
    return hacer(e, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['Paralizado'], detalle: { desde: reloj, salvacion: { car: 'sab', cd: 15, cuando: 'fin' } } });
  };

  it('pide la salvación que repite su condición; fallada, no la vuelve a pedir en ese turno', () => {
    let e = conParalisis();
    expect(pendientesTurno(e)).toEqual([{ tipo: 'salvacion', actorId: pj1.id, clave: 'paralizado', condicion: 'Paralizado', car: 'sab', cd: 15, cuando: 'fin' }]);
    const mala = prepararSalvacionCondicion(e, pj1.id, 'paralizado', () => 1);
    if (!mala.ok) throw new Error(mala.motivo);
    expect(mala.exito).toBe(false);
    expect(mala.tirada.motivo).toBe('Salvación de SAB · Paralizado (CD 15)');
    e = hacer(e, { tipo: 'salvar-condicion', actorId: pj1.id, clave: 'paralizado', exito: false, turno: e.encuentro!.turnoDesde }, jugador);
    expect(pendientesTurno(e)).toEqual([]);
    expect(condiciones(e, pj1.id)).toContain('Paralizado');
    // En su siguiente turno se la vuelve a pedir
    while (turno(e) !== `2:${pj1.id}`) e = siguiente(e);
    expect(pendientesTurno(e)).toHaveLength(1);
  });

  it('superada, se acaba la condición y queda anotada en el registro', () => {
    let e = conParalisis();
    const buena = prepararSalvacionCondicion(e, pj1.id, 'paralizado', () => 20);
    if (!buena.ok) throw new Error(buena.motivo);
    expect(buena.exito).toBe(true);
    const entrada = crearEntrada({ autor: 'Aldric', quien: pj1.id, tipo: 'tirada', tirada: buena.tirada });
    e = hacer(e, { tipo: 'salvar-condicion', actorId: pj1.id, clave: 'paralizado', exito: true, turno: e.encuentro!.turnoDesde, entrada, tirada: buena.tirada }, jugador);
    expect(condiciones(e, pj1.id)).not.toContain('Paralizado');
    expect(e.registro![0].id).toBe(entrada.id);
  });

  it('las salvaciones de las criaturas las tira el DM', () => {
    const e = combate();
    const c: CuerpoAccion = { tipo: 'salvar-condicion', actorId: 'g:0', clave: 'aturdido', exito: true };
    expect(motivoAccion(e, { ...c, quien: jugador })).toBe('Solo el DM tira por las criaturas');
    expect(motivoAccion(e, { ...c, quien: dm })).toBeNull();
  });

  it('a 0 PV, en su turno le toca la salvación de muerte (una vez por turno)', () => {
    let e = combate();
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -(pj1.pvActual + (pj1.pvTemporales ?? 0)) });
    expect(pendientesTurno(e)).toEqual([{ tipo: 'muerte', actorId: pj1.id }]);
    const r = prepararSalvacionMuerte(e, pj1.id, () => 12);
    if (!r.ok) throw new Error(r.motivo);
    e = hacer(e, { tipo: 'salvacion-muerte', plan: r.plan }, jugador);
    expect(e.personajes.find((p) => p.id === pj1.id)!.muerte).toMatchObject({ exitos: 1, enTurno: e.encuentro!.turnoDesde });
    expect(pendientesTurno(e)).toEqual([]);
    while (turno(e) !== `2:${pj1.id}`) e = siguiente(e);
    expect(pendientesTurno(e)).toEqual([{ tipo: 'muerte', actorId: pj1.id }]);
  });

  it('el jugador que termina su turno da la vuelta a la ronda para todos', () => {
    let e = combate();
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj2.id], efecto: efecto('Bendecir', { tipo: 'tiempo', segundos: 60 }) });
    // El Máster pone a pj1 al final: en esta ronda sigue en su sitio (ya actuó) y desde la siguiente cierra la ronda
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 1)] });
    while (turno(e) !== `2:${pj1.id}`) e = siguiente(e);
    e = hacer(e, { tipo: 'terminar-turno', actorId: pj1.id }, jugador);
    expect(turno(e)).toBe('3:g:0');
    expect(e.personajes.find((p) => p.id === pj2.id)!.efectos![0].duracion).toEqual({ tipo: 'tiempo', segundos: 48 });
  });
});

describe('arreglos de la revisión', () => {
  it('volver atrás recupera el turno: lo ya tirado en él no se vuelve a pedir', () => {
    let e = combate();
    e = hacer(e, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['Paralizado'], detalle: { desde: reloj, salvacion: { car: 'sab', cd: 15, cuando: 'fin' } } });
    e = hacer(e, { tipo: 'salvar-condicion', actorId: pj1.id, clave: 'paralizado', exito: false, turno: e.encuentro!.turnoDesde }, jugador);
    expect(pendientesTurno(e)).toHaveLength(0);
    e = siguiente(e);
    e = hacer(e, { tipo: 'cambiar-turno', dir: -1, desde: e.encuentro!.turno });
    expect(e.encuentro!.turno).toBe(pj1.id);
    expect(pendientesTurno(e)).toHaveLength(0);
  });

  it('si se saca del combate a quien tenía el turno, el siguiente empieza su turno de verdad', () => {
    let e = siguiente(combate()); // turno del goblin 1
    e = hacer(e, { tipo: 'aplicar-efecto', ids: [pj2.id], efecto: efecto('Guía', { tipo: 'turno', momento: 'inicio' }) });
    e = hacer(e, { tipo: 'gastar', actorId: pj2.id, recurso: 'reaccion', gastado: true });
    const antes = e.encuentro!.turnoDesde;
    e = hacer(e, { tipo: 'quitar-instancias', ids: ['g:0'] });
    expect(e.encuentro!.turno).toBe(pj2.id);
    expect(e.encuentro!.turnoDesde).not.toBe(antes);
    expect(efectos(e, pj2.id)).not.toContain('Guía');
    expect(e.personajes.find((p) => p.id === pj2.id)!.economia).toBeUndefined();
  });
});

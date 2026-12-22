// Los conjuros con tabla, con segunda salvación o que sacan a alguien del mapa, con su texto de cada edición.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion, type Accion } from './acciones';
import { actorDe } from './actor';
import { apresadoPor } from './agarres';
import { areasAlEmpezarTurno, dentroDeArea } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { fichasVivas } from './fichas';
import { fichasParaVer } from './fichasVista';
import { prepararForcejeo, aplicarForcejeo } from './forcejeo';
import { aplicarLanzamiento, prepararDanoConjuro, prepararLanzamiento, prepararRepeticion, type EleccionLanzamiento } from './lanzamiento';
import { anotar, crearEntrada } from './registro';
import { faltanParaDano, resolverPendiente } from './salvacionesPendientes';
import { aplicarSalvacionCondicion, pendientesTurno } from './turnos';
import type { EntradaRegistro, Estado, Instancia, Personaje, TarjetaLanzamiento } from './tipos';
import { terminarConcentracion } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const EDS = ['2014', '2024'] as const;

/** Un mago de nivel 17 y dos orcos en el mapa, en combate y en el turno del mago. `dados`: lo que sale en cada tirada, por orden. */
function mesa(nombre: string, ed: Edicion, o: { tamano?: string; juntos?: boolean } = {}) {
  const e0 = estadoInicial();
  const h = rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === ed)!, 'h');
  const mago = { ...e0.personajes[0], id: 'mago', nombre: 'Mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 17 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [], agotamiento: 0 } as unknown as Personaje;
  const orco = (id: string) => ({ id, nombre: id, criaturaId: 'c', pvActual: 200, pvMax: 200, condiciones: [], creada: 0 }) as unknown as Instancia;
  const e = {
    ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: ed } }, personajes: [mago], objetos: [], registro: [], instancias: [orco('o1'), orco('o2')],
    bestiario: [{ id: 'c', nombre: 'Orco', actitud: 'agresiva', tipo: 'humanoid (orc)', tamano: o.tamano ?? 'Mediano', ca: 13, pv: 200, velocidad: '30 pies', habilidades: [], botin: [], creada: 1, actualizada: 1 }],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20, visible: true }], mesa: { activa: 's' },
    fichas: [{ id: 'f1', escenaId: 's', actorId: 'o1', x: 5, y: 5 }, { id: 'f2', escenaId: 's', actorId: 'o2', x: 6, y: 5 }, { id: 'fm', escenaId: 's', actorId: 'mago', x: 15, y: 15 }],
    encuentro: { activo: true, ronda: 1, turno: 'mago', turnoDesde: 100, orden: [{ id: 'mago', iniciativa: 20 }, { id: 'o1', iniciativa: 10 }, { id: 'o2', iniciativa: 5 }] },
  } as unknown as Estado;
  return { e, h };
}
const cola = (...ns: number[]) => () => ns.shift() ?? 1;
function lanzar(nombre: string, ed: Edicion, dados: number[], op: Partial<EleccionLanzamiento> = {}, m: Parameters<typeof mesa>[2] = {}) {
  const { e, h } = mesa(nombre, ed, m);
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], criaturas: ['o1'], ...op }, cola(...dados));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = { ...crearEntrada({ autor: 'Mago', quien: 'mago', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta! }), id: 't' } as EntradaRegistro;
  return anotar(aplicarLanzamiento(e, r.plan), entrada);
}
const tarjeta = (e: Estado) => (e.registro!.find((x) => x.id === 't') as { lanzamiento: TarjetaLanzamiento }).lanzamiento;
const pendiente = (e: Estado, id = 'o1') => tarjeta(e).objetivos.find((x) => x.personajeId === id)?.pendiente;
const salvar = (e: Estado, supera: boolean, id = 'o1') => {
  const p = pendiente(e, id) as { car: 'des'; cd: number };
  return resolverPendiente(e, 't', id, { salvacion: { car: p.car, cd: p.cd, total: supera ? 30 : 1, supera } });
};
const orco = (e: Estado, id = 'o1') => actorDe(e, id)!;
const dano = (e: Estado) => prepararDanoConjuro(e, { quien: 'mago', nombre: 'Mago', estilo: {} as never }, tarjeta(e).danoPendiente!, () => 2);
const AREA = { escenaId: 's', plantilla: { forma: 'cuadrado', c: { x: 6, y: 6 }, lado: 4, d: { x: 1, y: 0 } } as never, color: '#ffffff' };

describe.each(EDS)('Prismatic Spray (%s)', (ed) => {
  const n = ed === '2014' ? 10 : 12;
  it('a cada uno le llega solo el daño de su rayo', () => {
    let e = lanzar('Prismatic Spray', ed, [1, 5], { criaturas: ['o1', 'o2'] });
    expect(tarjeta(e).danoPendiente!.partes.map((x) => `${x.formula} ${x.etiqueta}`)).toEqual([`${n}d6 fuego`, `${n}d6 frío`]);
    e = salvar(salvar(e, false, 'o1'), true, 'o2');
    expect(dano(e).danos).toEqual([{ personajeId: 'o1', n: n * 2 }, { personajeId: 'o2', n }]);
  });
  it('con un 8, dos rayos, repitiendo los 8; si salen iguales, el daño se tira dos veces', () => {
    const e = salvar(lanzar('Prismatic Spray', ed, [8, 8, 1, 1]), false);
    expect(tarjeta(e).danoPendiente!.partes).toHaveLength(2);
    expect(dano(e).danos).toEqual([{ personajeId: 'o1', n: n * 4 }]);
  });
  it('índigo: apresado, y con tres fallos petrificado; no recibe daño', () => {
    let e = salvar(lanzar('Prismatic Spray', ed, [6]), false);
    expect(orco(e).condiciones).toEqual(['Apresado']);
    expect(tarjeta(e).danoPendiente).toBeUndefined();
    const ef = orco(e).efectos[0];
    expect(ef.salvacion).toMatchObject({ car: 'con', cuando: 'fin' });
    for (const t of [1, 2, 3]) e = aplicarSalvacionCondicion(e, 'o1', `efecto:${ef.id}`, false, t);
    expect(orco(e).condiciones).toContain('Petrificado');
  });
  it('violeta: cegado; al empezar el siguiente turno de quien lo lanzó salva SAB o se va a otro plano', () => {
    const e = salvar(lanzar('Prismatic Spray', ed, [7]), false);
    expect(orco(e).condiciones).toEqual(['Cegado']);
    expect(pendientesTurno(e)).toEqual([]);
    const luego = { ...e, encuentro: { ...e.encuentro!, ronda: 2, turnoDesde: 200 } };
    const [p] = pendientesTurno(luego) as { actorId: string; clave: string; car: string }[];
    expect(p).toMatchObject({ actorId: 'o1', car: 'sab' });
    expect(orco(aplicarSalvacionCondicion(luego, 'o1', p.clave, true, 200))).toMatchObject({ condiciones: [], efectos: [] });
    const fuera = aplicarSalvacionCondicion(luego, 'o1', p.clave, false, 200);
    expect(orco(fuera).condiciones).toEqual([]);
    expect(fichasVivas(fuera, 's').map((f) => f.actorId)).not.toContain('o1');
    expect(pendientesTurno(fuera)).toEqual([]);
  });
  it('índigo y violeta a la vez: librarse de uno no quita el otro', () => {
    const e = salvar(lanzar('Prismatic Spray', ed, [8, 6, 7]), false);
    expect(orco(e).condiciones.sort()).toEqual(['Apresado', 'Cegado']);
    const violeta = orco(e).efectos.find((x) => x.nombre.includes('violeta'))!;
    expect(orco(aplicarSalvacionCondicion(e, 'o1', `efecto:${violeta.id}`, true, 200)).condiciones).toEqual(['Apresado']);
  });
  it('si la supera, el índigo no le hace nada', () => {
    expect(orco(salvar(lanzar('Prismatic Spray', ed, [6]), true))).toMatchObject({ condiciones: [], efectos: [] });
  });
});

describe('Whirlwind (2014)', () => {
  it('quien falla Destreza salva Fuerza, y el daño cuenta solo la primera', () => {
    let e = salvar(lanzar('Whirlwind', '2014', []), false);
    expect(pendiente(e)).toMatchObject({ car: 'fue', segunda: true });
    expect(faltanParaDano(tarjeta(e))).toBe(0);
    const libre = salvar(e, true);
    expect(orco(libre).condiciones).toEqual([]);
    expect(dano(libre).danos).toEqual([{ personajeId: 'o1', n: 20 }]);
    e = salvar(e, false);
    expect(orco(e).condiciones).toEqual(['Apresado']);
    expect(apresadoPor(e, 'o1')?.zafar.pruebas).toEqual(['fue', 'des']);
    expect(pendiente(e)).toBeUndefined();
    expect(orco(terminarConcentracion(e, 'mago')).condiciones).toEqual([]);
  });
  it('si supera Destreza, o si es Enorme, no hay segunda', () => {
    expect(pendiente(salvar(lanzar('Whirlwind', '2014', []), true))).toBeUndefined();
    expect(pendiente(salvar(lanzar('Whirlwind', '2014', [], {}, { tamano: 'Enorme' }), false))).toBeUndefined();
  });
  it('con las salvaciones automáticas, la segunda queda con su botón', () => {
    const { e, h } = mesa('Whirlwind', '2014');
    const auto = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, automatismos: { cadaUnoSuSalvacion: false } } } } as Estado;
    const r = prepararLanzamiento(auto, { lanzadorId: 'mago', hechizo: h, nivel: 7, objetivos: [], criaturas: ['o1'] }, () => 1);
    expect(r.ok && r.plan.tarjeta!.objetivos[0].pendiente).toMatchObject({ car: 'fue', segunda: true });
  });
});

describe("Nathair's Mischief (2014)", () => {
  const con = (n: number) => lanzar("Nathair's Mischief", '2014', [n], { area: AREA });
  it('lo que sale en el d4 dice con qué se salva y qué deja', () => {
    expect([1, 2, 3].map((n) => (pendiente(con(n)) as { car: string }).car)).toEqual(['sab', 'des', 'sab']);
    expect([1, 2, 3].map((n) => orco(salvar(con(n), false)).condiciones[0])).toEqual(['Hechizado', 'Cegado', 'Incapacitado']);
    const e = con(4);
    expect(pendiente(e)).toBeUndefined();
    expect(orco(e).efectos).toEqual([]);
    expect(actorDe(e, 'mago')!.efectos[0].area).toMatchObject({ dificil: 'todos' });
  });
  it('al empezar cada turno de quien lo lanzó se tira otra vez, y el suelo cambia', () => {
    const e = con(4);
    expect(areasAlEmpezarTurno(e, 'mago', 'centro', 100)).toEqual([]);
    expect(areasAlEmpezarTurno(e, 'o1', 'centro', 150)).toEqual([]);
    const [x] = areasAlEmpezarTurno(e, 'mago', 'centro', 200);
    expect(x.tabla).toBe(true);
    const luego = { ...e, encuentro: { ...e.encuentro!, turnoDesde: 200 } };
    const ef = actorDe(e, 'mago')!.efectos[0];
    const dentro = dentroDeArea(luego, 'mago', ef.area!, 'centro');
    expect(dentro).toContain('o1');
    const r = prepararRepeticion(luego, ef, dentro, cola(2))!;
    expect(r.suelo).toBeNull();
    expect(r.tarjeta.objetivos[0].pendiente).toMatchObject({ car: 'des', falla: { condiciones: { anadir: ['Cegado'] } } });
    const entrada = crearEntrada({ autor: 'Mago', quien: 'mago', tipo: 'lanzamiento', lanzamiento: r.tarjeta });
    const hecho = aplicarAccion(luego, { tipo: 'area-en-turno', actorId: 'mago', clave: x.clave, entrada, suelo: r.suelo, id: 'a', fecha: 1, quien: { rol: { tipo: 'jugador', personajeId: 'mago' }, actor: 'x' } } as unknown as Accion);
    expect(actorDe(hecho, 'mago')!.efectos[0].area!.dificil).toBeUndefined();
    expect(areasAlEmpezarTurno(hecho, 'mago', 'centro', 200)).toEqual([]);
  });
});

describe('Bones of the Earth (2014)', () => {
  it('seis pilares; quien falla sube 30 pies', () => {
    const { h } = mesa('Bones of the Earth', '2014');
    expect(h).toBeTruthy();
    const e = salvar(lanzar('Bones of the Earth', '2014', [], { modo: 'Al aire libre', criaturas: ['o1', 'o2'] }), false);
    expect(e.fichas!.find((f) => f.id === 'f1')!.altura).toBe(30);
    expect(e.fichas!.find((f) => f.id === 'f2')!.altura).toBeUndefined();
    expect(tarjeta(e).danoPendiente).toBeUndefined();
  });
  it('contra un techo: 6d6 y apresado, y se libra con Fuerza o Destreza', () => {
    const e = salvar(lanzar('Bones of the Earth', '2014', [], { modo: 'Contra un techo' }), false);
    expect(orco(e).condiciones).toEqual(['Apresado']);
    expect(dano(e).danos).toEqual([{ personajeId: 'o1', n: 12 }]);
  });
  it('a uno Grande no lo levanta', () => {
    const e = salvar(lanzar('Bones of the Earth', '2014', [], { modo: 'Al aire libre' }, { tamano: 'Grande' }), false);
    expect(e.fichas!.find((f) => f.id === 'f1')!.altura).toBeUndefined();
  });
});

describe.each(EDS)('Phantasmal Force (%s)', (ed) => {
  it('el daño va en su botón, y se descubre con Investigación', () => {
    const e = salvar(lanzar('Phantasmal Force', ed, []), false);
    expect(tarjeta(e).danoPendiente).toBeUndefined();
    const boton = actorDe(e, 'mago')!.efectos[0].acciones![0];
    expect(boton).toMatchObject({ nombre: 'Phantasmal Force: Dañar', tiradas: [{ formula: ed === '2014' ? '1d6' : '2d8' }] });
    expect(apresadoPor(e, 'o1')?.zafar.pruebas).toEqual(['investigacion']);
    const turno = { ...e, encuentro: { ...e.encuentro!, turno: 'o1', turnoDesde: 150 } };
    const mal = prepararForcejeo(turno, 'o1', 'soltarse', undefined, true, () => 2);
    expect(mal.ok && orco(aplicarForcejeo(turno, mal.plan)).efectos).toHaveLength(1);
    const bien = prepararForcejeo(turno, 'o1', 'soltarse', undefined, true, () => 20);
    if (!bien.ok) throw new Error(bien.motivo);
    const libre = aplicarForcejeo(turno, bien.plan);
    expect(orco(libre).efectos).toEqual([]);
    expect(actorDe(libre, 'mago')!.efectos).toEqual([]);
  });
});

describe.each(EDS)('fuera del mapa (%s)', (ed) => {
  const ve = (e: Estado, esDm: boolean) => fichasParaVer(e, 's', { esDm, personajes: ['mago'] }).filter((v) => v.ficha.actorId === 'o1');
  it('Banishment: su ficha se va y vuelve sola donde estaba', () => {
    const e = salvar(lanzar('Banishment', ed, []), false);
    expect(fichasVivas(e, 's').map((f) => f.actorId)).toEqual(['o2', 'mago']);
    expect(ve(e, false)).toEqual([]);
    expect(ve(e, true)).toMatchObject([{ escondida: true, enOtroPlano: true }]);
    const vuelve = terminarConcentracion(e, 'mago');
    expect(ve(vuelve, false)).toMatchObject([{ ficha: { x: 5, y: 5 }, escondida: false }]);
    expect(orco(vuelve).condiciones).toEqual([]);
  });
  it('Maze: sin salvación, y sale con una prueba de CD 20', () => {
    const e = lanzar('Maze', ed, []);
    expect(ve(e, false)).toEqual([]);
    expect(apresadoPor(e, 'o1')?.zafar).toEqual({ cd: 20, pruebas: [ed === '2014' ? 'int' : 'investigacion'] });
    expect(orco(e).condiciones).toEqual([]);
  });
});

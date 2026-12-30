// El HUD de efectos de la Mesa: conjuros sobre uno mismo, sobre un aliado y sobre un enemigo; la concentración del
// lanzador separada del conjuro; varios efectos a la vez; perder la concentración; y los recursos de acción con más de
// uno de cada (Acelerar, la Oleada de acción, un rasgo).

import { describe, expect, it, vi } from 'vitest';

// Estas pruebas son del modo «la app tira todas las salvaciones al momento» (automatismo «Cada uno tira su salvación»
// apagado). El modo por defecto, con cada salvación pendiente de su botón, está en salvacionesPendientes.test.ts.
vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { actorDe } from './actor';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { agotadoRecurso, concederRecurso, gastar, maximoRecurso, origenesRecurso, recuperar, recursoDe } from './economia';
import { candidatosObjetivo } from './hudMesa';
import { insigniasDe, rangoFormula } from './insignias';
import { aplicarLanzamiento, motivoNoLanzar, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Instancia, Personaje, PuestoIniciativa } from './tipos';
import { aplicarEfecto, concentracionDe, quitarEfecto } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === '2014')!, `h-${nombre}`);
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const ins = (e: Estado, id: string) => (e.instancias ?? []).find((i) => i.id === id)!;

/** Una clériga de nivel 9, un compañero y un orco en la mesa. */
function mesa(): { e: Estado; clara: Personaje; bran: Personaje; orco: Instancia } {
  const e0 = estadoInicial();
  const [a, b] = e0.personajes;
  const clara: Personaje = { ...a, clases: [{ clase: 'Clérigo', nivel: 9 }], sab: 18, caracteristicaConjuros: 'sab', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [], condiciones: [], agotamiento: 0 };
  const bran: Personaje = { ...b, efectos: [], condiciones: [], agotamiento: 0 };
  const orco = { id: 'orco-1', nombre: 'Orco', pvActual: 15, pvMax: 15, condiciones: [] } as unknown as Instancia;
  return { e: { ...e0, personajes: [clara, bran], objetos: [], instancias: [orco] }, clara, bran, orco };
}

function lanzar(e: Estado, lanzadorId: string, h: HabilidadPj, el: Partial<EleccionLanzamiento>) {
  const con: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === lanzadorId ? { ...p, habilidades: [...(p.habilidades ?? []).filter((x) => x.id !== h.id), h] } : p)) };
  const r = prepararLanzamiento(con, { lanzadorId, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 3);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(con, r.plan);
}

describe('efectos sobre los tokens', () => {
  it('sobre sí mismo: la concentración y el conjuro, cada uno con su insignia; el efecto lleva el icono del conjuro', () => {
    const { e, clara } = mesa();
    const x = lanzar(e, clara.id, rasgo('Shield of Faith'), { objetivos: [clara.id] });
    const lista = insigniasDe(x, actorDe(x, clara.id)!);
    expect(lista.map((i) => i.tipo)).toEqual(['concentracion', 'efecto']);
    expect(lista[0].conjuro).toBe('Shield of Faith');
    expect(lista[1].nombre).toBe('Shield of Faith');
    expect(lista[1].iconoUrl).toMatch(/shield-of-faith/);
    expect(lista[1].deConcentracion).toBe('sí');
    expect(lista[1].lineas.join(' ')).toMatch(/armadura/);
  });

  it('una condición de las reglas es mala; una escrita a mano, neutra: la app no sabe qué hace', () => {
    const { e, clara } = mesa();
    const l = insigniasDe(e, { ...actorDe(e, clara.id)!, condiciones: ['Envenenado', 'Bendecido · 8 turnos'] });
    expect(l.filter((i) => i.tipo === 'condicion').map((i) => i.tono)).toEqual(['malo', 'neutro']);
  });

  it('sobre un aliado: él lleva el conjuro; quien lo lanza, la concentración (y qué mantiene sobre quién)', () => {
    const { e, clara, bran } = mesa();
    const x = lanzar(e, clara.id, rasgo('Shield of Faith'), { objetivos: [bran.id] });
    const deBran = insigniasDe(x, actorDe(x, bran.id)!);
    expect(deBran.map((i) => i.tipo)).toEqual(['efecto']);
    expect(deBran[0].deConcentracion).toBeTruthy();
    expect(deBran[0].iconoUrl).toMatch(/shield-of-faith/);
    const deClara = insigniasDe(x, actorDe(x, clara.id)!);
    expect(deClara[0].tipo).toBe('concentracion');
    expect(deClara[0].sobre).toEqual([bran.nombre.split(/\s+/)[0]]);
    // El +2 a la CA no aparece en quien lo lanza
    expect(pj(x, clara.id).efectos?.every((ef) => ef.modificadores.every((m) => m.objetivo === 'nota'))).toBe(true);
  });

  it('sobre un enemigo: el orco lleva la marca del conjuro con su icono; al perder la concentración, se va de todos', () => {
    const { e, clara, orco } = mesa();
    const x = lanzar(e, clara.id, rasgo('Hold Person'), { nivel: 2, criaturas: [orco.id] });
    // La marca del conjuro con su icono y, desde la ronda 4 del tablero, la condición de verdad (condicionesConjuro.ts)
    const delOrco = insigniasDe(x, actorDe(x, orco.id)!);
    expect(delOrco.map((i) => i.nombre)).toEqual(expect.arrayContaining(['Hold Person', 'Paralizado']));
    expect(delOrco).toHaveLength(2);
    expect(delOrco.find((i) => i.nombre === 'Hold Person')!.iconoUrl).toBeTruthy();
    expect(concentracionDe(x, clara.id)).toBe('Hold Person');
    // Perder la concentración: quitar el efecto de quien la mantiene lo acaba también en el orco
    const marca = pj(x, clara.id).efectos!.find((ef) => ef.concentracion)!;
    const sin = quitarEfecto(x, clara.id, marca.id);
    expect(ins(sin, orco.id).efectos ?? []).toEqual([]);
    expect(ins(sin, orco.id).condiciones).toEqual([]);
    expect(insigniasDe(sin, actorDe(sin, clara.id)!)).toEqual([]);
  });

  it('Bane contra criaturas: lo llevan ellas, no quien lo lanza', () => {
    const { e, clara, orco } = mesa();
    const x = lanzar(e, clara.id, rasgo('Bane'), { criaturas: [orco.id] });
    expect(ins(x, orco.id).efectos?.[0].nombre).toBe('Bane');
    expect(pj(x, clara.id).efectos?.every((ef) => ef.modificadores.every((m) => m.objetivo === 'nota'))).toBe(true);
  });

  it('respeta cuántos objetivos admite y que existan', () => {
    const { e, clara, bran, orco } = mesa();
    const h = rasgo('Shield of Faith');
    const con: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === clara.id ? { ...p, habilidades: [h] } : p)) };
    expect(motivoNoLanzar(con, { lanzadorId: clara.id, hechizo: h, nivel: 1, objetivos: [bran.id], criaturas: [orco.id] })).toMatch(/como mucho a 1/);
    expect(motivoNoLanzar(con, { lanzadorId: clara.id, hechizo: h, nivel: 1, objetivos: [], criaturas: ['nadie'] })).toMatch(/ya no está/);
    expect(motivoNoLanzar(con, { lanzadorId: clara.id, hechizo: h, nivel: 1, objetivos: [], criaturas: [orco.id] })).toBeNull();
  });

  it('varios efectos a la vez: cada uno su insignia, en orden, con las condiciones al final', () => {
    const { e, clara, bran } = mesa();
    let x = lanzar(e, clara.id, rasgo('Bless'), { objetivos: [clara.id, bran.id] });
    x = aplicarEfecto(x, [bran.id], { nombre: 'Furia', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [{ objetivo: 'resistencia', texto: 'cortante' }] });
    x = { ...x, personajes: x.personajes.map((p) => (p.id === bran.id ? { ...p, condiciones: ['Derribado'] } : p)) };
    const lista = insigniasDe(x, actorDe(x, bran.id)!);
    expect(lista.map((i) => i.nombre)).toEqual(['Bless', 'Furia', 'Derribado']);
    expect(lista[0].tono).toBe('bueno');
    expect(lista[2].tono).toBe('malo');
  });

  it('el rango de daño de una fórmula', () => {
    expect(rangoFormula('1d6+3')).toEqual({ min: 4, max: 9 });
    expect(rangoFormula('4d6')).toEqual({ min: 4, max: 24 });
    expect(rangoFormula('2d8 + 1d6 - 1')).toEqual({ min: 2, max: 21 });
    expect(rangoFormula('Hola')).toBeNull();
  });

  it('los candidatos: la party y las criaturas del combate, aliados primero; al jugador no le salen las escondidas', () => {
    const { e, clara, orco } = mesa();
    const puesto: PuestoIniciativa = { id: orco.id, tipo: 'criatura', iniciativa: 10, desempate: 0 };
    const x: Estado = { ...e, encuentro: { activo: true, ronda: 1, turno: clara.id, orden: [puesto] } as unknown as Estado['encuentro'] };
    const c = candidatosObjetivo(x, clara.id, true);
    expect(c.slice(0, 2).every((y) => y.afiliacion === 'party')).toBe(true);
    expect(c.at(-1)).toMatchObject({ id: orco.id, esPersonaje: false });
    const oculta: Estado = { ...x, instancias: [{ ...orco, oculta: true } as Instancia] };
    expect(candidatosObjetivo(oculta, clara.id, false).some((y) => y.id === orco.id)).toBe(false);
  });
});

describe('recursos de acción con más de uno', () => {
  it('uno de cada por defecto; gastar cuenta y recuperar los devuelve', () => {
    const { e, clara } = mesa();
    expect(recursoDe(e, clara.id, 'accion')).toEqual({ max: 1, gastadas: 0, quedan: 1 });
    const g = gastar(e, clara.id, 'accion');
    expect(pj(g, clara.id).economia).toEqual({ accion: true });
    expect(agotadoRecurso(g, clara.id, 'accion')).toBe(true);
    expect(pj(recuperar(g, clara.id), clara.id).economia).toBeUndefined();
  });

  it('Acelerar da una acción más mientras dura (y dice de dónde sale)', () => {
    const { e, clara, bran } = mesa();
    const x = lanzar(e, clara.id, rasgo('Haste'), { objetivos: [bran.id] });
    expect(maximoRecurso(x, bran.id, 'accion')).toBe(2);
    expect(origenesRecurso(x, bran.id, 'accion')).toEqual(['Haste']);
    let y = gastar(x, bran.id, 'accion');
    expect(recursoDe(y, bran.id, 'accion')).toMatchObject({ gastadas: 1, quedan: 1 });
    y = gastar(y, bran.id, 'accion');
    expect(pj(y, bran.id).economia?.accion).toBe(2);
    expect(agotadoRecurso(y, bran.id, 'accion')).toBe(true);
    expect(recursoDe(gastar(y, bran.id, 'accion', false), bran.id, 'accion').quedan).toBe(1);
    // Al acabarse el conjuro, vuelve a una
    const sin = quitarEfecto(y, bran.id, pj(y, bran.id).efectos![0].id);
    expect(maximoRecurso(sin, bran.id, 'accion')).toBe(1);
  });

  it('los efectos de antes con la nota «Una acción más por turno» también cuentan', () => {
    const { e, bran } = mesa();
    const x = aplicarEfecto(e, [bran.id], { nombre: 'Acelerar', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [{ objetivo: 'nota', texto: 'Una acción más por turno' }] });
    expect(maximoRecurso(x, bran.id, 'accion')).toBe(2);
    expect(maximoRecurso(x, bran.id, 'adicional')).toBe(1);
  });

  it('un rasgo da adicionales y reacciones de más; lo concedido solo este turno se va al recuperar', () => {
    const { e, clara } = mesa();
    const conRasgo: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === clara.id ? { ...p, habilidades: [{ id: 'r', nombre: 'Manos rápidas', modificadores: [{ objetivo: 'adicionales', valor: 1 }, { objetivo: 'reacciones', valor: 2 }] }] } : p)) };
    expect(maximoRecurso(conRasgo, clara.id, 'adicional')).toBe(2);
    expect(maximoRecurso(conRasgo, clara.id, 'reaccion')).toBe(3);
    const oleada = concederRecurso(conRasgo, clara.id, 'accion', 1);
    expect(maximoRecurso(oleada, clara.id, 'accion')).toBe(2);
    expect(maximoRecurso(recuperar(oleada, clara.id), clara.id, 'accion')).toBe(1);
  });

  it('la Oleada de acción del guerrero pone un efecto que da una acción más', () => {
    const { e, bran } = mesa();
    const guerrero: Personaje = { ...pj(e, bran.id), clases: [{ clase: 'Guerrero', nivel: 5 }] };
    const x: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === bran.id ? guerrero : p)) };
    const r = recetaDe(x, guerrero, { id: 'o', nombre: 'Oleada de acción', usosMax: 1, usos: 1 });
    expect(r?.efecto?.modificadores).toEqual([{ objetivo: 'acciones', valor: 1 }]);
    expect(r?.usos).toEqual({ max: 1, recarga: 'Descanso corto' });
    const con = aplicarEfecto(x, [bran.id], r!.efecto!);
    expect(maximoRecurso(con, bran.id, 'accion')).toBe(2);
  });
});

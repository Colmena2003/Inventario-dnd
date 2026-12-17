// El compendio de criaturas (compendioCriaturas.ts): los datos generados de 5etools, la Forma salvaje por edición y
// nivel, y de punta a punta en combate con fichas de verdad: el Ataque múltiple y lo que pone un ataque al impactar.

import { describe, expect, it, vi } from 'vitest';

vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import bestias from '../data/criaturas/bestias.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { motivoNoPuede, prepararAtaqueCriatura } from './ataqueCriatura';
import {
  type EntradaCriatura, filtrarCompendio, fichaParaBestiario, limiteForma, valeComoForma, yaEnBestiario,
} from './compendioCriaturas';
import { ataquesPorAccion, recursoDe } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { bonoAtaque, cdSalvacion, formulaParte } from './fichaCriatura';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import { validarCriatura } from './bestiario';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

const lista = bestias as unknown as EntradaCriatura[];
const de = (nombre: string, edicion: '2014' | '2024') => lista.find((e) => e.ficha.nombre === nombre && e.edicion === edicion)!;
const fijo = (n: number) => () => n;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const puesto = (id: string, iniciativa: number, tipo: PuestoIniciativa['tipo']): PuestoIniciativa => ({ id, tipo, iniciativa, desempate: 0 });

/** Una mesa con esas criaturas del compendio en el bestiario y una instancia de cada, todas en combate. */
function mesa(...entradas: EntradaCriatura[]): { e: Estado; ids: string[] } {
  let e: Estado = migrar(estadoInicial());
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 40, pvActual: 40, efectos: [], condiciones: [], resistencias: [] })) };
  const ids: string[] = [];
  entradas.forEach((x, n) => {
    const c: Criatura = { ...fichaParaBestiario(x), id: `c${n}`, creada: 1, actualizada: 1 };
    e = { ...e, bestiario: [...(e.bestiario ?? []), c] };
    const r = prepararInstancias(e, c.id, 1, { idBase: `i${n}`, ahora: 1 });
    if (!r.ok) throw new Error(r.motivo);
    e = anadirInstancias(e, r.instancias);
    ids.push(r.instancias[0].id);
  });
  e = { ...e, encuentro: { activo: true, ronda: 1, turno: ids[0], turnoDesde: 1, orden: [...ids.map((id, n) => puesto(id, 20 - n, 'criatura')), puesto(e.personajes[0].id, 5, 'personaje')] } };
  return { e, ids };
}
const entradaDe = (plan: { tarjeta: import('./tipos').TarjetaLanzamiento }) => crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: plan.tarjeta });
const habilidad = (e: Estado, id: string, nombre: string) => e.bestiario!.find((c) => c.id === e.instancias!.find((i) => i.id === id)!.criaturaId)!.habilidades.find((h) => h.nombre === nombre)!;

describe('los datos del compendio', () => {
  it('todas las fichas son válidas para el bestiario, con su edición, libro y clave sin repetir', () => {
    expect(lista.length).toBeGreaterThan(300);
    const claves = new Set<string>();
    for (const x of lista) {
      expect(validarCriatura(fichaParaBestiario(x)), x.clave).toBeNull();
      expect(['2014', '2024']).toContain(x.edicion);
      expect(x.ficha.edicion).toBe(x.edicion);
      expect(claves.has(x.clave), x.clave).toBe(false);
      claves.add(x.clave);
      // Ids de habilidad sin repetir dentro de cada ficha
      const hs = x.ficha.habilidades.map((h) => h.id);
      expect(new Set(hs).size, x.clave).toBe(hs.length);
    }
  });

  it('hay bestias de las dos ediciones y son fichas distintas (el lobo de 2014 y el de 2024)', () => {
    const l14 = de('Wolf', '2014'), l24 = de('Wolf', '2024');
    expect(l14.fuente).toBe('MM');
    expect(l24.fuente).toBe('XMM');
    const c14 = { ...l14.ficha, id: 'a', creada: 0, actualizada: 0 } as Criatura;
    const c24 = { ...l24.ficha, id: 'b', creada: 0, actualizada: 0 } as Criatura;
    expect(formulaParte(c14, c14.habilidades.find((h) => h.nombre === 'Bite')!.ataque!.danos[0])).toBe('2d4+2');
    expect(formulaParte(c24, c24.habilidades.find((h) => h.nombre === 'Bite')!.ataque!.danos[0])).toBe('1d6+2');
  });

  it('los números de sus ataques son los del libro (oso pardo de 2014)', () => {
    const c = { ...de('Brown Bear', '2014').ficha, id: 'x', creada: 0, actualizada: 0 } as Criatura;
    const garras = c.habilidades.find((h) => h.nombre === 'Claws')!.ataque!;
    expect(bonoAtaque(c, garras)).toBe(6);
    expect(formulaParte(c, garras.danos[0])).toBe('2d6+4');
    expect(c.ataquesPorAccion).toBe(2);
  });

  it('el buscador: por texto, edición, tipo y desafío', () => {
    expect(filtrarCompendio(lista, { texto: 'wolf', edicion: '2024' }).map((x) => x.ficha.nombre)).toEqual(expect.arrayContaining(['Wolf', 'Dire Wolf']));
    expect(filtrarCompendio(lista, { texto: 'lobo' })).toEqual([]);
    expect(filtrarCompendio(lista, { tipo: 'Elemental' }).every((x) => x.ficha.tipo === 'Elemental')).toBe(true);
    expect(filtrarCompendio(lista, { crMax: 0.25, edicion: '2014' }).every((x) => ['0', '1/8', '1/4'].includes(x.ficha.desafio ?? ''))).toBe(true);
  });

  it('en el bestiario del Máster: en su libro, oculta para la party, y se reconoce para no duplicarla', () => {
    const f = fichaParaBestiario(de('Wolf', '2024'));
    expect(f).toMatchObject({ libro: 'dm', acceso: 'ninguno', compendio: 'wolf|xmm' });
    const c = { ...f, id: 'x', creada: 0, actualizada: 0 } as Criatura;
    expect(yaEnBestiario([c], de('Wolf', '2024'))?.id).toBe('x');
    expect(yaEnBestiario([c], de('Wolf', '2014'))).toBeUndefined();
  });
});

describe('Forma salvaje', () => {
  it('[2014] los límites por nivel y el Círculo de la Luna', () => {
    expect(limiteForma({ edicion: '2014', nivel: 1 })).toBeNull();
    expect(limiteForma({ edicion: '2014', nivel: 2 })).toEqual({ cr: 0.25, sinVolar: true, sinNadar: true });
    expect(limiteForma({ edicion: '2014', nivel: 4 })).toEqual({ cr: 0.5, sinVolar: true, sinNadar: false });
    expect(limiteForma({ edicion: '2014', nivel: 8 })).toEqual({ cr: 1, sinVolar: false, sinNadar: false });
    expect(limiteForma({ edicion: '2014', nivel: 2, luna: true })?.cr).toBe(1);
    expect(limiteForma({ edicion: '2014', nivel: 9, luna: true })?.cr).toBe(3);
    expect(limiteForma({ edicion: '2014', nivel: 18, luna: true })?.cr).toBe(6);
  });

  it('[2024] nadar desde el principio, volar desde el 8; Luna: nivel/3', () => {
    expect(limiteForma({ edicion: '2024', nivel: 2 })).toEqual({ cr: 0.25, sinVolar: true, sinNadar: false });
    expect(limiteForma({ edicion: '2024', nivel: 3, luna: true })?.cr).toBe(1);
    expect(limiteForma({ edicion: '2024', nivel: 6, luna: true })?.cr).toBe(2);
  });

  it('qué bestias valen: el lobo sí a nivel 2; el oso pardo no; el águila gigante (vuela) no hasta el 8; cada edición las suyas', () => {
    const o14 = { edicion: '2014' as const, nivel: 2 };
    expect(valeComoForma(de('Wolf', '2014'), o14)).toBe(true);
    expect(valeComoForma(de('Wolf', '2024'), o14)).toBe(false);
    expect(valeComoForma(de('Brown Bear', '2014'), o14)).toBe(false);
    expect(valeComoForma(de('Brown Bear', '2014'), { ...o14, luna: true })).toBe(true);
    expect(valeComoForma(de('Giant Eagle', '2014'), { edicion: '2014', nivel: 6, luna: true })).toBe(false);
    expect(valeComoForma(de('Giant Eagle', '2014'), { edicion: '2014', nivel: 8, luna: true })).toBe(true);
    // Los elementales, solo el druida de la Luna de 2014 desde el nivel 10
    expect(valeComoForma(de('Fire Elemental', '2014'), { edicion: '2014', nivel: 9, luna: true })).toBe(false);
    expect(valeComoForma(de('Fire Elemental', '2014'), { edicion: '2014', nivel: 10, luna: true })).toBe(true);
    // Los enjambres no
    expect(filtrarCompendio(lista, { forma: { edicion: '2014', nivel: 20, luna: true } }).some((x) => x.etiquetas?.includes('enjambre'))).toBe(false);
  });
});

describe('en combate, con fichas del compendio', () => {
  it('Ataque múltiple: el oso pardo muerde y araña con una sola acción, y un tercer ataque pide otra', () => {
    let { e, ids: [oso] } = mesa(de('Brown Bear', '2014'));
    const pj = e.personajes[0].id;
    expect(ataquesPorAccion(e, oso)).toBe(2);
    for (const nombre of ['Bite', 'Claws']) {
      const h = habilidad(e, oso, nombre);
      const r = prepararAtaqueCriatura(e, { instanciaId: oso, habilidadId: h.id, objetivos: [pj] }, fijo(10));
      if (!r.ok) throw new Error(r.motivo);
      e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    }
    expect(recursoDe(e, oso, 'accion').quedan).toBe(0);
    expect(motivoNoPuede(e, e.instancias!.find((i) => i.id === oso)!, habilidad(e, oso, 'Bite'))).toMatch(/acción/);
  });

  it('sin Ataque múltiple, el segundo ataque pide otra acción (el lobo)', () => {
    let { e, ids: [lobo] } = mesa(de('Wolf', '2014'));
    const pj = e.personajes[0].id;
    const h = habilidad(e, lobo, 'Bite');
    const r = prepararAtaqueCriatura(e, { instanciaId: lobo, habilidadId: h.id, objetivos: [pj] }, fijo(10));
    if (!r.ok) throw new Error(r.motivo);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    expect(motivoNoPuede(e, e.instancias!.find((i) => i.id === lobo)!, h)).toMatch(/acción/);
  });

  it('el lobo de 2014 derriba si falla la salvación de FUE CD 11', () => {
    const { e, ids: [lobo] } = mesa(de('Wolf', '2014'));
    const pj = e.personajes[0].id;
    const h = habilidad(e, lobo, 'Bite');
    expect(cdSalvacion(e.bestiario![0], h.ataque!.salvacion!)).toBe(11);
    // Todo a 1: el ataque (1 + 4) no llega; con 20, impacta y la salvación (20) se supera
    const r = prepararAtaqueCriatura(e, { instanciaId: lobo, habilidadId: h.id, objetivos: [pj] }, fijo(20));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.estados).toEqual([]);
  });

  it('el lobo de 2024 derriba al impactar, sin salvación, a un objetivo mediano; a uno grande, no', () => {
    const { e, ids: [lobo, oso] } = mesa(de('Wolf', '2024'), de('Brown Bear', '2024'));
    const pj = e.personajes[0].id;
    const h = habilidad(e, lobo, 'Bite');
    const r = prepararAtaqueCriatura(e, { instanciaId: lobo, habilidadId: h.id, objetivos: [pj] }, fijo(19));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.estados.map((x) => x.condicion)).toEqual(['derribado']);
    expect(actorDe(e, oso)?.tamano).toBe('grande');
    const r2 = prepararAtaqueCriatura(e, { instanciaId: lobo, habilidadId: h.id, objetivos: [oso] }, fijo(19));
    if (!r2.ok) throw new Error(r2.motivo);
    expect(r2.plan.estados).toEqual([]);
    expect(r2.plan.tarjeta.objetivos[0].cambios.join(' ')).toMatch(/Demasiado grande/);
  });

  it('el cocodrilo agarra al morder (escapar CD 12) y queda en la tarjeta', () => {
    let { e, ids: [coco] } = mesa(de('Crocodile', '2014'));
    const pj = e.personajes[0].id;
    const h = habilidad(e, coco, 'Bite');
    const r = prepararAtaqueCriatura(e, { instanciaId: coco, habilidadId: h.id, objetivos: [pj] }, fijo(19));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.estados).toEqual([{ actorId: pj, condicion: 'agarrado', fuente: 'Bite (escapar CD 12)', deImpacto: true }]);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    expect(e.personajes[0].condiciones).toContain('agarrado');
  });
});

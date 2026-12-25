// El compendio de criaturas (compendioCriaturas.ts): los datos generados de 5etools, la Forma salvaje por edición y
// nivel, y de punta a punta en combate con fichas de verdad: el Ataque múltiple y lo que pone un ataque al impactar.

import { describe, expect, it, vi } from 'vitest';

vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import bestias from '../data/criaturas/bestias.json';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaConjuro } from './compendio';
import invocaciones from '../data/criaturas/invocaciones.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import companeros from '../data/criaturas/companeros.json';
import manual from '../data/criaturas/manual.json';
import { nivelDeLanzar } from './conjuros';
import { conjurosCriatura, prepararConjuroCriatura } from './lanzadorCriatura';
import { prepararForcejeo } from './forcejeo';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { motivoNoPuede, prepararAtaqueCriatura } from './ataqueCriatura';
import {
  type DatosLanzamiento, type EntradaCriatura, fichaInvocada, resolverConjuros, textoInvocado, filtrarCompendio, fichaParaBestiario, limiteForma, nivelesInvocacion, valeComoForma, yaEnBestiario,
} from './compendioCriaturas';
import { ataquesPorAccion, recursoDe } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { bonoAtaque, cdSalvacion, formulaParte } from './fichaCriatura';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import { validarCriatura } from './bestiario';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

// Como la web al cargar: los conjuros por referencia, copiados del compendio
const porId = new Map((hechizos as unknown as EntradaConjuro[]).map((x) => [x.id, x]));
const lista = [...(bestias as unknown as EntradaCriatura[]), ...(invocaciones as unknown as EntradaCriatura[]), ...(conjuradas as unknown as EntradaCriatura[]), ...(companeros as unknown as EntradaCriatura[]), ...(manual as unknown as EntradaCriatura[])]
  .map((e) => resolverConjuros(e, porId));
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

  it('soltarse del cocodrilo se mide contra su «escape DC 12» del libro, en las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      let { e, ids: [coco] } = mesa(de('Crocodile', ed));
      const pj = e.personajes[0].id;
      const h = habilidad(e, coco, 'Bite');
      const r = prepararAtaqueCriatura(e, { instanciaId: coco, habilidadId: h.id, objetivos: [pj] }, fijo(19));
      if (!r.ok) throw new Error(r.motivo);
      e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
      expect(e.personajes[0].detalleCondiciones?.agarrado).toMatchObject({ origen: coco, escapeCd: 12 });
      const s = prepararForcejeo(e, pj, 'soltarse', undefined, true, fijo(1));
      if (!s.ok) throw new Error(s.motivo);
      expect(s.plan.tarjeta.objetivos[0].salvacion?.cd, ed).toBe(12);
    }
  });

  it('el cocodrilo agarra al morder (escapar CD 12) y queda en la tarjeta', () => {
    let { e, ids: [coco] } = mesa(de('Crocodile', '2014'));
    const pj = e.personajes[0].id;
    const h = habilidad(e, coco, 'Bite');
    const r = prepararAtaqueCriatura(e, { instanciaId: coco, habilidadId: h.id, objetivos: [pj] }, fijo(19));
    if (!r.ok) throw new Error(r.motivo);
    // [2014] «the target is grappled (escape DC 12). Until this grapple ends, the target is restrained»
    expect(r.plan.estados).toEqual([
      { actorId: pj, condicion: 'agarrado', fuente: 'Bite (escapar CD 12)', deImpacto: true, escapeCd: 12 }, { actorId: pj, condicion: 'apresado', fuente: 'Bite', deImpacto: true, mientras: 'agarrado' },
    ]);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    expect(e.personajes[0].condiciones).toContain('agarrado');
  });
});

describe('invocaciones: cambian con el nivel del conjuro y con quien lo lanza', () => {
  const lanza: DatosLanzamiento = { nivel: 4, ataque: 7, cd: 15, competencia: 3, lanzador: 'Blancanieves' };
  const comoC = (f: ReturnType<typeof fichaInvocada>) => ({ ...f, id: 'x', creada: 0, actualizada: 0 }) as Criatura;

  it('el espíritu bestial de tierra (2024) a nivel 4: CA 15, 40 PV, dos zarpazos +7 de 1d8+8, competencia del lanzador', () => {
    const e = de('Bestial Spirit (Land)', '2024');
    expect(e.invocacion).toMatchObject({ conjuro: 'Summon Beast', nivelBase: 2 });
    expect(nivelesInvocacion(e)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    const f = comoC(fichaInvocada(e, lanza));
    expect(f).toMatchObject({ nombre: 'Bestial Spirit (Land) · nivel 4 · Blancanieves', ca: 15, pv: 40, ataquesPorAccion: 2, competencia: 3 });
    const rend = f.habilidades.find((h) => h.nombre === 'Rend')!;
    expect(bonoAtaque(f, rend.ataque!)).toBe(7);
    expect(formulaParte(f, rend.ataque!.danos[0])).toBe('1d8+8');
    expect(rend.descripcion).toMatch(/\+7, reach 5 ft\. Hit: 1d8 \+ 8 Piercing damage/);
    // A nivel 2, un solo ataque (la mitad de 2) y 30 PV
    expect(fichaInvocada(e, { ...lanza, nivel: 2 })).toMatchObject({ ca: 13, pv: 30 });
    expect(fichaInvocada(e, { ...lanza, nivel: 2 }).ataquesPorAccion).toBeUndefined();
  });

  it('el espíritu dracónico de fuego (2024) a nivel 5: dos zarpazos y su aliento con la CD del lanzador', () => {
    const e = de('Draconic Spirit (Fire)', '2024');
    const f = comoC(fichaInvocada(e, { ...lanza, nivel: 5 }));
    expect(f).toMatchObject({ ca: 19, pv: 50, ataquesPorAccion: 3, multiataque: ['breath weapon'] });
    const aliento = f.habilidades.find((h) => h.nombre === 'Breath Weapon')!.ataque!;
    expect(aliento.salvacion).toMatchObject({ car: 'des', cd: 15, alSuperar: 'mitad', danos: [{ cantidad: 2, caras: 6, tipo: 'fuego' }] });
    expect(aliento).toMatchObject({ area: 'cono de 30 pies', objetivos: 0 });
  });

  it('el espíritu infernal diablo (2014) a nivel 7: llamas a distancia con el ataque del lanzador, 2d6+3+7', () => {
    const e = de('Fiendish Spirit (Devil)', '2014');
    const f = comoC(fichaInvocada(e, { ...lanza, nivel: 7 }));
    expect(f).toMatchObject({ ca: 19, pv: 55, ataquesPorAccion: 3 });
    const llama = f.habilidades.find((h) => h.nombre === 'Hurl Flame')!.ataque!;
    expect(bonoAtaque(f, llama)).toBe(7);
    expect(formulaParte(f, llama.danos[0])).toBe('2d6+10');
    expect(llama.rango).toEqual({ normal: 150 });
  });

  it('todas: con un lanzamiento, ningún número marca queda en la ficha y cada ataque usa el bono del lanzador', () => {
    const todas = lista.filter((x) => x.invocacion);
    expect(todas.length).toBeGreaterThan(60);
    for (const x of todas) {
      const casos = x.invocacion!.conjuro ? nivelesInvocacion(x).map((nivel) => ({ ...lanza, nivel })) : [1, 5, 20].map((nivelClase) => ({ ...lanza, nivelClase, mod: 3 }));
      for (const l of casos) {
        const nivel = l.nivel;
        const f = comoC(fichaInvocada(x, l));
        expect(JSON.stringify(f), x.clave).not.toMatch(/⟦|summonSpellLevel|\bPB\b(?! equals)|\b(777|888|1\d{3,5})\b/);
        for (const a of x.invocacion!.acciones) {
          const h = f.habilidades.find((y) => y.id === a.id)!;
          if (a.ataque) expect(bonoAtaque(f, h.ataque!), `${x.clave} ${h.nombre}`).toBe(7);
          if (a.salvacion) expect(h.ataque!.salvacion!.cd, `${x.clave} ${h.nombre}`).toBe(15);
        }
        expect(validarCriatura(fichaParaBestiario(x, l)), `${x.clave} ${nivel}`).toBeNull();
      }
    }
  });

  it('en el bestiario, cada nivel y lanzador es una criatura aparte', () => {
    const e = de('Bestial Spirit (Air)', '2014');
    const f = fichaParaBestiario(e, lanza);
    const c = { ...f, id: 'x', creada: 0, actualizada: 0 } as Criatura;
    expect(yaEnBestiario([c], e, lanza)?.id).toBe('x');
    expect(yaEnBestiario([c], e, { ...lanza, nivel: 5 })).toBeUndefined();
    expect(yaEnBestiario([c], e)).toBeUndefined();
  });

  it('en combate: el espíritu bestial ataca dos veces con una acción a nivel 4', () => {
    const e0 = de('Bestial Spirit (Land)', '2024');
    const conLanzamiento: EntradaCriatura = { ...e0, ficha: fichaInvocada(e0, lanza), invocacion: undefined };
    let { e, ids: [esp] } = mesa(conLanzamiento);
    const pj = e.personajes[0].id;
    const h = habilidad(e, esp, 'Rend');
    for (let n = 0; n < 2; n++) {
      const r = prepararAtaqueCriatura(e, { instanciaId: esp, habilidadId: h.id, objetivos: [pj] }, fijo(10));
      if (!r.ok) throw new Error(r.motivo);
      e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    }
    expect(motivoNoPuede(e, e.instancias!.find((i) => i.id === esp)!, h)).toMatch(/acción/);
  });
});

describe('las que traen otros conjuros (Conjure…, Summon Lesser/Greater Demon, Infernal Calling)', () => {
  it('cada conjuro con lo suyo: demonios menores de desafío 1 o menos; el dretch y los manes, sí', () => {
    const menores = filtrarCompendio(lista, { etiqueta: 'Summon Lesser Demon', edicion: '2014' }).map((x) => x.ficha.nombre);
    expect(menores).toEqual(expect.arrayContaining(['Dretch', 'Manes']));
    expect(filtrarCompendio(lista, { etiqueta: 'Summon Lesser Demon' }).every((x) => ['0', '1/8', '1/4', '1/2', '1'].includes(x.ficha.desafio ?? ''))).toBe(true);
    expect(filtrarCompendio(lista, { etiqueta: 'Conjure Elemental', edicion: '2014' }).map((x) => x.ficha.nombre)).toEqual(expect.arrayContaining(['Fire Elemental', 'Air Elemental']));
  });

  it('el alcance tras un paréntesis: el morningstar del bugbear acechador (2024) llega a 10 pies', () => {
    const f = de('Bugbear Stalker', '2024').ficha;
    expect(f.habilidades.find((h) => h.nombre === 'Morningstar')!.ataque!.alcancePies).toBe(10);
  });

  it('la magia de la dríade (2014): Carisma, CD 14, druidcraft a voluntad y Entangle 3 al día', () => {
    const l = de('Dryad', '2014').ficha.lanzador!;
    expect(l).toMatchObject({ car: 'car', cd: 14, espacios: [] });
    const enredar = l.conjuros.find((h) => h.nombre === 'Entangle')!;
    expect(enredar).toMatchObject({ usosMax: 3, usos: 3, recarga: 'Descanso largo', conjuro: { innato: true, nivel: 1 } });
    expect(l.conjuros.find((h) => h.nombre === 'Druidcraft')!.usosMax).toBeUndefined();
  });

  it('el mago (2014) con sus espacios por nivel, nivel de lanzador 9, CD 14 y +6', () => {
    const l = de('Mage', '2014')?.ficha.lanzador;
    if (!l) return; // el mago no es de ningún conjuro: llega con las más usadas
    expect(l).toMatchObject({ car: 'int', nivel: 9, cd: 14, ataque: 6, espacios: [4, 3, 3, 3, 1] });
  });

  it('en la mesa, sus usos al día se gastan en la criatura y no se recuperan solos', () => {
    let { e, ids: [dri] } = mesa(de('Dryad', '2014'));
    const enredar = e.bestiario![0].lanzador!.conjuros.find((h) => h.nombre === 'Entangle')!;
    for (let n = 0; n < 3; n++) {
      const r = prepararConjuroCriatura(e, { lanzadorId: dri, hechizo: enredar, nivel: 1, objetivos: [], criaturas: [] }, fijo(10));
      if (!r.ok) throw new Error(r.motivo);
      e = hacer(e, { tipo: 'conjuro-criatura', plan: r.plan });
      // Fuera de combate, para que no pida otra acción
      e = { ...e, encuentro: undefined };
    }
    expect(e.instancias!.find((i) => i.id === dri)!.usosGastados?.[enredar.id]).toBe(3);
    expect(prepararConjuroCriatura(e, { lanzadorId: dri, hechizo: enredar, nivel: 1, objetivos: [], criaturas: [] }).ok).toBe(false);
    e = hacer(e, { tipo: 'reponer-criatura', instanciaId: dri });
    expect(prepararConjuroCriatura(e, { lanzadorId: dri, hechizo: enredar, nivel: 1, objetivos: [], criaturas: [] }).ok).toBe(true);
  });

  it('«Cone of Cold (level 9 version)»: el archimago de 2024 lo lanza a nivel 9, 12d8 y no 8d8', () => {
    const { e, ids: [mago] } = mesa(de('Archmage', '2024'));
    const cono = conjurosCriatura(e.bestiario![0]).find((h) => h.nombre === 'Cone of Cold')!;
    expect(nivelDeLanzar(cono)).toBe(9);
    const r = prepararConjuroCriatura(e, { lanzadorId: mago, hechizo: cono, nivel: 9, objetivos: [e.personajes[0].id], criaturas: [] }, fijo(1));
    if (!r.ok) throw new Error(r.motivo);
    expect(JSON.stringify(r.plan.tarjeta)).toContain('12d8');
    // Los 56 conjuros con su nivel en la ficha, de las dos ediciones
    const conNivel = lista.flatMap((x) => (x.ficha.lanzador?.conjuros ?? []).filter((h) => /^\((?:level \d version|as a \d)/.test(h.descripcion ?? '')).map((h) => ({ x, h })));
    expect(conNivel.length).toBeGreaterThan(50);
    for (const { x, h } of conNivel) {
      const suyo = conjurosCriatura(x.ficha as Criatura).find((y) => y.id === h.id)!;
      expect(nivelDeLanzar(suyo), `${x.ficha.nombre}: ${h.nombre}`).toBe(Number(h.descripcion!.match(/\d/)![0]));
    }
  });
});

describe('compañeros de clase y monturas: dependen del nivel de clase, la competencia y el modificador', () => {
  const comoC = (f: ReturnType<typeof fichaInvocada>) => ({ ...f, id: 'x', creada: 0, actualizada: 0 }) as Criatura;
  const exploradora: DatosLanzamiento = { nivel: 0, ataque: 6, cd: 14, competencia: 3, nivelClase: 5, mod: 3, lanzador: 'Mérida' };

  it('la bestia de tierra del explorador (2024), nivel 5 y SAB +3: CA 16, 30 PV, golpe +6 de 1d8+5 y su vínculo suma +3', () => {
    const e = de('Beast of the Land', '2024');
    expect(e.invocacion).toMatchObject({ clase: 'Explorador', car: 'sab' });
    const f = comoC(fichaInvocada(e, exploradora));
    expect(f).toMatchObject({ nombre: 'Beast of the Land · Explorador 5 · Mérida', ca: 16, pv: 30, competencia: 3, actitud: 'no agresiva' });
    const golpe = f.habilidades.find((h) => h.nombre === "Beast's Strike")!.ataque!;
    expect(bonoAtaque(f, golpe)).toBe(6);
    expect(formulaParte(f, golpe.danos[0])).toBe('1d8+5');
    expect(f.habilidades.find((h) => h.nombre === 'Primal Bond')).toMatchObject({ automatizacion: 'auto', modificadores: [{ objetivo: 'salv:todas', valor: 3 }, { objetivo: 'pruebas:todas', valor: 3 }] });
  });

  it('la de 2014 (Tasha): CA 13 + competencia y daño 1d8 + 2 + competencia', () => {
    const f = comoC(fichaInvocada(de('Beast of the Land', '2014'), exploradora));
    expect(f).toMatchObject({ ca: 16, pv: 30 });
    expect(formulaParte(f, f.habilidades.find((h) => h.nombre === 'Maul')!.ataque!.danos[0])).toBe('1d8+5');
  });

  it('el draco del Drakewarden: mordisco +3 más la competencia y 1d6 más la competencia', () => {
    const f = comoC(fichaInvocada(de('Drake Companion', '2014'), exploradora));
    const m = f.habilidades.find((h) => h.nombre === 'Bite')!.ataque!;
    expect(bonoAtaque(f, m)).toBe(6);
    expect(formulaParte(f, m.danos[0])).toBe('1d6+3');
    expect(f.ca).toBe(17);
  });

  it('el defensor de acero (2014) de un artífice de nivel 3 con INT +3: 2 + 3 + 15 PV', () => {
    const f = comoC(fichaInvocada(de('Steel Defender', '2014'), { ...exploradora, nivelClase: 3 }));
    expect(f.pv).toBe(20);
    expect(f.ca).toBe(15);
  });

  it('la montura infernal de Find Steed (2024) a nivel 4: CA 14, 45 PV, golpe necrótico 1d8+4 y solo su mirada', () => {
    const f = comoC(fichaInvocada(de('Otherworldly Steed (Fiend)', '2024'), { ...exploradora, nivel: 4 }));
    expect(f).toMatchObject({ ca: 14, pv: 45 });
    const g = f.habilidades.find((h) => h.nombre === 'Otherworldly Slam')!.ataque!;
    expect(formulaParte(f, g.danos[0])).toBe('1d8+4');
    expect(g.danos[0].tipo).toBe('necrótico');
    expect(f.habilidades.map((h) => h.nombre)).toContain('Fell Glare');
    expect(f.habilidades.map((h) => h.nombre)).not.toContain('Healing Touch');
  });

  it('las etiquetas: familiares de las dos ediciones, monturas, muertos animados y la bestia del Beast Master de 2014', () => {
    expect(filtrarCompendio(lista, { etiqueta: 'Find Familiar', edicion: '2014' }).map((x) => x.ficha.nombre)).toEqual(expect.arrayContaining(['Owl', 'Cat', 'Imp', 'Pseudodragon', 'Quasit', 'Sprite']));
    expect(filtrarCompendio(lista, { etiqueta: 'Find Greater Steed' }).map((x) => x.ficha.nombre)).toEqual(expect.arrayContaining(['Griffon', 'Pegasus', 'Dire Wolf']));
    expect(filtrarCompendio(lista, { etiqueta: 'Animate Dead' }).map((x) => `${x.ficha.nombre} ${x.edicion}`)).toEqual(expect.arrayContaining(['Skeleton 2014', 'Zombie 2024']));
    expect(filtrarCompendio(lista, { etiqueta: 'Beast Master (2014)' }).map((x) => x.ficha.nombre)).toEqual(expect.arrayContaining(['Wolf', 'Panther']));
  });
});

describe('el texto de una invocación con sus números', () => {
  it('suma a los números sueltos, nunca a las caras de un dado', () => {
    const l: DatosLanzamiento = { nivel: 6, ataque: 7, cd: 15, competencia: 3, mod: 2 };
    expect(textoInvocado('takes 2d10 + summonSpellLevel fire damage', l)).toBe('takes 2d10 + 6 fire damage');
    expect(textoInvocado('Hit: 1d8 + 4 + summonSpellLevel Piercing', l)).toBe('Hit: 1d8 + 10 Piercing');
    expect(textoInvocado('restore 2d8 + ⟦pb⟧ hit points', l)).toBe('restore 2d8 + 3 hit points');
    expect(textoInvocado('1d8 + 2 + ⟦mod⟧ Slashing', l)).toBe('1d8 + 4 Slashing');
    expect(textoInvocado('+⟦ataque⟧ to hit, DC ⟦cd⟧; +⟦3+pb⟧ to hit', l)).toBe('+7 to hit, DC 15; +6 to hit');
  });
});

describe('conjuros por referencia', () => {
  it('cada referencia está en el compendio y llega entera a la ficha', () => {
    for (const e of lista.filter((x) => x.conjuros?.length)) {
      // Los de sus legendarias van aparte (accionLegendaria.ts)
      expect(e.ficha.lanzador!.conjuros.filter((h) => !h.conjuro?.soloAccion).length, e.clave).toBe(e.conjuros!.length);
      for (const h of e.ficha.lanzador!.conjuros) expect(h.conjuro?.nivel, `${e.clave} ${h.nombre}`).toBeTypeOf('number');
    }
  });
});

describe('las más usadas: el Monster Manual de 2014 y el de 2025', () => {
  it('el dragón rojo adulto (2014): aliento en cono con su CD, Ataque múltiple con Frightful Presence y la cola legendaria', () => {
    const f = de('Adult Red Dragon', '2014').ficha;
    const aliento = f.habilidades.find((h) => h.nombre === 'Fire Breath')!;
    expect(aliento.recarga).toBe('5-6');
    expect(aliento.ataque).toMatchObject({ area: 'cono de 60 pies', objetivos: 0, salvacion: { car: 'des', cd: 21, alSuperar: 'mitad', danos: [{ cantidad: 18, caras: 6, tipo: 'fuego' }] } });
    expect(f).toMatchObject({ ataquesPorAccion: 3, multiataque: ['frightful presence'], recursos: { legendarias: 3 } });
    const cola = f.habilidades.find((h) => h.nombre === 'Tail Attack')!;
    expect(cola.tipo).toBe('legendaria');
    expect(cola.ataque).toEqual(f.habilidades.find((h) => h.nombre === 'Tail')!.ataque);
  });

  it('los dos alientos del dragón de latón comparten la recarga: usar uno bloquea el otro', () => {
    const { e, ids: [dr] } = mesa(de('Adult Brass Dragon', '2014'));
    const c = e.bestiario![0];
    const fuego = c.habilidades.find((h) => h.nombre === 'Breath Weapons: Fire Breath')!;
    const sueno = c.habilidades.find((h) => h.nombre === 'Breath Weapons: Sleep Breath')!;
    expect(fuego.recargaGrupo).toBe(sueno.recargaGrupo);
    const i = { ...e.instancias!.find((x) => x.id === dr)!, recargando: [fuego.id] };
    expect(motivoNoPuede(e, i, sueno)).toMatch(/comparte la recarga/);
  });

  it('el goblin de 2014 y el de 2025 son fichas distintas, cada una con lo suyo', () => {
    const g14 = de('Goblin', '2014').ficha, g24 = de('Goblin Warrior', '2024').ficha;
    expect(g14.habilidades.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Nimble Escape', 'Scimitar', 'Shortbow']));
    expect(g24.habilidades.some((h) => h.ataque)).toBe(true);
  });

  it('el mago (2014): espacios por nivel, nivel 9, CD 14 y +6 con sus conjuros enteros', () => {
    const l = de('Mage', '2014').ficha.lanzador!;
    expect(l).toMatchObject({ car: 'int', nivel: 9, cd: 14, ataque: 6, espacios: [4, 3, 3, 3, 1] });
    expect(l.conjuros.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Fire Bolt', 'Fireball', 'Cone of Cold']));
    expect(l.conjuros.find((h) => h.nombre === 'Fireball')!.conjuro?.innato).toBeFalsy();
  });
});

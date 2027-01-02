// Las reacciones que devuelven el golpe, con las fichas de los dos manuales y de los libros de aventuras.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { crearTirada, ESTILO_DM } from './dados';
import { heroe } from './heroePrueba';
import { recursoDe } from './economia';
import { replicasDe, replicasPendientes } from './replica';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

const todas = ([manual, bestias, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();

it('cuáles son y con qué responden', () => {
  const l = todas.flatMap(({ edicion, ficha }) => ficha.habilidades.flatMap((h) => {
    const r = replicasDe(ficha, h);
    return r.length ? [`${ficha.nombre} ${edicion} · ${h.nombre}: ${r.map((x) => `${x.habilidad.nombre}${x.modo ? ' con ventaja' : ''}${x.libre ? ' gratis' : ''}${x.alAzar ? ` al azar a ${x.alAzar}` : ''}`).join(' | ')}`] : [];
  }));
  expect(l.sort()).toMatchInlineSnapshot(`
    [
      "Cockatrice Regent 2024 · Magical Backlash: Magical Backlash",
      "Construct Spirit (Clay) 2014 · Berserk Lashing: Slam al azar a 5",
      "Construct Spirit (Clay) 2024 · Berserk Lashing: Slam",
      "Living Portent 2014 · Price of Defiance: Price of Defiance",
      "Living Star (Necrotic) 2014 · Price of Defiance: Price of Defiance",
      "Living Star (Psychic) 2014 · Price of Defiance: Price of Defiance",
      "Maw of Yeenoghu 2014 · Fanged Rebuke: Bite al azar a 10",
      "Oread 2014 · Hellish Rebuke (2nd-Level Spell; 1/Day): Hellish Rebuke (2nd-Level Spell; 1/Day)",
      "Pirate Captain 2024 · Riposte: Rapier gratis",
      "Rust Monster 2024 · Reflexive Antennae: Antennae: Armor | Antennae: Weapon",
      "Tanarukk 2014 · Unbridled Fury: Bite con ventaja | Greatsword con ventaja",
      "Warrior Commander 2024 · Counterattack: Greatsword: Sap gratis | Greatsword: Maneuver gratis | Longbow gratis",
      "White Abishai 2014 · Vicious Reprisal: Bite al azar a 5",
    ]
  `);
});

const ORDEN = { activo: true, ronda: 1, turnoDesde: 1 };
function mesa(n: string, ed: string, registro: (yo: string) => object[], pies = 1) {
  const ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha, e = heroe('clase:fighter', 5, undefined, { agotamiento: 0 }), yo = e.personajes[0].id;
  return {
    ...e, objetos: [], bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i', criaturaId: 'c', nombre: n, pvActual: 100, pvMax: 100, condiciones: [], creada: 1 }],
    escenas: [{ id: 's', nombre: 'S', creada: 1, actualizada: 1 }], mesa: { activa: 's' }, fichas: [{ id: 'f', escenaId: 's', actorId: 'i', x: 4, y: 4, creada: 1, actualizada: 1 }, { id: 'g', escenaId: 's', actorId: yo, x: 4 + pies, y: 4, creada: 1, actualizada: 1 }],
    encuentro: { ...ORDEN, turno: yo, orden: [{ id: yo, tipo: 'personaje', iniciativa: 20, desempate: 0 }, { id: 'i', tipo: 'criatura', iniciativa: 5, desempate: 0 }] },
    registro: registro(yo),
  } as unknown as Estado;
}
const dano = (hecho = 9) => (yo: string) => [{ id: 'd', fecha: 50, autor: 'P', tipo: 'aplicacion', estado: 'hecha', de: yo, objetivos: [{ id: 'i', nombre: 'x', cantidad: 9, hecho }] }];
const ataque = (total: number, mas: object = {}) => (yo: string) => [{ id: 'a', fecha: 50, autor: 'P', quien: yo, tipo: 'tirada', objetivos: ['i'], alcance: '5 pies', siguiente: { formula: '1d8', motivo: 'x' },
  tirada: crearTirada({ quien: yo, nombre: 'P', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: total - 10, motivo: 'x' }, () => 10), ...mas }];
const impacta = (si: boolean, y: (yo: string) => object[]) => (yo: string) => [{ id: 'im', fecha: 51, autor: 'P', tipo: 'impacto', respondeA: 'a', impacta: si }, ...y(yo)];
const salen = (e: Estado) => replicasPendientes(e, 60, 1000).flatMap((x) => x.replicas.map((y) => y.habilidad.nombre));
/** Da la primera que le sale, con todos los dados en `cara`. */
function da(e: Estado, cara = 15) {
  const [x] = replicasPendientes(e, 60, 1000), y = x.replicas[0];
  const r = prepararAtaqueCriatura(e, { instanciaId: 'i', habilidadId: y.habilidad.id, objetivos: [x.contra[0]], ...(y.reaccion ? { reaccion: true } : {}), ...(y.libre ? { libre: true } : {}), ...(y.modo ? { modo: y.modo } : {}) }, (c) => Math.min(c, cara));
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarAtaqueCriatura(e, r.plan, { id: 'r', fecha: 55, autor: 'DM', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as EntradaRegistro) };
}
const queda = (e: Estado) => recursoDe(e, 'i', 'reaccion').quedan;

describe('a quien le ha hecho daño', () => {
  it.each([['Cockatrice Regent', '2024', 'Magical Backlash'], ['Living Portent', '2014', 'Price of Defiance'], ['Construct Spirit (Clay)', '2024', 'Slam']])('%s (%s): %s, una vez y con su reacción', (n, ed, que) => {
    const e = mesa(n, ed, dano());
    expect(salen(e)).toEqual([que]);
    const x = da(e);
    expect(x.plan.detalle[0].actorId).toBe(e.personajes[0].id);
    expect([queda(e), queda(x.e)]).toEqual([1, 0]);
    expect(salen(x.e)).toEqual([]);
    // Si no le ha entrado nada, o ya es tarde, no
    expect(salen(mesa(n, ed, dano(0)))).toEqual([]);
    expect(replicasPendientes(e, 5000, 1000)).toEqual([]);
  });
  it('un golpe cuerpo a cuerpo no llega a quien le da desde lejos', () => {
    expect(salen(mesa('Construct Spirit (Clay)', '2024', dano(), 8))).toEqual([]);
    expect(salen(mesa('Cockatrice Regent', '2024', dano(), 8))).toEqual(['Magical Backlash']);
  });
});

describe('a quien le da', () => {
  it('Unbridled Fury: Bite o Greatsword con ventaja, y no contra un disparo', () => {
    const e = mesa('Tanarukk', '2014', impacta(true, ataque(25)));
    expect(salen(e)).toEqual(['Bite', 'Greatsword']);
    expect(da(e).plan.dados[0].modo).toBe('ventaja');
    expect(salen(mesa('Tanarukk', '2014', impacta(true, ataque(25, { alcance: '150/600 pies' }))))).toEqual([]);
    expect(salen(mesa('Tanarukk', '2014', impacta(false, ataque(25))))).toEqual([]);
  });
});

describe('el ataque que regala la que sube la CA', () => {
  it.each([['Pirate Captain', 'Rapier'], ['Warrior Commander', 'Longbow']])('%s: si así falla, sin gastar otra reacción', (n, arma) => {
    const falla = mesa(n, '2024', impacta(false, ataque(10, { masCa: { i: 3 } })));
    expect(salen(falla)).toContain(arma);
    const x = da(falla);
    expect([queda(falla), queda(x.e), recursoDe(x.e, 'i', 'accion').quedan]).toEqual([1, 1, 1]);
    expect(salen(x.e)).toEqual([]);
    // Sin su reacción, o si aun así le da, no hay ataque
    expect(salen(mesa(n, '2024', impacta(false, ataque(10))))).toEqual([]);
    expect(salen(mesa(n, '2024', impacta(true, ataque(30, { masCa: { i: 3 } }))))).toEqual([]);
  });
});

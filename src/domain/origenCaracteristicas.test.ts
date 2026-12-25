import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import { CARACTERISTICAS } from './catalogo';
import { modsDeEleccion, type EntradaCompendio } from './compendio';
import { baseDeMetodo, borradorVacio, conEdicion, origenDe, pendientes, puntuaciones, vistaPrevia, type Borrador, type MetodoCaracteristicas } from './creador';
import { hoja } from './hoja';
import { bonosDeOrigen, guardarReparto, motivoReparto, ponerReparto } from './origenCaracteristicas';
import { catalogoDe } from './progresion';
import { asignar, tirar4d6 } from './tiradasCaracteristicas';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const c24 = catalogoDe(todo, '2024');
const e0 = estadoInicial();
const idRaza = (nombre: string) => (nombre.startsWith('raza:') ? nombre : c14.razas.find((r) => r.nombre === nombre)!.id);

/** El borrador con ese método de generación y las seis puntuaciones ya puestas. */
const conMetodo = (b: Borrador, m: MetodoCaracteristicas): Borrador => {
  if (m !== 'tiradas') return { ...b, metodo: m, base: baseDeMetodo(m) };
  const tiradas = Array.from({ length: 6 }, () => tirar4d6());
  const asignadas = CARACTERISTICAS.reduce((a, [k], i) => asignar(a, k, i), {} as Borrador['asignadas']);
  return { ...b, metodo: 'tiradas', tiradas, asignadas };
};
const bor14 = (raza: string, tasha = false): Borrador => ({ ...borradorVacio(e0), edicion: '2014', tasha, claseId: 'clase:fighter', razaId: idRaza(raza), trasfondoId: 'trasfondo:soldier' });
const bor24 = (tasha = false): Borrador => ({ ...borradorVacio(e0), edicion: '2024', tasha, claseId: 'clase:fighter-2024', razaId: c24.razas[0].id, trasfondoId: 'trasfondo:acolyte-2024' });
const car = (b: Borrador, cat: typeof c14) => { const p = vistaPrevia(e0, b, cat); return hoja({ ...e0, personajes: [...e0.personajes, p] }, p).car; };
const METODOS: MetodoCaracteristicas[] = ['tiradas', 'estandar', 'puntos', 'manual'];

describe('aumentos de origen', () => {
  it('2014 estándar: la raza da sus aumentos fijos y se suman una sola vez con cualquier método', () => {
    const b0 = bor14('Dwarf (Hill)');
    const o = origenDe(b0, c14);
    expect(o.reparto).toBeUndefined();
    expect(bonosDeOrigen(o).map((x) => [x.car, x.valor, x.fuente])).toEqual([['con', 2, 'raza'], ['sab', 1, 'raza']]);
    for (const m of METODOS) {
      const b = conMetodo(b0, m);
      const base = puntuaciones(b);
      const c = car(b, c14);
      expect(c.con.total - base.con, m).toBe(2);
      expect(c.sab.total - base.sab, m).toBe(1);
      expect(c.fue.total - base.fue, m).toBe(0);
      expect(pendientes(e0, b, c14).caracteristicas, m).toEqual([]);
    }
  });

  it('2014 con Tasha: se reparte un +2 y un +1 en lo que se quiera, con cualquier método; sin reparto falta decidirlo', () => {
    const b0 = bor14('Dwarf (Hill)', true);
    const o = origenDe(b0, c14);
    expect(o.fijos).toEqual([]);
    expect(o.delManual?.map((x) => x.car)).toEqual(['con', 'sab']);
    expect(ponerReparto(o.reparto!, 'fue', 2)).toEqual({ fue: 2 });
    for (const m of METODOS) {
      const sin = conMetodo(b0, m);
      expect(pendientes(e0, sin, c14).caracteristicas.length, m).toBeGreaterThan(0);
      const b = { ...sin, ...guardarReparto(o, '2014', {}, { int: 2, car: 1 }) };
      const base = puntuaciones(b);
      const c = car(b, c14);
      expect(c.int.total - base.int, m).toBe(2);
      expect(c.car.total - base.car, m).toBe(1);
      expect(c.con.total - base.con, m).toBe(0);
      expect(pendientes(e0, b, c14).caracteristicas, m).toEqual([]);
    }
  });

  it('2014 con Tasha: una raza de Monstruos del Multiverso, sin aumentos fijos, también se reparte; sin Tasha solo avisa', () => {
    const sin = origenDe(bor14('raza:orc-mpmm'), c14);
    expect(sin.fijos).toEqual([]);
    expect(sin.aviso).toBeTruthy();
    const con = origenDe(bor14('raza:orc-mpmm', true), c14);
    expect(con.reparto?.tasha).toBe(true);
    expect(con.aviso).toBeUndefined();
  });

  it('2014: el semielfo, con su reparto propio, lo hace en Características y no en Origen', () => {
    const b0 = bor14('Half-Elf');
    const o = origenDe(b0, c14);
    expect(o.fijos.map((x) => x.car)).toEqual(['car']);
    expect(o.reparto).toMatchObject({ fuente: 'raza', puntos: 2, tasha: false });
    expect(motivoReparto(o.reparto!)).not.toBeNull();
    expect(pendientes(e0, b0, c14).origen.some((t) => /repart/i.test(t))).toBe(false);
    const b = { ...conMetodo(b0, 'estandar'), ...guardarReparto(o, '2014', {}, { fue: 1, des: 1 }) };
    expect(pendientes(e0, b, c14).caracteristicas).toEqual([]);
    const c = car(b, c14);
    expect(c.fue.total - puntuaciones(b).fue).toBe(1);
    expect(c.car.total - puntuaciones(b).car).toBe(2);
  });

  it('2024 estándar: los aumentos los da el trasfondo, entre las tres características que lista, y la especie no da ninguno', () => {
    const b0 = bor24();
    const o = origenDe(b0, c24);
    expect(o.fijos).toEqual([]);
    expect(o.reparto).toMatchObject({ fuente: 'trasfondo', opciones: ['int', 'sab', 'car'], puntos: 3, maxCada: 2, tasha: false });
    expect(ponerReparto(o.reparto!, 'fue', 1)).toBeNull();
    expect(ponerReparto(o.reparto!, 'sab', 3)).toBeNull();
    for (const m of METODOS) {
      const b = { ...conMetodo(b0, m), ...guardarReparto(o, '2024', {}, { int: 2, sab: 1 }) };
      const base = puntuaciones(b);
      const c = car(b, c24);
      expect(c.int.total - base.int, m).toBe(2);
      expect(c.sab.total - base.sab, m).toBe(1);
      expect(c.fue.total - base.fue, m).toBe(0);
      expect(pendientes(e0, b, c24).caracteristicas, m).toEqual([]);
    }
    // Una característica que el trasfondo no lista no vale sin Tasha
    const mal = { ...b0, trasfondo: { reparto: { fue: 2, int: 1 } } };
    expect(bonosDeOrigen(origenDe(mal, c24))).toEqual([]);
  });

  it('2024 con Tasha: los aumentos del trasfondo pueden ir a cualquiera de las seis', () => {
    const b0 = bor24(true);
    const o = origenDe(b0, c24);
    expect(o.reparto).toMatchObject({ opciones: ['fue', 'des', 'con', 'int', 'sab', 'car'], tasha: true });
    const b = { ...conMetodo(b0, 'estandar'), ...guardarReparto(o, '2024', {}, { fue: 2, con: 1 }) };
    expect(pendientes(e0, b, c24).caracteristicas).toEqual([]);
    const c = car(b, c24);
    expect(c.fue.total - puntuaciones(b).fue).toBe(2);
    expect(c.con.total - puntuaciones(b).con).toBe(1);
    expect(vistaPrevia(e0, b, c24).tasha).toBe(true);
  });

  it('cambiar de método conserva los aumentos sin duplicarlos; cambiar de edición los quita', () => {
    const o = origenDe(bor14('Dwarf (Hill)', true), c14);
    let b: Borrador = { ...bor14('Dwarf (Hill)', true), ...guardarReparto(o, '2014', {}, { fue: 2, des: 1 }) };
    const totales = METODOS.map((m) => { b = conMetodo(b, m); return car(b, c14).fue.total - puntuaciones(b).fue; });
    expect(totales).toEqual([2, 2, 2, 2]);
    const otra = conEdicion(b, '2024');
    expect(otra.bonosTasha).toBeUndefined();
    expect(otra.razaId).toBeUndefined();
    expect(bonosDeOrigen(origenDe(otra, c24))).toEqual([]);
  });

  it('cambiar de raza recalcula los aumentos', () => {
    const a = bonosDeOrigen(origenDe(bor14('Dwarf (Hill)'), c14)).map((x) => x.car);
    const b = bonosDeOrigen(origenDe({ ...bor14('Dwarf (Hill)'), razaId: idRaza('Human') }, c14)).map((x) => x.car);
    expect(a).toEqual(['con', 'sab']);
    expect(b).toHaveLength(6);
  });

  it('la vista previa enseña los aumentos aunque falte otra elección (habilidades, reparto a medias)', () => {
    // Semielfo sin elegir habilidades ni reparto: el +2 CAR fijo ya cuenta
    const b = conMetodo(bor14('Half-Elf'), 'estandar');
    expect(car(b, c14).car.total - puntuaciones(b).car).toBe(2);
    // Trasfondo de 2024 con solo medio reparto: lo puesto ya cuenta
    const t = { ...conMetodo(bor24(), 'estandar'), trasfondo: { reparto: { int: 2 } } };
    expect(car(t, c24).int.total - puntuaciones(t).int).toBe(2);
  });
});

describe('El +2 que va entero a una característica (2014)', () => {
  // [TCE] Custom Lineage: «One ability score of your choice increases by 2.»
  // [SCAG] Tiefling variant: «Your Intelligence score increases by 1, and your Charisma score increases by 2» (o Dexterity, la de Winged… como el salvaje)
  it('Custom Lineage y los tieflings variantes no dejan +1/+1', () => {
    for (const nombre of ['Custom Lineage (Darkvision)', 'Custom Lineage (Skill Proficiency)', 'Tiefling (Variant; Infernal Legacy)', 'Tiefling (Variant; Winged)']) {
      const r = origenDe(bor14(nombre), c14).reparto!;
      expect(r.texto, nombre).toBe('+2 en una');
      expect(ponerReparto({ ...r, valor: { car: 1 } }, 'des', 1), nombre).toBeNull();
      expect(ponerReparto(r, 'car', 2), nombre).toEqual({ car: 2 });
      expect(() => modsDeEleccion(c14.razas.find((x) => x.nombre === nombre)!.eleccion!, { car: 1, des: 1 }), nombre).toThrow();
    }
  });
  it('el semielfo sigue repartiendo +1 en dos distintas', () => {
    const r = origenDe(bor14('Half-Elf'), c14).reparto!;
    expect(ponerReparto({ ...r, valor: { fue: 1 } }, 'des', 1)).toEqual({ fue: 1, des: 1 });
  });
});

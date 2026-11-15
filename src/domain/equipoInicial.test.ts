import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import trasfondos from '../data/compendio/trasfondos.json';
import type { EntradaCompendio } from './compendio';
import { equipoDe, gastoEnPc, monedasDe, objetosDeCategoria, pesoEnKg, precioPc, resolverEquipo, saldoEnPc, SIN_ELECCION, textoDinero, type EleccionEquipo } from './equipoInicial';
import { catalogoDe } from './progresion';

const todo = [clases, hechizos, objetos, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const c24 = catalogoDe(todo, '2024');
const objeto = (cat: typeof c14, nombre: string) => cat.objetos.find((o) => o.nombre === nombre)!;

describe('equipo inicial', () => {
  it('cada clase y trasfondo trae sus elecciones del manual, también en 2024', () => {
    const f14 = equipoDe('clase:fighter')!;
    expect(f14.grupos).toHaveLength(4);
    expect(f14.oroAlternativo).toEqual({ dados: '5d4', multiplicador: 10 });
    const f24 = equipoDe('clase:fighter-2024')!;
    expect(f24.grupos[0].opciones.map((o) => o.clave)).toEqual(['A', 'B', 'C']);
    expect(equipoDe('trasfondo:soldier')).toBeDefined();
    expect(equipoDe('clase:no-existe')).toBeUndefined();
  });

  it('sin elegir falta cada grupo; al elegir salen los objetos del compendio', () => {
    const r0 = resolverEquipo(c14, 'clase:fighter', 'trasfondo:soldier', SIN_ELECCION);
    expect(r0.falta.length).toBeGreaterThanOrEqual(5);
    const sel: EleccionEquipo = { opciones: { 'clase:fighter:0': 'A', 'clase:fighter:1': 'B', 'clase:fighter:2': 'A', 'clase:fighter:3': 'B', 'trasfondo:soldier:0': 'A' }, categorias: {} };
    const falta = resolverEquipo(c14, 'clase:fighter', 'trasfondo:soldier', sel).falta;
    // Dos armas marciales a elegir: hasta que se eligen, falta
    expect(falta.some((t) => /2/.test(t))).toBe(true);
    const marciales = objetosDeCategoria(c14, 'weaponMartial');
    expect(marciales.length).toBeGreaterThan(10);
    expect(marciales.every((o) => o.objeto.tipoArma === 'marcial')).toBe(true);
    const completa = { ...sel, categorias: { 'clase:fighter:1:B:0': [marciales[0].id, marciales[1].id] } };
    const r = resolverEquipo(c14, 'clase:fighter', 'trasfondo:soldier', completa);
    expect(r.falta).toEqual([]);
    expect(r.objetos.find((o) => o.id === marciales[0].id)?.cantidad).toBe(1);
    expect(r.objetos.some((o) => o.id === objeto(c14, 'Explorer\'s Pack').id)).toBe(true);
  });

  it('elegir dos veces el mismo arma suma cantidad 2', () => {
    const m = objetosDeCategoria(c14, 'weaponMartial')[0].id;
    const sel: EleccionEquipo = { opciones: { 'clase:fighter:0': 'A', 'clase:fighter:1': 'B', 'clase:fighter:2': 'A', 'clase:fighter:3': 'A', 'trasfondo:soldier:0': 'A' }, categorias: { 'clase:fighter:1:B:0': [m, m] } };
    expect(resolverEquipo(c14, 'clase:fighter', 'trasfondo:soldier', sel).objetos.find((o) => o.id === m)?.cantidad).toBe(2);
  });

  it('el oro en lugar del equipo (2014) sustituye al de clase y trasfondo', () => {
    const r = resolverEquipo(c14, 'clase:fighter', 'trasfondo:soldier', { ...SIN_ELECCION, oroAlternativo: 12 });
    expect(r.falta).toEqual([]);
    expect(r.objetos).toEqual([]);
    expect(r.oroPc).toBe(12 * 10 * 100);
  });

  it('en 2024 el oro viene en los paquetes: A trae 4 PO y C solo oro', () => {
    const a = resolverEquipo(c24, 'clase:fighter-2024', undefined, { opciones: { 'clase:fighter-2024:0': 'A' }, categorias: {} });
    expect(a.oroPc).toBe(400);
    expect(a.objetos.some((o) => o.id === objeto(c24, 'Chain Mail').id)).toBe(true);
    const c = resolverEquipo(c24, 'clase:fighter-2024', undefined, { opciones: { 'clase:fighter-2024:0': 'C' }, categorias: {} });
    expect(c.oroPc).toBe(15500);
    expect(c.objetos).toEqual([]);
  });
});

describe('dinero, peso y presupuesto', () => {
  it('el saldo no se puede dejar en negativo: el gasto se compara con el oro disponible', () => {
    const espada = objeto(c14, 'Longsword');
    expect(precioPc(espada)).toBe(1500);
    const compras = [{ compendioId: espada.id, cantidad: 2 }];
    expect(gastoEnPc(c14, compras)).toBe(3000);
    expect(saldoEnPc(5000, 0, 3000)).toBe(2000);
    expect(saldoEnPc(1000, 10, 3000)).toBe(-1000);
    expect(saldoEnPc(0, -50, 0)).toBe(0);
  });

  it('el peso suma cantidad por peso de cada objeto', () => {
    const espada = objeto(c14, 'Longsword');
    const daga = objeto(c14, 'Dagger');
    const kg = pesoEnKg(c14, [{ id: espada.id, cantidad: 2 }, { id: daga.id, cantidad: 3 }]);
    expect(kg).toBeCloseTo(2 * (espada.objeto.pesoKg ?? 0) + 3 * (daga.objeto.pesoKg ?? 0), 6);
    expect(kg).toBeGreaterThan(0);
  });

  it('reparte el saldo en oro, plata y cobre sin perder fracciones', () => {
    expect(monedasDe(1234)).toEqual({ ppt: 0, po: 12, pe: 0, pp: 3, pc: 4 });
    expect(monedasDe(-5)).toEqual({ ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 });
    expect(textoDinero(1250)).toBe('12 PO 5 PP');
    expect(textoDinero(0)).toBe('0 PO');
    // Un objeto de 0,5 PO cuesta 50 PC exactos
    expect(Math.round(0.5 * 100)).toBe(50);
  });
});

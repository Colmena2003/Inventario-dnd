// Lo que se elige al lanzar un conjuro (modosConjuro.ts y los parches de scripts/5etools/eleccionesConjuro.ts), con los
// datos reales del compendio: la forma de lanzarlo cambia lo que hace, y el tipo de daño elegido llega a sus dados.

import { describe, expect, it, vi } from 'vitest';

vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { aplicarLanzamiento, motivoNoLanzar, prepararLanzamiento, vistaLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { conModo, modosDe } from './modosConjuro';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, version: '2014' | '2024' = '2014') => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === version)!, `h-${nombre}`);

function mesa(h: HabilidadPj): { e: Estado; mago: Personaje; amigo: Personaje } {
  const e0 = estadoInicial();
  const [a, b, ...resto] = e0.personajes;
  const mago: Personaje = { ...a, clases: [{ clase: 'Mago', nivel: 9 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [] };
  const amigo: Personaje = { ...b, efectos: [], condiciones: [] };
  return { e: { ...e0, personajes: [mago, amigo, ...resto], objetos: [] }, mago, amigo };
}
const eleccion = (mago: Personaje, h: HabilidadPj, extra: Partial<EleccionLanzamiento>): EleccionLanzamiento =>
  ({ lanzadorId: mago.id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...extra });

describe('la forma de lanzarlo', () => {
  it('Agrandar/Reducir: hay que elegir, y cada forma trae lo suyo (2014 y 2024)', () => {
    for (const v of ['2014', '2024'] as const) {
      const h = rasgo('Enlarge/Reduce', v);
      expect(modosDe(h).map((m) => m.nombre)).toEqual(['Agrandar', 'Reducir']);
      const { e, mago, amigo } = mesa(h);
      expect(motivoNoLanzar(e, eleccion(mago, h, { objetivos: [amigo.id] }))).toMatch(/Agrandar o Reducir/);
      const agrandar = conModo(h, 'Agrandar');
      expect(agrandar.conjuro?.modos).toBeUndefined();
      expect(agrandar.conjuro?.objetivos?.tipo).toBe('aliado');
      expect(agrandar.salvacion).toBeUndefined();
      const reducir = conModo(h, 'Reducir');
      expect(reducir.conjuro?.objetivos?.tipo).toBe('enemigo');
      expect(reducir.salvacion?.car).toBe('con');
      expect(reducir.conjuro?.efecto?.modificadores.some((m) => m.objetivo === 'desventaja')).toBe(true);
    }
  });

  it('Agrandar deja su efecto en el aliado, con su nombre, y la tarjeta dice la forma', () => {
    const h = rasgo('Enlarge/Reduce');
    const { e, mago, amigo } = mesa(h);
    const r = prepararLanzamiento(e, eleccion(mago, h, { modo: 'Agrandar', objetivos: [amigo.id] }), () => 3);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.texto).toMatch(/\(Agrandar\)/);
    expect(r.plan.tarjeta?.detalles?.[0]).toBe('Agrandar');
    const tras = aplicarLanzamiento(e, r.plan);
    const ef = tras.personajes.find((p) => p.id === amigo.id)!.efectos?.find((x) => x.nombre === 'Agrandar');
    expect(ef?.modificadores.some((m) => m.objetivo === 'danoExtra' && m.texto === '1d4')).toBe(true);
  });

  it('Arcane Vigor (2024) gasta sus dados de golpe, del más grande al más pequeño', () => {
    const h = rasgo('Arcane Vigor', '2024'), { e, mago } = mesa(h);
    const tu = { ...mago, pvActual: 1, clases: [{ clase: 'Mago', nivel: 6 }, { clase: 'Guerrero', nivel: 1 }] };
    const lanza = (p: Personaje, modo: string, nivel = 2) => {
      const e1 = { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) };
      const r = prepararLanzamiento(e1, eleccion(p, h, { modo, nivel }), () => 3);
      if (!r.ok) return r.motivo;
      const tras = aplicarLanzamiento(e1, r.plan).personajes.find((x) => x.id === p.id)!;
      return [tras.pvActual - p.pvActual, tras.dadosGolpeUsados];
    };
    // INT 18: +4
    expect(lanza(tu, 'Un dado')).toEqual([7, { 10: 1 }]);
    expect(lanza(tu, 'Todos los que puedas')).toEqual([10, { 10: 1, 6: 1 }]);
    expect(lanza(tu, 'Todos los que puedas', 3)).toEqual([13, { 10: 1, 6: 2 }]);
    expect(lanza({ ...tu, dadosGolpeUsados: { 10: 1, 6: 6 } }, 'Un dado')).toBe('No te quedan dados de golpe');
  });

  it('una forma puede pedir algo más: la maldición de una característica', () => {
    const h = rasgo('Bestow Curse');
    expect(modosDe(h)).toHaveLength(4);
    const una = conModo(h, 'Una característica');
    expect(una.conjuro?.elige?.titulo).toBe('Característica');
    expect(una.tiradas).toBeUndefined();
    const { e, mago } = mesa(h);
    const sinCar = eleccion(mago, h, { modo: 'Una característica' });
    expect(motivoNoLanzar(e, sinCar)).toBe('Elige: Característica');
    expect(vistaLanzamiento(e, mago, una, 3, 'Sabiduría').efecto).toMatch(/Sabiduría/);
  });

  it('Mirada siniestra (Eyebite) deja la condición de la forma elegida', () => {
    expect(conModo(rasgo('Eyebite'), 'Dormido').conjuro?.condiciones?.condiciones).toEqual(['Inconsciente']);
    expect(conModo(rasgo('Eyebite', '2024'), 'Enfermo').conjuro?.condiciones?.condiciones).toEqual(['Envenenado']);
  });
});

describe('el tipo de daño a elegir', () => {
  it("Dragon's Breath, Spirit Shroud, Absorb Elements y otros ya lo piden", () => {
    for (const [n, v] of [["Dragon's Breath", '2014'], ["Dragon's Breath", '2024'], ['Spirit Shroud', '2014'], ['Absorb Elements', '2014'], ['Elemental Bane', '2014'], ['Forbiddance', '2024'], ['Illusory Dragon', '2014'], ['Holy Star of Mystra', '2024']] as const) {
      expect(rasgo(n, v).conjuro?.elige?.titulo, n).toBe('Tipo de daño');
    }
  });

  it('el elegido llega a la etiqueta de sus dados y al efecto', () => {
    const aliento = rasgo("Dragon's Breath");
    const { e, mago } = mesa(aliento);
    const orbe = rasgo('Chromatic Orb');
    expect(vistaLanzamiento(e, mago, orbe, 1, 'fuego').lineas.join(' ')).toMatch(/fuego/);
    // El aliento lo da el botón que deja en quien lo recibe (accionesActivas.ts): aquí no hay dados
    expect(vistaLanzamiento(e, mago, aliento, 2, 'fuego').lineas.join('')).toBe('');
    const absorber = rasgo('Absorb Elements');
    const v = vistaLanzamiento(e, mago, absorber, 1, 'frío');
    expect(v.efecto).toMatch(/frío/);
  });

  it('Hex pide la característica y la pone en su efecto', () => {
    const hex = rasgo('Hex');
    expect(hex.conjuro?.elige?.opciones).toContain('Carisma');
    expect(hex.conjuro?.pendiente).toBeUndefined();
  });
});

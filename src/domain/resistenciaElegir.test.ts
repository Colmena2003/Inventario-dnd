// «Resistencia a un daño a elegir» (A2.12): de nota de texto a menú en el creador, en las dos ediciones, con los JSON reales.
import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import { modsDeResistencia, rasgoDeEntrada, type EntradaCompendio, type EntradaDote, type EntradaRaza } from './compendio';
import { borradorVacio, catalogoDeBorrador, pendientes } from './creador';

const lista = [...clases, ...dotes, ...hechizos, ...razas, ...trasfondos] as unknown as EntradaCompendio[];
const dote = (id: string) => (dotes as unknown as EntradaDote[]).find((x) => x.id === id)!;
const raza = (id: string) => (razas as unknown as EntradaRaza[]).find((x) => x.id === id)!;
const resistencias = (mods: { objetivo: string; texto?: string }[] = []) => mods.filter((m) => m.objetivo === 'resistencia').map((m) => m.texto);

describe('resistencia a un daño a elegir', () => {
  it('ya no queda como nota en ninguna raza ni dote', () => {
    const notas = lista.flatMap((x) => ('modificadores' in x ? x.modificadores ?? [] : [])).filter((m) => m.objetivo === 'nota' && /Resistencia a un daño a elegir/.test(m.texto ?? ''));
    expect(notas).toEqual([]);
    const conMenu = lista.filter((x) => 'eligeResistencia' in x && x.eligeResistencia).map((x) => x.id).sort();
    expect(conMenu).toEqual([
      'dote:boon-of-energy-resistance-2024', 'dote:dragonscarred-2024-frhof', 'dote:portal-jumper-2024-au',
      'dote:scion-of-the-outer-planes-sato', 'dote:spell-resistant-2024-au', 'raza:reborn-2024-rhw',
    ]);
  });

  it('Boon of Energy Resistance (2024) da dos, distintas y de su lista', () => {
    const d = dote('dote:boon-of-energy-resistance-2024');
    expect(d.eligeResistencia).toMatchObject({ cuantas: 2 });
    expect(() => rasgoDeEntrada(d, 'h', { reparto: { con: 1 }, resistencias: ['fuego'] })).toThrow(/2 resistencias/);
    expect(() => rasgoDeEntrada(d, 'h', { reparto: { con: 1 }, resistencias: ['fuego', 'fuego'] })).toThrow(/2 resistencias/);
    expect(() => rasgoDeEntrada(d, 'h', { reparto: { con: 1 }, resistencias: ['fuego', 'fuerza'] })).toThrow(/2 resistencias/);
    expect(resistencias(rasgoDeEntrada(d, 'h', { reparto: { con: 1 }, resistencias: ['fuego', 'psíquico'] }).modificadores)).toEqual(['fuego', 'psíquico']);
  });

  it('Spell Resistant (2024) y la raza Reborn: una', () => {
    expect(resistencias(rasgoDeEntrada(dote('dote:spell-resistant-2024-au'), 'h', { reparto: { con: 1 }, resistencias: ['trueno'] }).modificadores)).toEqual(['trueno']);
    const r = raza('raza:reborn-2024-rhw');
    // También pide una habilidad: el creador avisa de una cosa cada vez
    expect(() => rasgoDeEntrada(r, 'h', { habilidades: ['atletismo'] })).toThrow(/una resistencia/);
    expect(resistencias(rasgoDeEntrada(r, 'h', { habilidades: ['atletismo'], resistencias: ['necrótico'] }).modificadores)).toEqual(['necrótico']);
  });

  it('Scion of the Outer Planes (2014): el plano elegido en sus conjuros fija la resistencia, sin menú', () => {
    const d = dote('dote:scion-of-the-outer-planes-sato');
    expect(d.eligeResistencia?.segunLista).toHaveLength(d.conjuros!.length);
    expect(() => modsDeResistencia(d.eligeResistencia!, {})).toThrow(/lista de conjuros/);
    // Las listas, en el orden de la tabla: caótico, malvado, bueno, legal, Tierras Exteriores
    expect(d.conjuros!.map((c) => c.lista)).toEqual(['Chaotic Outer Plane', 'Evil Outer Plane', 'Good Outer Plane', 'Lawful Outer Plane', 'The Outlands']);
    expect(modsDeResistencia(d.eligeResistencia!, { conjuros: { lista: 1 } })).toEqual([{ objetivo: 'resistencia', texto: 'necrótico' }]);
    expect(modsDeResistencia(d.eligeResistencia!, { conjuros: { lista: 3 } })).toEqual([{ objetivo: 'resistencia', texto: 'fuerza' }]);
  });

  it('Draconblood y Ravenite no tienen resistencia (su texto la cambia por otro rasgo)', () => {
    for (const id of ['raza:dragonborn-draconblood-egw', 'raza:dragonborn-ravenite-egw']) {
      const r = raza(id);
      expect(r.eligeResistencia).toBeUndefined();
      expect(/resistance/i.test(r.descripcion)).toBe(false);
    }
  });

  it('el creador la pide mientras falta y la pone en la ficha', () => {
    const e = estadoInicial();
    const b = { ...borradorVacio(e), edicion: '2024' as const, razaId: 'raza:reborn-2024-rhw', raza: { habilidades: ['atletismo' as const] } };
    const cat = catalogoDeBorrador(lista, b);
    expect(pendientes(e, b, cat).origen.join(' | ')).toMatch(/Reborn.*una resistencia/);
    expect(pendientes(e, { ...b, raza: { ...b.raza, resistencias: ['frío'] } }, cat).origen.join(' | ')).not.toMatch(/resistencia/);
  });
});

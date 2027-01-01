// Disparo arcano (huecos de combate, A2.12): las 16 opciones del compendio, por edición y por nivel.
import { describe, expect, it } from 'vitest';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { dadoDisparo2024, esOpcionDisparo, leerDisparo, usosDisparo } from './disparosArcanos';
import { migrar } from './objetos';
import { prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';

type Op = { id: string; nombre: string; version: '2014' | '2024'; tipoOpcion: string; descripcion: string };
const disparos = (opciones as Op[]).filter((x) => x.tipoOpcion === 'Disparo arcano');
const de = (n: string) => disparos.find((x) => x.nombre === n)!;

describe('Disparo arcano leído del texto', () => {
  it('las 16 opciones se reconocen (trinquete)', () => {
    expect(disparos.length).toBe(16);
    expect(disparos.filter((x) => !esOpcionDisparo(x))).toEqual([]);
  });

  it('2014: dados fijos que suben a nivel 18; el destierro solo hace daño a nivel 18', () => {
    expect(leerDisparo(de('Shadow Arrow').descripcion, '2014', 5)).toMatchObject({ dados: '2d6', tipoDano: 'psiquico', salvacion: 'sab' });
    expect(leerDisparo(de('Shadow Arrow').descripcion, '2014', 18).dados).toBe('4d6');
    expect(leerDisparo(de('Grasping Arrow').descripcion, '2014', 18).dados).toBe('4d6');
    expect(leerDisparo(de('Banishing Arrow').descripcion, '2014', 5).dados).toBeUndefined();
    expect(leerDisparo(de('Banishing Arrow').descripcion, '2014', 18).dados).toBe('2d6');
    expect(leerDisparo(de('Piercing Arrow').descripcion, '2014', 5)).toMatchObject({ salvacion: 'des', mitad: true });
  });

  it('2024: uno o dos dados de disparo arcano (d6, d8 a nivel 10, d10 a 15, d12 a 18)', () => {
    expect([3, 10, 15, 18].map(dadoDisparo2024)).toEqual(['d6', 'd8', 'd10', 'd12']);
    expect(leerDisparo(de('Beguiling Shot').descripcion, '2024', 10)).toMatchObject({ dados: '2d8', tipoDano: 'psiquico', salvacion: 'sab' });
    expect(leerDisparo(de('Shadow Shot').descripcion, '2024', 3).dados).toBe('1d6');
    expect(usosDisparo('2014', 4)).toBe(2);
    expect(usosDisparo('2024', 4)).toBe(4);
    expect(usosDisparo('2024', -1)).toBe(1);
  });
});

describe('la receta Disparo arcano', () => {
  it('gasta un uso y tira el daño de la opción, con la CD de INT', () => {
    const e0 = migrar(estadoInicial());
    const p0 = e0.personajes[0];
    const hab = (x: Op, id: string): HabilidadPj => ({ id, nombre: x.nombre, tipo: 'clase', compendioId: x.id, descripcion: x.descripcion });
    const e: Estado = { ...e0, personajes: e0.personajes.map((x) => (x.id === p0.id ? { ...x, edicion: '2024', clases: [{ clase: 'Guerrero', nivel: 10 }],
      habilidades: [{ id: 'h-as', nombre: 'Arcane Shot', tipo: 'subclase', descripcion: 'x' }, hab(de('Beguiling Shot'), 'h-beg')] } : x)) };
    const p = e.personajes[0];
    const r = recetaDe(e, p, p.habilidades!.find((h) => h.id === 'h-as')!)!;
    expect(r.id).toBe('disparo-arcano');
    expect(r.opciones![0]).toMatchObject({ dados: '2d8', tipoDados: 'dano', etiqueta: 'psiquico', salvacion: { car: 'sab' } });
    const x = prepararRasgo(e, { personajeId: p.id, habilidadId: 'h-as', opcion: 'h-beg' }, {}, () => 3);
    expect(x.ok && x.plan.gasta).toBe(1);
  });
});

describe('metamagia: lo que cuesta', () => {
  type M = { nombre: string; version: string; tipoOpcion: string; descripcion: string };
  const metas = (opciones as M[]).filter((x) => x.tipoOpcion === 'Metamagia');
  it('las 20 se reconocen y cada una dice su coste (salvo Hechizo gemelo de 2014, según el nivel)', async () => {
    const { costeMetamagia, esMetamagia } = await import('./disparosArcanos');
    expect(metas.length).toBe(20);
    expect(metas.filter((x) => !esMetamagia(x))).toEqual([]);
    const coste = (n: string, v: string) => costeMetamagia(metas.find((x) => x.nombre === n && x.version === v)!.descripcion);
    expect(coste('Heightened Spell', '2014')).toBe(3);
    expect(coste('Heightened Spell', '2024')).toBe(2);
    expect(coste('Quickened Spell', '2024')).toBe(2);
    expect(coste('Twinned Spell', '2014')).toBeNull();
    expect(coste('Twinned Spell', '2024')).toBe(1);
  });
});

describe('metamagia en la barra', () => {
  it('no se gasta desde la barra (se elige al lanzar); a mano sigue en Font of Magic', () => {
    const e0 = migrar(estadoInicial());
    const p0 = e0.personajes[0];
    const meta = (n: string) => (opciones as { nombre: string; version: string; tipoOpcion: string; descripcion: string }[]).find((x) => x.nombre === n && x.version === '2024' && x.tipoOpcion === 'Metamagia')!;
    const e: Estado = { ...e0, personajes: e0.personajes.map((x) => (x.id === p0.id ? { ...x, edicion: '2024', clases: [{ clase: 'Hechicero', nivel: 5 }],
      habilidades: [{ id: 'h-fm', nombre: 'Font of Magic', tipo: 'clase', descripcion: 'x', usosMax: 5 }, { id: 'h-q', nombre: 'Quickened Spell', tipo: 'clase', descripcion: meta('Quickened Spell').descripcion }] } : x)) };
    const p = e.personajes[0];
    expect(recetaDe(e, p, p.habilidades!.find((h) => h.id === 'h-q')!)).toBeNull();
    const fuente = recetaDe(e, p, p.habilidades!.find((h) => h.id === 'h-fm')!)!;
    expect(fuente.opciones!.find((o) => o.texto === 'Quickened Spell')).toMatchObject({ coste: 2 });
  });
});

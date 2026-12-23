import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import { filtroDe, conjurosOtorgadosDe } from '../../scripts/5etools/conjurosOtorgados';
import { rasgoDeEntrada, type EntradaCompendio } from './compendio';
import { conjuroDeTabla } from './conjurosSubclase';
import { candidatos, faltaConjuros, rasgosDeConjuros, tablaOtorgados } from './conjurosOtorgados';
import { hoja } from './hoja';
import { bonosDeHoja } from './lanzamiento';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
let n = 0;
const ids = () => `h${n++}`;
const e0 = estadoInicial();
const yuanti = c14.razas.find((r) => r.id === 'raza:yuan-ti-mpmm')!;
const guerrero = c14.clases.find((c) => c.id === 'clase:fighter')!;
const campeon = guerrero.subclases!.find((s) => s.corto === 'Champion')!.id;

/** Un guerrero yuan-ti sin nivel, con su raza y los conjuros que da a nivel 1, lanzando con CAR. */
function yuantiGuerrero(): Personaje {
  const raza = rasgoDeEntrada(yuanti, ids());
  const base: Personaje = { ...e0.personajes[0], id: 'pj-y', nombre: 'Sss', clases: [], habilidades: [raza], fue: 15, des: 12, con: 14, int: 8, sab: 10, car: 16, pvMax: 1, pvActual: 1 };
  return { ...base, habilidades: [raza, ...rasgosDeConjuros(yuanti, { conjuros: { car: 'car' } }, 1, c14.conjuros, ids)] };
}

describe('conjuros de raza y de dote', () => {
  it('importa additionalSpells de 5etools: fijos, a elegir, usos y característica', () => {
    expect(filtroDe('level=1|school=E;D')).toEqual({ niveles: [1], escuelas: ['Encantamiento', 'Adivinación'] });
    expect(filtroDe('level=0|class=Wizard|spell attack=m;r')).toEqual({ niveles: [0], clases: ['Mago'], ataque: true });
    const [t] = conjurosOtorgadosDe([{ ability: 'cha', known: { 1: ['thaumaturgy#c'] }, innate: { 3: { daily: { 1: ['hellish rebuke#2'] } }, 5: { daily: { 1: ['darkness'] } } } }])!;
    expect(t).toEqual({
      car: ['car'], conjuros: [
        { nombre: 'Thaumaturgy', desde: 1, uso: 'conocido' },
        { nombre: 'Hellish Rebuke', aNivel: 2, desde: 3, uso: 'largo', usos: 1 },
        { nombre: 'Darkness', desde: 5, uso: 'largo', usos: 1 },
      ],
    });
  });

  it('el yuan-ti tiene Poison Spray y Animal Friendship a nivel 1, y Suggestion al llegar a nivel 3', () => {
    expect(faltaConjuros(yuanti, undefined, 1, c14.conjuros)).toEqual(['Yuan-Ti: elige la característica para lanzar sus conjuros']);
    let p = yuantiGuerrero();
    const nombres = () => (p.habilidades ?? []).filter((h) => h.origen === yuanti.id).map((h) => h.nombre);
    expect(nombres()).toEqual(['Poison Spray', 'Animal Friendship']);
    expect(p.habilidades!.find((h) => h.nombre === 'Animal Friendship')!.conjuro).toMatchObject({ innato: true, caracteristica: 'car' });
    p = aplicarNivel(p, c14, guerrero, 1, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    p = aplicarNivel(p, c14, guerrero, 2, {}, ids);
    expect(nombres()).not.toContain('Suggestion');
    p = aplicarNivel(p, c14, guerrero, 3, { subclaseId: campeon }, ids);
    expect(nombres()).toEqual(['Poison Spray', 'Animal Friendship', 'Suggestion']);
    const sugerencia = p.habilidades!.find((h) => h.nombre === 'Suggestion')!;
    expect(sugerencia).toMatchObject({ usosMax: 1, recarga: 'Descanso largo', usosGratis: true, conjuro: { caracteristica: 'car' } });
    // «You can also cast it using spell slots»: el uso gratis no lo hace innato
    expect(sugerencia.conjuro!.innato).toBeUndefined();
    // Un guerrero no lanza conjuros, pero los suyos de raza van con CAR: CD 8 + 2 + 3
    const e = { ...e0, personajes: [...e0.personajes, p] };
    expect(bonosDeHoja(hoja(e, p), sugerencia).cd).toBe(13);
  });

  it('una dote con conjuros elegida al subir (Fey Touched) pide su conjuro y lo pone en la ficha', () => {
    let p = yuantiGuerrero();
    p = aplicarNivel(p, c14, guerrero, 1, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    for (let lv = 2; lv <= 3; lv++) p = aplicarNivel(p, c14, guerrero, lv, lv === 3 ? { subclaseId: campeon } : {}, ids);
    const fey = c14.dotes.find((d) => d.nombre === 'Fey Touched')!;
    const g = gananciaDeNivel(guerrero, 4, p);
    const mejora = { doteId: fey.id, reparto: { car: 1 } };
    expect(faltaEnNivel(c14, g, { mejora }, p)).toEqual(['Fey Touched: elige 1 conjuro de nivel 1 de encantamiento o adivinación']);
    const opciones = candidatos(c14.conjuros, fey.conjuros![0].conjuros[1].elige!);
    expect(opciones.every((x) => x.conjuro.nivel === 1 && ['Encantamiento', 'Adivinación'].includes(x.conjuro.escuela!))).toBe(true);
    const elegido = opciones[0].id;
    p = aplicarNivel(p, c14, guerrero, 4, { mejora: { ...mejora, conjuros: { elegidos: { 1: [elegido] } } } }, ids);
    const suyos = p.habilidades!.filter((h) => h.origen === fey.id);
    expect(suyos.map((h) => h.nombre)).toEqual(['Misty Step', opciones[0].nombre]);
    // La característica es la que sube la dote
    expect(suyos.every((h) => h.conjuro?.caracteristica === 'car' && h.usosMax === 1)).toBe(true);
  });
});

describe('tabla de conjuros de la raza en el creador', () => {
  // «You know the thaumaturgy cantrip», «you can cast the faerie fire spell», «You always have the Disguise Self and Hex spells prepared»
  const DA = /You (?:also )?know (?:the|one) [^.]*cantrip|you (?:can|learn|always have)(?: also)?(?: cast)? (?:the )?[^.;]*\bspells?\b[^.;]*(?:with this trait|prepared|once)/i;

  for (const edicion of ['2014', '2024'] as const) {
    const cat = catalogoDe(todo, edicion);
    it(`[${edicion}] toda raza que da conjuros en su texto tiene tabla, y todos sus conjuros están en el compendio`, () => {
      expect(cat.razas.filter((r) => DA.test(r.descripcion) && !tablaOtorgados(r).filas.length).map((r) => r.nombre)).toEqual([]);
      const conTabla = cat.razas.filter((r) => tablaOtorgados(r).filas.length);
      expect(conTabla.length).toBeGreaterThan(edicion === '2014' ? 45 : 15);
      for (const r of conTabla) {
        const l = tablaOtorgados(r).filas.flatMap((f) => f.conjuros);
        expect(l).toHaveLength(r.conjuros!.flatMap((x) => x.conjuros).length);
        for (const c of l) expect(c.nombre ? !!conjuroDeTabla(cat.conjuros, c.nombre) : candidatos(cat.conjuros, c.elige!).length > 0, `${r.nombre}: ${c.nombre ?? 'hueco'}`).toBe(true);
      }
    });
  }

  it('[5e] Drow Magic del drow: un nivel por fila, 1, 3 y 5', () => {
    const t = tablaOtorgados(c14.razas.find((r) => r.id === 'raza:lolth-sworn-drow')!);
    expect(t.filas.map((f) => [f.nivel, f.conjuros.map((c) => c.nombre)])).toEqual([[1, ['Dancing Lights']], [3, ['Faerie Fire']], [5, ['Darkness']]]);
    expect(t.alternativas).toBe(false);
  });

  it('[5.5e] Fiendish Legacy (Infernal) del tiefling: sus dos trucos van en la misma fila', () => {
    const t = tablaOtorgados(catalogoDe(todo, '2024').razas.find((r) => r.id === 'raza:tiefling-infernal-legacy-2024')!);
    expect(t.filas.map((f) => f.conjuros.length)).toEqual([2, 1, 1]);
  });

  it('[5e] Astral Fire del elfo astral: los tres trucos como alternativas y, elegido uno, solo ese', () => {
    const astral = c14.razas.find((r) => r.id === 'raza:astral-elf-aag')!;
    expect(tablaOtorgados(astral)).toMatchObject({ alternativas: true, filas: [{ nivel: 1, conjuros: [{}, {}, {}] }] });
    expect(tablaOtorgados(astral, { lista: 2 }).filas[0].conjuros.map((c) => c.nombre)).toEqual(['Sacred Flame']);
  });
});

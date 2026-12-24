// Elegir una dote: lo que pide, lo que falta, lo que no se puede repetir y lo que queda en la ficha. Con las dotes reales.
import { describe, expect, it } from 'vitest';
import dotesJson from '../data/compendio/dotes.json';
import opcionesJson from '../data/compendio/opciones.json';
import { caracteristicasPropias, noCumple } from './avanceNivel';
import { anadirEntrada, eleccionesDeNotas, herramientasAElegir, listasUsadas, motivoEntrada, motivoRepetida, textoOpcionDote, tieneEntrada, type Eleccion, type EntradaDote, type EntradaOpcion } from './compendio';
import { competenciasEquipo } from './competenciasEquipo';
import { heroe } from './heroePrueba';
import { idiomasDe } from './idiomas';
import type { Estado, HabilidadPj } from './tipos';

const DOTES = dotesJson as unknown as EntradaDote[], OPCIONES = opcionesJson as unknown as EntradaOpcion[];
const de = (nombre: string, version: '2014' | '2024') => {
  const d = DOTES.find((x) => x.nombre === nombre && x.version === version);
  if (!d) throw new Error(`No está ${nombre} (${version})`);
  return d;
};
const guerrero = (version: '2014' | '2024', cambios = {}) => heroe(version === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5, undefined, cambios);
const con = (e: Estado, x: EntradaDote, el: Eleccion, id = 'd1') => anadirEntrada(e, e.personajes[0].id, x, { id, actor: 'DM', opcionesClase: OPCIONES, ...el });
const rasgo = (nombre: string, mas: Partial<HabilidadPj> = {}): HabilidadPj => ({ id: nombre, nombre, tipo: 'dote', descripcion: '', mecanica: 'texto', ...mas }) as HabilidadPj;

describe('lo que pide una dote', () => {
  it('[5e] y [5.5e] Skilled: tres entre habilidades y herramientas', () => {
    for (const v of ['2014', '2024'] as const) {
      const x = de('Skilled', v);
      expect(x.oHerramientas, v).toBe(true);
      expect(motivoEntrada(x, { habilidades: ['sigilo'] })).toBeTruthy();
      expect(motivoEntrada(x, { habilidades: ['sigilo', 'historia'], herramientas: ['herramientas de ladrón'] })).toBeNull();
      const e = con(guerrero(v), x, { habilidades: ['sigilo'], herramientas: ['herramientas de ladrón', 'herramientas de herrero'] });
      const h = e.personajes[0].habilidades!.find((y) => y.id === 'd1')!;
      expect(h.modificadores!.filter((m) => m.objetivo === 'compHab').map((m) => m.texto)).toEqual(['sigilo']);
      expect(competenciasEquipo(e.personajes[0]).herramientas).toEqual(expect.arrayContaining(['herramientas de ladrón', 'herramientas de herrero']));
    }
  });
  it('[5.5e] Crafter y Musician: solo de su lista', () => {
    expect(herramientasAElegir(eleccionesDeNotas(de('Musician', '2024'))).every((h) => h.startsWith('instrumento'))).toBe(true);
    expect(motivoEntrada(de('Musician', '2024'), {})).toBe('Elige 3 herramientas');
    expect(motivoEntrada(de('Musician', '2024'), { herramientas: ['herramientas de herrero', 'instrumento musical (laúd)', 'instrumento musical (flauta)'] })).toBe('Elige 3 herramientas');
    expect(motivoEntrada(de('Crafter', '2024'), {})).toBe('Elige 3 herramientas');
  });
  it('ninguna dote con algo que elegir se puede coger sin elegirlo', () => {
    const suelta = DOTES.filter((d) => (d.eleccion || d.eligeHabilidades || d.eligeOpcion || (d.eligeResistencia && !d.eligeResistencia.segunLista) || Object.keys(eleccionesDeNotas(d)).length) && !motivoEntrada(d, {})).map((d) => `${d.nombre}@${d.version}`);
    expect(suelta).toEqual([]);
  });
  it('cada opción de una dote dice lo que hace', () => {
    const mudas = DOTES.filter((d) => d.eligeOpcion && !d.eligeOpcion.deDote).flatMap((d) => d.eligeOpcion!.opciones.filter((o) => !textoOpcionDote(d, OPCIONES, o)).map((o) => `${d.nombre}@${d.version}: ${o}`));
    expect(mudas).toEqual([]);
  });
});

describe('dotes que se repiten', () => {
  it('Elemental Adept, en las dos ediciones: otra vez, pero con otro daño', () => {
    for (const v of ['2014', '2024'] as const) {
      const x = de('Elemental Adept', v), reparto = v === '2024' ? { reparto: { int: 1 } } : {};
      const e = con(guerrero(v), x, { opcion: 'Fuego', ...reparto }), p = e.personajes[0];
      expect(tieneEntrada(e, p.id, x)).toBe(false);
      expect(listasUsadas(x, p)).toEqual(['Fuego']);
      expect(motivoRepetida(x, p, { opcion: 'Fuego' })).toMatch(/Fuego/);
      expect(() => con(e, x, { opcion: 'Fuego', ...reparto }, 'd2')).toThrow(/Fuego/);
      expect(listasUsadas(x, con(e, x, { opcion: 'Frío', ...reparto }, 'd2').personajes[0])).toEqual(['Fuego', 'Frío']);
    }
  });
  it('Magic Initiate: en 2014 una sola vez; en 2024, otra con otra lista', () => {
    const a = de('Magic Initiate', '2014'), b = de('Magic Initiate', '2024');
    const ea = con(guerrero('2014'), a, { conjuros: { lista: 0 } });
    expect(tieneEntrada(ea, ea.personajes[0].id, a)).toBe(true);
    const eb = con(guerrero('2024'), b, { conjuros: { lista: 0 } }), p = eb.personajes[0];
    expect(tieneEntrada(eb, p.id, b)).toBe(false);
    expect([motivoRepetida(b, p, { conjuros: { lista: 0 } }), motivoRepetida(b, p, { conjuros: { lista: 1 } })]).toEqual([expect.stringMatching(/^Ya la tiene con/), null]);
  });
  it('repetir el mismo cambio no duplica la dote', () => {
    const x = de('Elemental Adept', '2014'), e = con(guerrero('2014'), x, { opcion: 'Fuego' });
    expect(con({ ...e }, x, { opcion: 'Frío' })).toEqual(e);
  });
});

describe('lo que pide para poder cogerla', () => {
  const avisa = (prerrequisito: string, e: Estado, id?: string) => noCumple({ prerrequisito, id }, e.personajes[0], 5, caracteristicasPropias(e.personajes[0]), false);
  it('raza, dracomarca, trasfondo y competencias', () => {
    const elfo = guerrero('2014', { raza: 'Elf (High)' }), humano = guerrero('2014', { raza: 'Human' });
    const drow = de('Drow High Magic', '2014'), alto = de('Fade Away', '2014');
    expect(avisa(drow.prerrequisito!, humano)).toMatch(/^Pide/);
    expect(avisa(alto.prerrequisito!, elfo)).toMatch(/^Pide/);
    expect(avisa('Competencia con armadura pesada', elfo)).toBeNull();
    const mago = heroe('clase:wizard', 5);
    expect(avisa('Competencia con armadura pesada', mago)).toMatch(/^Pide/);
    const marcado = guerrero('2024');
    marcado.personajes[0].habilidades!.push(rasgo('Mark of Storm', { compendioId: 'm' }));
    expect(avisa('Ninguna otra dracomarca', marcado)).toMatch(/^Pide/);
    expect(avisa('Ninguna otra dracomarca', marcado, 'm')).toBeNull();
  });
  it('una dote previa con su opción: avisa si eligió otra y calla en una ficha de antes', () => {
    const hill = 'Dote Strike of the Giants (Hill Strike)', e = guerrero('2014');
    expect(avisa(hill, e)).toMatch(/^Pide/);
    e.personajes[0].habilidades!.push(rasgo('Strike of the Giants'));
    expect(avisa(hill, e)).toBeNull();
    e.personajes[0].habilidades!.at(-1)!.opcionElegida = 'Fire Strike';
    expect(avisa(hill, e)).toMatch(/^Pide/);
  });
  it('un requisito que no se entiende no pasa callado: todos los de las dotes están clasificados', () => {
    const raros = new Set(DOTES.flatMap((d) => (d.prerrequisito ?? '').split('; o ').flatMap((v) => v.split(', '))).filter((s) => s && !/^(?:[A-Z]{3} \d+|Nivel \d+|Poder lanzar|Rasgo |Competencia con|Trasfondo |Ninguna otra|Dote )/.test(s)));
    expect([...raros].sort()).toMatchInlineSnapshot(`
      [
        "Campaña de Dragonlance",
        "Campaña de Eberron",
        "Campaña de Planescape",
        "Campaña de Ravenloft",
        "Dragonborn",
        "Dwarf",
        "Dwarf o Small race",
        "Elf",
        "Elf (drow)",
        "Elf (high)",
        "Elf (wood)",
        "Elf o Half-elf",
        "Gnome",
        "Gnome (deep)",
        "Half-elf o Half-orc o Human",
        "Half-orc",
        "Halfling",
        "Tiefling",
      ]
    `);
  });
});

it('«Sabe Dracónico»: el idioma de la dote queda en la ficha', () => {
  const x = DOTES.find((d) => d.modificadores.some((m) => /^Sabe /.test(m.texto ?? '')))!;
  const e = con(guerrero(x.version as '2014'), x, x.eleccion ? { reparto: { [x.eleccion.opciones[0]]: x.eleccion.puntos } } : {});
  const idioma = x.modificadores.find((m) => /^Sabe /.test(m.texto ?? ''))!.texto!.slice(5).split(' y ')[0];
  expect(JSON.stringify(idiomasDe(e.personajes[0], x.version as '2014'))).toContain(idioma);
});

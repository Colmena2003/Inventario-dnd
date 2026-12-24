// Las dotes que dan opciones de clase (Fighting Initiate, Metamagic Adept, Eldritch Adept): se elige en un menú y cada
// opción llega a la ficha como su propio rasgo, al crear, al subir de nivel y desde el compendio.
import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import { anadirEntrada, motivoOpcionDote, rasgoDeEntrada, rasgosDeOpcionesDote, type EntradaCompendio } from './compendio';
import { conCaracteristica, rasgosDeConjuros } from './conjurosOtorgados';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import { reservaSuperioridad } from './maniobras';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const dote = (n: string) => c14.dotes.find((d) => d.nombre === n)!;
let n = 0;
const ids = () => `h${n++}`;
const e0 = estadoInicial();
const pj = e0.personajes[0];

describe('dotes que dan opciones de clase', () => {
  it('las tres piden su menú con las opciones de su edición, todas en el compendio', () => {
    for (const [nombre, cuantas] of [['Fighting Initiate', 1], ['Metamagic Adept', 2], ['Eldritch Adept', 1]] as const) {
      const d = dote(nombre);
      expect(d.eligeOpcion).toMatchObject({ deClase: true });
      expect(d.eligeOpcion!.cuantas ?? 1).toBe(cuantas);
      for (const o of d.eligeOpcion!.opciones) expect(c14.opciones.some((x) => x.nombre === o), `${nombre}: ${o}`).toBe(true);
    }
  });

  it('sin elegir (o con una de menos) no se puede coger', () => {
    const mm = dote('Metamagic Adept');
    expect(() => rasgoDeEntrada(mm, 'x', {})).toThrow(/Elige 2: tus opciones de metamagia/);
    expect(motivoOpcionDote(mm.eligeOpcion!, { opcionesDote: ['Subtle Spell'] })).not.toBeNull();
    expect(motivoOpcionDote(mm.eligeOpcion!, { opcionesDote: ['Subtle Spell', 'Subtle Spell'] })).not.toBeNull();
    expect(motivoOpcionDote(mm.eligeOpcion!, { opcionesDote: ['Subtle Spell', 'Quickened Spell'] })).toBeNull();
  });

  it('Metamagic Adept: dos metamagias como rasgos y 2 usos por descanso largo', () => {
    const mm = dote('Metamagic Adept');
    const el = { opcionesDote: ['Subtle Spell', 'Quickened Spell'] };
    const r = rasgoDeEntrada(mm, 'x', el);
    expect(r).toMatchObject({ usosMax: 2, recarga: 'Descanso largo', opcionElegida: 'Subtle Spell, Quickened Spell' });
    const de = rasgosDeOpcionesDote(c14.opciones, mm, el, ids);
    expect(de.map((h) => h.nombre)).toEqual(['Subtle Spell', 'Quickened Spell']);
    expect(de.every((h) => h.origen === mm.id && h.compendioId?.startsWith('opcion:'))).toBe(true);
  });

  it('desde el compendio: Eldritch Adept con Armor of Shadows pone la invocación y su Mage Armor a voluntad', () => {
    const ea = dote('Eldritch Adept');
    const op = { id: 'h-ea', actor: 'DM', opcion: 'Armor of Shadows', carOpcion: 'sab' as const };
    expect(() => anadirEntrada(e0, pj.id, ea, op)).toThrow(/opciones de clase/);
    const e1 = anadirEntrada(e0, pj.id, ea, { ...op, opcionesClase: c14.opciones, conjurosDeOpcion: (o, i, car) => rasgosDeConjuros(conCaracteristica(o, car), {}, 1, c14.conjuros, i) });
    const habs = e1.personajes.find((p) => p.id === pj.id)!.habilidades!;
    expect(habs.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Eldritch Adept', 'Armor of Shadows', 'Mage Armor']));
    expect(habs.find((h) => h.nombre === 'Mage Armor')!.conjuro?.caracteristica).toBe('sab');
    expect(motivoOpcionDote(ea.eligeOpcion!, { opcion: 'Armor of Shadows' })).toMatch(/característica/);
    // Repetible: los ids salen del de la dote
    expect(habs.filter((h) => h.id.startsWith('h-ea')).map((h) => h.id)).toEqual(['h-ea', 'h-ea-o1', 'h-ea-o2']);
  });

  it('al subir de nivel: un guerrero coge Fighting Initiate y el estilo cuenta en la hoja (Archery: +2 a distancia)', () => {
    const guerrero = c14.clases.find((c) => c.id === 'clase:fighter')!;
    const campeon = guerrero.subclases!.find((s) => s.corto === 'Champion')!.id;
    let p: Personaje = { ...pj, id: 'pj-g', clases: [], habilidades: [], fue: 15, des: 14, con: 14, int: 8, sab: 10, car: 10 };
    p = aplicarNivel(p, c14, guerrero, 1, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    for (let lv = 2; lv <= 3; lv++) p = aplicarNivel(p, c14, guerrero, lv, lv === 3 ? { subclaseId: campeon } : {}, ids);
    const fi = dote('Fighting Initiate');
    const g = gananciaDeNivel(guerrero, 4, p);
    expect(faltaEnNivel(c14, g, { mejora: { doteId: fi.id } }, p)).toEqual(['Fighting Initiate: Elige tu estilo de combate']);
    p = aplicarNivel(p, c14, guerrero, 4, { mejora: { doteId: fi.id, opcion: 'Archery' } }, ids);
    const suyos = p.habilidades!.filter((h) => h.origen === fi.id);
    expect(suyos.map((h) => h.nombre)).toEqual(['Archery']);
    expect(suyos[0].modificadores).toContainEqual({ objetivo: 'ataque:dist', valor: 2 });
    // Eldritch Adept a nivel 6 con Misty Visions y SAB: la invocación y su Silent Image, con SAB, sin duplicar al seguir subiendo
    const ea = dote('Eldritch Adept');
    p = aplicarNivel(p, c14, guerrero, 5, {}, ids);
    expect(faltaEnNivel(c14, gananciaDeNivel(guerrero, 6, p), { mejora: { doteId: ea.id, opcion: 'Misty Visions' } }, p)).toEqual(['Eldritch Adept: Elige con qué característica lanza sus conjuros']);
    p = aplicarNivel(p, c14, guerrero, 6, { mejora: { doteId: ea.id, opcion: 'Misty Visions', carOpcion: 'sab' } }, ids);
    p = aplicarNivel(p, c14, guerrero, 7, {}, ids);
    const silent = p.habilidades!.filter((h) => h.nombre === 'Silent Image');
    expect(silent).toHaveLength(1);
    expect(silent[0].conjuro?.caracteristica).toBe('sab');
  });
});

describe('Superior Technique [TCE 2014]: «You learn one maneuver of your choice»', () => {
  const fi = dote('Fighting Initiate');
  const guerrero = c14.clases.find((c) => c.id === 'clase:fighter')!;
  const base = (): Personaje => ({ ...pj, id: 'pj-s', clases: [], habilidades: [], fue: 15, des: 14, con: 14, int: 8, sab: 10, car: 10 });
  const nombres = (p: Personaje) => p.habilidades!.map((h) => h.nombre);

  it('todas sus maniobras están en el compendio', () => {
    const { opciones: lista } = fi.eligeOpcion!.piden!['Superior Technique'];
    expect(lista.length).toBeGreaterThan(15);
    for (const o of lista) expect(c14.opciones.some((x) => x.nombre === o), o).toBe(true);
  });

  it('con Fighting Initiate: pide la maniobra, llegan los dos rasgos y hay un solo dado, d6', () => {
    let p = aplicarNivel(base(), c14, guerrero, 1, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    for (let lv = 2; lv <= 3; lv++) p = aplicarNivel(p, c14, guerrero, lv, lv === 3 ? { subclaseId: guerrero.subclases!.find((s) => s.corto === 'Champion')!.id } : {}, ids);
    const g = gananciaDeNivel(guerrero, 4, p);
    expect(faltaEnNivel(c14, g, { mejora: { doteId: fi.id, opcion: 'Superior Technique' } }, p)).toEqual(['Fighting Initiate: Superior Technique: elige tu maniobra']);
    const mejora = { doteId: fi.id, opcion: 'Superior Technique', doteOpcion: { opcion: 'Riposte' } };
    expect(faltaEnNivel(c14, g, { mejora }, p)).toEqual([]);
    p = aplicarNivel(p, c14, guerrero, 4, { mejora }, ids);
    expect(nombres(p)).toEqual(expect.arrayContaining(['Fighting Initiate', 'Superior Technique', 'Riposte']));
    const reserva = reservaSuperioridad(p)!;
    expect(reserva).toMatchObject({ max: 1, dado: '1d6', h: { nombre: 'Superior Technique' } });
    // Gastado ese dado, no queda otro escondido en la dote
    const gastado = { ...p, habilidades: p.habilidades!.map((h) => (h.id === reserva.h.id ? { ...h, usos: 0 } : h)) };
    expect(reservaSuperioridad(gastado)!.h.usos).toBe(0);
  });

  it('como estilo del guerrero, también la pide', () => {
    const g = gananciaDeNivel(guerrero, 1, base());
    const falta = (o: object) => faltaEnNivel(c14, g, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Superior Technique', ...o }] } }, base()).filter((m) => /Superior|maniobra/.test(m));
    expect(falta({})).toEqual(['Superior Technique: Elige tu maniobra']);
    expect(falta({ opcion: 'Parry' })).toEqual([]);
    const p = aplicarNivel(base(), c14, guerrero, 1, { habilidades: [], elecciones: { 'Fighting Style': [{ nombre: 'Superior Technique', opcion: 'Parry' }] } }, ids);
    expect(nombres(p)).toEqual(expect.arrayContaining(['Superior Technique', 'Parry']));
  });

  it('desde el compendio, lo mismo', () => {
    const op = { id: 'h-st', actor: 'DM', opcionesClase: c14.opciones, opcion: 'Superior Technique' };
    expect(() => anadirEntrada(e0, pj.id, fi, op)).toThrow(/maniobra/);
    const p = anadirEntrada(e0, pj.id, fi, { ...op, doteOpcion: { opcion: 'Riposte' } }).personajes.find((x) => x.id === pj.id)!;
    expect(nombres(p)).toEqual(expect.arrayContaining(['Superior Technique', 'Riposte']));
  });
});

describe('opciones que dan una dote (Lessons of the First Ones)', () => {
  const c24 = catalogoDe(todo, '2024');
  const brujo = c24.clases.find((c) => c.id === 'clase:warlock-2024')!;
  const lecciones = c24.opciones.find((o) => o.nombre === 'Lessons of the First Ones')!;
  const base = (): Personaje => ({ ...pj, id: 'pj-b', clases: [], habilidades: [], fue: 8, des: 14, con: 14, int: 10, sab: 12, car: 16 });

  it('todas sus opciones son dotes de origen de 2024 del compendio', () => {
    expect(lecciones.eligeOpcion).toMatchObject({ deDote: true });
    for (const n of lecciones.eligeOpcion!.opciones) expect(c24.dotes.find((d) => d.nombre === n)?.tipoDote, n).toBe('Origen');
  });

  it('al subir a nivel 2 de brujo: pide la dote y lo que pide ella (Skilled: 3 habilidades) y las pone en la ficha', () => {
    const g1 = gananciaDeNivel(brujo, 1, base());
    const el1 = Object.fromEntries(g1.elecciones.map(({ eleccion, nuevas }) => [eleccion.nombre, eleccion.opciones!.filter((o) => !o.prerrequisito && o.nombre !== 'Lessons of the First Ones').slice(0, nuevas).map((o) => ({ nombre: o.nombre }))]));
    let p = aplicarNivel(base(), c24, brujo, 1, { habilidades: ['arcanos', 'engano'], elecciones: el1 }, ids, undefined, true);
    const yaElegidas = new Set(Object.values(el1).flat().map((o) => o.nombre));
    const g = { ...gananciaDeNivel(brujo, 2, p), conjuros: null };
    const inv = g.elecciones.find((x) => x.eleccion.opciones?.some((o) => o.nombre === 'Lessons of the First Ones'))!;
    expect(inv).toBeTruthy();
    const otras = inv.eleccion.opciones!.filter((o) => !o.prerrequisito && o.nombre !== 'Lessons of the First Ones' && !yaElegidas.has(o.nombre)).slice(0, inv.nuevas - 1).map((o) => ({ nombre: o.nombre }));
    const d = (o: object) => ({ elecciones: { [inv.eleccion.nombre]: [...otras, { nombre: 'Lessons of the First Ones', ...o }] } });
    expect(faltaEnNivel(c24, g, d({}), p)).toContain('Lessons of the First Ones: Elige tu dote de origen');
    expect(faltaEnNivel(c24, g, d({ opcion: 'Skilled' }), p).some((m) => m.startsWith('Skilled:'))).toBe(true);
    const ok = d({ opcion: 'Skilled', doteOpcion: { habilidades: ['sigilo', 'historia', 'medicina'] } });
    expect(faltaEnNivel(c24, g, ok, p)).toEqual([]);
    p = aplicarNivel(p, c24, brujo, 2, ok, ids, undefined, true);
    const skilled = p.habilidades!.find((h) => h.nombre === 'Skilled')!;
    expect(skilled.origen).toBe(lecciones.id);
    expect(p.habilidades!.find((h) => h.nombre === 'Lessons of the First Ones')!.opcionElegida).toBe('Skilled');
  });

  it('desde el compendio: una dote sin elecciones (Alert) sí; una con elecciones, al subir de nivel', () => {
    const op = { id: 'h-l', actor: 'DM', dotes: c24.dotes };
    const e1 = anadirEntrada(e0, pj.id, lecciones, { ...op, opcion: 'Alert' });
    expect(e1.personajes.find((p) => p.id === pj.id)!.habilidades!.find((h) => h.id === 'h-l-d')).toMatchObject({ nombre: 'Alert', origen: lecciones.id });
    expect(() => anadirEntrada(e0, pj.id, lecciones, { ...op, opcion: 'Magic Initiate' })).toThrow(/al subir de nivel/);
  });
});

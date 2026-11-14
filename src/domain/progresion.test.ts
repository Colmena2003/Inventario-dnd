import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { borradorVacio, construirPersonaje, crearPersonajeGuiado, pendientes, puntosGastados, type Borrador } from './creador';
import { hoja } from './hoja';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel, subirNivel } from './progresion';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c24 = catalogoDe(todo, '2024');
const c14 = catalogoDe(todo, '2014');
let n = 0;
const ids = () => `h${n++}`;
const clase = (id: string) => [...c24.clases, ...c14.clases].find((c) => c.id === id)!;
const e0 = estadoInicial();
const nadie = (): Personaje => ({ ...e0.personajes[0], id: 'pj-x', nombre: 'X', clases: [], habilidades: [], con: 14, pvMax: 1, pvActual: 1 });

describe('progresión por niveles', () => {
  it('guerrero 2024: nivel 1 con estilo de combate, nivel 3 subclase, nivel 4 mejora, 19 don épico', () => {
    const g = gananciaDeNivel(clase('clase:fighter-2024'), 1);
    expect(g.rasgos.map((r) => r.nombre)).toEqual(expect.arrayContaining(['Second Wind', 'Weapon Mastery']));
    expect(g.elecciones.map((x) => [x.eleccion.nombre, x.nuevas])).toEqual([['Fighting Style', 1]]);
    expect(g.pvFijo).toBe(10);
    const p2 = { ...nadie(), clases: [{ clase: 'Guerrero', nivel: 2 }] };
    expect(gananciaDeNivel(clase('clase:fighter-2024'), 3, p2).eligeSubclase).toBe(true);
    expect(gananciaDeNivel(clase('clase:fighter-2024'), 4, p2).mejora).toBe(true);
    const g19 = gananciaDeNivel(clase('clase:fighter-2024'), 19, p2);
    expect(g19.mejora).toBe(false);
    expect(g19.elecciones.map((x) => x.eleccion.nombre)).toContain('Epic Boon');
  });

  it('brujo 2014 aprende 2 invocaciones a nivel 2; maga 2024, 3 trucos y 4 conjuros a nivel 1', () => {
    const p = { ...nadie(), clases: [{ clase: 'Brujo', nivel: 1 }] };
    expect(gananciaDeNivel(clase('clase:warlock'), 2, p).elecciones.find((x) => x.eleccion.nombre === 'Eldritch Invocations')?.nuevas).toBe(2);
    expect(gananciaDeNivel(clase('clase:wizard-2024'), 1).conjuros).toEqual({ trucos: 3, conjuros: 4, nivelMax: 1, modo: 'preparados' });
    expect(gananciaDeNivel(clase('clase:wizard'), 1).conjuros?.modo).toBe('libro');
  });

  it('aplica el nivel: PV, rasgos, estilo como dote y sin duplicar al repetir', () => {
    const g = clase('clase:fighter-2024');
    const d = { elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } };
    expect(faltaEnNivel(c24, gananciaDeNivel(g, 1), {})).toContain('Fighting Style: elige 1');
    const p = aplicarNivel(nadie(), c24, g, 1, d, ids);
    expect(p.clases).toEqual([{ clase: 'Guerrero', nivel: 1 }]);
    expect(p.pvMax).toBe(12);
    expect(p.habilidades!.find((h) => h.nombre === 'Defense')?.tipo).toBe('dote');
    expect(() => aplicarNivel(p, c24, g, 1, d, ids)).toThrow(/siguiente nivel es el 2/);
    const q = aplicarNivel(p, c24, g, 2, {}, ids);
    expect(q.pvMax).toBe(12 + 6 + 2);
    expect(q.habilidades!.filter((h) => h.nombre === 'Second Wind')).toHaveLength(1);
  });

  it('la subclase añade sus rasgos y la mejora de CON sube los PV de todos los niveles', () => {
    const g = clase('clase:fighter-2024');
    let p = aplicarNivel(nadie(), c24, g, 1, { elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    p = aplicarNivel(p, c24, g, 2, {}, ids);
    expect(() => aplicarNivel(p, c24, g, 3, {}, ids)).toThrow('Elige subclase');
    p = aplicarNivel(p, c24, g, 3, { subclaseId: 'subclase:fighter-champion-2024' }, ids);
    expect(p.clases[0].subclaseId).toBe('subclase:fighter-champion-2024');
    expect(p.habilidades!.some((h) => h.tipo === 'subclase')).toBe(true);
    const e = { ...e0, personajes: [p] };
    const antes = hoja(e, p).pvMax.total;
    const r = subirNivel(e, p.id, c24, g.id, { mejora: { doteId: 'dote:ability-score-improvement-2024', reparto: { con: 2 } } }, ids);
    const q = r.personajes[0];
    expect(q.clases[0].nivel).toBe(4);
    // Nivel 4: 6 fijo + 2 de CON 14; la CON 16 da +1 más en cada uno de los 4 niveles
    expect(hoja(r, q).pvMax.total).toBe(antes + 6 + 2 + 4);
    // Los PV actuales suben lo mismo que el máximo
    expect(q.pvActual).toBe(p.pvActual + 6 + 2 + 4);
  });
});

const guerrero14: Borrador = {
  ...borradorVacio(e0), nombre: 'Brann', claseId: 'clase:fighter', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier',
  nivel1: { habilidades: ['percepcion', 'supervivencia'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } },
  equipo: [{ compendioId: c14.objetos.find((o) => o.nombre === 'Longsword')!.id, cantidad: 1 }], po: 10,
};

describe('creador guiado', () => {
  it('guerrero humano 2014: sin pendientes, con su equipo, salvaciones y PV llenos', () => {
    expect(Object.values(pendientes(e0, guerrero14, c14)).flat()).toEqual([]);
    const r = crearPersonajeGuiado(e0, guerrero14, c14, { id: 'pj-nuevo', ids, actor: 'DM' });
    const p = r.personajes.find((x) => x.id === 'pj-nuevo')!;
    expect(p.raza).toBe('Human');
    expect(p.trasfondo).toBe('Soldier');
    expect(p.monedas.po).toBe(10);
    expect(p.competencias?.salvaciones).toEqual(['fue', 'con']);
    const h = hoja(r, p);
    // Matriz estándar: CON 13 + 1 humano = 14 → 10 + 2
    expect(h.pvMax.total).toBe(12);
    expect(p.pvActual).toBe(12);
    expect(h.habilidades.atletismo.competente).toBe(true);
    expect(r.objetos.some((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'pj-nuevo' && o.nombre === 'Longsword')).toBe(true);
  });

  it('avisa por pestaña: habilidad repetida con el trasfondo, nombre y compra por puntos', () => {
    const b: Borrador = { ...guerrero14, nombre: '', nivel1: { ...guerrero14.nivel1, habilidades: ['atletismo', 'percepcion'] } };
    const f = pendientes(e0, b, c14);
    expect(f.clase.join()).toMatch(/Atletismo/);
    expect(f.resumen).toEqual(['Ponle un nombre']);
    expect(() => construirPersonaje(e0, b, c14, ids)).toThrow();
    const puntos: Borrador = { ...guerrero14, metodo: 'puntos', base: { fue: 15, des: 15, con: 15, int: 8, sab: 8, car: 8 } };
    expect(puntosGastados(puntos.base)).toBe(27);
    expect(pendientes(e0, puntos, c14).caracteristicas).toEqual([]);
  });

  it('maga elfa sabia 2024: reparto del trasfondo y conjuros preparados', () => {
    const trucos = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 0).slice(0, 3).map((x) => x.id);
    const n1 = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 1).slice(0, 4).map((x) => x.id);
    const b: Borrador = {
      ...borradorVacio(e0), nombre: 'Ilyra', claseId: 'clase:wizard-2024', razaId: 'raza:elf-high-elf-lineage-2024', raza: { habilidades: ['percepcion'] },
      trasfondoId: 'trasfondo:sage-2024', trasfondo: { reparto: { int: 2, con: 1 } },
      base: { fue: 8, des: 14, con: 13, int: 15, sab: 12, car: 10 },
      nivel1: { habilidades: ['investigacion', 'medicina'], conjuros: [...trucos, ...n1] },
    };
    expect(Object.values(pendientes(e0, b, c24)).flat()).toEqual([]);
    const p = { ...construirPersonaje(e0, b, c24, ids), id: 'pj-ilyra' };
    const e = { ...e0, personajes: [...e0.personajes, p] };
    expect(hoja(e, p).car.int.total).toBe(17);
    expect(p.habilidades!.filter((h) => h.conjuro?.nivel === 1).every((h) => h.preparado)).toBe(true);
    expect(pendientes(e0, { ...b, nivel1: { ...b.nivel1, conjuros: trucos } }, c24).conjuros).toEqual(['Elige 4 conjuros']);
  });
});

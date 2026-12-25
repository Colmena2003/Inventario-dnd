// Los pasos, la vista previa y los números de la pantalla de subir de nivel (avanceNivel.ts).

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { cabenEn, caracteristicasPropias, compararFotos, fotoDe, hitosDeClase, noCumple, pasosDeNivel, rasgosNuevos, vistaPrevia } from './avanceNivel';
import type { EntradaCompendio } from './compendio';
import { catalogoDe, faltaEnNivel, gananciaDeNivel, subirNivel, type Catalogo } from './progresion';
import { alAzar, idsPrueba as ids, subirHasta } from './subirPrueba';
import type { Estado, Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<'2014' | '2024', Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const e0 = estadoInicial();
const nadie = (ed: '2014' | '2024'): Personaje => ({
  ...e0.personajes[0], id: 'pj-x', nombre: 'X', edicion: ed, clases: [], habilidades: [], fue: 13, des: 13, con: 14, int: 13, sab: 13, car: 13, pvMax: 1, pvActual: 1, efectos: [], condiciones: [],
  competencias: { habilidades: ['sigilo', 'percepcion', 'atletismo', 'arcanos', 'historia', 'acrobacias'] },
});
const con = (p: Personaje): Estado => ({ ...e0, personajes: [p] });
const heroe = (id: string, nivel: number, sub?: string) => {
  const cat = id.endsWith('2024') ? CAT['2024'] : CAT['2014'], clase = cat.clases.find((c) => c.id === id)!;
  return { cat, clase, p: subirHasta(cat, nadie(cat.edicion), clase, sub ?? clase.subclases![0].id, nivel).p };
};
const pasos = (id: string, nivel: number, sub?: string) => { const { cat, clase, p } = heroe(id, nivel - 1, sub); return pasosDeNivel(cat, gananciaDeNivel(clase, nivel, p), {}, p).map((x) => x.titulo); };

describe('los pasos de cada nivel', () => {
  it('son los de su clase: invocaciones el brujo, metamagia el hechicero, maniobras el maestro de batalla', () => {
    expect(pasos('clase:warlock-2024', 5)).toEqual(['Lo que ganas', 'Puntos de golpe', 'Conjuros', 'Invocaciones sobrenaturales', 'Cambiar una invocación', 'Confirmar']);
    expect(pasos('clase:warlock', 3)).toEqual(['Lo que ganas', 'Puntos de golpe', 'Conjuros', 'Don del pacto', 'Cambiar una invocación', 'Confirmar']);
    expect(pasos('clase:sorcerer-2024', 10)).toContain('Metamagia');
    expect(pasos('clase:fighter', 7, 'subclase:fighter-battle-master')).toContain('Maniobras');
    expect(pasos('clase:rogue-2024', 6)).toContain('Pericias');
    expect(pasos('clase:warlock-2024', 19)).toContain('Don épico o dote');
    // Un nivel sin nada que elegir es directo
    expect(pasos('clase:barbarian', 5)).toEqual(['Lo que ganas', 'Puntos de golpe', 'Confirmar']);
  });

  it('entre todos los pasos sale justo lo que falta en el nivel, en todas las clases y subclases de las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) for (const clase of CAT[ed].clases) for (const sub of clase.subclases!) {
      const { fotos } = subirHasta(CAT[ed], nadie(ed), clase, sub.id, 20);
      fotos.slice(1, 20).forEach((p, i) => {
        const g = gananciaDeNivel(clase, i + 2, p, sub.id);
        expect([sub.id, i + 2, [...new Set(pasosDeNivel(CAT[ed], g, {}, p).flatMap((x) => x.falta))].sort()]).toEqual([sub.id, i + 2, [...new Set(faltaEnNivel(CAT[ed], g, {}, p))].sort()]);
      });
    }
  }, 120000);

  it('lo que decide los conjuros de la subclase se elige antes que los conjuros', () => {
    for (const [id, nivel, sub] of [['clase:druid-2024', 3, 'subclase:druid-land-2024'], ['clase:druid', 2, 'subclase:druid-land'], ['clase:warlock-2024', 3, 'subclase:warlock-vestige-2024-au']] as const) {
      const ed = id.endsWith('2024') ? '2024' : '2014', cat = CAT[ed], clase = cat.clases.find((c) => c.id === id)!;
      const p = subirHasta(cat, nadie(ed), clase, sub, nivel - 1).p, t = pasosDeNivel(cat, gananciaDeNivel(clase, nivel, p, sub), { subclaseId: sub }, p);
      const elige = t.findIndex((x) => x.eleccion?.eleccion.enConjuros), conjuros = t.findIndex((x) => x.tipo === 'conjuros');
      expect(elige, id).toBeGreaterThan(0);
      if (conjuros >= 0) expect(elige, id).toBeLessThan(conjuros);
    }
  });

  it('la cinta enseña la subclase, las mejoras y el nivel de conjuro que se alcanza', () => {
    const h = hitosDeClase(CAT['2014'].clases.find((c) => c.id === 'clase:wizard')!);
    expect([h[1].subclase, h[3].mejora, h[4].conjuros, h[5].conjuros]).toEqual([true, true, 3, undefined]);
  });
});

describe('antes y después', () => {
  it('la vista previa es la ficha que queda, y dice qué números cambian', () => {
    const { cat, clase, p } = heroe('clase:warlock-2024', 3), g = gananciaDeNivel(clase, 4, p);
    const d = { ...alAzar(cat, clase, 4, p), mejora: { doteId: 'dote:ability-score-improvement-2024', reparto: { car: 1, con: 1 } } };
    const previa = vistaPrevia(con(p), p, cat, g, d), real = subirNivel(con(p), p.id, cat, clase.id, d, ids).personajes[0];
    expect(fotoDe(con(p), previa)).toEqual(fotoDe(con(real), real));
    const l = compararFotos(fotoDe(con(p), p), fotoDe(con(real), real));
    expect(l.find((x) => x.clave === 'car:car')).toMatchObject({ antes: '13', ahora: '14' });
    expect(l.find((x) => x.clave === 'cd')).toMatchObject({ antes: '11', ahora: '12' });
    expect(rasgosNuevos(p, real).nuevos.map((h) => h.nombre)).toContain('Ability Score Improvement');
  });

  it('a medio elegir ya cuenta los PV y la mejora repartida', () => {
    const { cat, clase, p } = heroe('clase:sorcerer', 3), g = gananciaDeNivel(clase, 4, p);
    const previa = vistaPrevia(con(p), p, cat, g, { mejora: { doteId: 'dote:ability-improvement', reparto: { con: 2 } } });
    const l = compararFotos(fotoDe(con(p), p), fotoDe(con(p), previa));
    // d6: 4 + 2 de CON, y +1 de CON por cada uno de los 4 niveles
    expect(l.find((x) => x.clave === 'pv')!.ahora).toBe(String(Number(l.find((x) => x.clave === 'pv')!.antes) + 6 + 4));
  });

  it('todo lo que se elige llega a la ficha, en todas las clases y subclases de las dos ediciones', () => {
    const perdidos: string[] = [];
    for (const ed of ['2014', '2024'] as const) for (const clase of CAT[ed].clases) for (const sub of clase.subclases!) {
      const { p } = subirHasta(CAT[ed], nadie(ed), clase, sub.id, 20);
      const hay = new Set((p.habilidades ?? []).map((h) => h.nombre)), conj = new Set((p.habilidades ?? []).map((h) => h.compendioId));
      for (const n of p.niveles ?? []) {
        for (const [e, l] of Object.entries(n.d.elecciones ?? {})) for (const o of l) if (!hay.has(o.nombre) && ![...hay].some((x) => x.includes(o.nombre))) perdidos.push(`${sub.id} ${n.nivel} ${e}: ${o.nombre}`);
        for (const id of [...(n.d.conjuros ?? []), ...Object.values(n.d.conjurosRasgo ?? {}).flatMap((x) => Object.values(x.elegidos ?? {}).flat())]) if (!conj.has(id)) perdidos.push(`${sub.id} ${n.nivel}: ${id}`);
        if (n.d.mejora && !conj.has(n.d.mejora.doteId)) perdidos.push(`${sub.id} ${n.nivel}: mejora`);
      }
    }
    expect(perdidos).toEqual([]);
  }, 120000);
});

describe('mejora y dotes', () => {
  const p = { ...nadie('2014'), fue: 19, habilidades: [] };
  it('el tope de 20: «You cannot increase an ability score above 20 using this feature»', () => {
    const el = CAT['2014'].dotes.find((x) => x.id === 'dote:ability-improvement')!.eleccion!, car = caracteristicasPropias(p);
    expect([cabenEn(el, car, 'fue'), cabenEn(el, car, 'des')]).toEqual([1, 7]);
    const don = CAT['2024'].dotes.find((x) => x.tipoDote === 'Don épico' && x.eleccion)!.eleccion!;
    expect(cabenEn(don, { ...car, fue: 20 }, 'fue')).toBe(10);
  });
  it('avisa de lo que pide una dote y no se cumple, y calla con lo que no sabe mirar', () => {
    const car = caracteristicasPropias(p), de = (prerrequisito: string, lanza = false) => noCumple({ prerrequisito }, p, 4, car, lanza);
    expect(de('Nivel 4, FUE 13; o Nivel 4, DES 15')).toBeNull();
    expect(de('Nivel 4, CAR 15')).toBe('Pide CAR 15');
    expect(de('INT 15 o SAB 13')).toBeNull();
    expect(de('Nivel 4, Poder lanzar conjuros')).toBe('Pide Poder lanzar conjuros');
    expect(de('Campaña de Eberron')).toBeNull();
    expect(de('Nivel 4, Dote Squire of solamnia')).toBe('Pide Dote Squire of solamnia');
  });
});

describe('Nivel 19 en 2024 (Epic Boon)', () => {
  // [2024, todas las clases] Epic Boon: «You gain an Epic Boon feat or another feat of your choice for which you qualify»
  it('deja coger el don épico, la mejora de características u otra dote general', () => {
    const { cat, clase, p } = heroe('clase:fighter-2024', 18);
    const sube = (mejora: { doteId: string; reparto?: Record<string, number> }) => subirNivel(con(p), p.id, cat, clase.id, { ...alAzar(cat, clase, 19, p), mejora }, ids).personajes[0];
    const asi = sube({ doteId: 'dote:ability-score-improvement-2024', reparto: { con: 2 } });
    expect(asi.habilidades?.filter((h) => h.nombre === 'Ability Score Improvement').length).toBeGreaterThan(p.habilidades!.filter((h) => h.nombre === 'Ability Score Improvement').length);
    const general = sube({ doteId: 'dote:alert-2024' });
    expect(general.habilidades?.some((h) => h.nombre === 'Alert')).toBe(true);
    const don = sube({ doteId: 'dote:boon-of-irresistible-offense-2024', reparto: { fue: 1 } });
    expect(don.habilidades?.some((h) => h.nombre === 'Boon of Irresistible Offense')).toBe(true);
  });
});

// La vida y la Constitución. [PHB 2014 y XPHB 2024] «When your Constitution modifier increases by 1, your hit point
// maximum increases by 1 for each level you have attained»: también en los niveles que ya tenía.

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { hoja } from './hoja';
import { actorDe } from './actor';
import { cambiarConstitucion, cambiarPv, guardarPersonaje, pvActualAlGuardar, pvFijos } from './personajes';
import { catalogoDe, subirNivel } from './progresion';
import { bajarNivel, nivelesGuardados, rehacerNivel } from './rehacerNivel';
import { alAzar, idsPrueba as ids, subirHasta } from './subirPrueba';
import type { Estado, Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones].flatMap((x) => x as unknown as EntradaCompendio[]);
const e0 = estadoInicial();
const con = (p: Personaje): Estado => ({ ...e0, personajes: [p] });
const pv = (e: Estado) => { const h = hoja(e, e.personajes[0]); return [h.pvActual, h.pvMax.total]; };

describe('subir la Constitución al subir de nivel', () => {
  for (const ed of ['2014', '2024'] as const) {
    const cat = catalogoDe(todo, ed), g = cat.clases.find((c) => c.id === (ed === '2014' ? 'clase:fighter' : 'clase:fighter-2024'))!;
    const a3 = (c: number) => {
      const nadie: Personaje = { ...e0.personajes[0], id: 'x', edicion: ed, clases: [], habilidades: [], niveles: [], fue: 15, des: 13, con: c, int: 13, sab: 13, car: 13, pvMax: 1, pvActual: 1, efectos: [], condiciones: [], competencias: { habilidades: ['sigilo', 'percepcion', 'atletismo'] } };
      const { p } = subirHasta(cat, nadie, g, g.subclases![0].id, 3);
      return con({ ...p, pvActual: hoja(con(p), p).pvMax.total - 5 });
    };
    const mejora = (e: Estado, dote: RegExp, reparto: Record<string, number>) => ({ ...alAzar(cat, g, 4, e.personajes[0]), mejora: { doteId: cat.dotes.find((x) => dote.test(x.nombre))!.id, reparto } });

    it(`cuenta en los cuatro niveles, con la mejora y con una dote (${ed})`, () => {
      const e = a3(14), asi = /^ability score improvement$/i;
      expect(pv(e)).toEqual([23, 28]);
      expect(pv(subirNivel(e, 'x', cat, g.id, mejora(e, asi, { fue: 2 }), ids))).toEqual([31, 36]);
      expect(pv(subirNivel(e, 'x', cat, g.id, mejora(e, asi, { con: 2 }), ids))).toEqual([35, 40]);
      // De 14 a 15 el modificador no cambia; de 15 a 16, sí
      expect(pv(subirNivel(e, 'x', cat, g.id, mejora(e, /^resilient$/i, { con: 1 }), ids))).toEqual([31, 36]);
      const impar = a3(15);
      expect(pv(subirNivel(impar, 'x', cat, g.id, mejora(impar, /^resilient$/i, { con: 1 }), ids))).toEqual([35, 40]);
    });

    it(`se quita entera al bajar o rehacer ese nivel (${ed})`, () => {
      const e = a3(14), asi = /^ability score improvement$/i, r = subirNivel(e, 'x', cat, g.id, mejora(e, asi, { con: 2 }), ids);
      expect(pv(bajarNivel(r, 'x', cat))).toEqual([23, 28]);
      expect(pv(rehacerNivel(r, 'x', cat, nivelesGuardados(r.personajes[0], cat).length - 1, mejora(e, asi, { fue: 2 }), ids))).toEqual([31, 36]);
    });
  }
});

describe('cambiar la Constitución a mano', () => {
  const p: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Guerrero', nivel: 3 }, { clase: 'Mago', nivel: 2 }], con: 14, pvMax: 40, pvActual: 30 };
  const poner = (x: Personaje, c: number, original: Personaje | undefined = p) => ({ ...x, ...cambiarConstitucion(original, x, c) });

  it('mueve el máximo y los actuales en todos sus niveles, al subir y al bajar', () => {
    expect(poner(p, 16)).toMatchObject({ con: 16, pvMax: 45, pvActual: 35 });
    expect(poner(p, 15)).toMatchObject({ con: 15, pvMax: 40, pvActual: 30 });
    expect(poner(p, 12)).toMatchObject({ con: 12, pvMax: 35, pvActual: 25 });
  });

  it('teclear el número cifra a cifra acaba igual, aunque a medias se quede en el mínimo', () => {
    const debil = { ...p, pvMax: 12, pvActual: 3 };
    expect(poner(poner(poner(debil, 10, debil), 1, debil), 16, debil)).toMatchObject({ pvMax: 17, pvActual: 8 });
    expect(poner(poner(debil, 1, debil), 14, debil)).toEqual(debil);
  });

  it('respeta los PV escritos a mano y a quien está a 0', () => {
    expect(poner({ ...p, pvMax: 50 }, 16)).toMatchObject({ pvMax: 50, pvActual: 30 });
    expect(poner({ ...p, pvActual: 12 }, 16)).toMatchObject({ pvMax: 45, pvActual: 12 });
    const caido = { ...p, pvActual: 0 };
    expect(poner(caido, 16, caido)).toMatchObject({ pvMax: 45, pvActual: 0 });
    // Uno nuevo se copia de la hoja de papel: sus PV ya llevan la CON
    expect({ ...p, ...cambiarConstitucion(undefined, p, 16) }).toMatchObject({ con: 16, pvMax: 40 });
  });

  it('el daño que llega con el editor abierto no se pierde al guardar', () => {
    const vivo = { ...p, pvActual: 20 };
    expect(pvActualAlGuardar(p, poner(p, 16), vivo)).toBe(25);
    expect(pvActualAlGuardar(p, { ...poner(p, 16), pvActual: 12 }, vivo)).toBe(12);
    expect(pvActualAlGuardar(p, p, vivo)).toBe(p.pvActual);
  });

  it('con un objeto que fija la Constitución, el máximo de la hoja no se mueve', () => {
    const amuleto = { ...p, habilidades: [{ id: 'h', nombre: 'Fija', tipo: 'otro', mecanica: 'pasiva', descripcion: '', modificadores: [{ objetivo: 'car:con', fijar: true, valor: 19 }] }] } as unknown as Personaje;
    const h = hoja(con(amuleto), amuleto);
    expect(h.mod.con).toBe(4);
    const otra = poner(amuleto, 16, amuleto);
    expect(hoja(con(otra), otra).pvMax.total).toBe(h.pvMax.total);
  });
});

it('el nivel, las características y los PV se guardan enteros aunque se teclee un decimal', () => {
  const p = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel: 3.9 }], fue: 14.5, pvMax: 20.7, pvActual: 18.2 };
  expect(guardarPersonaje(con(p), p, false).personajes[0]).toMatchObject({ clases: [{ clase: 'Mago', nivel: 3 }], fue: 14, pvMax: 20, pvActual: 18 });
});

it('los PV con el valor fijo [5e]: el dado entero en el nivel 1 y su mitad más uno después, con la CON en todos', () => {
  expect(pvFijos({ clases: [{ clase: 'Guerrero', nivel: 5 }], con: 14 })).toBe(10 + 4 * 6 + 5 * 2);
  expect(pvFijos({ clases: [{ clase: 'Maga', nivel: 1 }, { clase: 'Bárbaro', nivel: 2 }], con: 10 })).toBe(6 + 2 * 7);
  // Sin una clase conocida no se sabe
  expect(pvFijos({ clases: [{ clase: 'Chef', nivel: 3 }], con: 10 })).toBeNull();
});

describe('con los PV máximos rebajados', () => {
  // [2014] Agotamiento 4: «Hit point maximum halved». Los PV guardados se quedan por si vuelve el máximo, pero no hacen de colchón
  it('el daño cuenta desde los PV que enseña la ficha, y curarse no pasa del máximo', () => {
    const e0 = estadoInicial(), base: Personaje = { ...e0.personajes[0], edicion: '2014', habilidades: [], efectos: [], condiciones: [], forma: undefined, pvTemporales: undefined, saciedad: 5, pvMax: 40 };
    const sano = { ...e0, personajes: [{ ...base, agotamiento: 0 }] }, max = hoja(sano, sano.personajes[0]).pvMax.total;
    const e: Estado = { ...e0, personajes: [{ ...base, pvActual: max, agotamiento: 4 }] }, mitad = Math.floor(max / 2);
    expect([hoja(e, e.personajes[0]).pvMax.total, actorDe(e, base.id)!.pvActual]).toEqual([mitad, mitad]);
    const r = cambiarPv(e, base.id, -10);
    expect([r.antes, r.despues, r.estado.personajes[0].pvActual]).toEqual([mitad, mitad - 10, mitad - 10]);
    expect(cambiarPv(r.estado, base.id, 100).despues).toBe(mitad);
    expect(cambiarPv(e, base.id, 5).despues).toBe(max);
  });
});

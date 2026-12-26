import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { carDeConjuro, carsDeClases, lanzaCon, modDeClase } from './carDeClase';
import { preparadosMax } from './conjuros';
import { conCarDe, conCarDeLista } from './conjurosFicha';
import { hoja } from './hoja';
import { bonosDeHoja } from './lanzamiento';
import { catalogoDe } from './progresion';
import { subirHasta } from './subirPrueba';
import type { Estado, HabilidadPj, Personaje } from './tipos';

// «Each spell you know and prepare is associated with one of your classes, and you use the spellcasting ability of that class when you cast
// the spell» (Multiclassing, 2014 y 2024)
const todo = await cargarCompendio();
const suf = (ed: string) => (ed === '2024' ? '-2024' : '');

/** Mago 5 y después Clérigo 3, subidos de verdad: INT 18, SAB 14, competencia +3. */
function magoClerigo(ed: '2014' | '2024'): { e: Estado; p: Personaje; ids: { mago: string[]; clerigo: string[] } } {
  const cat = catalogoDe(todo, ed), clase = (n: string) => cat.clases.find((c) => c.id === `clase:${n}${suf(ed)}`)!;
  const deEsa = (n: string) => ({ ...cat, conjuros: cat.conjuros.filter((x) => x.clases.includes(clase(n).nombre)) });
  const e = estadoInicial();
  const base = {
    ...e.personajes[0], edicion: ed, raza: '', clases: [], habilidades: [], niveles: [], efectos: [], condiciones: [], agotamiento: 0,
    fue: 10, des: 10, con: 10, int: 18, sab: 14, car: 8, pvMax: 1, pvActual: 1,
  } as unknown as Personaje;
  const uno = subirHasta(deEsa('wizard'), base, clase('wizard'), clase('wizard').subclases![0].id, 5);
  const dos = subirHasta(deEsa('cleric'), uno.p, clase('cleric'), clase('cleric').subclases!.find((s) => /Life/.test(s.nombre))!.id, 3);
  expect(uno.parado || dos.parado).toBeFalsy();
  const p = dos.p, de = (n: string) => p.niveles!.filter((x) => x.claseId === `clase:${n}${suf(ed)}`).flatMap((x) => x.nuevos).filter((id) => p.habilidades!.some((h) => h.id === id && h.conjuro && !h.origen && !h.conjuro.caracteristica));
  return { e: { ...e, objetos: [], personajes: [p] }, p, ids: { mago: de('wizard'), clerigo: de('cleric') } };
}
const con = (p: Personaje, id: string) => p.habilidades!.find((h) => h.id === id)!;

describe.each(['2014', '2024'] as const)('con dos clases, cada conjuro con la característica de la suya (%s)', (ed) => {
  const { e, p, ids } = magoClerigo(ed), h = hoja(e, p);

  it('los del mago con INT y los del clérigo con SAB, también los de su dominio', () => {
    expect(ids.mago.length).toBeGreaterThan(3);
    expect(ids.clerigo.length).toBeGreaterThan(1);
    for (const id of ids.mago) expect(bonosDeHoja(h, con(p, id))).toMatchObject({ mod: 4, cd: 8 + 3 + 4, ataque: 7 });
    for (const id of ids.clerigo) expect(bonosDeHoja(h, con(p, id))).toMatchObject({ mod: 2, cd: 8 + 3 + 2, ataque: 5 });
    const dominio = p.habilidades!.find((x) => x.nombre === 'Bless' && x.origen)!;
    expect(carDeConjuro(p, dominio)).toBe('sab');
  });

  it('la ficha enseña las dos y prepara cada clase con la suya', () => {
    expect(lanzaCon(h).map((x) => [x.car, x.cd.total, x.ataque.total])).toEqual([['int', 15, 7], ['sab', 13, 5]]);
    // [2014] mago INT 4 + 5, clérigo SAB 2 + 3; [2024] lo dicen las tablas
    if (ed === '2014') expect(preparadosMax(p, ed, modDeClase(h))).toBe(4 + 5 + 2 + 3);
    else expect(preparadosMax(p, ed, modDeClase(h))).toBe(preparadosMax(p, ed, 0));
  });

  it('una característica elegida a mano en la ficha vale para todos', () => {
    const q = { ...p, caracteristicaConjuros: 'car' as const }, hq = hoja({ ...e, personajes: [q] }, q);
    expect(carsDeClases(q)).toEqual([]);
    expect([...ids.mago, ...ids.clerigo].every((id) => bonosDeHoja(hq, con(q, id)).mod === -1)).toBe(true);
    expect(lanzaCon(hq)).toHaveLength(1);
  });
});

describe('con una sola característica no cambia nada', () => {
  const pj = (clases: Personaje['clases'], habilidades: HabilidadPj[] = []) => ({ ...estadoInicial().personajes[0], clases, habilidades, efectos: [], condiciones: [], agotamiento: 0, fue: 10, des: 10, con: 10, int: 16, sab: 10, car: 14, caracteristicaConjuros: undefined }) as Personaje;
  const x = { id: 'h1', nombre: 'Burning Hands', tipo: 'conjuro', conjuro: { nivel: 1 } } as unknown as HabilidadPj;

  it('mago, brujo con hechicero, y quien no lanza', () => {
    expect(carDeConjuro(pj([{ clase: 'Mago', nivel: 5 }]), x)).toBeUndefined();
    expect(carsDeClases(pj([{ clase: 'Brujo', nivel: 2 }, { clase: 'Hechicera', nivel: 3 }]))).toMatchObject([{ car: 'car' }]);
    expect(carsDeClases(pj([{ clase: 'Bárbaro', nivel: 5 }]))).toEqual([]);
  });

  it('el Caballero arcano con paladín: los suyos, con INT', () => {
    const p = { ...pj([{ clase: 'Paladín', nivel: 2 }, { clase: 'Guerrero', nivel: 3, subclase: 'Eldritch Knight', subclaseId: 'subclase:fighter-eldritch-knight' }], [x]), niveles: [{ claseId: 'clase:fighter', nivel: 3, d: {}, pv: 6, nuevos: ['h1'] }] } as Personaje;
    expect(carDeConjuro(p, x)).toBe('int');
    // De un conjuro que no se sabe de qué clase es, la de la ficha
    expect(carDeConjuro({ ...p, niveles: [] }, x)).toBeUndefined();
  });

  // Antes, los conjuros de raza no contaban la suerte, el Agotamiento ni lo que suma un efecto
  it('los que llevan su característica cuentan lo mismo que los demás', () => {
    const propio = { ...x, id: 'h2', conjuro: { ...x.conjuro!, caracteristica: 'car' as const } };
    const p = { ...pj([{ clase: 'Mago', nivel: 5 }], [x, propio]), efectos: [{ id: 'ef', nombre: 'Foco', modificadores: [{ objetivo: 'cdConjuros', valor: 1 }, { objetivo: 'ataque:conjuro', valor: 1 }] }] } as unknown as Personaje;
    const e = estadoInicial(), h = hoja({ ...e, objetos: [], personajes: [p] }, p);
    expect(bonosDeHoja(h, x)).toMatchObject({ cd: 8 + 3 + 3 + 1, ataque: 7 });
    expect(bonosDeHoja(h, propio)).toMatchObject({ cd: 8 + 3 + 2 + 1, ataque: 6 });
  });

  it('sin los niveles guardados, el que solo está en la lista de una clase es de esa', () => {
    const cat = catalogoDe(todo, '2014'), de = (n: string) => ({ id: n, nombre: n, tipo: 'conjuro', compendioId: cat.conjuros.find((c) => c.nombre === n)!.id, conjuro: { nivel: 1 } }) as unknown as HabilidadPj;
    // Bless, solo de clérigo (y paladín); Detect Magic, de los dos
    const p = pj([{ clase: 'Mago', nivel: 5 }, { clase: 'Clérigo', nivel: 3 }], ['Magic Missile', 'Bless', 'Detect Magic'].map(de)), q = conCarDeLista(cat, p);
    expect(q.habilidades!.map((h) => carDeConjuro(q, h))).toEqual(['int', 'sab', undefined]);
    expect(conCarDeLista(cat, q)).toBe(q);
    // Elegido en la pestaña del clérigo, es suyo aunque también sea del mago
    expect(carDeConjuro(q, conCarDe(q, de('Detect Magic'), 1))).toBe('sab');
    const solo = pj([{ clase: 'Mago', nivel: 5 }], [de('Bless')]);
    expect(conCarDeLista(cat, solo)).toBe(solo);
    expect(conCarDe(solo, solo.habilidades![0], 0)).toBe(solo.habilidades![0]);
  });
});

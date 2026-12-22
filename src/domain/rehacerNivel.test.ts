// Bajar de nivel y rehacer uno anterior, con todas las clases y subclases de las dos ediciones (rehacerNivel.ts).

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { carsAElegir, cumpleFiltro } from './conjurosOtorgados';
import { opcionesExperto } from './decisiones';
import { hoja } from './hoja';
import { catalogoDe, entradaDe, faltaEnNivel, gananciaDeNivel, nivelEnFicha, subirNivel, type Catalogo, type DecisionesNivel } from './progresion';
import { nivelTotal } from './reglas';
import { antesDeNivel, bajadaDe, bajarNivel, nivelesGuardados, numerosDeNivel, rehacerNivel, rehacibles } from './rehacerNivel';
import { motivoRehacer } from './reglasMesa';
import type { Estado, Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<'2014' | '2024', Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
let n = 0;
const ids = () => `h${n++}`;
const e0 = estadoInicial();
const nadie = (ed: '2014' | '2024'): Personaje => ({
  ...e0.personajes[0], id: 'pj-x', nombre: 'X', edicion: ed, clases: [], habilidades: [], fue: 13, des: 13, con: 14, int: 13, sab: 13, car: 13, pvMax: 1, pvActual: 1, efectos: [], condiciones: [],
  competencias: { habilidades: ['sigilo', 'percepcion', 'atletismo', 'arcanos', 'historia', 'acrobacias'] },
});
const con = (p: Personaje): Estado => ({ ...e0, personajes: [p] });
const yo = (e: Estado) => e.personajes[0];

/** Elige lo primero que valga en todo lo que pida ese nivel. */
function alAzar(cat: Catalogo, clase: EntradaClase, nivel: number, p: Personaje, subclaseId?: string): DecisionesNivel {
  const d: DecisionesNivel = subclaseId ? { subclaseId } : {};
  const g = gananciaDeNivel(clase, nivel, p, subclaseId);
  if (g.mejora) d.mejora = { doteId: cat.dotes.find((x) => /^ability score improvement$/i.test(x.nombre))!.id, reparto: { con: 2 } };
  if (g.experto) d.experto = opcionesExperto(p, false).habilidades.slice(0, g.experto.cuantas);
  for (const x of g.conjurosRasgo) {
    const l = x.conjuros![0], usados = new Set<string>(), elegidos: Record<string, string[]> = {};
    l.conjuros.forEach((c, i) => {
      if (!c.elige || c.desde > 20) return;
      elegidos[i] = cat.conjuros.filter((s) => cumpleFiltro(s, c.elige!) && !usados.has(s.id)).slice(0, c.elige.cuantos).map((s) => s.id);
      elegidos[i].forEach((y) => usados.add(y));
    });
    d.conjurosRasgo = { ...d.conjurosRasgo, [x.id]: { ...(x.conjuros!.length > 1 ? { lista: 0 } : {}), ...(carsAElegir(l).length ? { car: carsAElegir(l)[0] } : {}), elegidos } };
  }
  if (g.conjuros) {
    const tiene = new Set((p.habilidades ?? []).map((h) => h.compendioId)), libres = cat.conjuros.filter((s) => !tiene.has(s.id));
    d.conjuros = [...libres.filter((s) => s.conjuro.nivel === 0).slice(0, g.conjuros.trucos), ...libres.filter((s) => s.conjuro.nivel === 1).slice(0, g.conjuros.modo === 'lista' ? 0 : g.conjuros.conjuros)].map((s) => s.id);
  }
  for (const { eleccion, nuevas } of g.elecciones) {
    const van: { nombre: string }[] = [];
    for (const o of eleccion.opciones ?? []) {
      if (van.length === nuevas) break;
      const falta = faltaEnNivel(cat, { ...g, elecciones: [{ eleccion, nuevas: van.length + 1, deSubclase: false }] }, { ...d, elecciones: { [eleccion.nombre]: [...van, { nombre: o.nombre }] } }, p);
      if (!falta.length) van.push({ nombre: o.nombre });
    }
    d.elecciones = { ...d.elecciones, [eleccion.nombre]: van };
  }
  return d;
}

/** Hasta ese nivel, con la foto de la ficha en cada uno. */
function subirHasta(cat: Catalogo, clase: EntradaClase, subId: string | undefined, hasta: number): { p: Personaje; fotos: Personaje[]; parado?: string } {
  let p = nadie(cat.edicion);
  const fotos = [p];
  for (let k = 1; k <= hasta; k++) {
    const g = gananciaDeNivel(clase, k, p);
    try { p = nivelEnFicha(p, cat, clase, alAzar(cat, clase, k, p, g.eligeSubclase ? subId : undefined), ids); } catch (err) { return { p, fotos, parado: `${k}: ${(err as Error).message}` }; }
    fotos.push(p);
  }
  return { p, fotos };
}
const nombres = (p: Personaje) => (p.habilidades ?? []).map((h) => `${h.compendioId ?? ''}|${h.nombre}`).sort();

describe('bajar de nivel', () => {
  for (const ed of ['2014', '2024'] as const) {
    it(`deja la ficha como estaba, con todas las clases y subclases de ${ed}`, () => {
      const parados: string[] = [];
      let probadas = 0;
      for (const clase of CAT[ed].clases) for (const sub of clase.subclases ?? []) {
        const { p, fotos, parado } = subirHasta(CAT[ed], clase, sub.id, 20);
        if (parado) parados.push(`${sub.id} ${parado}`);
        probadas++;
        let q = p;
        for (let k = nivelTotal(p); k > 1; k--) {
          q = antesDeNivel(q, CAT[ed], nivelesGuardados(q, CAT[ed]).length - 1);
          expect([sub.id, k - 1, q.clases, q.pvMax, nombres(q)]).toEqual([sub.id, k - 1, fotos[k - 1].clases, fotos[k - 1].pvMax, nombres(fotos[k - 1])]);
        }
      }
      expect(probadas).toBeGreaterThan(40);
      expect(parados.join('\n')).toBe('');
    }, 120000);
  }

  it('quita los PV del máximo y de los actuales, y no deja a nadie en el suelo', () => {
    const cat = CAT['2024'], g = cat.clases.find((c) => c.id === 'clase:fighter-2024')!;
    const { p } = subirHasta(cat, g, g.subclases![0].id, 5);
    const lleno = con({ ...p, pvActual: hoja(con(p), p).pvMax.total }), b = bajarNivel(lleno, p.id, cat);
    expect(yo(b).pvActual).toBe(hoja(b, yo(b)).pvMax.total);
    expect(yo(bajarNivel(con({ ...p, pvActual: 3 }), p.id, cat)).pvActual).toBe(1);
    expect(yo(bajarNivel(con({ ...p, pvActual: 0 }), p.id, cat)).pvActual).toBe(0);
  });

  it('un personaje de antes, sin niveles guardados: quita lo del compendio y pide marcar lo que se eligió', () => {
    for (const ed of ['2014', '2024'] as const) {
      const cat = CAT[ed], g = cat.clases.find((c) => c.ingles === 'Fighter')!;
      const { p, fotos } = subirHasta(cat, g, g.subclases![0].id, 5);
      const { niveles: _n, ...viejo } = p;
      const b = bajadaDe(viejo, cat)!;
      expect(b.registro).toBeUndefined();
      expect(b.quita.map((h) => h.nombre)).toContain('Extra Attack');
      const r = yo(bajarNivel(con(viejo), p.id, cat));
      expect([nivelTotal(r), nombres(r)]).toEqual([4, nombres(fotos[4])]);
      // El 4 da una mejora: no se sabe cuál fue, así que se pregunta
      const c = bajadaDe(r, cat)!;
      expect(c.cuantos).toBeGreaterThan(0);
      expect(c.dudosos.some((h) => /Ability Score/.test(h.nombre))).toBe(true);
    }
  });

  it('el nivel 1 no se baja', () => {
    const cat = CAT['2014'], g = cat.clases.find((c) => c.ingles === 'Rogue')!;
    const { p } = subirHasta(cat, g, undefined, 1);
    expect(bajadaDe(p, cat)).toBeNull();
    expect(() => bajarNivel(con(p), p.id, cat)).toThrow(/nivel 1/);
  });
});

describe('multiclase al subir', () => {
  it('da las competencias reducidas y pide la habilidad del pícaro; bajar lo quita todo', () => {
    for (const ed of ['2014', '2024'] as const) {
      const cat = CAT[ed], g = cat.clases.find((c) => c.ingles === 'Fighter')!, r = cat.clases.find((c) => c.ingles === 'Rogue')!;
      const { p } = subirHasta(cat, g, undefined, 1), d = alAzar(cat, r, 1, p);
      expect(() => subirNivel(con(p), p.id, cat, r.id, d, ids)).toThrow(/elige una habilidad/);
      const s = subirNivel(con(p), p.id, cat, r.id, { ...d, habilidades: ['engano'] }, ids);
      expect(yo(s).competencias!.habilidades).toContain('engano');
      expect(yo(s).habilidades!.some((h) => h.nombre.startsWith('Competencias de multiclase'))).toBe(true);
      const b = yo(bajarNivel(s, p.id, cat));
      expect([b.clases, nombres(b), b.competencias!.habilidades]).toEqual([p.clases, nombres(p), p.competencias!.habilidades]);
    }
  });
});

describe('cambiar lo elegido', () => {
  it('otra dote en el nivel 4 a un personaje de nivel 8: lo de después se queda igual, con su id y sus usos', () => {
    for (const ed of ['2014', '2024'] as const) {
      const cat = CAT[ed], g = cat.clases.find((c) => c.ingles === 'Fighter')!;
      const { p: p0 } = subirHasta(cat, g, g.subclases![0].id, 8);
      const p = { ...p0, habilidades: p0.habilidades!.map((h) => (h.nombre === 'Indomitable' ? { ...h, usos: 0, usosMax: 1 } : h)) };
      const cual = rehacibles(p, cat).find((x) => x.total === 4)!;
      const tough = cat.dotes.find((x) => x.nombre === 'Tough')!;
      const e = rehacerNivel(con(p), p.id, cat, cual.i, { ...cual.n.d, mejora: { doteId: tough.id } }, ids), q = yo(e);
      expect([nivelTotal(q), q.niveles!.length]).toEqual([8, 8]);
      expect(q.habilidades!.some((h) => h.nombre === 'Tough')).toBe(true);
      const antes = new Map(p.habilidades!.map((h) => [h.id, h.nombre]));
      expect(q.habilidades!.filter((h) => !antes.has(h.id)).map((h) => h.nombre)).toEqual(['Tough']);
      expect(entradaDe(q, g)!.subclaseId).toBe(g.subclases![0].id);
      // Y se puede volver a bajar hasta el 1
      expect(nivelTotal(antesDeNivel(q, cat, 1))).toBe(1);
    }
  });

  it('un conjuro que después se cambió por otro no vuelve', () => {
    const cat = CAT['2024'], w = cat.clases.find((c) => c.id === 'clase:wizard-2024')!;
    const { p } = subirHasta(cat, w, w.subclases![0].id, 5);
    const ultimo = p.niveles!.at(-1)!, fuera = ultimo.d.conjuros![0];
    const sin = { ...p, habilidades: p.habilidades!.filter((h) => h.compendioId !== fuera) };
    const q = yo(rehacerNivel(con(sin), p.id, cat, 3, p.niveles![3].d, ids));
    expect(q.habilidades!.some((h) => h.compendioId === fuera)).toBe(false);
    expect(nombres(q)).toEqual(nombres(sin));
  });

  it('si algo de después ya no encaja, dice en qué nivel y no cambia nada', () => {
    const cat = CAT['2014'], g = cat.clases.find((c) => c.ingles === 'Fighter')!;
    let { p } = subirHasta(cat, g, g.subclases![0].id, 5);
    const tough = cat.dotes.find((x) => x.nombre === 'Tough')!;
    p = nivelEnFicha(p, cat, g, { mejora: { doteId: tough.id } }, ids);
    p = { ...p, niveles: p.niveles!.map((x, i) => (i === 4 ? { ...x, d: { ...x.d, elecciones: { Falsa: [] } } } : x)) };
    expect(() => rehacerNivel(con(p), p.id, cat, 1, { subclaseId: 'subclase:no-existe', pv: 99 }, ids)).toThrow(/dado de golpe/);
  });

  it('lo hace el Máster, o el jugador si la mesa lo permite', () => {
    expect(motivoRehacer(e0, true)).toBeNull();
    expect(motivoRehacer(e0, false)).toMatch(/Máster/);
    expect(motivoRehacer({ ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, mesa: { rehacerNiveles: 'jugador' } } } } as Estado, false)).toBeNull();
  });
});

it('los números que cambian salen de la tabla de la clase', () => {
  const r = CAT['2014'].clases.find((c) => c.ingles === 'Rogue')!;
  expect(numerosDeNivel(r, 5, 5)).toEqual([{ que: 'Competencia', antes: '+2', ahora: '+3' }, { que: 'Ataque furtivo', antes: '2d6', ahora: '3d6' }]);
  expect(numerosDeNivel(r, 2, 2)).toEqual([]);
});

// Bajar de nivel y rehacer uno anterior, con todas las clases y subclases de las dos ediciones (rehacerNivel.ts).

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { nivelDeConjuro } from './conjuros';
import { INSTRUMENTOS } from './herramientasManual';
import { hoja } from './hoja';
import { catalogoDe, entradaDe, nivelEnFicha, subirNivel, type Catalogo } from './progresion';
import { nivelTotal } from './reglas';
import { antesDeNivel, bajadaDe, bajarNivel, nivelesGuardados, numerosDeNivel, rehacerNivel, rehacibles } from './rehacerNivel';
import { motivoRehacer } from './reglasMesa';
import { alAzar, idsPrueba as ids, subirHasta as subirDesde } from './subirPrueba';
import type { Estado, Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<'2014' | '2024', Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const e0 = estadoInicial();
const nadie = (ed: '2014' | '2024'): Personaje => ({
  ...e0.personajes[0], id: 'pj-x', nombre: 'X', edicion: ed, clases: [], habilidades: [], fue: 13, des: 13, con: 14, int: 13, sab: 13, car: 13, pvMax: 1, pvActual: 1, efectos: [], condiciones: [],
  competencias: { habilidades: ['sigilo', 'percepcion', 'atletismo', 'arcanos', 'historia', 'acrobacias'] },
});
const con = (p: Personaje): Estado => ({ ...e0, personajes: [p] });
const yo = (e: Estado) => e.personajes[0];

const subirHasta = (cat: Catalogo, clase: EntradaClase, subId: string | undefined, hasta: number) => subirDesde(cat, nadie(cat.edicion), clase, subId, hasta);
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

  it('un personaje de antes: solo pregunta por lo que ese nivel daba a elegir', () => {
    // [5e] Brujo 5: un conjuro y una invocación, ningún truco ni mejora. Pícaro 6: dos pericias más
    const cat = CAT['2014'], de = (ingles: string, nivel: number) => {
      const c = cat.clases.find((x) => x.ingles === ingles)!;
      const { niveles: _n, ...viejo } = subirHasta(cat, c, c.subclases![0].id, nivel).p;
      return bajadaDe(viejo, cat)!;
    };
    const brujo = de('Warlock', 5);
    expect(brujo.cuantos).toBe(2);
    expect(brujo.dudosos.some((h) => /Ability Score/.test(h.nombre) || (h.conjuro && !nivelDeConjuro(h)))).toBe(false);
    expect([brujo.dudosos.some((h) => h.conjuro), brujo.dudosos.some((h) => !h.conjuro)]).toEqual([true, true]);
    const picaro = de('Rogue', 6);
    // El Experto dice en su nombre de qué nivel es: se va solo, y el del 1 se queda
    expect([picaro.cuantos, picaro.quita.filter((h) => h.origen?.endsWith(':expertise')).map((h) => h.nombre)]).toEqual([0, ['Experto (nivel 6)']]);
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

  it('la misma dote cogida dos veces: al bajar o rehacer un nivel solo se van los conjuros de esa vez', () => {
    // La de 2024 se puede repetir con otra lista; la de 2014, si el Máster se la pone a mano
    for (const ed of ['2014', '2024'] as const) {
      const cat = CAT[ed], dote = cat.dotes.find((d) => d.nombre === 'Magic Initiate')!, clase = cat.clases.find((c) => c.ingles === 'Fighter')!;
      const sub = clase.subclases!.find((x) => /champion/.test(x.id))!;
      const { p: p3 } = subirHasta(cat, clase, sub.id, 3);
      const p = { ...p3, habilidades: [...p3.habilidades!,
        { id: 'mi', nombre: dote.nombre, tipo: 'dote' as const, compendioId: dote.id },
        { ...p3.habilidades![0], id: 'mi-1', nombre: 'Guidance', tipo: 'conjuro' as const, compendioId: 'conjuro:x', origen: dote.id, conjuro: { nivel: 0 } as never },
        { id: 'mi2', nombre: dote.nombre, tipo: 'dote' as const, compendioId: dote.id },
        { ...p3.habilidades![0], id: 'mi2-1', nombre: 'Light', tipo: 'conjuro' as const, compendioId: 'conjuro:y', origen: dote.id, conjuro: { nivel: 0 } as never },
      ], niveles: p3.niveles!.map((n, i, l) => (i === l.length - 1 ? { ...n, nuevos: [...n.nuevos, 'mi2', 'mi2-1'] } : n)) };
      const b = yo(bajarNivel(con(p), p.id, cat));
      expect(b.habilidades!.filter((h) => h.id.startsWith('mi')).map((h) => h.id)).toEqual(['mi', 'mi-1']);
    }
  });

  it('los lanzamientos gratis se van con el rasgo que los daba, y los de otro rasgo se quedan', () => {
    // Misty Wanderer (explorador feérico, 15), en las dos ediciones: «You can cast Misty Step without expending a spell slot»
    for (const [ed, id] of [['2014', 'subclase:ranger-fey-wanderer-tce'], ['2024', 'subclase:ranger-fey-wanderer-2024']] as const) {
      const cat = CAT[ed], clase = cat.clases.find((c) => c.ingles === 'Ranger')!;
      const { p } = subirHasta(cat, clase, id, 15);
      const paso = (q: Personaje) => q.habilidades!.find((h) => h.nombre === 'Misty Step' && h.origen === id);
      expect(paso(p)?.usosGratis).toBe(true);
      const b = paso(yo(bajarNivel(con(p), p.id, cat)));
      expect(b).toBeDefined();
      expect(b).not.toHaveProperty('usosGratis');
      expect(b).not.toHaveProperty('usosMax');
    }
    // Refined Reanimation (15) da Raise Dead aparte; al 17 su lista también lo prepara, y bajar del 17 no lo suelta del rasgo
    const cat = CAT['2024'], clase = cat.clases.find((c) => c.ingles === 'Artificer')!;
    const { p } = subirHasta(cat, clase, 'subclase:artificer-reanimator-2024-rhw', 17);
    const gratis = yo(bajarNivel(con(p), p.id, cat)).habilidades!.find((h) => h.origen?.endsWith(':gratis:refined-reanimation'));
    expect(gratis).toMatchObject({ nombre: 'Raise Dead', fuente: { tipo: 'subclase' } });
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

  it('lo que se guardó antes de que el truco del arquero y del gigante fuera un conjuro, o con un Experto que hoy no se deja elegir, se puede rehacer', () => {
    for (const [ed, clase, sub, titulo, nota, truco] of [['2014', 'clase:fighter', 'subclase:fighter-arcane-archer-xge', 'Saber del arquero arcano: truco', 'Druidismo', 'Druidcraft'], ['2024', 'clase:fighter-2024', 'subclase:fighter-arcane-archer-2024-au', 'Saber del arquero arcano: truco', 'Prestidigitación', 'Prestidigitation'], ['2014', 'clase:barbarian', 'subclase:barbarian-giant-bgg', 'Poder del gigante: truco', 'Taumaturgia', 'Thaumaturgy']] as const) {
      const cat = CAT[ed], c = cat.clases.find((x) => x.id === clase)!, { p } = subirHasta(cat, c, sub, 4);
      const vieja = { ...p, habilidades: p.habilidades!.filter((h) => !h.conjuro), niveles: p.niveles!.map((n) => (n.nivel === 3 ? { ...n, d: { ...n.d, conjurosRasgo: undefined, elecciones: { ...n.d.elecciones, [titulo]: [{ nombre: nota }] } } } : n)) } as Personaje;
      const r = yo(rehacerNivel(con(vieja), vieja.id, cat, 1, vieja.niveles![1].d, ids));
      expect(nivelTotal(r), sub).toBe(4);
      expect(r.habilidades!.filter((h) => h.nombre === truco).length, sub).toBe(1);
    }
    const cat = CAT['2024'], mago = cat.clases.find((x) => x.id === 'clase:wizard-2024')!, { p } = subirHasta(cat, mago, 'subclase:wizard-evoker-2024', 4);
    const mala = { ...p, niveles: p.niveles!.map((n) => (n.nivel === 2 ? { ...n, d: { ...n.d, elecciones: { ...n.d.elecciones, Erudito: [{ nombre: 'Medicina' }] } } } : n)) } as Personaje;
    expect(nivelTotal(yo(rehacerNivel(con(mala), mala.id, cat, 2, mala.niveles![2].d, ids)))).toBe(4);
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
  // Un paladín 5 que coge Bardo 1 ya tiene espacios de nivel 1: los suyos no son los de la tabla del bardo (Multiclassing, 2014 y 2024)
  for (const id of ['clase:bard', 'clase:bard-2024']) {
    const b = todo.find((c) => c.id === id) as EntradaClase;
    expect(numerosDeNivel(b, 1, 6).some((x) => x.que === 'Espacios de nivel 1')).toBe(true);
    expect(numerosDeNivel(b, 1, 6, true).some((x) => /^Espacios/.test(x.que))).toBe(false);
  }
});

describe('el bardo como multiclase elige un instrumento [5e]', () => {
  // Manual del Jugador, «Multiclassing Proficiencies» (2014) y «As a Multiclass Character» del bardo (2024)
  for (const ed of ['2014', '2024'] as const) it(`lo gana al entrar, y se va al bajar ese nivel, en ${ed}`, () => {
    const cat = CAT[ed], de = (n: string) => cat.clases.find((c) => c.ingles === n)!;
    const base = subirHasta(cat, de('Fighter'), undefined, 1).p, [laud, tambor] = INSTRUMENTOS;
    const p = { ...base, competencias: { ...base.competencias, herramientas: ['herramientas de herrero'] } };
    const entra = (q: Personaje, herramientas?: string[]) => nivelEnFicha(q, cat, de('Bard'), { ...alAzar(cat, de('Bard'), 1, q), habilidades: ['persuasion'], herramientas }, ids);
    const b = entra(p, [laud, tambor]);
    expect(b.competencias!.herramientas).toEqual(['herramientas de herrero', laud]);
    expect(nivelesGuardados(b, cat).at(-1)!.herramientas).toEqual([laud]);
    const baja = antesDeNivel(b, cat, nivelesGuardados(b, cat).length - 1);
    expect(baja.competencias).toEqual(p.competencias);
    // Sin elegirlo también se entra, y uno que ya sabía tocar no se pierde al bajar
    expect(entra(p).competencias!.herramientas).toEqual(['herramientas de herrero']);
    const sabia = entra({ ...p, competencias: { ...p.competencias, herramientas: [laud] } }, [laud]);
    expect(antesDeNivel(sabia, cat, nivelesGuardados(sabia, cat).length - 1).competencias!.herramientas).toEqual([laud]);
  });
});

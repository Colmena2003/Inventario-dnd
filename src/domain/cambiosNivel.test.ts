// Cambiar al subir algo que ya se tenía (cambiosNivel.ts). Las citas son del texto de cada rasgo en el compendio.

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { cambiosDeNivel, claveDe } from './cambiosNivel';
import type { EntradaCompendio } from './compendio';
import { antesDeNivel, nivelesGuardados, rehacerNivel } from './rehacerNivel';
import { catalogoDe, faltaEnNivel, gananciaDeNivel, motivoOpcion, nivelEnFicha, type Catalogo, type DecisionesNivel } from './progresion';
import { elegiblesAlSubir } from './seleccionConjuros';
import { alAzar, idsPrueba as ids, subirHasta } from './subirPrueba';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, opciones].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<'2014' | '2024', Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const e0 = estadoInicial();
const nadie = (ed: '2014' | '2024'): Personaje => ({
  ...e0.personajes[0], id: 'pj-x', nombre: 'X', edicion: ed, clases: [], habilidades: [], fue: 13, des: 13, con: 14, int: 13, sab: 13, car: 13, pvMax: 1, pvActual: 1, efectos: [], condiciones: [],
  competencias: { habilidades: ['sigilo', 'percepcion', 'atletismo', 'arcanos', 'historia', 'acrobacias'] },
});
const claseDe = (id: string) => [...CAT['2014'].clases, ...CAT['2024'].clases].find((c) => c.id === id)!;
/** Un personaje de esa clase a ese nivel, con el catálogo de su edición. */
const heroe = (id: string, nivel: number, sub?: string) => {
  const clase = claseDe(id), cat = CAT[clase.version as '2014' | '2024'];
  return { clase, cat, p: subirHasta(cat, nadie(cat.edicion), clase, sub ?? clase.subclases![0].id, nivel).p };
};
const posibles = (id: string, nivel: number, sub?: string) => { const { clase, cat, p } = heroe(id, nivel - 1, sub); return cambiosDeNivel(cat, gananciaDeNivel(clase, nivel, p), p); };
const suyos = (id: string, nivel: number, sub?: string) => posibles(id, nivel, sub).map((x) => x.id).filter((x) => !x.startsWith('de:')).sort();
const tiene = (p: Personaje, nombre: string) => (p.habilidades ?? []).filter((h) => h.nombre === nombre).length;
const conjuro = (cat: Catalogo, nombre: string) => cat.conjuros.find((x) => x.nombre === nombre)!.id;

describe('qué se puede cambiar al subir', () => {
  it('2014: cada clase en su nivel, y las de Tasha solo en los de mejora', () => {
    // «when you gain a level in this class, you can choose one of the warlock spells you know and replace it»
    expect(suyos('clase:warlock', 5)).toEqual(['conjuro', 'invocacion']);
    // «Eldritch Versatility»: truco o pacto; el arcano, desde el nivel 12
    expect(suyos('clase:warlock', 8)).toEqual(['conjuro', 'invocacion', 'pacto', 'truco']);
    expect(suyos('clase:warlock', 12)).toEqual(['arcano', 'conjuro', 'invocacion', 'pacto', 'truco']);
    expect(suyos('clase:sorcerer', 5)).toEqual(['conjuro']);
    expect(suyos('clase:sorcerer', 8)).toEqual(['conjuro', 'metamagia', 'truco']);
    expect(suyos('clase:cleric', 5)).toEqual([]);
    expect(suyos('clase:cleric', 8)).toEqual(['truco']);
    expect(suyos('clase:wizard', 8)).toEqual([]);
    expect(suyos('clase:artificer', 5)).toEqual(['infusion', 'truco']);
    expect(suyos('clase:fighter', 6)).toEqual(['estilo']);
  });

  it('2024: cada clase en su nivel', () => {
    expect(suyos('clase:warlock-2024', 5)).toEqual(['conjuro', 'invocacion', 'truco']);
    expect(suyos('clase:warlock-2024', 12)).toEqual(['arcano', 'conjuro', 'invocacion', 'truco']);
    expect(suyos('clase:sorcerer-2024', 5)).toEqual(['conjuro', 'metamagia', 'truco']);
    expect(suyos('clase:cleric-2024', 5, 'subclase:cleric-life-2024')).toEqual(['truco']);
    expect(suyos('clase:fighter-2024', 5)).toEqual(['estilo']);
    // Los preparados del mago, el paladín y el explorador se cambian al descansar
    for (const id of ['clase:wizard-2024', 'clase:paladin-2024', 'clase:ranger-2024']) expect([id, suyos(id, 5)]).toEqual([id, []]);
  });

  it('subclases: maniobras solo al aprender otra; runas y conjuros de un tercio a cada nivel', () => {
    // «Each time you learn new maneuvers, you can also replace one maneuver you know with a different one»
    const bm = 'subclase:fighter-battle-master-2024';
    expect([suyos('clase:fighter-2024', 6, bm), suyos('clase:fighter-2024', 7, bm)]).toEqual([['estilo'], ['estilo', 'maniobra']]);
    expect(suyos('clase:fighter', 8, 'subclase:fighter-battle-master')).toEqual(['estilo', 'maniobra']);
    expect(suyos('clase:fighter', 5, 'subclase:fighter-rune-knight-tce')).toEqual(['runa']);
    expect(suyos('clase:fighter', 5, 'subclase:fighter-eldritch-knight')).toEqual(['conjuro-tercio']);
    // «except Mage Hand»
    const at = posibles('clase:rogue-2024', 5, 'subclase:rogue-arcane-trickster-2024').find((x) => x.id === 'truco-tercio')!;
    expect(at.salen).toHaveLength(2);
    expect(at.salen.map((x) => x.h.nombre)).not.toContain('Mage Hand');
    expect(suyos('clase:bard-2024', 7, 'subclase:bard-lore-2024')).toContain('descubrimiento');
    // Recién elegida la subclase no hay nada suyo que cambiar
    expect(suyos('clase:fighter', 3)).toEqual([]);
  });

  it('en ningún nivel de ninguna clase o subclase falla, y todo lo que sale tiene por qué cambiarse', () => {
    let vistos = 0;
    for (const ed of ['2014', '2024'] as const) for (const clase of CAT[ed].clases) for (const sub of clase.subclases ?? []) {
      const { fotos } = subirHasta(CAT[ed], nadie(ed), clase, sub.id, 20);
      fotos.slice(1, 20).forEach((p, i) => {
        for (const c of cambiosDeNivel(CAT[ed], gananciaDeNivel(clase, i + 2, p), p)) {
          vistos++;
          for (const s of c.salen.filter((x) => !x.motivo)) if (c.conjuros) expect([sub.id, i + 2, c.id, s.h.nombre, c.conjuros(s.h).length > 0]).toEqual([sub.id, i + 2, c.id, s.h.nombre, true]);
        }
      });
    }
    expect(vistos).toBeGreaterThan(1000);
  }, 120000);
});

describe('cambiar y que la ficha lo refleje', () => {
  const brujo = () => {
    const clase = claseDe('clase:warlock-2024'), cat = CAT['2024'];
    let p = nivelEnFicha(nadie('2024'), cat, clase, { ...alAzar(cat, clase, 1, nadie('2024')), elecciones: { 'Eldritch Invocations': [{ nombre: 'Armor of Shadows' }] } }, ids);
    p = nivelEnFicha(p, cat, clase, { ...alAzar(cat, clase, 2, p), elecciones: { 'Eldritch Invocations': [{ nombre: 'Pact of the Blade' }, { nombre: 'Devil\'s Sight' }] } }, ids);
    return { p, cat, clase };
  };
  const cambio = (p: Personaje, nombre: string) => claveDe(p.habilidades!.find((h) => h.nombre === nombre)!);

  it('una invocación por otra: se va con el conjuro que daba, y al bajar el nivel vuelve todo', () => {
    const { p, cat, clase } = brujo();
    expect(p.habilidades!.some((h) => h.nombre === 'Mage Armor' && h.origen)).toBe(true);
    const base = alAzar(cat, clase, 3, p, 'subclase:warlock-fiend-2024');
    const q = nivelEnFicha(p, cat, clase, { ...base, cambios: { invocacion: { fuera: cambio(p, 'Armor of Shadows'), opcion: { nombre: 'Eldritch Mind' } } } }, ids);
    expect([tiene(q, 'Armor of Shadows'), tiene(q, 'Mage Armor'), tiene(q, 'Eldritch Mind')]).toEqual([0, 0, 1]);
    expect(q.niveles!.at(-1)!.quitados!.map((h) => h.nombre).sort()).toEqual(['Armor of Shadows', 'Mage Armor']);
    const atras = antesDeNivel(q, cat, nivelesGuardados(q, cat).length - 1);
    expect((atras.habilidades ?? []).map(claveDe).sort()).toEqual((p.habilidades ?? []).map(claveDe).sort());
  });

  it('no deja quitar el pacto que pide otra invocación, ni coger lo que no toca', () => {
    const { p, cat, clase } = brujo();
    const p4 = [3, 4].reduce((x, k) => nivelEnFicha(x, cat, clase, alAzar(cat, clase, k, x, k === 3 ? 'subclase:warlock-fiend-2024' : undefined), ids), p);
    const p5 = nivelEnFicha(p4, cat, clase, { ...alAzar(cat, clase, 5, p4), elecciones: { 'Eldritch Invocations': [{ nombre: 'Thirsting Blade' }, { nombre: 'Eldritch Mind' }] } }, ids);
    const g = gananciaDeNivel(clase, 6, p5);
    // «You can't replace an invocation if it's a prerequisite for another invocation that you have»
    expect(cambiosDeNivel(cat, g, p5).find((x) => x.id === 'invocacion')!.salen.find((x) => x.h.nombre === 'Pact of the Blade')!.motivo).toBe('La pide Thirsting Blade');
    const con = (nombre: string, fuera = 'Armor of Shadows') => faltaEnNivel(cat, g, { ...alAzar(cat, clase, 6, p5), cambios: { invocacion: { fuera: cambio(p5, fuera), opcion: { nombre } } } }, p5).join();
    expect(con('Otherworldly Leap')).toBe('');
    expect(con('Pact of the Tome', 'Pact of the Blade')).toMatch(/La pide Thirsting Blade/);
    expect(con('Eldritch Mind')).toMatch(/ya tiene Eldritch Mind/);
    expect(con('Devouring Blade')).toMatch(/nivel 12/);
    expect(motivoOpcion(cat, clase.elecciones![0].opciones!.find((o) => o.nombre === 'Devouring Blade')!, 12, p4)).toBe('Pide Thirsting Blade');
  });

  it('2014: de «Eldritch Versatility» solo se hace una cosa, y el conjuro va aparte', () => {
    const { clase, cat, p } = heroe('clase:warlock', 7);
    const g = gananciaDeNivel(clase, 8, p), l = cambiosDeNivel(cat, g, p), de = (id: string) => l.find((x) => x.id === id)!;
    const uno = (id: string) => { const h = de(id).salen.find((x) => !x.motivo)!.h, ya = new Set(p.habilidades!.map((x) => x.compendioId)); return { fuera: claveDe(h), conjuro: de(id).conjuros!(h).find((x) => !ya.has(x.id))!.id }; };
    const pacto = { fuera: claveDe(de('pacto').salen[0].h), opcion: { nombre: de('pacto').eleccion!.opciones!.find((o) => o.nombre !== de('pacto').salen[0].h.nombre)!.nombre } };
    const d: DecisionesNivel = alAzar(cat, clase, 8, p);
    expect(faltaEnNivel(cat, g, { ...d, cambios: { truco: uno('truco'), conjuro: uno('conjuro') } }, p)).toEqual([]);
    expect(faltaEnNivel(cat, g, { ...d, cambios: { truco: uno('truco'), pacto } }, p).join()).toMatch(/solo puedes hacer uno/);
  });

  it('el conjuro de un lanzador de un tercio conserva su origen, su característica y sus escuelas (2014)', () => {
    const { clase, cat, p } = heroe('clase:fighter', 4, 'subclase:fighter-eldritch-knight');
    const g = gananciaDeNivel(clase, 5, p), c = cambiosDeNivel(cat, g, p).find((x) => x.id === 'conjuro-tercio')!;
    const deEscuela = c.salen.find((x) => ['Abjuración', 'Evocación'].includes(x.h.conjuro!.escuela!))!.h;
    const entran = c.conjuros!(deEscuela);
    expect([...new Set(entran.map((x) => x.conjuro.escuela))].sort()).toEqual(['Abjuración', 'Evocación']);
    const nuevo = entran.find((x) => !p.habilidades!.some((h) => h.compendioId === x.id))!;
    const q = nivelEnFicha(p, cat, clase, { ...alAzar(cat, clase, 5, p), cambios: { 'conjuro-tercio': { fuera: claveDe(deEscuela), conjuro: nuevo.id } } }, ids);
    const h = q.habilidades!.find((x) => x.compendioId === nuevo.id)!;
    expect([h.origen, h.conjuro!.caracteristica, tiene(q, deEscuela.nombre)]).toEqual([deEscuela.origen, 'int', 0]);
  });

  it('el arcano místico cambia por otro del mismo nivel y sigue siendo de una vez por descanso largo', () => {
    const { clase, cat, p } = heroe('clase:warlock-2024', 11);
    const c = cambiosDeNivel(cat, gananciaDeNivel(clase, 12, p), p).find((x) => x.id === 'arcano')!, viejo = c.salen[0].h;
    expect(new Set(c.conjuros!(viejo).map((x) => x.conjuro.nivel))).toEqual(new Set([6]));
    const nuevo = c.conjuros!(viejo).find((x) => x.id !== viejo.compendioId)!;
    const q = nivelEnFicha(p, cat, clase, { ...alAzar(cat, clase, 12, p), cambios: { arcano: { fuera: claveDe(viejo), conjuro: nuevo.id } } }, ids);
    expect(q.habilidades!.find((h) => h.compendioId === nuevo.id)).toMatchObject({ usosMax: 1, recarga: 'Descanso largo', origen: viejo.origen, conjuro: { innato: true } });
  });

  it('Iniciado en la magia de 2024 deja cambiar uno de sus conjuros por otro de su nivel y su lista', () => {
    const { clase, cat, p: p0 } = heroe('clase:fighter-2024', 1);
    const mi = cat.dotes.find((x) => x.id === 'dote:magic-initiate-2024')!;
    const p = { ...p0, habilidades: [...p0.habilidades!, { id: 'mi', nombre: mi.nombre, tipo: 'dote' as const, compendioId: mi.id, mecanica: 'texto' as const },
      { id: 'fb', nombre: 'Fire Bolt', tipo: 'conjuro' as const, compendioId: conjuro(cat, 'Fire Bolt'), origen: mi.id, mecanica: 'ataque' as const, conjuro: { nivel: 0, caracteristica: 'int' as const } }] };
    const c = cambiosDeNivel(cat, gananciaDeNivel(clase, 2, p), p).find((x) => x.id === `de:${mi.id}`)!;
    const l = c.conjuros!(c.salen[0].h);
    expect(l.every((x) => x.conjuro.nivel === 0)).toBe(true);
    const q = nivelEnFicha(p, cat, clase, { ...alAzar(cat, clase, 2, p), cambios: { [c.id]: { fuera: claveDe(c.salen[0].h), conjuro: conjuro(cat, 'Light') } } }, ids);
    expect([tiene(q, 'Fire Bolt'), q.habilidades!.find((h) => h.nombre === 'Light')?.origen]).toEqual([0, mi.id]);
  });

  it('rehacer un nivel de antes respeta el cambio que se hizo después', () => {
    const { clase, cat, p } = heroe('clase:sorcerer-2024', 4);
    const g = gananciaDeNivel(clase, 5, p), c = cambiosDeNivel(cat, g, p).find((x) => x.id === 'conjuro')!, viejo = c.salen[0].h;
    const base = alAzar(cat, clase, 5, p);
    const nuevo = c.conjuros!(viejo).find((x) => !p.habilidades!.some((h) => h.compendioId === x.id) && !base.conjuros!.includes(x.id))!;
    const q = nivelEnFicha(p, cat, clase, { ...base, cambios: { conjuro: { fuera: claveDe(viejo), conjuro: nuevo.id } } }, ids);
    const i = nivelesGuardados(q, cat).findIndex((x) => x.nivel === 4);
    const e = rehacerNivel({ ...e0, personajes: [q] }, q.id, cat, i, { ...q.niveles![i].d, mejora: { doteId: 'dote:ability-score-improvement-2024', reparto: { car: 2 } } }, ids);
    expect((e.personajes[0].habilidades ?? []).map(claveDe).sort()).toEqual((q.habilidades ?? []).map(claveDe).sort());
  });
});

describe('entre qué conjuros se elige al subir', () => {
  const nombres = (id: string, nivel: number, sub: string | undefined, para?: 'nuevos' | 'cambio') => {
    const clase = claseDe(id), cat = CAT[clase.version as '2014' | '2024'];
    return new Set(elegiblesAlSubir(cat, clase, nivel, clase.subclases!.find((s) => s.id === sub), 5, para).lista.map((x) => x.nombre));
  };
  it('la lista ampliada del patrón de 2014, la del clérigo para el Alma divina y los Secretos mágicos', () => {
    expect(nombres('clase:warlock', 5, 'subclase:warlock-fiend').has('Fireball')).toBe(true);
    expect(nombres('clase:warlock', 5, 'subclase:warlock-archfey').has('Fireball')).toBe(false);
    // «you can choose the new spell from the cleric spell list or the sorcerer spell list»
    const divina = nombres('clase:sorcerer', 3, 'subclase:sorcerer-divine-soul-xge');
    expect([divina.has('Cure Wounds'), divina.has('Sacred Flame'), nombres('clase:sorcerer', 3, undefined).has('Cure Wounds')]).toEqual([true, true, false]);
    // 2014: de cualquier clase en los niveles 10, 14 y 18; en los demás, y al cambiar uno, de su lista
    expect([10, 11, 14].map((n) => nombres('clase:bard', n, undefined).has('Fireball'))).toEqual([true, false, true]);
    expect(nombres('clase:bard', 10, undefined, 'cambio').has('Fireball')).toBe(false);
    // 2024: desde el 10, también al cambiar, de clérigo, druida y mago
    expect([nombres('clase:bard-2024', 9, undefined).has('Fireball'), nombres('clase:bard-2024', 11, undefined, 'cambio').has('Fireball')]).toEqual([false, true]);
  });
});

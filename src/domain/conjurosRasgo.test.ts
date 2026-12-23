import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { candidatos } from './conjurosOtorgados';
import { CONJUROS_RASGO } from './conjurosRasgo';
import { catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import { SECRETOS_MAGICOS } from './seleccionConjuros';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c24 = catalogoDe(todo, '2024');
const c14 = catalogoDe(todo, '2014');
const clase = (id: string) => (clases as unknown as EntradaClase[]).find((c) => c.id === id)!;

describe('C-6, grupo C: conjuros a elegir de rasgos de clase y subclase', () => {
  it('cada regla apunta a un rasgo que existe en el compendio, en su nivel', () => {
    for (const r of CONJUROS_RASGO) {
      const c = (clases as unknown as EntradaClase[]).find((x) => x.id === r.sub || x.subclases?.some((s) => s.id === r.sub))!;
      const rasgos = c.id === r.sub ? c.rasgos ?? [] : c.subclases!.find((s) => s.id === r.sub)!.rasgos;
      // Los que van por nivel de clase (lanzadores de un tercio): el rasgo existe, en su primer nivel
      expect(rasgos.some((x) => x.nombre === r.rasgo && (r.porNivel ? x.nivel <= r.nivel : x.nivel === r.nivel)), `${r.sub} ${r.rasgo} ${r.nivel}`).toBe(true);
    }
  });

  it('cada hueco tiene conjuros entre los que elegir', () => {
    for (const r of CONJUROS_RASGO) for (const c of r.conjuros) if (c.elige) {
      const cat = r.sub.includes('2024') ? c24 : c14;
      expect(candidatos(cat.conjuros, c.elige).length, `${r.sub} ${r.rasgo}`).toBeGreaterThanOrEqual(c.elige.cuantos);
    }
  });

  it('el brujo de 2024 a nivel 11 pide su Arcano místico de nivel 6, y con él elegido ya no', () => {
    const g = gananciaDeNivel(clase('clase:warlock-2024'), 11);
    expect(g.conjurosRasgo.map((x) => x.nombre)).toEqual(['Arcano místico (nivel 6)']);
    expect(faltaEnNivel(c24, { ...g, conjuros: null }, {}).join()).toMatch(/Arcano místico/);
    const sexto = c24.conjuros.find((x) => x.clases.includes('Brujo') && x.conjuro.nivel === 6)!;
    const id = g.conjurosRasgo[0].id;
    expect(faltaEnNivel(c24, { ...g, conjuros: null }, { conjurosRasgo: { [id]: { elegidos: { 0: [sexto.id] } } } }).join()).not.toMatch(/Arcano/);
  });

  it('el abjurador de 2024 pide dos conjuros de abjuración de nivel 1 o 2 al elegir la subclase', () => {
    const g = gananciaDeNivel(clase('clase:wizard-2024'), 3, undefined, 'subclase:wizard-abjurer-2024');
    expect(g.conjurosRasgo.map((x) => x.nombre)).toEqual(['Erudito de abjuración']);
  });

  it('Dominio de conjuros (mago 18, las dos ediciones): uno de nivel 1 y otro de nivel 2, a voluntad', () => {
    for (const id of ['clase:wizard', 'clase:wizard-2024']) {
      const g = gananciaDeNivel(clase(id), 18);
      expect(g.conjurosRasgo.map((x) => x.nombre)).toEqual(['Dominio de conjuros (nivel 1)', 'Dominio de conjuros (nivel 2)']);
    }
    expect(CONJUROS_RASGO.filter((r) => r.rasgo === 'Spell Mastery').every((r) => r.conjuros[0].uso === 'voluntad')).toBe(true);
  });

  it('Maestría mágica (dominio arcano 2024, 17): un conjuro de mago de cada nivel del 6 al 9, siempre preparados', () => {
    const g = gananciaDeNivel(clase('clase:cleric-2024'), 17, undefined, 'subclase:cleric-arcana-2024-au');
    expect(g.conjurosRasgo.map((x) => x.nombre).filter((n) => n.startsWith('Maestría'))).toEqual([6, 7, 8, 9].map((n) => `Maestría mágica (nivel ${n})`));
    expect(faltaEnNivel(c24, { ...g, conjuros: null }, {}).join()).toMatch(/Maestría mágica/);
  });

  it('lanzadores de un tercio: el Caballero sobrenatural de 2014 elige al ganar la subclase y al subir, con sus escuelas', () => {
    const g3 = gananciaDeNivel(clase('clase:fighter'), 3, undefined, 'subclase:fighter-eldritch-knight');
    expect(g3.conjurosRasgo.map((x) => x.nombre)).toEqual(['Caballero sobrenatural: trucos y conjuros']);
    const huecos = CONJUROS_RASGO.find((r) => r.sub === 'subclase:fighter-eldritch-knight' && r.nivel === 3)!.conjuros;
    expect(huecos.map((c) => [c.elige!.cuantos, c.elige!.niveles, c.elige!.escuelas])).toEqual([[2, [0], undefined], [2, [1], ['Abjuración', 'Evocación']], [1, [1], undefined]]);
    expect(faltaEnNivel(c14, { ...g3, conjuros: null }, {}).join()).toMatch(/Caballero sobrenatural/);
    // Al subir: uno más en el 4, nada en el 5, trucos en el 10, y el nivel 2 de conjuro desde el 7
    const p = { clases: [{ clase: 'Guerrero', nivel: 3, subclase: 'Eldritch Knight', subclaseId: 'subclase:fighter-eldritch-knight' }], habilidades: [] } as never;
    const en = (n: number) => gananciaDeNivel(clase('clase:fighter'), n, p).conjurosRasgo;
    expect(en(4)).toHaveLength(1);
    expect(en(5)).toHaveLength(0);
    expect(CONJUROS_RASGO.find((r) => r.sub === 'subclase:fighter-eldritch-knight' && r.nivel === 10)!.conjuros.map((c) => c.elige!.niveles)).toEqual([[0], [1, 2]]);
  });

  it('el Embaucador arcano tiene Mano de mago fija; en 2024 elige sin escuelas', () => {
    const at = (sub: string) => CONJUROS_RASGO.find((r) => r.sub === sub && r.nivel === 3)!.conjuros;
    expect(at('subclase:rogue-arcane-trickster')[0]).toMatchObject({ nombre: 'Mage Hand' });
    expect(at('subclase:rogue-arcane-trickster').some((c) => c.elige?.escuelas?.includes('Ilusión'))).toBe(true);
    expect(at('subclase:rogue-arcane-trickster-2024').every((c) => !c.elige?.escuelas)).toBe(true);
    expect(gananciaDeNivel(clase('clase:rogue-2024'), 3, undefined, 'subclase:rogue-arcane-trickster-2024').conjurosRasgo.map((x) => x.nombre)).toEqual(['Embaucador arcano: trucos y conjuros']);
  });

  it('explorador de 2014: enemigo y terreno predilectos en el 1, el 6, el 10 y el 14; el Guardián dracónico, Thaumaturgy', () => {
    const elige = (n: number) => gananciaDeNivel(clase('clase:ranger'), n).elecciones.filter((x) => /predilecto/.test(x.eleccion.nombre)).map((x) => x.eleccion.nombre);
    expect(elige(1)).toEqual(['Enemigo predilecto', 'Terreno predilecto']);
    expect(elige(6)).toEqual(['Segundo enemigo predilecto', 'Segundo terreno predilecto']);
    expect(elige(10)).toEqual(['Tercer terreno predilecto']);
    expect(elige(14)).toEqual(['Tercer enemigo predilecto']);
    expect(elige(2)).toEqual([]);
    const enemigo = gananciaDeNivel(clase('clase:ranger'), 1).elecciones.find((x) => x.eleccion.nombre === 'Enemigo predilecto')!.eleccion;
    // Los 14 del manual y Favored Foe, la variante de Tasha
    expect(enemigo.opciones).toHaveLength(15);
    const g = gananciaDeNivel(clase('clase:ranger'), 3, undefined, 'subclase:ranger-drakewarden-ftd');
    expect(g.conjurosRasgo.map((x) => x.nombre)).toContain('Don dracónico: truco');
  });

  it('los Secretos mágicos del bardo de 2014 son desde el nivel 10', () => {
    expect(SECRETOS_MAGICOS).toMatchObject({ claseId: 'clase:bard', desde: 10 });
  });
});

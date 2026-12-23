// Las opciones de Tasha que se eligen en el creador y al subir (2014): Primal Knowledge del bárbaro, las variantes del
// explorador que sustituyen a un rasgo del manual y los objetos de Replicate Magic Item del artífice.

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import magicos from '../data/compendio/magicos.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { pasosDeNivel } from './avanceNivel';
import { cambiosDeNivel, claveDe } from './cambiosNivel';
import type { EntradaCompendio } from './compendio';
import { hoja } from './hoja';
import { idiomasDe } from './idiomas';
import { migrar } from './objetos';
import { catalogoDe, faltaEnNivel, gananciaDeNivel, nivelEnFicha, rasgosDelNivel } from './progresion';
import { ajustarUsosPorNivel } from './rasgosAuto';
import { alAzar, idsPrueba } from './subirPrueba';
import type { Personaje } from './tipos';

const todo = [...clases, ...dotes, ...hechizos, ...magicos, ...opciones] as unknown as EntradaCompendio[];
const c14 = catalogoDe(todo, '2014'), c24 = catalogoDe(todo, '2024');
const clase = (id: string) => [...c14.clases, ...c24.clases].find((c) => c.id === id)!;
const nadie = (ed: '2014' | '2024'): Personaje => ({ ...estadoInicial().personajes[0], edicion: ed, raza: '', trasfondo: undefined, idiomas: [], clases: [], habilidades: [], competencias: { habilidades: ['sigilo'] }, fue: 14, des: 14, con: 14, int: 14, sab: 14, car: 10, velocidad: 30, agotamiento: 0, condiciones: [], efectos: [], pvMax: 0, pvActual: 0 });

/** Sube hasta ese nivel con lo primero que valga, salvo lo que se diga por el título de la elección. */
function sube(id: string, hasta: number, elige: Record<string, string[]>, sub?: string, desde?: Personaje): Personaje {
  const c = clase(id), cat = c.version === '2014' ? c14 : c24;
  let p = desde ?? nadie(c.version as '2014');
  for (let n = (p.clases.find((x) => x.clase === c.nombre)?.nivel ?? 0) + 1; n <= hasta; n++) {
    const g = gananciaDeNivel(c, n, p);
    const d = alAzar(cat, c, n, p, g.eligeSubclase ? sub : undefined);
    for (const x of gananciaDeNivel(c, n, p, d.subclaseId).elecciones) {
      if (elige[x.eleccion.nombre]) d.elecciones = { ...d.elecciones, [x.eleccion.nombre]: elige[x.eleccion.nombre].map((nombre) => ({ nombre })) };
    }
    p = nivelEnFicha(p, cat, c, d, idsPrueba);
  }
  return p;
}
const nombres = (p: Personaje) => (p.habilidades ?? []).map((h) => h.nombre);
const enMesa = (p: Personaje) => { const e = migrar(estadoInicial()); return ajustarUsosPorNivel({ ...e, objetos: [], personajes: [p, ...e.personajes.slice(1)] }, p.id); };
const hojaDe = (p: Personaje) => { const e = enMesa(p); return hoja(e, e.personajes[0]); };
const DEFT = { 'Terreno predilecto': ['Deft Explorer (Sigilo)'] };

describe('Primal Knowledge del bárbaro [2014, Tasha]: «at 3rd level and again at 10th level, you gain proficiency in one skill»', () => {
  const c = clase('clase:barbarian'), sub = 'subclase:barbarian-berserker';
  it('se ofrece en los niveles 3 y 10, y se puede dejar sin elegir', () => {
    for (const [n, titulo] of [[3, 'Conocimiento primigenio'], [10, 'Segundo conocimiento primigenio']] as const) {
      const p = sube(c.id, n - 1, {}, sub);
      const g = gananciaDeNivel(c, n, p);
      const x = g.elecciones.find((y) => y.eleccion.nombre === titulo)!;
      expect(x.eleccion).toMatchObject({ opcional: true });
      expect(x.eleccion.opciones).toHaveLength(6);
      expect(faltaEnNivel(c14, { ...g, eligeSubclase: false }, {}, p)).toEqual([]);
      expect(pasosDeNivel(c14, g, {}, p).find((y) => y.titulo === titulo)).toMatchObject({ opcional: true, falta: [] });
    }
  });
  it('la elegida da su competencia; una de más, no vale', () => {
    const p = sube(c.id, 10, { 'Conocimiento primigenio': ['Percepción'], 'Segundo conocimiento primigenio': ['Naturaleza'] }, sub);
    const h = hojaDe(p);
    expect(h.habilidades.percepcion.competente && h.habilidades.naturaleza.competente).toBe(true);
    expect(h.habilidades.intimidacion.competente).toBe(false);
    const antes = sube(c.id, 2, {});
    expect(faltaEnNivel(c14, gananciaDeNivel(c, 3, antes, sub), { subclaseId: sub, elecciones: { 'Conocimiento primigenio': [{ nombre: 'Percepción' }, { nombre: 'Atletismo' }] } }, antes).join()).toMatch(/elige 1/);
  });
  it('en 2024 es del manual: sigue siendo obligatorio', () => {
    const c2 = clase('clase:barbarian-2024'), p = sube(c2.id, 2, {});
    expect(faltaEnNivel(c24, gananciaDeNivel(c2, 3, p), {}, p)).toContain('Conocimiento primigenio: elige 1');
  });
});

describe('variantes del explorador [2014, Tasha]: cada una «replaces» un rasgo del manual', () => {
  const id = 'clase:ranger', sub = 'subclase:ranger-hunter';
  it('Deft Explorer: Experto en la elegida y dos idiomas, sin terrenos después', () => {
    const p = sube(id, 5, DEFT, sub);
    expect(nombres(p)).toContain('Deft Explorer');
    expect(nombres(p)).not.toContain('Natural Explorer');
    expect(hojaDe(p).habilidades.sigilo.total).toBe(2 + 2 * 3);
    // Uno del enemigo predilecto y dos de Deft Explorer, además del de la raza sin fila
    const raza = idiomasDe({ ...p, clases: [], habilidades: [] }, '2014').aElegir;
    expect(idiomasDe(p, '2014').aElegir - raza).toBe(3);
    expect(gananciaDeNivel(clase(id), 6, p).elecciones.map((x) => x.eleccion.nombre)).toEqual(['Segundo enemigo predilecto']);
  });
  it('Roving (6): 5 pies más y trepa y nada a su velocidad; Tireless (10) sale como acción con sus usos', () => {
    const p = sube(id, 10, DEFT, sub);
    expect(nombres(p)).toEqual(expect.arrayContaining(['Roving', 'Tireless']));
    const v = hojaDe(p).velocidad;
    expect([v.caminar.total, v.trepar.total, v.nadar.total]).toEqual([35, 35, 35]);
    const t = enMesa(p).personajes[0].habilidades!.find((h) => h.nombre === 'Tireless')!;
    expect(t.usosMax).toBe(4);
  });
  it('con el terreno del manual no llegan ni Deft Explorer ni sus mejoras', () => {
    const p = sube(id, 10, { 'Terreno predilecto': ['Forest'] }, sub);
    expect(nombres(p)).toContain('Natural Explorer');
    for (const n of ['Deft Explorer', 'Roving', 'Tireless', 'Favored Foe', 'Primal Awareness', "Nature's Veil"]) expect(nombres(p)).not.toContain(n);
    expect(hojaDe(p).velocidad.caminar.total).toBe(30);
  });
  it('Favored Foe en lugar del enemigo predilecto: ni enemigos ni idiomas después', () => {
    const p = sube(id, 5, { ...DEFT, 'Enemigo predilecto': ['Favored Foe'] }, sub);
    expect(nombres(p)).toContain('Favored Foe');
    expect(nombres(p).some((n) => /Favored Enemy|Enemigo predilecto/.test(n))).toBe(false);
    expect(idiomasDe(p, '2014').origenes.map((o) => o.de)).not.toContain('Enemigo predilecto');
    const g = gananciaDeNivel(clase(id), 6, p);
    expect(g.elecciones).toEqual([]);
    expect(g.rasgos.map((r) => r.nombre)).toEqual(['Roving']);
  });
  it("Primal Awareness da sus conjuros con un uso gratis cada uno; Nature's Veil quita Hide in Plain Sight", () => {
    const p = sube(id, 10, { 'Percepción primigenia': ['Primal Awareness'], 'Ocultarse a la vista': ["Nature's Veil"] }, sub);
    expect(nombres(p)).not.toContain('Primeval Awareness');
    expect(nombres(p)).not.toContain('Hide in Plain Sight');
    for (const n of ['Speak with Animals', 'Beast Sense', 'Speak with Plants']) expect(p.habilidades!.find((h) => h.nombre === n), n).toMatchObject({ usosMax: 1, usosGratis: true, recarga: 'Descanso largo' });
    expect(nombres(p)).not.toContain('Locate Creature');
  });
  it('una ficha de antes, con los dos rasgos, sube sin perder ni ganar nada raro', () => {
    const antes = sube(id, 5, { 'Terreno predilecto': ['Forest'] }, sub);
    const rasgo = (n: string) => ({ id: `v-${n}`, nombre: n, tipo: 'clase' as const, mecanica: 'texto' as const, compendioId: `${id}:${n.toLowerCase().replace(/ /g, '-')}` });
    const vieja = { ...antes, habilidades: [...antes.habilidades!, rasgo('Deft Explorer'), rasgo('Favored Foe'), rasgo('Primal Awareness')] };
    expect(gananciaDeNivel(clase(id), 6, vieja).elecciones.map((x) => x.eleccion.nombre)).toEqual(['Segundo enemigo predilecto', 'Segundo terreno predilecto']);
    const p = sube(id, 6, {}, sub, vieja);
    expect(nombres(p)).toEqual(expect.arrayContaining(['Deft Explorer', 'Favored Foe', 'Natural Explorer']));
    expect(nombres(p)).not.toContain('Speak with Animals');
  });
  it('Roving de 2024: 10 pies más, y también trepa y nada', () => {
    const v = hojaDe(sube('clase:ranger-2024', 6, {}, 'subclase:ranger-hunter-2024')).velocidad;
    expect([v.caminar.total, v.trepar.total, v.nadar.total]).toEqual([40, 40, 40]);
  });
});

describe('Replicate Magic Item [2014]: «You can learn this infusion multiple times; each time you do so, choose a magic item»', () => {
  const c = clase('clase:artificer');
  const lista = c.elecciones!.find((e) => e.tipo.includes('AI'))!.opciones!;
  const replicas = lista.filter((o) => o.grupo === 'Replicate Magic Item');
  it('todos los objetos de sus tablas, con su nivel, y los comunes que no son poción ni pergamino', () => {
    const texto = (opciones as unknown as { id: string; descripcion: string }[]).find((o) => o.id === 'opcion:replicate-magic-item-tce')!.descripcion;
    const filas = texto.split('\n').filter((l) => / \| (Yes|No)$/.test(l)).map((l) => l.replace(/ \(detailed.*?\)/, '').replace(/ \|.*/, '').toLowerCase());
    expect(filas).toHaveLength(51);
    expect(filas.filter((f) => !replicas.some((o) => o.nombre.toLowerCase() === f))).toEqual([]);
    const nivel = (n: string) => replicas.find((o) => o.nombre === n)?.nivel;
    expect([nivel('Alchemy Jug'), nivel('Boots of Elvenkind'), nivel('Winged Boots'), nivel('Ring of Protection'), nivel('Moon-Touched Sword')]).toEqual([2, 6, 10, 14, 2]);
    expect(replicas.some((o) => /^(Potion|Spell Scroll)/.test(o.nombre))).toBe(false);
    expect(lista.some((o) => o.nombre === 'Replicate Magic Item')).toBe(false);
  });
  it('se aprende varias veces con objetos distintos, cada uno a su nivel; a la ficha va la infusión, no el objeto', () => {
    const p = sube(c.id, 2, { Infusions: ['Alchemy Jug', 'Goggles of Night', 'Bag of Holding', 'Enhanced Defense'] });
    const h = p.habilidades!.find((x) => x.nombre === 'Alchemy Jug')!;
    expect(h.descripcion).toMatch(/^Infusión \(Replicate Magic Item\)/);
    expect(h.usosMax).toBeUndefined();
    const antes = sube(c.id, 1, {});
    expect(faltaEnNivel(c14, gananciaDeNivel(c, 2, antes), { ...alAzar(c14, c, 2, antes), elecciones: { Infusions: ['Winged Boots', 'Goggles of Night', 'Bag of Holding', 'Enhanced Defense'].map((nombre) => ({ nombre })) } }, antes)).toEqual(['Winged Boots: se puede desde el nivel 10']);
  });
  it('quien la tenía sin objeto la conserva y puede cambiarla al subir', () => {
    const p = sube(c.id, 3, {}, 'subclase:artificer-alchemist-tce');
    const vieja = { ...p, habilidades: [...p.habilidades!, { id: 'vieja', nombre: 'Replicate Magic Item', tipo: 'clase' as const, mecanica: 'texto' as const, compendioId: 'opcion:replicate-magic-item-tce' }] };
    const g = gananciaDeNivel(c, 4, vieja);
    const cambio = cambiosDeNivel(c14, g, vieja).find((x) => x.id === 'infusion')!;
    const sale = cambio.salen.find((x) => x.h.id === 'vieja')!;
    const r = nivelEnFicha(vieja, c14, c, { ...alAzar(c14, c, 4, vieja), cambios: { infusion: { fuera: claveDe(sale.h), opcion: { nombre: 'Sending Stones' } } } }, idsPrueba);
    expect(nombres(r)).toContain('Sending Stones');
    expect(nombres(r)).not.toContain('Replicate Magic Item');
  });
});

describe('lo que se enseña antes de confirmar', () => {
  it('con la variante elegida no se anuncia el rasgo al que sustituye, y su carta dice que es de Tasha', () => {
    const c = clase('clase:ranger'), g = gananciaDeNivel(c, 1);
    const sin = rasgosDelNivel(g, { elecciones: { 'Terreno predilecto': [{ nombre: 'Deft Explorer (Sigilo)' }], 'Enemigo predilecto': [{ nombre: 'Beasts' }] } }).map((r) => r.nombre);
    expect(sin).toEqual(['Favored Enemy', 'Deft Explorer']);
    const libro = (n: string) => g.elecciones.flatMap((x) => x.eleccion.opciones!).find((o) => o.nombre === n)!.fuente;
    expect([libro('Beasts'), libro('Favored Foe'), libro('Deft Explorer (Sigilo)')]).toEqual(['PHB', 'TCE', 'TCE']);
  });
});

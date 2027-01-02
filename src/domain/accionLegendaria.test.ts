import { describe, expect, it } from 'vitest';
import manual from '../data/criaturas/manual.json';
import hechizos from '../data/compendio/hechizos.json';
import { resolverConjuros, type EntradaCriatura } from './compendioCriaturas';
import { queHaceLegendaria } from './accionLegendaria';
import { conSombra, prepararConjuroCriatura, aplicarConjuroCriatura } from './lanzadorCriatura';
import { aplicarAtaqueCriatura, motivoNoPuede, prepararAtaqueCriatura } from './ataqueCriatura';
import { recuperarLegendarias, usarLegendaria } from './monstruo';
import { crearEntrada } from './registro';
import { estadoInicial } from '../data/semilla';
import type { EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import type { Criatura, Estado } from './tipos';

const porId = new Map((hechizos as unknown as EntradaConjuro[]).map((x) => [x.id, x]));
const ficha = (nombre: string, edicion: '2014' | '2024') => {
  const x = (manual as unknown as EntradaCriatura[]).find((y) => y.ficha.nombre === nombre && y.edicion === edicion)!;
  return { ...resolverConjuros(x, porId).ficha, id: 'c1', edicion: edicion as Edicion, creada: 1, actualizada: 1 } as Criatura;
};
const mesa = (c: Criatura): Estado => ({
  ...estadoInicial(), bestiario: [c],
  instancias: [{ id: 'i1', criaturaId: 'c1', nombre: c.nombre, numero: 1, pvActual: 200, pvMax: 200, condiciones: [], creada: 1 }],
});
const leg = (c: Criatura, nombre: string) => c.habilidades.find((h) => h.nombre === nombre)!;
const hace = (nombre: string, edicion: '2014' | '2024', h: string) => {
  const c = ficha(nombre, edicion);
  return queHaceLegendaria(c, leg(c, h)).map((x) => (x.que === 'conjuro' && x.conjuro.conjuro?.aNivel ? `${x.nombre} ${x.conjuro.conjuro.aNivel}` : x.nombre));
};
const primera = (e: Estado) => e.instancias![0];

describe('lo que hace una acción legendaria que remite a otra cosa de su ficha', () => {
  it('lee el conjuro, la otra acción o la prueba, en las dos ediciones', () => {
    expect(hace('Adult Red Dragon', '2024', 'Commanding Presence')).toEqual(['Command 2']);
    expect(hace('Ancient Green Dragon', '2024', 'Mind Invasion')).toEqual(['Mind Spike 5']);
    expect(hace('Adult Blue Dragon', '2024', 'Cloaked Flight')).toEqual(['Invisibility']);
    expect(hace('Arch-hag', '2024', 'Malicious Magic')).toEqual(['Dimension Door', 'Hypnotic Pattern']);
    expect(hace('Mummy Lord', '2024', 'Glare')).toEqual(['Dreadful Glare']);
    expect(hace('Mummy Lord', '2024', 'Necrotic Strike')).toEqual(['Rotting Fist', 'Channel Negative Energy']);
    expect(hace('Tarrasque', '2024', 'Onslaught')).toEqual(['Claw', 'Tail']);
    expect(hace('Mummy Lord', '2014', 'Attack')).toEqual(['Rotting Fist', 'Dreadful Glare']);
    expect(hace('Adult Red Dragon', '2014', 'Detect')).toEqual(['Percepción']);
    // La que ya trae su ataque se resuelve sola
    expect(hace('Adult Red Dragon', '2024', 'Pounce')).toEqual([]);
  });

  it('todas las que lanzan un conjuro con Spellcasting lo encuentran en su ficha', () => {
    const faltan: string[] = [];
    let n = 0;
    for (const x of manual as unknown as EntradaCriatura[]) {
      const c = resolverConjuros(x, porId).ficha as Criatura;
      for (const h of c.habilidades.filter((y) => y.tipo === 'legendaria' && /uses Spellcasting to cast|\bcasts [A-Z]/.test(y.descripcion ?? ''))) {
        n++;
        if (!queHaceLegendaria(c, h).some((y) => y.que === 'conjuro')) faltan.push(`${c.nombre}: ${h.nombre}`);
      }
    }
    expect(faltan).toEqual([]);
    expect(n).toBeGreaterThanOrEqual(31);
  });

  it('«The dragon casts Fear… can\'t take this action again»: es legendaria, y su conjuro solo se lanza con ella', () => {
    const c = ficha('Adult White Dragon', '2024');
    expect(leg(c, 'Frightful Presence').tipo).toBe('legendaria');
    expect(c.lanzador!.conjuros.map((h) => [h.nombre, h.conjuro?.soloAccion])).toEqual([['Fear', true]]);
    expect(hace('Mummy Lord', '2024', 'Dread Command')).toEqual(['Command 2']);
  });

  it('lanzar con ella gasta una legendaria, no la acción, y no la puede repetir hasta su turno', () => {
    const c = ficha('Adult Red Dragon', '2024'), e = mesa(c), h = leg(c, 'Commanding Presence');
    const x = queHaceLegendaria(c, h)[0];
    if (x.que !== 'conjuro') throw new Error('debería ser un conjuro');
    const pj = e.personajes[0].id;
    const r = prepararConjuroCriatura(e, { lanzadorId: 'i1', hechizo: x.conjuro, nivel: 2, objetivos: [], criaturas: [pj], modo: 'Quieto' }, () => 1, h.id);
    if (!r.ok) throw new Error(r.motivo);
    const tras = aplicarConjuroCriatura(e, r.plan);
    expect(primera(tras).legendarias).toEqual({ usadas: 1, hechas: [h.id] });
    expect(motivoNoPuede(tras, primera(tras), h)).toMatch(/no puede repetirla/);
    // Otra distinta, sí
    expect(motivoNoPuede(tras, primera(tras), leg(c, 'Fiery Rays'))).toBeNull();
    expect(primera(recuperarLegendarias(tras, 'i1')).legendarias).toEqual({ usadas: 0 });
    // Devolverla a mano la deja libre otra vez
    expect(motivoNoPuede(usarLegendaria(tras, 'i1', -1), primera(usarLegendaria(tras, 'i1', -1)), h)).toBeNull();
    expect(conSombra(tras, 'i1')).not.toBeNull();
  });

  it('hacerla con otra acción tira lo de esa y cobra la legendaria', () => {
    const c = ficha('Mummy Lord', '2024'), e = mesa(c), h = leg(c, 'Glare');
    const con = c.habilidades.find((x) => x.nombre === 'Dreadful Glare')!.id;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId: h.id, con, objetivos: [e.personajes[0].id] }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.nombre).toBe('Glare: Dreadful Glare');
    expect(r.plan.tarjeta.coste).toBe('1 acción legendaria');
    const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as Parameters<typeof crearEntrada>[0]);
    const tras = aplicarAtaqueCriatura(e, r.plan, entrada);
    expect(primera(tras).legendarias).toEqual({ usadas: 1, hechas: [h.id] });
  });
});

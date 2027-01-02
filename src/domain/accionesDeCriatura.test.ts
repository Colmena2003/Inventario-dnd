// Lo que hace una criatura con una acción que no es un ataque: teletransportarse (se elige la casilla) y las acciones comunes
// que dice su texto (Cunning Action, Nimble Escape, Deathless Agility…), con las fichas de los dos manuales.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { adicionalDe, comunesDeCriatura } from './accionesComunes';
import { actorDe } from './actor';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { heroe } from './heroePrueba';
import { crearEntrada } from './registro';
import { queHaceLegendaria } from './accionLegendaria';
import { movimientoDeCriatura, saltoDeCriatura } from './teletransporte';
import type { Criatura, Estado } from './tipos';

const todas = ([manual, bestias, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
const accion = (criatura: string, ed: string, nombre: string) => todas.find((x) => x.ficha.nombre === criatura && x.edicion === ed)!.ficha.habilidades.find((h) => h.nombre === nombre)!;

describe('teletransportarse', () => {
  it.each([
    ['Arcanaloth', '2014', 'Teleport', 60], ['Androsphinx', '2014', 'Teleport', 120], ['Lich', '2024', 'Deathly Teleport', 60], ['Dire Worg', '2024', 'Warp Step', 30],
    ['Meenlock', '2014', 'Shadow Teleport', 30], ['Fate Hag', '2014', 'Destined Jaunt', 30], ['Nycaloth', '2024', 'Shadowy Teleport', 30],
  ] as const)('%s (%s), %s: %i pies', (c, ed, h, pies) => expect(saltoDeCriatura(accion(c, ed, h))).toBe(pies));
  it('no las que llevan a otro plano, las que mueven al objetivo ni las que lo impiden', () => {
    for (const [c, ed, h] of [['Phase Spider', '2024', 'Ethereal Jaunt'], ['Nightmare', '2024', 'Ethereal Stride'], ['Tarrasque', '2024', 'Swallow'], ['Ultroloth', '2024', 'Mercurial Whip'], ['Nalfeshnee', '2024', 'Pursuit'], ['Intellect Devourer', '2014', 'Body Thief']])
      expect([c, saltoDeCriatura(accion(c, ed, h))]).toEqual([c, null]);
  });
  it('todas las del bestiario que lo dicen con su distancia', () => {
    const si = todas.flatMap((x) => x.ficha.habilidades.filter((h) => saltoDeCriatura(h)).map((h) => h.nombre));
    expect(si.length).toBeGreaterThan(35);
    expect([...new Set(si)].filter((n) => !/teleport|step|jaunt|prowl|whirlwind|leap|stride|brand|escape|burst/i.test(n!))).toEqual([]);
  });
});

describe('sus acciones comunes', () => {
  it.each([
    ['Assassin', '2024', 'Cunning Action', ['correr', 'retirarse', 'esconderse']], ['Spy', '2014', 'Cunning Action', ['correr', 'retirarse', 'esconderse']],
    ['Panther', '2024', 'Nimble Escape', ['retirarse', 'esconderse']], ['Goblin', '2014', 'Nimble Escape', ['retirarse', 'esconderse']],
    ['Vampire Familiar', '2024', 'Deathless Agility', ['correr', 'retirarse']], ['Shadow', '2024', 'Shadow Stealth', ['esconderse']], ['Chimeric Hare', '2014', 'Escape', ['correr', 'retirarse', 'esconderse']],
    // Hace las dos; y Prowl, tras moverse
    ['Clay Golem', '2024', 'Hasten', []], ['Weretiger', '2024', 'Prowl (Tiger or Hybrid Form Only)', []],
  ] as const)('%s (%s), %s', (c, ed, h, ids) => expect(comunesDeCriatura(accion(c, ed, h))).toEqual(ids));
  it('se hacen como acción adicional', () => {
    const e = heroe('clase:fighter', 1), ficha = todas.find((x) => x.ficha.nombre === 'Vampire Familiar' && x.edicion === '2024')!.ficha;
    const m = { ...e, bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'F', pvActual: 9, pvMax: 9, condiciones: [] }] } as unknown as Estado;
    expect((['correr', 'retirarse', 'esconderse'] as const).map((x) => adicionalDe(m, 'i1', x))).toEqual([true, true, false]);
  });
});

describe('su propia CA', () => {
  const usar = (criatura: string, ed: string, nombre: string, a?: string) => {
    const ficha = todas.find((x) => x.ficha.nombre === criatura && x.edicion === ed)!.ficha, h = ficha.habilidades.find((x) => x.nombre === nombre)!;
    const e = { ...heroe('clase:fighter', 1), bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'F', pvActual: 9, pvMax: 9, condiciones: [] }] } as unknown as Estado;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId: h.id, objetivos: a ? [a] : [] }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    const tras = aplicarAtaqueCriatura(e, r.plan, crearEntrada({ id: 'x1', fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never));
    return { pv: tras.instancias![0].pvActual, temporales: tras.instancias![0].pvTemporales ?? 0, sube: actorDe(tras, 'i1')!.ca! - actorDe(e, 'i1')!.ca!, condiciones: actorDe(tras, 'i1')!.condiciones, efecto: tras.instancias![0].efectos![0] };
  };
  it('Shell Defense: +4; el caracol mayal, además, apresado', () => {
    expect(usar('Giant Snail', '2014', 'Shell Defense')).toMatchObject({ sube: 4, condiciones: [], efecto: { duracion: { tipo: 'indefinida' } } });
    expect(usar('Flail Snail', '2014', 'Shell Defense')).toMatchObject({ sube: 4, condiciones: ['Apresado'] });
  });
  it('Haste del gólem de arcilla (2014): +2 y ventaja en Destreza hasta el final de su próximo turno', () => {
    const x = usar('Clay Golem', '2014', 'Haste');
    expect(x).toMatchObject({ sube: 2, efecto: { duracion: { tipo: 'turno', momento: 'fin' } } });
    expect(x.efecto.modificadores).toContainEqual(expect.objectContaining({ objetivo: 'ventaja', aplicaA: ['salv:des'] }));
  });
  it('Shimmering Shield del unicornio, en las dos ediciones', () => {
    expect(usar('Unicorn', '2014', 'Shimmering Shield').sube).toBe(2);
    const x = usar('Unicorn', '2024', 'Shimmering Shield', 'i1');
    expect([x.sube, x.pv, x.temporales]).toEqual([2, 9, 9]);
  });
});

describe('moverse con una acción', () => {
  const mueve = (c: string, ed: string, h: string, velocidad: Parameters<typeof movimientoDeCriatura>[1] = { caminar: 40, volar: 80, nadar: 60 }) => movimientoDeCriatura(accion(c, ed, h), velocidad);
  it.each([
    ['Vampire', '2014', 'Move', { pies: 40, cuando: 'antes', aviso: '' }], ['Tarrasque', '2014', 'Move', { pies: 20, cuando: 'antes', aviso: 'provoca ataques de oportunidad' }],
    ['Adult Red Dragon', '2014', 'Wing Attack', { pies: 40, cuando: 'despues', aviso: 'provoca ataques de oportunidad' }], ['Adult Red Dragon', '2024', 'Pounce', { pies: 20, cuando: 'antes', aviso: 'provoca ataques de oportunidad' }],
    ['Troll', '2024', 'Charge', { pies: 20, cuando: 'antes', aviso: 'provoca ataques de oportunidad · en línea recta' }], ['Lamia', '2024', 'Leap', { pies: 30, cuando: 'antes', aviso: 'gasta 10 pies de su movimiento' }],
    ['Octopus', '2024', 'Ink Cloud', { pies: 60, cuando: 'antes', aviso: '' }],
    // Mueven a otro
    ['Solar', '2014', 'Flying Sword', null], ['Korred', '2014', 'Command Hair', null], ['Beholder', '2024', 'Eye Rays: 6: Telekinetic Ray', null],
  ] as const)('%s (%s), %s', (c, ed, h, x) => expect(mueve(c, ed, h)).toEqual(x));
  it('sin esa velocidad, la que tenga', () => expect(mueve('Demilich', '2014', 'Flight', { caminar: 0, volar: 30 })?.pies).toBe(15));
  it('Rampage: el ataque que dice, con su acción adicional', () => {
    const ficha = todas.find((x) => x.ficha.nombre === 'Gnoll Warrior' && x.edicion === '2024')!.ficha, h = ficha.habilidades.find((x) => x.nombre === 'Rampage')!;
    const hace = queHaceLegendaria(ficha, h);
    expect(hace).toMatchObject([{ que: 'accion', nombre: 'Rend' }]);
    const e0 = heroe('clase:fighter', 1), id = e0.personajes[0].id;
    const e = { ...e0, bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'F', pvActual: 9, pvMax: 9, condiciones: [] }], encuentro: { activo: true, ronda: 1, turno: 'i1', turnoDesde: 1, orden: [{ id: 'i1', iniciativa: 9 }, { id, iniciativa: 3 }] } } as unknown as Estado;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId: h.id, con: (hace[0] as { con: { id: string } }).con.id, objetivos: [id] }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    const tras = aplicarAtaqueCriatura(e, r.plan, crearEntrada({ id: 'x1', fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never));
    expect(tras.instancias![0].economia).toMatchObject({ adicional: true });
    expect(tras.instancias![0].economia?.accion).toBeFalsy();
  });
});

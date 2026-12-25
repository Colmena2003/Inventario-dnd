// Los rasgos de las criaturas que actúan solos, con el texto de los JSON de los dos libros: que el lector los reconoce todos y
// que hacen su efecto en el mapa, en el daño y en las salvaciones.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { actorDe, curarActor, danarActor, fijarPvTemporalesActor, instancia, rasgosDe } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { pendientesPorTurno } from './porTurno';
import { ventajaContraCondicion } from './resistenciaMagica';
import { alCambiarTurno } from './turnos';
import { aguantesPorTirar } from './aguante';
import { aplicar } from './aplicar';
import { contraObjetivo } from './apuntar';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { aplicarDanoConjuro, evasionDe, type PlanDano } from './lanzamiento';
import { avisosOportunidad, rutaPor } from './movimiento';
import { armasMagicas, noSeCura, pieFirme, sentidoAgudo, trasHerida, absorbido, auraVentaja, cdAguante, enManada, evitaMitad, modoPorRasgos, saleSinProvocar, sigueEnPie } from './rasgosCriatura';
import { crearEntrada } from './registro';
import { prepararSalvacion } from './salvaciones';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

type Ed = '2014' | '2024';
interface Libro { edicion: Ed; ficha: Omit<Criatura, 'id'> & { habilidades: HabilidadCriatura[] } }
const todas = [manual, bestias, companeros, conjuradas].flat() as unknown as Libro[];
const libro = (nombre: string, ed: Ed) => {
  const x = todas.find((y) => y.ficha.nombre === nombre && y.edicion === ed);
  if (!x) throw new Error(`No está ${nombre} ${ed}`);
  return x.ficha;
};
const EDS: Ed[] = ['2014', '2024'];

/** El héroe en (0, 0) y las criaturas donde se diga; la primera, con el id «a», la segunda «b»… */
function mesa(ed: Ed, cs: { de: string; x: number; y?: number; pv?: number; amiga?: boolean }[]): Estado {
  const ids = cs.map((_, k) => 'abcdef'[k]);
  const h = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), p = h.personajes[0];
  return {
    ...h, registro: [], party: { ...h.party, reglas: { ...h.party?.reglas, edicion: ed } }, mesa: { activa: 's' },
    personajes: [{ ...p, id: 'pj', pvActual: hoja(h, p).pvMax.total, agotamiento: 0, condiciones: [], efectos: [] }],
    bestiario: cs.map((c, k) => ({ ...libro(c.de, ed), id: `c${k}`, actitud: 'hostil', botin: [], creada: 1, actualizada: 1 })),
    instancias: cs.map((c, k) => ({ id: ids[k], nombre: `${c.de} ${k}`, criaturaId: `c${k}`, pvActual: c.pv ?? 100, pvMax: 100, condiciones: [], creada: 1 })),
    escenas: [{ id: 's', nombre: 's', ancho: 50, alto: 50 }],
    fichas: [{ id: 'f-pj', escenaId: 's', actorId: 'pj', x: 0, y: 0 }, ...cs.map((c, k) => ({ id: `f-${ids[k]}`, escenaId: 's', actorId: ids[k], x: c.x, y: c.y ?? 0 }))],
  } as unknown as Estado;
}
const ataca = (e: Estado, quien: string, a: string, o: { cac?: boolean; pies?: number } = {}) => contraObjetivo(e, a, { cac: o.cac ?? true, atacante: quien, escenaId: 's', ...(o.pies ? { pies: o.pies } : {}) });

describe('el lector reconoce la frase en todos los que la llevan', () => {
  const con = (nombre: RegExp) => todas.flatMap((x) => x.ficha.habilidades.filter((h) => h.tipo === 'rasgo' && nombre.test(h.nombre ?? '')).map((h) => ({ quien: `${x.ficha.nombre} ${x.edicion}`, h })));
  const YO = { pvActual: 1, pvMax: 100 };
  const casos: [RegExp, number, (h: HabilidadCriatura) => unknown][] = [
    [/^pack tactics$/i, 50, (h) => enManada([h])],
    [/^(blood frenzy|bloodied fury|bloodied frenzy|wounded fury)$/i, 20, (h) => modoPorRasgos([h], { cac: true, yo: YO, objetivo: YO }).vent[0]],
    [/^flyby/i, 25, (h) => saleSinProvocar([h], { modo: 'volar', velocidad: {} })],
    [/^agile$/i, 2, (h) => saleSinProvocar([h], { velocidad: {} })],
    [/^avoidance$/i, 4, (h) => evitaMitad([h])],
    [/^(acid|fire|lightning) absorption$/i, 10, (h) => absorbido([h], [{ tipo: /^\w+/.exec(h.nombre!)![0].toLowerCase(), n: 10 }])],
    [/^undead fortitude$/i, 6, (h) => cdAguante([h], 7, {}) === 12],
    [/^relentless$/i, 3, (h) => sigueEnPie([h], 7, undefined)],
    [/^fear of fire$|^aversion (?:of|to) fire$/i, 5, (h) => trasHerida([h], ['fuego'])[0]?.torpe],
    [/^sure-footed$/i, 9, (h) => pieFirme([h])],
    [/^magic weapons$/i, 15, (h) => armasMagicas([h])],
    [/^keen /i, 80, (h) => sentidoAgudo([h])?.sentidos],
    [/^swarm$/i, 20, (h) => noSeCura([h])],
    [/^aura of authority$/i, 2, (h) => auraVentaja([h])?.aSiMismo],
  ];
  it.each(casos)('%s', (nombre, minimo, lee) => {
    const hs = con(nombre);
    expect(hs.length).toBeGreaterThanOrEqual(minimo);
    expect(hs.filter(({ h }) => !lee(h)).map((x) => x.quien)).toEqual([]);
  });
  it('y no se confunde con quien no la lleva', () => {
    for (const x of todas) {
      const hs = x.ficha.habilidades.filter((h) => !/pack tactics/i.test(h.nombre ?? ''));
      if (enManada(hs)) expect(hs.map((h) => h.nombre).join()).toMatch(/tactics|pack/i);
      const modo = modoPorRasgos(x.ficha.habilidades, { cac: true, yo: { pvActual: 100, pvMax: 100 }, objetivo: { pvActual: 100, pvMax: 100 }, pies: 5 });
      expect([...modo.vent, ...modo.desv], `${x.ficha.nombre} ${x.edicion}`).toEqual([]);
    }
  });
});

describe.each(EDS)('en la mesa, %s', (ed) => {
  it('Pack Tactics: con un aliado que puede actuar a 5 pies del objetivo', () => {
    const e = mesa(ed, [{ de: 'Wolf', x: 1 }, { de: 'Wolf', x: 0, y: 1 }]);
    expect(ataca(e, 'a', 'pj').vent).toContain('Pack Tactics');
    // Solo, no; ni con el otro lejos, ni con el otro incapacitado
    expect(ataca(mesa(ed, [{ de: 'Wolf', x: 1 }]), 'a', 'pj').vent).toEqual([]);
    expect(ataca(mesa(ed, [{ de: 'Wolf', x: 1 }, { de: 'Wolf', x: 5 }]), 'a', 'pj').vent).toEqual([]);
    const dormido = { ...e, instancias: e.instancias!.map((i) => (i.id === 'b' ? { ...i, condiciones: ['Aturdido'] } : i)) };
    expect(ataca(dormido, 'a', 'pj').vent).toEqual([]);
  });

  it('Blood Frenzy: contra quien no tiene todos sus PV; en 2014, solo cuerpo a cuerpo', () => {
    const e = mesa(ed, [{ de: 'Sahuagin Baron', x: 1 }]);
    expect(ataca(e, 'a', 'pj').vent).toEqual([]);
    const herido = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvActual: 10 })) };
    expect(ataca(herido, 'a', 'pj').vent).toContain('Blood Frenzy');
    expect(ataca(herido, 'a', 'pj', { cac: false }).vent).toEqual(ed === '2024' ? ['Blood Frenzy'] : []);
  });

  it('Flyby: quien sale volando no recibe el ataque de oportunidad; a pie, sí', () => {
    const avisos = (de: string) => {
      const e = mesa(ed, [{ de, x: 1 }]);
      return avisosOportunidad(e, 'f-a', rutaPor([{ x: 1, y: 0 }, { x: 8, y: 0 }], { regla: '5-5-5', tam: { ancho: 1, alto: 1 } } as never), { esDm: true });
    };
    expect(avisos('Pteranodon')).toEqual([]);
    expect(avisos('Wolf')).toHaveLength(1);
  });

  it('Absorción: el gólem de hierro se cura con el fuego, también con el de un área', () => {
    const e = mesa(ed, [{ de: 'Iron Golem', x: 1, pv: 50 }]);
    expect(actorDe(danarActor(e, 'a', 20, { tipo: 'fuego', magico: true }).estado, 'a')!.pvActual).toBe(70);
    const entrada = crearEntrada({ autor: 'T', quien: 'pj', tipo: 'aplicacion', objetivos: [], estado: 'hecha' } as never) as never;
    // Un arma de fuego mágica: lo cortante entra y lo de fuego cura
    const partes = [{ tipoDano: 'fuego', cantidad: 6 }, { tipoDano: 'fuerza', cantidad: 10 }];
    expect(actorDe(aplicar(e, entrada, { objetivos: [{ id: 'a', cantidad: 16, partes }] }), 'a')!.pvActual).toBe(46);
    const plan = { tiradas: [], danos: [], curas: [{ personajeId: 'a', n: 14 }], golpes: [] } as PlanDano;
    expect(actorDe(aplicarDanoConjuro(e, 'x', [], plan), 'a')!.pvActual).toBe(64);
  });

  it('Avoidance: vale en cualquier salvación con mitad de daño, no solo en Destreza', () => {
    const e = mesa(ed, [{ de: 'Displacer Beast', x: 1 }, { de: 'Assassin', x: 3 }]);
    expect(evasionDe(e, 'a', 'con')).toBe(true);
    expect([evasionDe(e, 'b', 'con'), evasionDe(e, 'b', 'des')]).toEqual([false, true]);
    const quieta = { ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones: ['Aturdido'] })) };
    expect(evasionDe(quieta, 'a', 'con')).toBe(ed === '2014');
  });

  it('Undead Fortitude: el zombi que cae tira CON (5 + el daño) y se queda a 1 PV si la supera', () => {
    const e = mesa(ed, [{ de: 'Zombie', x: 1, pv: 8 }]);
    const caido = danarActor(e, 'a', 9, { tipo: 'cortante' }).estado;
    expect(instancia(caido, 'a')).toMatchObject({ pvActual: 0, aguanta: 14 });
    const tira = (cara: number) => {
      const [x] = aguantesPorTirar(caido, () => cara);
      const entrada = crearEntrada({ autor: 'Z', quien: 'dm', tipo: 'tirada', tirada: x.tirada });
      const accion = { tipo: 'aguantar-golpe', actorId: 'a', supera: x.supera, entrada, id: 'x', fecha: 1 };
      const r = aplicarAccion(caido, { ...accion, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
      expect(() => aplicarAccion(caido, { ...accion, quien: { rol: { tipo: 'jugador', personajeId: 'pj' }, actor: 'T' } } as never)).toThrow();
      expect(aplicarAccion(r, { ...accion, id: 'y', quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never).instancias).toEqual(r.instancias);
      return r;
    };
    const vivo = tira(20), muerto = tira(2);
    expect(instancia(vivo, 'a')!.pvActual).toBe(1);
    expect(instancia(muerto, 'a')!.pvActual).toBe(0);
    for (const r of [vivo, muerto]) { expect(instancia(r, 'a')!.aguanta).toBeUndefined(); expect(r.registro).toHaveLength(1); expect(aguantesPorTirar(r)).toEqual([]); }
    // Un conjuro de área: con radiante no la tira; sin él, sí
    const area = (radiante: boolean) => instancia(aplicarDanoConjuro(e, 'x', [], { tiradas: [], danos: [{ personajeId: 'a', n: 9, ...(radiante ? { radiante: true as const } : {}) }], golpes: [] }), 'a')!.aguanta;
    expect([area(false), area(true)]).toEqual([14, undefined]);
    // Ni con daño radiante ni con un crítico, ni si aún le quedan PV
    expect(instancia(danarActor(e, 'a', 9, { tipo: 'radiante' }).estado, 'a')!.aguanta).toBeUndefined();
    expect(instancia(danarActor(e, 'a', 9, { tipo: 'cortante', critico: true }).estado, 'a')!.aguanta).toBeUndefined();
    expect(instancia(danarActor(e, 'a', 3, { tipo: 'cortante' }).estado, 'a')!.aguanta).toBeUndefined();
  });
});

it('Relentless [2014]: el jabalí aguanta un golpe flojo una vez por descanso', () => {
  const e = mesa('2014', [{ de: 'Boar', x: 1, pv: 5 }]);
  const uno = danarActor(e, 'a', 7).estado;
  expect(instancia(uno, 'a')!.pvActual).toBe(1);
  expect(instancia(danarActor(uno, 'a', 3).estado, 'a')!.pvActual).toBe(0);
  expect(instancia(danarActor(e, 'a', 8).estado, 'a')!.pvActual).toBe(0);
});

it('ensangrentado [2024] y herido [2014]: con la mitad de sus PV, o con 10 o menos', () => {
  expect(ataca(mesa('2024', [{ de: 'Boar', x: 1, pv: 50 }]), 'a', 'pj').vent).toEqual(['Bloodied Fury']);
  expect(ataca(mesa('2024', [{ de: 'Boar', x: 1, pv: 51 }]), 'a', 'pj').vent).toEqual([]);
  expect(ataca(mesa('2014', [{ de: 'Quaggoth', x: 1, pv: 10 }]), 'a', 'pj').vent).toEqual(['Wounded Fury']);
  expect(prepararSalvacion(mesa('2024', [{ de: 'Berserker', x: 1, pv: 50 }]), 'a', 'sab', 'x')!.valor.vent).toEqual(['Bloodied Frenzy']);
  expect(ataca(mesa('2014', [{ de: 'Cyclops', x: 1 }]), 'a', 'pj', { cac: false, pies: 35 }).desv).toContain('Poor Depth Perception');
});

it('Aura of Authority y Marshal Undead [2024]: a los suyos que estén dentro', () => {
  const e = mesa('2024', [{ de: 'Hobgoblin Captain', x: 1 }, { de: 'Wolf', x: 3 }, { de: 'Wolf', x: 12 }]);
  expect(ataca(e, 'a', 'pj').vent).toContain('Aura of Authority');
  expect(prepararSalvacion(e, 'b', 'sab', 'x')!.valor.vent).toContain('Aura of Authority');
  expect(prepararSalvacion(e, 'c', 'sab', 'x')!.valor.vent ?? []).toEqual([]);
  const m = mesa('2024', [{ de: 'Death Knight', x: 1 }, { de: 'Zombie', x: 4 }, { de: 'Wolf', x: 3 }]);
  expect(['a', 'b', 'c'].map((id) => !!prepararSalvacion(m, id, 'sab', 'x')!.valor.vent?.includes('Marshal Undead'))).toEqual([false, true, false]);
  expect(rasgosDe(m, 'pj')).toBeUndefined();
});

describe('en combate, lo que le deja un golpe', () => {
  const pelea = (e: Estado, turno: string, turnoDesde: number, mas: object = {}): Estado => ({ ...e, encuentro: { activo: true, ronda: 1, turno, turnoDesde, orden: [{ id: 'a', iniciativa: 20, tipo: 'criatura' }, { id: 'pj', iniciativa: 10, tipo: 'personaje' }], ...mas } } as unknown as Estado);
  const cura = (e: Estado) => pendientesPorTurno(e, 'a', e.encuentro?.turnoDesde).filter((x) => x.tipo === 'por-turno');
  const alTurno = (e: Estado, turno: string, ahora: number) => alCambiarTurno(e, e.encuentro!, { turno, ronda: 1 }, ahora);

  it.each(EDS)('[%s] el trol quemado no regenera en su próximo turno, y al siguiente sí', (ed) => {
    // «If the troll takes acid or fire damage, this trait doesn't function at the start of the troll's next turn»
    const e = pelea(mesa(ed, [{ de: 'Troll', x: 1, pv: 50 }]), 'pj', 1);
    expect(cura(alTurno(e, 'a', 2))).toHaveLength(1);
    expect(cura(alTurno(danarActor(e, 'a', 5, { tipo: 'cortante' }).estado, 'a', 2))).toHaveLength(1);
    const quemado = alTurno(danarActor(e, 'a', 5, { tipo: 'fuego' }).estado, 'a', 2);
    expect(cura(quemado)).toEqual([]);
    expect(cura(alTurno(alTurno(quemado, 'pj', 3), 'a', 4))).toHaveLength(1);
    // Quemado en su propio turno (una reacción): cuenta para el siguiente
    const enElSuyo = danarActor(alTurno(e, 'a', 2), 'a', 5, { tipo: 'acido' }).estado;
    expect(cura(alTurno(alTurno(enElSuyo, 'pj', 3), 'a', 4))).toEqual([]);
  });
  it('el trol regenera a 0 PV; el oni, que pide al menos 1, no', () => {
    expect(cura(pelea(mesa('2014', [{ de: 'Troll', x: 1, pv: 0 }]), 'a', 1))).toHaveLength(1);
    expect(cura(pelea(mesa('2014', [{ de: 'Oni', x: 1, pv: 0 }]), 'a', 1))).toEqual([]);
  });
  it.each(EDS)('[%s] el yeti abominable quemado ataca con desventaja hasta el final de su próximo turno', (ed) => {
    const e = danarActor(pelea(mesa(ed, [{ de: 'Abominable Yeti', x: 1 }]), 'pj', 1), 'a', 5, { tipo: 'fuego' }).estado;
    const h = e.bestiario![0].habilidades.find((x) => x.nombre === 'Claw' || x.nombre === 'Claws')!;
    const ataque = (s: Estado) => { const r = prepararAtaqueCriatura(s, { instanciaId: 'a', habilidadId: h.id, objetivos: ['pj'] }, () => 3); return r.ok && r.plan.tarjeta.tiradas[0].tirada.modo; };
    const suyo = alTurno(e, 'a', 2);
    expect(ataque(suyo)).toBe('desventaja');
    expect(ataque(alTurno(alTurno(suyo, 'pj', 3), 'a', 4))).toBeUndefined();
  });
  it('un enjambre no se cura ni gana PV temporales', () => {
    const e = mesa('2014', [{ de: 'Swarm of Rats', x: 1, pv: 10 }]);
    expect(actorDe(curarActor(e, 'a', 8), 'a')).toMatchObject({ pvActual: 10 });
    expect(actorDe(fijarPvTemporalesActor(e, 'a', 8), 'a')!.pvTemporales).toBe(0);
  });
  it('la cabra gigante, con ventaja si puede caer derribada', () => {
    const e = mesa('2014', [{ de: 'Giant Goat', x: 1 }]);
    expect(ventajaContraCondicion(e, 'a', ['derribado'])).toBe('Sure-Footed');
    expect(ventajaContraCondicion(e, 'a', ['asustado'])).toBeUndefined();
  });
});

describe('golpear por sorpresa', () => {
  const pelea = (e: Estado, mas: object = {}, sorprendido = false): Estado => ({ ...e, encuentro: { activo: true, ronda: 1, turno: 'a', turnoDesde: 1, inicios: { a: 1 }, orden: [{ id: 'a', iniciativa: 20, tipo: 'criatura' }, { id: 'pj', iniciativa: 10, tipo: 'personaje', ...(sorprendido ? { sorprendido } : {}) }], ...mas } } as unknown as Estado);
  it('[2014] el asesino: ventaja contra quien no ha tenido turno, y crítico si está sorprendido', () => {
    const e = mesa('2014', [{ de: 'Assassin', x: 1 }]);
    expect(ataca(pelea(e), 'a', 'pj')).toMatchObject({ vent: ['Assassinate'], autoCrit: false });
    expect(ataca(pelea(e, {}, true), 'a', 'pj').autoCrit).toBe(true);
    expect(ataca(pelea(e, { inicios: { a: 1, pj: 2 } }), 'a', 'pj').vent).toEqual([]);
    expect(ataca(pelea(e, { ronda: 2 }), 'a', 'pj').vent).toEqual([]);
    expect(ataca(e, 'a', 'pj').vent).toEqual([]);
  });
  it('[2014] doppelganger: Ambusher y 3d6 más, solo contra un sorprendido', () => {
    const e = mesa('2014', [{ de: 'Doppelganger', x: 1 }]), h = e.bestiario![0].habilidades.find((x) => x.nombre === 'Slam')!;
    const dano = (s: Estado) => { const r = prepararAtaqueCriatura(s, { instanciaId: 'a', habilidadId: h.id, objetivos: ['pj'] }, (c) => (c === 20 ? 19 : 3)); return r.ok ? r.plan.danos[0].n : 0; };
    expect(ataca(pelea(e), 'a', 'pj').vent).toEqual([]);
    expect(ataca(pelea(e, {}, true), 'a', 'pj').vent).toEqual(['Ambusher']);
    expect(dano(pelea(e, {}, true)) - dano(pelea(e))).toBe(9);
  });
  it.each(EDS)('[%s] el pícaro asesino también', (ed) => {
    const b = heroe(ed === '2024' ? 'clase:rogue-2024' : 'clase:rogue', 5, ed === '2024' ? 'subclase:rogue-assassin-2024' : 'subclase:rogue-assassin');
    const e = mesa(ed, [{ de: 'Ogre', x: 1 }]);
    const con: Estado = { ...e, personajes: [{ ...b.personajes[0], id: 'pj', condiciones: [], efectos: [] }] };
    const s = pelea(con, { turno: 'pj', inicios: { pj: 1 }, orden: [{ id: 'pj', iniciativa: 20, tipo: 'personaje' }, { id: 'a', iniciativa: 10, tipo: 'criatura', sorprendido: true }] });
    expect(ataca(s, 'pj', 'a').vent).toContain('Assassinate');
    // [2014] «any hit you score against a creature that is surprised is a critical hit»; en 2024 ya no lo dice
    expect(ataca(s, 'pj', 'a').autoCrit).toBe(ed === '2014');
    expect(ataca({ ...s, encuentro: { ...s.encuentro!, inicios: { pj: 1, a: 2 } } }, 'pj', 'a').vent).toEqual([]);
  });
});

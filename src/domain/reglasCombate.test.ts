// Reglas de combate revisadas el 2026-12-25 (sobre main 722d8d3e). El capítulo de combate del PHB no está en el
// compendio local: donde se cita, es el texto oficial del manual; las condiciones salen de condiciones.json.
import { describe, expect, it } from 'vitest';
import manual from '../data/criaturas/manual.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { cambiarCondicionesActor } from './actor';
import { apuntarArma } from './apuntar';
import { afiliacionDe } from './hudMesa';
import { avisosOportunidad, hostiles } from './movimiento';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { crearTirada } from './dados';
import { prepararInstancias } from './encuentro';
import { agotadoRecurso, sorprendidoSinReaccion } from './economia';
import { actua, bonoIniciativa, regeneraACero } from './iniciativa';
import type { EntradaCriatura } from './compendioCriaturas';
import { migrar } from './objetos';
import { puedeAtaqueOportunidad } from './reacciones';
import { crearEntrada } from './registro';
import type { Criatura, Estado, Personaje } from './tipos';

const lobo = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, ca: 13, botin: [], creada: 0, actualizada: 0,
  habilidades: [
    { id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.' },
    { id: 'arco', tipo: 'accion', nombre: 'Arco', descripcion: 'Ranged Weapon Attack: +4 to hit, range 30/120 ft., one target. Hit: 5 (1d6 + 2) piercing damage.' },
  ],
} as unknown as Criatura;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
const base: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const pj = base.personajes[0].id;
const pjDe = (e: Estado) => e.personajes.find((p) => p.id === pj)!;
const entradaDe = (plan: { tarjeta: import('./tipos').TarjetaLanzamiento }) => crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: plan.tarjeta }, 1000);

/** El personaje en (2, 2) y el lobo a `x` casillas, con el combate empezado. */
function mesa(x: number, pjCambios: Partial<Personaje> = {}): Estado {
  let e: Estado = { ...base, personajes: base.personajes.map((p) => (p.id === pj ? { ...p, condiciones: [], ...pjCambios } : p)) };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  const p = prepararInstancias(e, 'lobo', 1, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias, fichas: [{ fichaId: 'f', actorId: pj, x: 2, y: 2 }, { fichaId: 'l', actorId: 'i:0', x: 2 + x, y: 2 }] });
  return {
    ...e, mesa: { ...e.mesa, activa: 'esc' },
    encuentro: { activo: true, ronda: 1, turno: 'i:0', orden: [{ id: pj, tipo: 'personaje', iniciativa: 10, desempate: 0 }, { id: 'i:0', tipo: 'criatura', iniciativa: 5, desempate: 0 }] },
  } as Estado;
}

describe('1. crítico a quien está a 0 PV: dos fallos de salvación de muerte', () => {
  // [PHB 2014 y 2024, Damage at 0 Hit Points] «If the damage is from a critical hit, you suffer two failures instead»
  const caido = (x: number) => mesa(x, { pvActual: 0, muerte: { exitos: 0, fallos: 0 }, condiciones: ['Inconsciente'] });

  it('un ataque de criatura con un 20 natural suma dos fallos', () => {
    const e = caido(4); // 20 pies: a distancia, sin crítico automático
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'arco', objetivos: [pj] }, (c) => (c === 20 ? 20 : 1));
    if (!r.ok) throw new Error(r.motivo);
    expect(aplicarAtaqueCriatura(e, r.plan, entradaDe(r.plan)).personajes.find((p) => p.id === pj)!.muerte?.fallos).toBe(2);
  });

  it('el crítico automático a 5 pies (inconsciente) también son dos', () => {
    const e = caido(1);
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'mordisco', objetivos: [pj] }, (c) => (c === 20 ? 18 : 1));
    if (!r.ok) throw new Error(r.motivo);
    expect(pjDe(aplicarAtaqueCriatura(e, r.plan, entradaDe(r.plan))).muerte?.fallos).toBe(2);
  });

  it('un golpe normal sigue siendo uno', () => {
    const e = caido(4);
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'arco', objetivos: [pj] }, () => 15);
    if (!r.ok) throw new Error(r.motivo);
    expect(pjDe(aplicarAtaqueCriatura(e, r.plan, entradaDe(r.plan))).muerte?.fallos).toBe(1);
  });

  it('el daño crítico de un personaje aplicado desde el registro también son dos', () => {
    const t = crearTirada({ quien: 'otro', nombre: 'Otro', estilo: 'dm' as never, seleccion: { d6: 2 }, modificador: 0, motivo: 'Espada · daño cortante (crítico)', danoCritico: true }, () => 3);
    const tirada = crearEntrada({ autor: 'Otro', quien: 'otro', tipo: 'tirada', tirada: t } as never, 999);
    const e0 = { ...caido(4), registro: [tirada] } as Estado;
    const e = hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { tiradaId: tirada.id, objetivos: [{ id: pj, cantidad: 6 }] } });
    expect(pjDe(e).muerte?.fallos).toBe(2);
  });
});

describe('2. caer inconsciente deja derribado', () => {
  // 2014 Unconscious: «falls prone»; 2024: «You have the Incapacitated and Prone conditions […] When this condition ends, you remain Prone»
  const conds = (e: Estado) => pjDe(e).condiciones.map((c) => c.toLowerCase());

  it('a 0 PV queda inconsciente y derribado; al curarse se levanta de la inconsciencia, no del suelo', () => {
    let e = hacer(mesa(4), { tipo: 'cambiar-pv', personajeId: pj, delta: -pjDe(mesa(4)).pvActual });
    expect(conds(e)).toEqual(expect.arrayContaining(['inconsciente', 'derribado']));
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj, delta: 5 });
    expect(conds(e)).not.toContain('inconsciente');
    expect(conds(e)).toContain('derribado');
  });

  it('a más de 5 pies, un ataque a distancia contra un inconsciente tira normal (ventaja y desventaja se anulan)', () => {
    const e = mesa(4, { pvActual: 0, condiciones: ['Inconsciente'] }); // marcado a mano, sin Derribado
    const lejos = apuntarArma(e, 'esc', 'i:0', pj, { normal: 80, largo: 320 })!;
    expect(lejos.modo).toBeUndefined();
    expect(apuntarArma(mesa(1, { pvActual: 0, condiciones: ['Inconsciente'] }), 'esc', 'i:0', pj, { cuerpo: 5 })!.modo).toBe('ventaja');
  });

  it('una criatura que queda inconsciente (por un efecto) también cae', () => {
    const e = cambiarCondicionesActor(mesa(4), 'i:0', { anadir: ['Inconsciente'] });
    expect(e.instancias!.find((i) => i.id === 'i:0')!.condiciones.map((c) => c.toLowerCase())).toContain('derribado');
  });

  it('otras condiciones no derriban', () => {
    const e = cambiarCondicionesActor(mesa(4), 'i:0', { anadir: ['Paralizado'] });
    expect(e.instancias!.find((i) => i.id === 'i:0')!.condiciones.map((c) => c.toLowerCase())).not.toContain('derribado');
  });
});

describe('3. sorpresa en 2014: sin reacciones hasta que acabe su primer turno', () => {
  // [PHB 2014, Surprise] «you can't take a reaction until that turn ends»
  const conSorpresa = (ed: '2014' | '2024', turno: string, ronda = 1) => {
    const e = mesa(1);
    return {
      ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion: ed } },
      encuentro: { ...e.encuentro!, ronda, turno, orden: [{ id: 'i:0', tipo: 'criatura', iniciativa: 15, desempate: 0 }, { id: pj, tipo: 'personaje', iniciativa: 10, desempate: 0, sorprendido: true }, { id: 'x', tipo: 'personaje', iniciativa: 2, desempate: 0 }] },
    } as Estado;
  };

  it('en 2014, antes de que pase su turno, no tiene reacción (ni ataque de oportunidad)', () => {
    const e = conSorpresa('2014', 'i:0');
    expect(sorprendidoSinReaccion(e, pj)).toBe(true);
    expect(agotadoRecurso(e, pj, 'reaccion')).toBe(true);
    expect(puedeAtaqueOportunidad(e, pj)).toBe(false);
  });

  it('en 2014, pasado su puesto o en la segunda ronda, ya puede', () => {
    expect(puedeAtaqueOportunidad(conSorpresa('2014', 'x'), pj)).toBe(true);
    expect(puedeAtaqueOportunidad(conSorpresa('2014', 'i:0', 2), pj)).toBe(true);
  });

  it('en 2024 la sorpresa no quita la reacción', () => {
    expect(puedeAtaqueOportunidad(conSorpresa('2024', 'i:0'), pj)).toBe(true);
  });
});

describe('4. la iniciativa de las criaturas con sus condiciones', () => {
  // La iniciativa es una prueba de Destreza. Poisoned / Frightened: «disadvantage on ability checks»; 2024 Exhaustion:
  // «When you make a D20 Test, the roll is reduced by 2 times your Exhaustion level» (condiciones.json)
  const con = (cambios: object, ed: '2014' | '2024' = '2014') => {
    const e = mesa(4);
    return { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion: ed } }, instancias: e.instancias!.map((i) => ({ ...i, ...cambios })) } as Estado;
  };

  it('envenenada o asustada tira con desventaja', () => {
    expect(bonoIniciativa(con({ condiciones: ['Envenenado'] }), 'i:0')!.valor.desv?.length).toBeGreaterThan(0);
    expect(bonoIniciativa(con({ condiciones: ['Asustado'] }, '2024'), 'i:0')!.valor.desv?.length).toBeGreaterThan(0);
  });

  it('en 2024 el agotamiento resta 2 por nivel', () => {
    const sin = bonoIniciativa(con({}, '2024'), 'i:0')!.valor.total;
    expect(bonoIniciativa(con({ agotamiento: 2 }, '2024'), 'i:0')!.valor.total).toBe(sin - 4);
  });

  it('sin condiciones, nada cambia', () => {
    expect(bonoIniciativa(con({}), 'i:0')!.valor.desv).toBeUndefined();
  });
});

describe('5. el trol a 0 PV llega a su turno para regenerar', () => {
  // Troll (MM 2014 y XMM 2024), Regeneration: «The troll dies only if it starts its turn with 0 hit points and doesn't regenerate»
  const trol = (ed: '2014' | '2024'): Criatura => {
    const x = (manual as unknown as EntradaCriatura[]).find((y) => y.ficha.nombre === 'Troll' && y.edicion === ed)!;
    return { ...x.ficha, id: 'trol', edicion: ed, creada: 1, actualizada: 1 } as Criatura;
  };
  const conTrol = (ed: '2014' | '2024', pv: number, c = trol(ed)): Estado => ({
    ...base, bestiario: [c, lobo],
    instancias: [{ id: 't1', criaturaId: c.id, nombre: c.nombre, numero: 1, pvActual: pv, pvMax: 84, condiciones: [], creada: 1 }, { id: 'l1', criaturaId: 'lobo', nombre: 'Lobo', numero: 1, pvActual: 0, pvMax: 11, condiciones: [], creada: 1 }],
  } as Estado);
  const puesto = (id: string) => ({ id, tipo: 'criatura' as const, iniciativa: 10, desempate: 0 });

  it('en las dos ediciones, a 0 PV no se le salta el turno', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = conTrol(ed, 0);
      expect(regeneraACero(e, 't1')).toBe(true);
      expect(actua(e, puesto('t1'), 2)).toBe(true);
    }
  });

  it('una criatura sin regeneración a 0 PV sí se salta', () => {
    expect(actua(conTrol('2014', 0), puesto('l1'), 2)).toBe(false);
  });
});

/** El personaje en (2, 2), un lobo enemigo a `xLobo` casillas y un aliado del Máster («no agresiva») a `xAmigo`. */
function conAliado(xLobo: number, xAmigo: number, cambiosLobo: object = {}): Estado {
  const amigo = { ...lobo, id: 'amigo', nombre: 'Guardia', actitud: 'no agresiva' } as Criatura;
  let e: Estado = { ...base, bestiario: [lobo, amigo], personajes: base.personajes.map((p) => (p.id === pj ? { ...p, condiciones: [] } : p)) };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  const l = prepararInstancias(e, 'lobo', 1, { idBase: 'i', ahora: 1000 }), a = prepararInstancias(e, 'amigo', 1, { idBase: 'a', ahora: 1000 });
  if (!l.ok || !a.ok) throw new Error('sin instancias');
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: [...l.instancias, ...a.instancias], fichas: [{ fichaId: 'f', actorId: pj, x: 2, y: 2 }, { fichaId: 'l', actorId: 'i:0', x: 2 + xLobo, y: 2 }, { fichaId: 'g', actorId: 'a:0', x: 2 + xAmigo, y: 2 }] });
  return {
    ...e, mesa: { ...e.mesa, activa: 'esc' }, instancias: e.instancias!.map((i) => (i.id === 'i:0' ? { ...i, ...cambiosLobo } : i)),
    encuentro: { activo: true, ronda: 1, turno: pj, orden: [{ id: pj, tipo: 'personaje', iniciativa: 10, desempate: 0 }, { id: 'i:0', tipo: 'criatura', iniciativa: 5, desempate: 0 }, { id: 'a:0', tipo: 'criatura', iniciativa: 3, desempate: 0 }] },
  } as Estado;
}

describe('6. los aliados del Máster están del lado de la party', () => {
  it('un «no agresivo» no es hostil a la party y sí al enemigo; los colores de la iniciativa dicen lo mismo', () => {
    const e = conAliado(6, 1);
    expect(hostiles(e, pj, 'a:0')).toBe(false);
    expect(hostiles(e, 'a:0', 'i:0')).toBe(true);
    expect(hostiles(e, pj, 'i:0')).toBe(true);
    expect(afiliacionDe(e, 'a:0')).toBe('aliado');
  });

  it('disparar con un aliado al lado no da desventaja; con el enemigo al lado, sí', () => {
    const arco = { normal: 80, largo: 320 };
    expect(apuntarArma(conAliado(6, 1), 'esc', pj, 'i:0', arco)!.modo).toBeUndefined();
    expect(apuntarArma(conAliado(1, 6), 'esc', pj, 'a:0', arco)!.modo).toBe('desventaja');
  });

  it('alejarse de un aliado no provoca su ataque de oportunidad', () => {
    const e = conAliado(10, 1);
    const ruta = { pasos: [{ x: 1, y: 2 }, { x: 0, y: 2 }] } as never;
    expect(avisosOportunidad(e, 'f', ruta, { esDm: true })).toEqual([]);
  });
});

describe('7. el ataque de oportunidad y el enemigo pegado piden que te vea', () => {
  // «a hostile creature that you can see moves out of your reach» (PHB 2014 y 2024, Opportunity Attacks)
  const ruta = { pasos: [{ x: 1, y: 2 }, { x: 0, y: 2 }] } as never;

  it('al alejarse de un enemigo que le ve, hay aviso; si el enemigo está cegado o él es invisible, no', () => {
    expect(avisosOportunidad(conAliado(1, 20), 'f', ruta, { esDm: true }).map((x) => x.actorId)).toEqual(['i:0']);
    expect(avisosOportunidad(conAliado(1, 20, { condiciones: ['Cegado'] }), 'f', ruta, { esDm: true })).toEqual([]);
    const invisible = conAliado(1, 20);
    const e = { ...invisible, personajes: invisible.personajes.map((p) => (p.id === pj ? { ...p, condiciones: ['Invisible'] } : p)) };
    expect(avisosOportunidad(e, 'f', ruta, { esDm: true })).toEqual([]);
  });

  it('puedeAtaqueOportunidad mira si ve al que se va', () => {
    expect(puedeAtaqueOportunidad(conAliado(1, 20), 'i:0', pj)).toBe(true);
    expect(puedeAtaqueOportunidad(conAliado(1, 20, { condiciones: ['Cegado'] }), 'i:0', pj)).toBe(false);
  });

  it('disparar con un enemigo pegado que no te ve (cegado) no tiene desventaja por él; si te ve, sí', () => {
    const arco = { normal: 80, largo: 320 };
    expect(apuntarArma(conAliado(1, 6), 'esc', pj, 'a:0', arco)!.motivos).toContain('con un enemigo a 5 pies');
    expect(apuntarArma(conAliado(1, 6, { condiciones: ['Cegado'] }), 'esc', pj, 'a:0', arco)!.motivos).not.toContain('con un enemigo a 5 pies');
  });
});

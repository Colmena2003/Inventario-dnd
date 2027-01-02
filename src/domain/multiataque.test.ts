// El Ataque múltiple de cada criatura, leído de su texto en los libros de 2014 y 2024.

import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { estadoInicial } from '../data/semilla';
import { instancia } from './actor';
import { aplicarAtaqueCriatura, motivoNoPuede, prepararAtaqueCriatura } from './ataqueCriatura';
import { fichaInvocada, type EntradaCriatura } from './compendioCriaturas';
import { costesCriatura, costesHabilidad } from './costesBarra';
import { atacando, economiaDe, recursoDe } from './economia';
import { ataquesDeFicha, cabeEnMultiataque, esMultiataque, quedaPorHacer, recetaMultiataque, vecesEnMultiataque } from './multiataque';
import { crearEntrada } from './registro';
import { hechosEnTurno, motivoMultiataque, serieMultiataque } from './serieMultiataque';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

const todas = [...manual, ...bestias, ...conjuradas, ...invocaciones] as unknown as EntradaCriatura[];
const ficha = (nombre: string, ed: '2014' | '2024') => {
  const x = todas.find((y) => y.ficha.nombre === nombre && y.edicion === ed);
  if (!x) throw new Error(`No está ${nombre} (${ed})`);
  return x.ficha;
};
type Ficha = ReturnType<typeof ficha>;
const id = (c: { habilidades: HabilidadCriatura[] }, nombre: string) => c.habilidades.find((h) => h.nombre === nombre && h.tipo !== 'rasgo' && h.tipo !== 'legendaria')!.id;
/** Sus maneras, con nombres: «Bite + Claw + Claw»; con «?», lo que puede hacer o no. */
const maneras = (c: Ficha) => recetaMultiataque(c)!.variantes.map((v) => v.map((h) => (h.opcional ? '?' : '') + h.ids.map((x) => c.habilidades.find((y) => y.id === x)?.nombre ?? x).join('/')).join(' + '));

describe('qué ataques combina', () => {
  it.each([
    // «makes three attacks: one with its bite and two with its claws»: la suma no se cuenta aparte
    ['Adult Red Dragon', '2014', ['?Frightful Presence + Bite + Claw + Claw']],
    // «two ram attacks or two shortbow attacks»: dos, no cuatro
    ['Satyr Reveler', '2014', ['Ram + Ram', 'Shortbow + Shortbow']],
    ['Medusa', '2014', ['Snake Hair + Shortsword + Shortsword', 'Longbow + Longbow']],
    ['Medusa', '2024', ['Claw + Claw + Snake Hair', 'Poison Ray + Poison Ray + Poison Ray']],
    // «It can replace one attack with a use of Roar»
    ['Lion', '2024', ['Rend + Rend', 'Rend + Roar']],
    // «It can replace two attacks with a use of Sleep Breath»
    ['Young Brass Dragon', '2024', ['Rend + Rend + Rend', 'Rend + Sleep Breath']],
    ['Adult Blue Dragon', '2024', ['Rend + Rend + Rend', 'Rend + Rend + @shatter']],
    // «one tail attack in place of its two claw attacks»
    ['Dragon Turtle', '2014', ['Bite + Claw + Claw', 'Bite + Tail']],
    ['Kraken', '2014', ['Tentacle/Fling + Tentacle/Fling + Tentacle/Fling']],
    // «only one of which can be a bite attack»
    ['Vampire Spawn', '2014', ['Bite/Claws + Claws']],
    ['Tarrasque', '2024', ['Bite + Claw/Tail + Claw/Tail + Claw/Tail']],
    ['Roper', '2014', ['Tendril + Tendril + Tendril + Tendril + Reel + Bite']],
    // «two bite attacks using its snake arms»: lo que va detrás no es otro ataque
    ['Yuan-ti Malison (Type 2)', '2014', ['Bite + Bite']],
    // «but can constrict only once»
    ['Yuan-ti Malison (Type 3)', '2014', ['Longbow (Yuan-ti Form Only) + Longbow (Yuan-ti Form Only)', 'Constrict/Bite (Snake Form Only)/Scimitar (Yuan-ti Form Only) + Bite (Snake Form Only)/Scimitar (Yuan-ti Form Only)']],
    ['Warrior Commander', '2024', Array.from({ length: 1 }, () => Array(3).fill('Greatsword: Sap/Greatsword: Maneuver/Longbow').join(' + '))],
    // Cambia un ataque, no el Engulf, que no lo es
    ['Blob of Annihilation', '2024', ['Pseudopod + Pseudopod + Engulf', 'Pseudopod + Engulf + Restraining Glob']],
  ] as const)('%s (%s)', (nombre, ed, esperado) => { expect(maneras(ficha(nombre, ed))).toEqual(esperado); });

  it('se entiende en todo el compendio; y el número de su ficha es el suyo', () => {
    const con = todas.filter((x) => !x.invocacion && x.ficha.habilidades.some(esMultiataque));
    const sin = con.filter((x) => !recetaMultiataque(x.ficha)).map((x) => `${x.ficha.nombre} ${x.edicion}`);
    expect([...new Set(sin)]).toEqual([]);
    for (const x of con) { const r = recetaMultiataque(x.ficha); if (r && r.total > 1) expect(x.ficha.ataquesPorAccion, x.ficha.nombre).toBe(r.total); }
  });

  it.each(['2014', '2024'] as const)('las invocadas, según el nivel del conjuro (%s)', (ed) => {
    const e = todas.find((x) => x.ficha.nombre === (ed === '2014' ? 'Draconic Spirit (Chromatic)' : 'Draconic Spirit (Acid)') && x.edicion === ed)!;
    const f = fichaInvocada(e, { nivel: 6, competencia: 4, ataque: 8, cd: 16, mod: 4 } as never);
    // La mitad de 6 en Rend y además su aliento
    expect(ataquesDeFicha(f)).toBe(4);
    expect(vecesEnMultiataque(f, id(f, 'Rend'))).toBe(3);
  });

  it('una ficha guardada de antes con el número mal contado también vale', () => {
    expect(ataquesDeFicha({ ...ficha('Satyr Reveler', '2014'), ataquesPorAccion: 4 })).toBe(2);
  });
  it('sin texto que se entienda, manda el número de su ficha', () => {
    const c = { ataquesPorAccion: 3, habilidades: [{ id: 'm', tipo: 'rasgo', nombre: 'Ataque múltiple', descripcion: 'Ataca como le da la gana.' }] } as unknown as Criatura;
    expect(recetaMultiataque(c)).toBeNull();
    expect(ataquesDeFicha(c)).toBe(3);
  });
});

describe('lo que le queda', () => {
  const c = ficha('Adult Red Dragon', '2014'), r = recetaMultiataque(c)!;
  const [bite, claw, miedo] = ['Bite', 'Claw', 'Frightful Presence'].map((n) => id(c, n));
  it('en el orden que quiera, y cada uno las veces que dice', () => {
    expect(cabeEnMultiataque(r, [claw], bite)).toBe(true);
    expect(cabeEnMultiataque(r, [bite], bite)).toBe(false);
    expect(cabeEnMultiataque(r, [claw, claw], claw)).toBe(false);
    expect(quedaPorHacer(r, [claw, claw, bite])).toMatchObject({ faltan: 0, puede: [miedo] });
  });
  it('empezado por un lado, ya no vale el otro', () => {
    const s = ficha('Satyr Reveler', '2014'), rs = recetaMultiataque(s)!;
    expect(quedaPorHacer(rs, [id(s, 'Shortbow')]).puede).toEqual([id(s, 'Shortbow')]);
  });
});

/** La criatura y un personaje al lado, en su turno. */
function mesa(c: Ficha): Estado {
  const e = estadoInicial(), pj = { ...e.personajes[0], pvActual: 500, pvMax: 500, efectos: [], condiciones: [] };
  return {
    ...e, personajes: [pj], registro: [], bestiario: [{ ...c, id: 'c', creada: 1, actualizada: 1 }],
    instancias: [{ id: 'b', criaturaId: 'c', nombre: c.nombre, pvActual: 100, pvMax: 100, condiciones: [], creada: 0 }],
    encuentro: { activo: true, ronda: 1, turno: 'b', turnoDesde: 1, orden: [{ id: 'b', iniciativa: 20 }, { id: pj.id, iniciativa: 5 }] },
  } as unknown as Estado;
}
const usar = (e: Estado, habilidadId: string) => {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'b', habilidadId, objetivos: [e.personajes[0].id] }, () => 10);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAtaqueCriatura(e, r.plan, crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }));
};

describe('en su turno', () => {
  it.each([['Adult Red Dragon', '2014', ['Bite', 'Claw', 'Claw']], ['Lion', '2024', ['Rend', 'Roar']]] as const)('%s (%s): una sola acción para todos, y ni uno más', (nombre, ed, hace) => {
    const c = ficha(nombre, ed);
    let e = mesa(c);
    expect(motivoMultiataque(e, instancia(e, 'b')!)).toBeNull();
    hace.forEach((n, k) => {
      expect(serieMultiataque(e, instancia(e, 'b')!, hechosEnTurno(e, 'b'))).toMatchObject({ hechas: k, total: hace.length });
      e = usar(e, id(c, n));
      expect(recursoDe(e, 'b', 'accion').gastadas).toBe(1);
      expect(atacando(e, 'b')).toBe(k < hace.length - 1);
    });
    expect(motivoNoPuede(e, instancia(e, 'b')!, c.habilidades.find((h) => h.id === id(c, hace[0]))!)).toMatch(/Ya ha gastado su acción/);
    expect(motivoMultiataque(e, instancia(e, 'b')!)).toMatch(/Ya ha gastado/);
  });
  it('a mitad, lo que ya ha hecho no se repite y lo que le queda no cuesta', () => {
    const c = ficha('Adult Red Dragon', '2014'), e = usar(mesa(c), id(c, 'Bite')), i = instancia(e, 'b')!;
    const h = (n: string) => c.habilidades.find((x) => x.id === id(c, n))!;
    expect(motivoNoPuede(e, i, h('Bite'))).toMatch(/ya no le queda en este Ataque múltiple/);
    expect(motivoNoPuede(e, i, h('Claw'))).toBeNull();
    expect(costesCriatura(e, 'b', h('Claw'))).toEqual([{ tipo: 'accion', falta: false }]);
    expect(costesCriatura(e, 'b', h('Bite'))).toEqual([{ tipo: 'accion', falta: true }]);
    expect(motivoNoPuede(e, i, h('Frightful Presence'))).toBeNull();
  });
  it('el aliento del dragón de 2014 es otra acción, no parte del Ataque múltiple', () => {
    const c = ficha('Adult Red Dragon', '2014'), e = usar(mesa(c), id(c, 'Fire Breath'));
    expect(economiaDe(e, 'b').multi).toBeUndefined();
    expect(atacando(e, 'b')).toBe(false);
  });
  it('el conjuro que puede cambiar por un ataque va dentro; los demás, no (2024)', () => {
    const c = ficha('Adult Blue Dragon', '2024'), e = usar(mesa(c), id(c, 'Rend'));
    const conj = (nombre: string) => costesHabilidad(e, 'b', { nombre, coste: 'Acción', conjuro: { nivel: 2 } } as never);
    expect(conj('Shatter')).toEqual([{ tipo: 'accion', falta: false }]);
    expect(conj('Invisibility')).toEqual([{ tipo: 'accion', falta: true }]);
  });
  it('si lo que toca se está recargando, propone otra cosa', () => {
    const c = ficha('Chimera', '2024'), e0 = mesa(c);
    const e = { ...e0, instancias: e0.instancias!.map((x) => ({ ...x, recargando: [id(c, 'Fire Breath')] })) };
    const s = serieMultiataque(e, instancia(e, 'b')!, [])!;
    expect(s.pasos.find((x) => x.h.nombre === 'Fire Breath')?.motivo).toMatch(/recargando/);
    expect(s.toca?.nombre).toBe('Ram');
  });
});

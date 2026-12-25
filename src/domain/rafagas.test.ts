// Lo que las criaturas hacen solas a su alrededor, con el texto de los JSON de los dos libros: lo que estalla al morir y las
// auras del turno. El lector los reconoce todos y cada uno hace lo suyo en el mapa.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { actorDe, danarActor, instancia } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { aurasDelCambio, estallidosAlMorir, type RafagaPorSalir } from './rafagas';
import { leerRafaga } from './rafagaTexto';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

type Ed = '2014' | '2024';
interface Libro { edicion: Ed; ficha: Omit<Criatura, 'id'> & { habilidades: HabilidadCriatura[] } }
const todas = [manual, bestias, companeros, conjuradas].flat() as unknown as Libro[];
const libro = (nombre: string, ed: Ed) => {
  const x = todas.find((y) => y.ficha.nombre === nombre && y.edicion === ed);
  if (!x) throw new Error(`No está ${nombre} ${ed}`);
  return x.ficha;
};
const lee = (nombre: string, ed: Ed, rasgo: string) => leerRafaga(libro(nombre, ed).habilidades.find((h) => h.nombre === rasgo)!);

/** El héroe en (0, 0) y las criaturas donde se diga; en combate, con el turno de `turno`. */
function mesa(ed: Ed, cs: { de: string; x: number; y?: number; pv?: number; amiga?: boolean }[], turno = 'a', cadaUno = false): Estado {
  const ids = cs.map((_, k) => 'abcd'[k]);
  const h = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), p = h.personajes[0];
  return cambiarAutomatismo({
    ...h, registro: [], party: { ...h.party, reglas: { ...h.party?.reglas, edicion: ed } }, mesa: { activa: 's' },
    personajes: [{ ...p, id: 'pj', pvActual: hoja(h, p).pvMax.total, agotamiento: 0, condiciones: [], efectos: [] }],
    bestiario: cs.map((c, k) => ({ ...libro(c.de, ed), id: `c-${c.de}-${k}`, actitud: c.amiga ? 'aliada' : 'hostil', botin: [], creada: 1, actualizada: 1 })),
    instancias: cs.map((c, k) => ({ id: ids[k], nombre: `${c.de} ${k}`, criaturaId: `c-${c.de}-${k}`, pvActual: c.pv ?? 20, pvMax: 100, condiciones: [], creada: 1 })),
    escenas: [{ id: 's', nombre: 's', ancho: 50, alto: 50 }],
    fichas: [{ id: 'f-pj', escenaId: 's', actorId: 'pj', x: 0, y: 0 }, ...cs.map((c, k) => ({ id: `f-${ids[k]}`, escenaId: 's', actorId: ids[k], x: c.x, y: c.y ?? 0 }))],
    encuentro: { activo: true, ronda: 1, turno, turnoDesde: 7, orden: [...ids, 'pj'].map((id, k) => ({ id, iniciativa: 20 - k })) },
  } as unknown as Estado, 'cadaUnoSuSalvacion', cadaUno);
}
/** Saca una como la ventana del Máster; `d20`, el de las salvaciones (los demás dados, 3). */
function saca(e: Estado, x: RafagaPorSalir, d20 = 1): Estado {
  const r = prepararAtaqueCriatura(e, { instanciaId: x.instanciaId, habilidadId: x.habilidadId, objetivos: x.objetivos, rafaga: true }, (c) => (c === 20 ? d20 : Math.min(3, c)));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  return aplicarAccion(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: x.id ? { ...entrada, id: x.id } : entrada, id: `k${entrada.id}`, fecha: 9, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
}
const pv = (e: Estado, id: string) => actorDe(e, id)!.pvActual;
const mata = (e: Estado, id = 'a') => danarActor(e, id, 999, { tipo: 'cortante' }).estado;
const pasa = (e: Estado, turno: string, turnoDesde = 8): Estado => ({ ...e, encuentro: { ...e.encuentro!, turno, turnoDesde } });

describe('el lector', () => {
  it('reconoce todos los que estallan al morir, menos los que dejan una nube', () => {
    const hs = todas.flatMap((x) => x.ficha.habilidades.filter((h) => /^death (burst|throes|flash|burn)|^last laugh/i.test(h.nombre ?? '')).map((h) => ({ n: `${x.ficha.nombre} ${x.edicion}`, h })));
    expect(hs.length).toBeGreaterThan(25);
    // «DC equals DC ⟦cd⟧»: el del compañero reanimado trae su CD al invocarlo
    expect([...new Set(hs.filter(({ h }) => leerRafaga(h)?.cuando !== 'morir').map((x) => x.n))].sort()).toEqual(['Cinder Hulk 2014', 'Reanimated Companion 2024', 'Smoke Mephit 2014']);
  });
  it('[2014] mephit de polvo: cegado 1 minuto, con salvación cada turno', () => {
    // «must then succeed on a DC 10 Constitution saving throw or be blinded for 1 minute. A blinded creature can repeat the saving throw on each of its turns»
    expect(lee('Dust Mephit', '2014', 'Death Burst')).toMatchObject({ cuando: 'morir', pies: 5, danos: [], salvacion: { car: 'con', cd: 10, condicion: 'cegado', duracion: { tipo: 'tiempo', segundos: 60 }, repite: true } });
  });
  it('[2024] balor: 9d6 de fuego y 9d6 de fuerza, la mitad si la supera', () => {
    expect(lee('Balor', '2024', 'Death Throes')).toMatchObject({ pies: 30, danos: [{ cantidad: 9, tipo: 'fuego' }, { cantidad: 9, tipo: 'fuerza' }], salvacion: { car: 'des', cd: 20, alSuperar: 'mitad' } });
  });
  it('[2014] la espora de gas infecta, no envenena', () => {
    expect(lee('Gas Spore', '2014', 'Death Burst')?.salvacion).toEqual({ car: 'con', cd: 15, alSuperar: 'nada', alFallar: 'Queda infectado con la enfermedad de su rasgo' });
  });
  it('deja al Máster lo que la criatura decide', () => {
    expect(lee('Medusa', '2014', 'Petrifying Gaze')).toBeNull();
    expect(lee('Sea Hag', '2014', 'Horrific Appearance')).toBeNull();
    expect(lee('Goblin', '2014', 'Nimble Escape')).toBeNull();
  });
});

describe('estallar al morir', () => {
  it.each<Ed>(['2014', '2024'])('[%s] magmin: a los que están a 10 pies, y una sola vez', (ed) => {
    const e = mata(mesa(ed, [{ de: 'Magmin', x: 1 }, { de: 'Magmin', x: 2 }, { de: 'Magmin', x: 9 }]));
    const [x] = estallidosAlMorir(e);
    expect(x.objetivos.sort()).toEqual(['b', 'pj']);
    const r = saca(e, x);
    expect(pv(e, 'pj') - pv(r, 'pj')).toBe(6);
    expect(estallidosAlMorir(r)).toEqual([]);
    // Otra ventana lo sacó antes: no hace nada
    expect(saca(r, x)).toMatchObject({ registro: { length: 1 } });
    // Con la salvación superada, la mitad
    expect(pv(e, 'pj') - pv(saca(e, x, 20), 'pj')).toBe(3);
  });
  it('uno puede hacer caer a otro, que estalla después', () => {
    const e = mata(mesa('2014', [{ de: 'Ice Mephit', x: 1 }, { de: 'Dust Mephit', x: 2, pv: 2 }]));
    const r = saca(e, estallidosAlMorir(e)[0]);
    expect(estallidosAlMorir(r).map((x) => x.instanciaId)).toEqual(['b']);
  });
  it('el que deja cegado, con lo que dura y su salvación al final del turno', () => {
    const e = mata(mesa('2014', [{ de: 'Dust Mephit', x: 1 }]));
    const p = saca(e, estallidosAlMorir(e)[0]).personajes[0];
    expect(p.condiciones).toEqual(['cegado']);
    expect(Object.values(p.detalleCondiciones!)[0]).toMatchObject({ duracion: { tipo: 'tiempo', segundos: 60 }, salvacion: { car: 'con', cd: 10, cuando: 'fin' } });
  });
  it('el barro, solo hasta Mediano; curada antes, no estalla', () => {
    const e = mata(mesa('2014', [{ de: 'Mud Mephit', x: 1 }, { de: 'Hezrou', x: 2 }]));
    expect(estallidosAlMorir(e)[0].objetivos).toEqual(['pj']);
    expect(estallidosAlMorir({ ...e, instancias: e.instancias!.map((i) => ({ ...i, pvActual: 5 })) })).toEqual([]);
  });
  it('con «cada uno tira la suya», al jugador le queda pendiente', () => {
    const e = mata(mesa('2024', [{ de: 'Magmin', x: 1 }], 'a', true));
    const r = saca(e, estallidosAlMorir(e)[0]);
    expect(pv(r, 'pj')).toBe(pv(e, 'pj'));
    const x = r.registro![0];
    expect(x.tipo === 'lanzamiento' && x.lanzamiento.objetivos[0].pendiente).toMatchObject({ tipo: 'salvacion', car: 'des', cd: 11, falla: { dano: 6 } });
  });
});

describe('auras al cambiar el turno', () => {
  const de = (e: Estado, antes = { activo: true, turno: 'a' as string | null, turnoDesde: 7 }) => aurasDelCambio(e, antes);
  it('[2014] ghast: al empezar su turno a 5 pies, envenenado hasta el próximo; superada, inmune', () => {
    const e = pasa(mesa('2014', [{ de: 'Ghast', x: 1 }]), 'pj');
    const [x] = de(e);
    expect(x.objetivos).toEqual(['pj']);
    const mal = saca(e, x).personajes[0];
    expect(mal.condiciones).toEqual(['envenenado']);
    expect(Object.values(mal.detalleCondiciones!)[0].duracion).toMatchObject({ tipo: 'turno', momento: 'inicio' });
    expect(de(pasa(saca(e, x, 20), 'pj', 9), { activo: true, turno: 'a', turnoDesde: 8 })).toEqual([]);
    expect(de(pasa(mesa('2014', [{ de: 'Ghast', x: 3 }]), 'pj'))).toEqual([]);
  });
  it('[2024] remorhaz: al acabar su turno, a todos los de al lado; balor de 2014, al empezarlo', () => {
    const e = pasa(mesa('2024', [{ de: 'Remorhaz', x: 1 }]), 'pj');
    expect(pv(e, 'pj') - pv(saca(e, de(e)[0]), 'pj')).toBe(9);
    const b = pasa(mesa('2014', [{ de: 'Balor', x: 1 }], 'pj'), 'a');
    expect(de(b, { activo: true, turno: 'pj', turnoDesde: 7 }).map((x) => x.objetivos)).toEqual([['pj']]);
    expect(de(pasa(b, 'pj', 9), { activo: true, turno: 'a', turnoDesde: 8 })).toEqual([]);
  });
  it('las que elige la criatura no tocan a los suyos; las demás, sí', () => {
    const sala = pasa(mesa('2024', [{ de: 'Salamander', x: 1 }, { de: 'Goblin Warrior', x: 2 }]), 'b');
    expect(de(sala).map((x) => x.objetivos)).toEqual([['pj']]);
    const rem = pasa(mesa('2024', [{ de: 'Remorhaz', x: 1 }, { de: 'Goblin Warrior', x: 1, y: 1 }]), 'b');
    expect(de(rem)[0].objetivos.sort()).toEqual(['b', 'pj']);
  });
  it('no toca a los suyos cuando el texto los quita', () => {
    // «Any creature other than a troglodyte that starts its turn within 5 feet»
    expect(de(pasa(mesa('2014', [{ de: 'Troglodyte', x: 1 }, { de: 'Troglodyte', x: 2 }]), 'b'))).toEqual([]);
    // «a creature that isn't a demon»: el hezrou es un demonio
    expect(de(pasa(mesa('2014', [{ de: 'Bulezau', x: 1 }, { de: 'Hezrou', x: 2 }]), 'b'))).toEqual([]);
  });
  it('volver atrás no repite nada, y la misma no sale dos veces en el turno', () => {
    const e = pasa(mesa('2014', [{ de: 'Ice Spider Queen', x: 1 }]), 'pj');
    const [x] = de(e), r = saca(e, x);
    expect(pv(r, 'pj')).toBeLessThan(pv(e, 'pj'));
    expect(pv(saca(r, x), 'pj')).toBe(pv(r, 'pj'));
    expect(de(e, { activo: true, turno: 'a', turnoDesde: 20 })).toEqual([]);
  });
  it('sin combate, caída o incapacitada (si su texto lo pide), nada', () => {
    const e = pasa(mesa('2024', [{ de: 'Azer Sentinel', x: 1 }]), 'pj');
    expect(de(e)).toHaveLength(1);
    expect(de({ ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones: ['aturdido'] })) })).toEqual([]);
    expect(de(mata(e))).toEqual([]);
    expect(de({ ...e, encuentro: { ...e.encuentro!, activo: false } })).toEqual([]);
    expect(instancia(e, 'a')).toBeTruthy();
  });
});

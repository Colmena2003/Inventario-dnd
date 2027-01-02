// Lo que dejan los golpes de criatura hasta un turno, con las fichas de los libros.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import { anunciarAtaqueCriatura, aplicarAtaqueCriatura, prepararAtaqueCriatura, resolverAtaqueCriatura } from './ataqueCriatura';
import { maldicionesDe } from './disipar';
import { recursoDe } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { lemaSecuela, secuelasDe, soltarSecuelas } from './secuelas';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

const todas = ([manual, bestias, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();

it('cuáles son, cuándo y hasta cuándo', () => {
  const l = todas.flatMap(({ edicion, ficha }) => ficha.habilidades.flatMap((h) => secuelasDe(h).map((x) =>
    `${ficha.nombre} ${edicion} · ${h.nombre} · ${x.cuando}${x.si ? ` si ${x.si}` : ''}: ${lemaSecuela(x)} (${x.dura ? `${Object.values(x.dura).join(' ')}${x.repite ? ', repite' : ''}` : `${x.momento} ${x.deElla ? 'de ella' : 'suyo'}`})`)));
  expect(l).toMatchInlineSnapshot(`
    [
      "Aboleth 2014 · Enslave · falla si hechizado: Sin reacciones (indefinida)",
      "Adult Black Dragon 2024 · Cloud of Insects · falla: Desventaja en mantener la concentración (fin suyo)",
      "Adult Brass Dragon 2024 · Scorching Sands · falla: Velocidad a la mitad (fin suyo)",
      "Adult Copper Dragon 2024 · Slowing Breath · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Adult Copper Dragon 2024 · Giggling Magic · falla: −1d6 a sus ataques, −1d6 a sus pruebas (fin suyo)",
      "Adult Gold Dragon 2024 · Weakening Breath · falla: Desventaja en pruebas de Fuerza, desventaja en salvaciones de Fuerza, desventaja en ataques con Fuerza, −1d6 a su daño (tiempo 60, repite)",
      "Adult Green Dragon 2024 · Noxious Miasma · falla: −2 a la CA (fin suyo)",
      "Adult White Dragon 2024 · Freezing Burst · falla: Velocidad 0 (fin suyo)",
      "Ancient Black Dragon 2024 · Cloud of Insects · falla: Desventaja en mantener la concentración (fin suyo)",
      "Ancient Brass Dragon 2024 · Scorching Sands · falla: Velocidad a la mitad (fin suyo)",
      "Ancient Copper Dragon 2024 · Slowing Breath · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Ancient Copper Dragon 2024 · Giggling Magic · falla: −1d8 a sus ataques, −1d8 a sus pruebas (fin suyo)",
      "Ancient Gold Dragon 2024 · Weakening Breath · falla: Desventaja en pruebas de Fuerza, desventaja en salvaciones de Fuerza, desventaja en ataques con Fuerza, −1d10 a su daño (tiempo 60, repite)",
      "Ancient Green Dragon 2024 · Noxious Miasma · falla: −2 a la CA (fin suyo)",
      "Ancient White Dragon 2024 · Freezing Burst · falla: Velocidad 0 (fin suyo)",
      "Animal Lord (Hunter) 2024 · Animal Spirit · siempre: Quien le ha dado tiene ventaja al atacarle (inicio de ella)",
      "Animal Lord (Sage) 2024 · Animal Spirit · siempre: Desventaja en sus ataques, desventaja en sus pruebas de característica (fin suyo)",
      "Arch-hag 2024 · Crackling Wave · siempre: Sin reacciones (fin de ella)",
      "Balor 2024 · Lightning Blade · impacta: Sin reacciones (inicio de ella)",
      "Beholder 2024 · Eye Rays: 4: Slowing Ray · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Beholder 2024 · Eye Rays: 5: Enervation Ray · falla si envenenado: No recupera PV (fin suyo)",
      "Beholder Zombie 2024 · Eye Rays: 3: Enervation Ray · falla si envenenado: No recupera PV (fin suyo)",
      "Berserker Commander 2024 · Javelin · impacta: −5 pies de velocidad (inicio de ella)",
      "Berserker Commander 2024 · Javelin (a distancia) · impacta: −5 pies de velocidad (inicio de ella)",
      "Blue Slaad 2014 · Claw · falla: No recupera PV (indefinida)",
      "Blue Slaad 2024 · Mutating Claw · falla: No recupera PV, sus PV máximos bajan 10 (3d6) cada 24 horas (indefinida)",
      "Copper Dragon Wyrmling 2024 · Slowing Breath · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Cyclops Oracle 2024 · Flash of Light · impacta: Desventaja en sus ataques (fin de ella)",
      "Death Cultist 2024 · Dread Scythe · impacta: No recupera PV (fin suyo)",
      "Death Tyrant 2024 · Eye Rays: 4: Slowing Ray · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Death Tyrant 2024 · Eye Rays: 5: Enervation Ray · falla si envenenado: No recupera PV (fin suyo)",
      "Dire Worg 2024 · Bite · impacta si envenenado: No recupera PV (inicio de ella)",
      "Elemental Cataclysm 2024 · Cataclysmic Event: 2: Freezing Waves · siempre: Velocidad 0 (fin suyo)",
      "Ettin 2024 · Morningstar · impacta: Desventaja en su siguiente ataque (fin suyo)",
      "Fire Giant 2024 · Hammer Throw · impacta: Desventaja en su siguiente ataque (fin suyo)",
      "Frost Giant 2024 · Great Bow · impacta: −10 pies de velocidad (fin suyo)",
      "Gold Dragon Wyrmling 2024 · Weakening Breath · falla: Desventaja en pruebas de Fuerza, desventaja en salvaciones de Fuerza, desventaja en ataques con Fuerza, −1d4 a su daño (tiempo 60, repite)",
      "Ice Devil 2024 · Ice Spear · impacta: −10 pies de velocidad, sin reacciones, sin acción adicional, en su turno, o se mueve o hace una acción, no las dos (fin suyo)",
      "Ice Devil 2024 · Ice Spear (a distancia) · impacta: −10 pies de velocidad, sin reacciones, sin acción adicional, en su turno, o se mueve o hace una acción, no las dos (fin suyo)",
      "Kuo-toa Monitor 2014 · Unarmed Strike · impacta: Sin reacciones (fin de ella)",
      "Kuo-toa Monitor 2024 · Bone Whip · impacta: Sin ataques de oportunidad (inicio de ella)",
      "Lacedon Ghoul 2024 · Icy Bite · impacta: −5 pies de velocidad (inicio de ella)",
      "Lamia 2014 · Intoxicating Touch · impacta: Desventaja en sus pruebas de característica, desventaja en sus salvaciones de SAB (tiempo 3600)",
      "Mummy Lord 2014 · Rotting Fist · falla: No recupera PV, sus PV máximos bajan 10 (3d6) cada 24 horas (indefinida)",
      "Mummy Lord 2024 · Rotting Fist · impacta: No recupera PV, sus PV máximos bajan 10 (3d6) cada 24 horas (indefinida)",
      "Pit Fiend 2014 · Bite · falla si envenenado: No recupera PV (indefinida)",
      "Pit Fiend 2024 · Bite · falla si envenenado: No recupera PV (indefinida)",
      "Psychic Gray Ooze 2024 · Pseudopod · impacta: Desventaja en sus salvaciones de INT (fin de ella)",
      "Roper 2014 · Tendril · impacta si agarrado: Desventaja en pruebas de Fuerza, desventaja en sus salvaciones de FUE (indefinida)",
      "Sahuagin Baron 2024 · Fiendish Blood · falla: −10 pies de velocidad, no le vale ser invisible (descanso corto)",
      "Spectator 2024 · Eye Rays: 1: Confusion Ray · falla: Sin reacciones (fin suyo)",
      "Sphinx of Secrets 2024 · Curse of the Riddle · falla: Desventaja en sus ataques, desventaja en sus pruebas de característica (indefinida)",
      "Umber Hulk 2024 · Confusing Gaze · falla: Sin reacciones (inicio de ella)",
      "Violet Fungus Necrohulk 2024 · Spore Bomb · falla si envenenado: No recupera PV (inicio de ella)",
      "Warrior Commander 2024 · Greatsword: Sap · impacta: Desventaja en su siguiente ataque (inicio de ella)",
      "Warrior Commander 2024 · Longbow · impacta: −10 pies de velocidad (fin suyo)",
      "Young Copper Dragon 2024 · Slowing Breath · falla: Velocidad a la mitad, sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Young Gold Dragon 2024 · Weakening Breath · falla: Desventaja en pruebas de Fuerza, desventaja en salvaciones de Fuerza, desventaja en ataques con Fuerza, −1d6 a su daño (tiempo 60, repite)",
      "Giant Rat (Diseased) 2014 · Bite · falla: Solo recupera PV con magia, sus PV máximos bajan 3 (1d6) cada 24 horas (indefinida)",
      "Guthash 2014 · Bite · falla: Solo recupera PV con magia, sus PV máximos bajan 3 (1d6) cada 24 horas (indefinida)",
      "Swarm of Ravens 2024 · Cacophony · falla si ensordecido: Desventaja en sus ataques, desventaja en sus pruebas de característica (inicio de ella)",
      "Bariaur Wanderer 2014 · Barbed Javelin · impacta: −10 pies de velocidad (inicio de ella)",
      "Bariaur Wanderer 2014 · Barbed Javelin (a distancia) · impacta: −10 pies de velocidad (inicio de ella)",
      "Bearded Devil 2014 · Beard · falla si envenenado: No recupera PV (indefinida)",
      "Bearded Devil 2024 · Beard · impacta si envenenado: No recupera PV (inicio de ella)",
      "Bheur Hag 2014 · Frost Shard · impacta: −10 pies de velocidad (inicio de ella)",
      "Bone Devil 2024 · Infernal Sting · impacta si envenenado: No recupera PV (inicio de ella)",
      "Dretch 2014 · Fetid Cloud · falla si envenenado: Sin reacciones, en su turno, o acción o acción adicional, no las dos (inicio suyo)",
      "Dretch 2024 · Fetid Cloud · falla si envenenado: Sin reacciones, en su turno, o acción o acción adicional, no las dos (fin suyo)",
      "Fate Hag 2014 · Shears · impacta: Desventaja en sus ataques (fin de ella)",
      "Harvester Devil 2024 · Confounding Ray · impacta: Sin ataques de oportunidad (inicio de ella)",
      "Hobgoblin Warlord 2024 · Javelin · impacta: −10 pies de velocidad (inicio de ella)",
      "Hobgoblin Warlord 2024 · Javelin (a distancia) · impacta: −10 pies de velocidad (inicio de ella)",
      "Incarnation of Transience 2024 · Miasmic Globule · impacta: −10 pies de velocidad (fin de ella)",
      "Lampad 2014 · Chill Touch (Cantrip) · impacta: No recupera PV (inicio de ella)",
      "Leprechaun 2014 · Cobbler's Hammer · impacta: Velocidad a la mitad (inicio de ella)",
      "Lightning Hulk 2014 · Arc Lightning · impacta: Sin reacciones (inicio suyo)",
      "Lightning Hulk 2014 · Arc Lightning (a distancia) · impacta: Sin reacciones (inicio suyo)",
      "Master of Cruelties 2014 · Captivating Presence · falla si hechizado: Velocidad 0 (indefinida)",
      "Merfolk Skirmisher 2024 · Ocean Spear · impacta: −10 pies de velocidad (fin suyo)",
      "Merfolk Skirmisher 2024 · Ocean Spear (a distancia) · impacta: −10 pies de velocidad (fin suyo)",
      "Nilbog 2014 · Mocking Word · falla: Desventaja en su siguiente ataque (fin suyo)",
      "Noggle Wild Mage 2024 · Befuddling Ray · impacta: Resta 1d4 a su siguiente salvación (fin de ella)",
      "Steam Mephit 2024 · Steam Breath · falla: −10 pies de velocidad (fin de ella)",
      "Tlacatecolo 2014 · Plague Winds (Fiend Form Only; Recharge 5-6) · falla si envenenado: No recupera PV (indefinida)",
      "Worg 2024 · Bite · impacta: El siguiente ataque contra él tiene ventaja (inicio de ella)",
      "Aberrant Spirit (Slaad) 2014 · Claws · impacta: No recupera PV (inicio de ella)",
      "Aberrant Spirit (Slaad) 2024 · Claw · impacta: No recupera PV (inicio de ella)",
      "Giant Insect (Spider) 2024 · Web Bolt · impacta: Velocidad 0 (inicio de ella)",
      "Mummy 2014 · Rotting Fist · falla: No recupera PV, sus PV máximos bajan 10 (3d6) cada 24 horas (indefinida)",
      "Mummy 2024 · Rotting Fist · impacta: No recupera PV, sus PV máximos bajan 10 (3d6) cada 24 horas (indefinida)",
      "Reanimated Companion 2024 · Dreadful Swipe · impacta: Sin ataques de oportunidad (inicio suyo)",
    ]
  `);
});

const ORDEN = { activo: true, ronda: 1, turnoDesde: 1 };
function mesa(n: string, mas: object = {}, combate = true) {
  const ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === '2024')!.ficha, e = heroe('clase:fighter', 20, undefined, { agotamiento: 0, ...mas }), yo = e.personajes[0].id;
  const r = {
    ...e, objetos: [], bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i', criaturaId: 'c', nombre: n, pvActual: 100, pvMax: 100, condiciones: [], creada: 1 }], registro: [],
    ...(combate ? { encuentro: { ...ORDEN, turno: 'i', orden: [{ id: 'i', tipo: 'criatura', iniciativa: 20, desempate: 0 }, { id: yo, tipo: 'personaje', iniciativa: 5, desempate: 0 }] } } : {}),
  } as unknown as Estado;
  return { e: r, yo };
}
/** Usa esa acción con el d20 en `cara`; los demás dados, en 1. */
function usa(e: Estado, yo: string, nombre: string, cara: number) {
  const h = e.bestiario![0].habilidades.find((x) => x.nombre === nombre)!;
  const r = prepararAtaqueCriatura(e, { instanciaId: 'i', habilidadId: h.id, objetivos: [yo] }, (c) => (c === 20 ? cara : 1));
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, entrada: { id: 'r', fecha: 55, autor: 'DM', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as EntradaRegistro };
}
const deja = (e: Estado) => (e.personajes[0].efectos ?? []).flatMap((x) => x.modificadores.map((m) => m.objetivo));
const con = (e: Estado, yo: string, nombre: string, cara: number) => { const x = usa(e, yo, nombre, cara); return aplicarAtaqueCriatura(e, x.plan, x.entrada); };
const seguidas = (e: Estado) => cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false);

describe('al golpear', () => {
  it('si da, lo deja hasta ese turno; si falla o fuera de combate, no', () => {
    const { e, yo } = mesa('Frost Giant');
    const r = con(e, yo, 'Great Bow', 19);
    expect(r.personajes[0].efectos?.[0]).toMatchObject({ nombre: 'Great Bow', lanzadorId: 'i', modificadores: [{ objetivo: 'velocidad', valor: -10 }], duracion: { tipo: 'turno', momento: 'fin', de: yo } });
    expect(hoja(r, r.personajes[0]).velocidad.caminar.total).toBe(hoja(e, e.personajes[0]).velocidad.caminar.total - 10);
    expect(deja(con(e, yo, 'Great Bow', 2))).toEqual([]);
    const fuera = mesa('Frost Giant', {}, false);
    expect(deja(con(fuera.e, fuera.yo, 'Great Bow', 19))).toEqual([]);
  });
  it('Balor: se queda sin reacción', () => {
    const { e, yo } = mesa('Balor');
    expect(recursoDe(con(e, yo, 'Lightning Blade', 19), yo, 'reaccion').quedan).toBe(0);
  });
  it('a quien es inmune al veneno no le impide curarse', () => {
    const { e, yo } = mesa('Bone Devil'), r = con(e, yo, 'Infernal Sting', 19);
    expect(deja(r)).toEqual(['sinCuracion']);
    const inmune = { ...e, personajes: [{ ...e.personajes[0], efectos: [{ id: 'x', nombre: 'X', duracion: { tipo: 'manual' }, modificadores: [{ objetivo: 'inmuneCondicion', texto: 'envenenado' }] }] }] } as unknown as Estado;
    const q = con(inmune, yo, 'Infernal Sting', 19);
    expect(deja(q)).toEqual(['inmuneCondicion']);
    // Y tampoco se le pone la condición, que antes se le ponía aunque no le hiciera nada
    expect([r.personajes[0].condiciones, q.personajes[0].condiciones]).toEqual([['envenenado'], []]);
  });
  it('si una reacción hace fallar el golpe que esperaba, no deja nada', () => {
    const { e, yo } = mesa('Frost Giant'), x = usa(e, yo, 'Great Bow', 19);
    const espera = anunciarAtaqueCriatura(e, x.plan, x.entrada, 99, { [yo]: [] } as never);
    expect(deja(espera)).toEqual([]);
    expect(deja(resolverAtaqueCriatura(espera, 'r'))).toEqual(['velocidad']);
    const falla = { ...espera, registro: espera.registro!.map((y) => (y.tipo === 'lanzamiento' ? { ...y, lanzamiento: { ...y.lanzamiento, espera: { ...y.lanzamiento.espera!, detalle: y.lanzamiento.espera!.detalle.map((d) => ({ ...d, impacta: false })) } } } : y)) } as Estado;
    expect(deja(resolverAtaqueCriatura(falla, 'r'))).toEqual([]);
  });
});

describe('con salvación', () => {
  it('ya tirada: al fallar, y «Failure or Success» siempre', () => {
    const d = mesa('Adult White Dragon'), h = mesa('Arch-hag');
    expect(deja(con(seguidas(d.e), d.yo, 'Freezing Burst', 1))).toEqual(['velocidadCero']);
    expect(deja(con(seguidas(d.e), d.yo, 'Freezing Burst', 20))).toEqual([]);
    for (const cara of [1, 20]) expect(deja(con(seguidas(h.e), h.yo, 'Crackling Wave', cara))).toEqual(['reacciones']);
  });
  it('si la tira cada uno, va en su rama', () => {
    const d = mesa('Adult White Dragon'), h = mesa('Arch-hag');
    const ramas = (x: typeof d, n: string) => { const p = usa(x.e, x.yo, n, 1).plan.tarjeta.objetivos[0].pendiente as unknown as Record<'falla' | 'supera', { efectos?: unknown[] }>; return [p.falla.efectos?.length ?? 0, p.supera.efectos?.length ?? 0]; };
    expect(ramas(d, 'Freezing Burst')).toEqual([1, 0]);
    expect(ramas(h, 'Crackling Wave')).toEqual([1, 1]);
  });
});

describe('lo que dura más', () => {
  const de = (n: string, accion: string, ed: string, superada = false) => {
    const { e: base, yo } = mesa('Frost Giant', {}, false), ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha;
    const e = seguidas({ ...base, bestiario: [{ ...ficha, id: 'c' }] } as unknown as Estado), h = ficha.habilidades.find((x) => x.nombre === accion)!;
    // El ataque da siempre; la salvación, según se diga
    let d20 = 0;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i', habilidadId: h.id, objetivos: [yo], ...(h.tipo === 'reaccion' ? { reaccion: true } : {}) }, (c) => (c === 20 ? (h.ataque?.tirada && !d20++ ? 19 : superada ? 20 : 1) : 1));
    if (!r.ok) throw new Error(r.motivo);
    return aplicarAtaqueCriatura(e, r.plan, { id: 'r', fecha: 55, autor: 'DM', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as EntradaRegistro);
  };
  it.each([
    ['Mummy', 'Rotting Fist', '2014', 'sinCuracion,nota|'], ['Mummy', 'Rotting Fist', '2024', 'sinCuracion,nota|'], ['Mummy Lord', 'Rotting Fist', '2014', 'sinCuracion,nota|'], ['Blue Slaad', 'Claw', '2014', 'sinCuracion|'], ['Blue Slaad', 'Mutating Claw', '2024', 'sinCuracion,nota|'],
    ['Pit Fiend', 'Bite', '2014', 'sinCuracion|envenenado'], ['Pit Fiend', 'Bite', '2024', 'sinCuracion|envenenado'], ['Bearded Devil', 'Beard', '2014', 'sinCuracion|envenenado'], ['Lamia', 'Intoxicating Touch', '2014', 'desventaja,desventaja|'], ['Sphinx of Secrets', 'Curse of the Riddle', '2024', 'desventaja,desventaja|'],
    ['Adult Gold Dragon', 'Weakening Breath', '2024', 'desventaja,desventaja,desventaja,dano|'], ['Aboleth', 'Enslave', '2014', 'reacciones|hechizado'], ['Roper', 'Tendril', '2014', 'desventaja,desventaja|agarrado,apresado'], ['Sahuagin Baron', 'Fiendish Blood', '2024', 'velocidad|'],
  ])('%s: %s (%s), también fuera de combate', (n, accion, ed, sale) => {
    const r = de(n, accion, ed);
    expect(`${deja(r)}|${r.personajes[0].condiciones}`).toBe(sale);
  });
  it('la salvación que se repite, y al superar la primera, nada', () => {
    expect(de('Adult Gold Dragon', 'Weakening Breath', '2024').personajes[0].efectos?.[0]).toMatchObject({ duracion: { tipo: 'tiempo', segundos: 60 }, salvacion: { car: 'fue', cuando: 'fin' } });
    expect(deja(de('Adult Gold Dragon', 'Weakening Breath', '2024', true))).toEqual([]);
    expect(deja(de('Pit Fiend', 'Bite', '2024', true))).toEqual([]);
  });
  it('la maldición de una momia la quita Remove Curse; el veneno, no', () => {
    const [m, p] = [de('Mummy', 'Rotting Fist', '2014'), de('Pit Fiend', 'Bite', '2014')];
    expect([m, p].map((x) => maldicionesDe(x, x.personajes[0].id).map((y) => y.nombre))).toEqual([['Rotting Fist'], []]);
  });
  it('lo que cuelga del veneno se va cuando se lo curan, con cualquier acción', () => {
    const r = de('Pit Fiend', 'Bite', '2024'), yo = r.personajes[0].id;
    expect(deja(soltarSecuelas(r))).toEqual(['sinCuracion']);
    const sano = aplicarAccion(r, { tipo: 'condiciones', personajeId: yo, quitar: ['envenenado'], id: 'q', fecha: 60, quien: { rol: { tipo: 'dm' } } } as never);
    expect(sano.personajes[0].condiciones).toEqual([]);
    expect(deja(sano)).toEqual([]);
  });
});

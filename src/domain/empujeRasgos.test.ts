// Empujar, atraer, cambiar de sitio y las acciones ya pagadas de los rasgos: lo que dice cada texto llega a su tarjeta.
import { describe, expect, it } from 'vitest';
import { accion, aplicarAccion } from './acciones';
import { con, DM, dote, opcion, pasaTurno, trasgo, usar, yo } from './dotePrueba';
import { empujeDeTexto, tallaMayor } from './empuje';
import { economiaDe } from './economia';
import { prepararForcejeo } from './forcejeo';
import { heroe } from './heroePrueba';
import { ajustarUsosPorNivel, prepararRasgo } from './rasgosAuto';
import opciones from '../data/compendio/opciones.json';
import type { Estado, HabilidadPj } from './tipos';

const preparar = (e: Estado, id?: string, extra: object = {}, dado = 1) => {
  const o = opcion(e, id);
  return prepararRasgo(e, { personajeId: yo(e).id, habilidadId: 'dote', opcion: o.id, ...(o.objetivos === 'enemigo' ? { criaturas: ['i1'] } : { objetivoId: o.objetivos === 'yo' ? yo(e).id : e.personajes[1].id }), ...extra }, {}, () => dado);
};
const tarjeta = (...a: Parameters<typeof preparar>) => { const r = preparar(...a); if (!r.ok) throw new Error(r.motivo); return r.plan.tarjeta; };

describe('empujeDeTexto', () => {
  it.each([
    ['On a failed save, the creature takes 2d8 force damage and is pushed up to 10 feet away from you.', { pies: 10 }],
    ['the attacker is pushed in a straight line up to 20 feet away from you', { pies: 20 }],
    ['If the target is Large or smaller, it must succeed or be pushed up to 15 feet directly away from you.', { pies: 15, tamanoMax: 'grande' }],
    ['On a failed save, you pull the creature up to 25 feet directly toward you to an unoccupied space', { pies: 25, atraer: true }],
    ['On a failed save, you can move the target up to 10 feet toward or away from you', { pies: 10, ambos: true }],
    ['A creature is pushed 15 feet straight away from you and has the Prone condition', { pies: 15 }],
  ])('%s', (t, x) => expect(empujeDeTexto(t)).toEqual(x));
  it('expulsar, frenar o moverse uno mismo no es empujar', () => {
    for (const t of ["it can't willingly move to a space within 30 feet of you", "a creature can't willingly move more than 30 feet away from you", 'If you move at least 10 feet in a straight line'])
      expect(empujeDeTexto(t)).toBeUndefined();
  });
  it('«no more than one size larger»', () => { expect([tallaMayor('pequeño'), tallaMayor('mediano'), tallaMayor('gargantuesco')]).toEqual(['mediano', 'grande', 'gargantuesco']); });
});

describe('Dotes que empujan', () => {
  it('[2024 y 2014] Telekinetic: 5 pies «toward you or away from you», a quien falle', () => {
    for (const ed of ['2014', '2024'] as const) expect(tarjeta(con('Telekinetic', ed)), ed).toMatchObject({ empujeAlFallar: { pies: 5, ambos: true } });
  });
  it('[2024 y 2014] Crusher: 5 pies a la casilla que elija, una vez por turno y sin salvación', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = con('Crusher', ed), t = tarjeta(e, 'empuje');
      expect(t).toMatchObject({ empuje: { pies: 5, libre: true, tamanoMax: 'grande' }, objetivos: [{ personajeId: 'i1' }] });
      expect(t.empujeAlFallar).toBeUndefined();
      expect(opcion(usar(e, 'empuje'), 'empuje').bloqueo).toBeTruthy();
    }
  });
  it('[2024] Charger 10 pies, Shield Master y Tavern Brawler 5', () => {
    expect(tarjeta(con('Charger', '2024'), 'empuje').empuje).toEqual({ pies: 10, tamanoMax: 'grande' });
    expect(tarjeta(con('Shield Master', '2024'), 'empujar').empujeAlFallar).toEqual({ pies: 5 });
    expect(tarjeta(con('Tavern Brawler', '2024')).empuje).toEqual({ pies: 5 });
  });
  it('[2014] Strike of the Giants, piedra: 10 pies; nube: no te ve hasta que le ataques', () => {
    const e = con('Strike of the Giants', '2014');
    expect(tarjeta(e, 'stone').empujeAlFallar).toEqual({ pies: 10 });
    expect(trasgo(usar(e, 'cloud')).efectos).toEqual(expect.arrayContaining([expect.objectContaining({ nombre: 'No te ve', contra: { ventaja: true, desventajaSuya: true, unaVez: true } })]));
    expect(trasgo(usar(e, 'cloud', {}, 20)).efectos ?? []).toEqual([]);
  });
  it('[2014] Gift of the Gem Dragon: se lee de su texto', () => { expect(tarjeta(con('Gift of the Gem Dragon', '2014')).empujeAlFallar).toEqual({ pies: 10 }); });
});

it('Rasgos de clase con salvación: Storm\'s Fury 20 pies, Wrath of the Sea 15 (Grande o menor)', () => {
  for (const [c, s, n, re, x] of [['clase:sorcerer', 'subclase:sorcerer-storm-xge', 18, /storm's fury/i, { pies: 20 }], ['clase:druid-2024', 'subclase:druid-sea-2024', 14, /wrath of the sea/i, { pies: 15, tamanoMax: 'grande' }]] as const) {
    const base = heroe(c, n, s), e = { ...ajustarUsosPorNivel(base, base.personajes[0].id), bestiario: con('Tough', '2024').bestiario, instancias: con('Tough', '2024').instancias };
    const h = yo(e).habilidades!.find((y) => re.test(y.nombre))!;
    const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: h.id, criaturas: ['i1'] }, {}, () => 1);
    expect(r.ok && r.plan.tarjeta.empujeAlFallar, h.nombre).toEqual(x);
  }
});

describe('Cambiar de sitio', () => {
  it('[2024] Emerald Enclave Fledgling: con un aliado a 5 pies que no esté incapacitado', () => {
    const e = con('Emerald Enclave Fledgling', '2024');
    // Con su fila en la tarjeta, que es donde sale el botón
    expect(tarjeta(e)).toMatchObject({ cambiaSitio: e.personajes[1].id, objetivos: [{ personajeId: e.personajes[1].id }] });
    expect(preparar({ ...e, fichas: e.fichas!.map((f) => (f.actorId === e.personajes[1].id ? { ...f, y: 12 } : f)) })).toMatchObject({ ok: false });
    expect(preparar({ ...e, personajes: e.personajes.map((p, i) => (i === 1 ? { ...p, condiciones: ['Incapacitado'] } : p)) })).toMatchObject({ ok: false });
  });
  it('Bait and Switch, en las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      const x = (opciones as { id: string; nombre: string; version: string; descripcion: string }[]).find((o) => o.nombre === 'Bait and Switch' && o.version === ed)!;
      const e = con('Tough', ed, { otras: [{ id: 'm', nombre: x.nombre, tipo: 'clase', compendioId: x.id, descripcion: x.descripcion } as HabilidadPj] });
      const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: 'm', objetivoId: e.personajes[1].id }, {}, () => 1);
      expect(r.ok ? r.plan.tarjeta.cambiaSitio : r.motivo, ed).toBe(e.personajes[1].id);
    }
  });
  it('[2014] Strixhaven Mascot: con su familiar a 60 pies; otra vez, con un espacio de nivel 2 o más', () => {
    const e0 = con('Strixhaven Mascot', '2014', { clase: 'wizard' });
    expect(preparar(e0, 'cambio')).toEqual({ ok: false, motivo: 'Tu familiar no está en juego' });
    const ef = { id: 'fam', nombre: 'Find Familiar', modificadores: [], duracion: { tipo: 'indefinida' }, invoca: { cuantas: 1, ficha: { nombre: 'Mascota' }, puesta: true } };
    const e = {
      ...e0, personajes: [{ ...yo(e0), efectos: [ef] }, ...e0.personajes.slice(1)],
      instancias: [...e0.instancias!, { id: 'i2', criaturaId: 'c', nombre: 'Mascota', ca: 10, pvActual: 5, pvMax: 5, condiciones: [], invocada: { personajeId: yo(e0).id, efectoId: 'fam' } }],
      fichas: [...e0.fichas!, { id: 'fi2', escenaId: 's', actorId: 'i2', x: 10, y: 5 }],
    } as unknown as Estado;
    const x = usar(e, 'cambio');
    expect(x.fichas!.find((f) => f.actorId === yo(e).id)).toMatchObject({ x: 10, y: 5 });
    expect(dote(x).usos).toBe(0);
    // Sin usos, el espacio; y de nivel 1 no vale
    const y = usar(x, 'cambio-espacio');
    expect(yo(y).espaciosUsados?.[1]).toBe(1);
    expect(preparar(x, 'cambio-espacio', { espacio: { nivel: 1 } })).toMatchObject({ ok: false });
  });
});

describe('Acciones que paga una dote', () => {
  it.each([['Shield Master', '2014', 'empujar', { comun: 'empujar' }], ['Shield Master', '2014', 'derribar', { comun: 'derribar' }], ['Charger', '2014', 'empujar-10', { comun: 'empujar', pies: 10 }],
    ['Tavern Brawler', '2014', undefined, { comun: 'agarrar' }], ['Grappler', '2024', undefined, { comun: 'agarrar' }], ['Spell Subterfuge', '2024', undefined, { comun: 'esconderse' }]] as const)('[%s %s] %s', (n, ed, id, x) => {
    expect(tarjeta(con(n, ed), id).pide).toEqual(x);
  });
  it('[2014] Empujar con carrerilla llega a 10 pies, y se queda corto si hay alguien detrás', () => {
    const e = con('Charger', '2014');
    let n = 0;
    const r = prepararForcejeo(e, yo(e).id, 'empujar', 'i1', true, () => (n++ ? 1 : 20), 10);
    expect(r.ok && r.plan.consecuencia).toMatchObject({ cambios: ['Retrocede 10 pies'], mueve: { a: { x: 8, y: 5 } } });
    const lleno = { ...e, fichas: e.fichas!.map((f) => (f.actorId === e.personajes[1].id ? { ...f, x: 8, y: 5 } : f)) };
    n = 0;
    const s = prepararForcejeo(lleno, yo(e).id, 'empujar', 'i1', true, () => (n++ ? 1 : 20), 10);
    expect(s.ok && s.plan.consecuencia).toMatchObject({ cambios: ['Retrocede 5 pies'], mueve: { a: { x: 7, y: 5 } } });
  });
  it('Esconderse ya pagado no gasta otra acción', () => {
    const e = con('Spell Subterfuge', '2024');
    const hacer = (extra: object) => aplicarAccion(e, accion({ tipo: 'accion-comun', actorId: yo(e).id, comun: 'esconderse', entrada: { id: 'r', fecha: 1, autor: 'x', tipo: 'mensaje', texto: '' }, extra } as never, DM, 6));
    expect(economiaDe(hacer({ pagado: true }), yo(e).id).accion).toBeFalsy();
    expect(economiaDe(hacer({}), yo(e).id).accion).toBeTruthy();
  });
});

describe('Lo demás que se hacía a mano', () => {
  it('[2024] Greater Aberrant Mark: lo que sale va a otro como fuerza, y con CON, a tus PV temporales', () => {
    const e = con('Greater Aberrant Mark', '2024'), con_ = 2;
    const x = usar(e, 'dos', {}, 4);
    expect(yo(x).pvTemporales).toBe(8 + con_);
    expect(trasgo(x).pvActual).toBe(60 - 8);
  });
  it('[2024] Greater Mark of Hospitality: quita un nivel de agotamiento a cada uno', () => {
    const e0 = con('Greater Mark of Hospitality', '2024'), e = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, agotamiento: 2 })) };
    const x = usar(e, undefined, { objetivoId: yo(e).id, tambien: [e.personajes[1].id] });
    expect(x.personajes.slice(0, 3).map((p) => p.agotamiento)).toEqual([1, 1, ...(e.personajes[2] ? [2] : [])]);
  });
  it('[2024] Greater Mark of Passage: hasta dos, 30 pies cada uno', () => {
    const e = con('Greater Mark of Passage', '2024'), dos = e.personajes.slice(1, 3).map((p) => p.id);
    expect(tarjeta(e, undefined, { objetivoId: dos[0], tambien: dos.slice(1) })).toMatchObject({ teleporta: 30, objetivos: dos.map((personajeId) => ({ personajeId })) });
  });
  it('[2014] Dragon Fear: al recibir daño repite la salvación, y al superarla deja de estar asustado', () => {
    const e = usar(con('Dragon Fear', '2014', { nivel: 5, otras: [] }), undefined, {}, 1);
    const i = trasgo(e);
    expect(i.condiciones).toContain('Asustado');
    const ef = i.efectos!.find((y) => y.alDano === 'salva')!;
    expect(ef.salvacion).toMatchObject({ car: 'sab', cuando: 'dano' });
    expect(Object.values(i.detalleCondiciones ?? {})[0]?.lanzamientoId).toBe(ef.lanzamientoId);
  });
  it('Shield Master: interponer el escudo devuelve el daño de la salvación de DES superada, una vez', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = con('Shield Master', ed), id = yo(e0).id;
      expect(opcion(e0, 'interponer').bloqueo).toBeTruthy();
      const t = (supera: boolean, car = 'des') => ({ ...e0, registro: [{ id: 'l', fecha: 1, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { nombre: 'Aliento', tiradas: [], objetivos: [{ personajeId: id, nombre: 'x', cambios: [], salvacion: { car, cd: 13, total: 15, supera } }], golpes: [{ personajeId: id, nombre: 'x', n: 14, supera, pvAntes: 64, pvDespues: 50, pvMax: 100 }] } }] }) as unknown as Estado;
      expect(opcion(t(false), 'interponer').bloqueo).toBeTruthy();
      expect(opcion(t(true, 'con'), 'interponer').bloqueo).toBeTruthy();
      expect(yo(usar(t(true), 'interponer')).pvActual).toBe(64);
    }
  });
  it('[2024] Harper Teamwork: solo quita la condición de la que se ha librado', () => {
    const e0 = con('Harper Teamwork', '2024'), e = { ...e0, personajes: e0.personajes.map((p, i) => (i === 1 ? { ...p, condiciones: ['Asustado', 'Paralizado'] } : p)) };
    expect(usar(e, 'voluntad').personajes[1].condiciones).toEqual(['Paralizado']);
  });
  it('[2024] Boon of Terror: el que falla huye lo que queda de su turno', () => {
    const e = usar(pasaTurno(con('Boon of Terror', '2024')));
    expect(trasgo(e).efectos?.map((x) => x.nombre)).toEqual(['Huye']);
    expect(trasgo(pasaTurno(e, 12)).efectos ?? []).toEqual([]);
  });
});

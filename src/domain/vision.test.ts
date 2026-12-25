import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { poligonoVisible, type Muro } from './muros';
import { migrar } from './objetos';
import { fijarReloj } from './reloj';
import type { Estado, Objeto } from './tipos';
import {
  campoDeVision, fichaVista, lucesDeActor, luzDeEfecto, luzDeObjeto, luzDeTexto, luzEn, motivoLuz, nivelAmbiente, sentidosDe, sentidosDeTexto,
  conLuzHecha, LUCES_HECHAS, luzHecha, vistoEn, type Campo, type EscenaVision,
} from './vision';

const caja = { x0: 0, y0: 0, x1: 30, y1: 30 };
const pared: Muro = { id: 'm1', p: [10, 0, 10, 30] };
const ojoEn = (o: { x: number; y: number }, muros: Muro[], extra: Partial<Campo['ojos'][number]> = {}) =>
  ({ actorId: 'a', o, temblor: 0, vista: poligonoVisible(o, muros, 'vista', caja), ...extra });

describe('luces: de dónde salen', () => {
  it('lee la luz del texto de 5etools y del de los libros en español', () => {
    expect(luzDeTexto('A torch burns for 1 hour, providing bright light in a 20-foot radius and dim light for an additional 20 feet.')).toEqual({ brillante: 20, tenue: 40 });
    expect(luzDeTexto('A Bullseye Lantern burns Oil as fuel to cast Bright Light in a 60-foot Cone and Dim Light for an additional 60 feet.')).toEqual({ brillante: 60, tenue: 120, angulo: 60 });
    expect(luzDeTexto('Emite luz brillante en un radio de 15 pies y luz tenue otros 30 pies.')).toEqual({ brillante: 15, tenue: 45 });
    expect(luzDeTexto('Una espada larga.')).toBeNull();
  });

  it('reconoce los objetos de siempre por su nombre, en inglés y en español', () => {
    expect(luzDeObjeto({ nombre: 'Torch' })).toEqual({ brillante: 20, tenue: 40 });
    expect(luzDeObjeto({ nombre: 'Antorcha' })).toEqual({ brillante: 20, tenue: 40 });
    expect(luzDeObjeto({ nombre: 'Hooded Lantern' })).toEqual({ brillante: 30, tenue: 60 });
    expect(luzDeObjeto({ nombre: 'Vela' })).toEqual({ brillante: 5, tenue: 10 });
    expect(luzDeObjeto({ nombre: 'Gema rara', descripcion: 'It sheds bright light in a 30-foot radius and dim light for an additional 30 feet.' })).toEqual({ brillante: 30, tenue: 60 });
    expect(luzDeObjeto({ nombre: 'Clampara' })).toBeNull();
  });

  it('y los conjuros de luz por el nombre del efecto', () => {
    expect(luzDeEfecto('Light')).toEqual({ brillante: 20, tenue: 40 });
    expect(luzDeEfecto('Luz del día')).toEqual({ brillante: 60, tenue: 120 });
    expect(luzDeEfecto('Llama continua')).toEqual({ brillante: 20, tenue: 40 });
    expect(luzDeEfecto('Lightning Bolt')).toBeNull();
    expect(luzDeEfecto('Bendición')).toBeNull();
  });

  it('valida las luces que pone el Máster', () => {
    expect(motivoLuz({ id: 'a', x: 1, y: 1, brillante: 20, tenue: 40 })).toBeNull();
    expect(motivoLuz({ id: 'a', x: 1, y: 1, brillante: 0, tenue: 0 })).toMatch(/no alumbra/);
    expect(motivoLuz({ id: 'a', x: 1, y: 1, brillante: 20, tenue: 40, color: 'rojo' })).toMatch(/no es válida/);
  });
});

describe('luz de la escena', () => {
  it('de día, en penumbra, a oscuras o según la hora', () => {
    expect(nivelAmbiente(undefined, 0)).toBe('brillante');
    expect(nivelAmbiente('oscuridad', 12 * 3600)).toBe('oscuridad');
    expect(nivelAmbiente('reloj', 12 * 3600)).toBe('brillante');
    expect(nivelAmbiente('reloj', 6 * 3600 + 30 * 60)).toBe('tenue');
    expect(nivelAmbiente('reloj', 19 * 3600)).toBe('tenue');
    expect(nivelAmbiente('reloj', 23 * 3600)).toBe('oscuridad');
    // Al día siguiente, igual
    expect(nivelAmbiente('reloj', 24 * 3600 + 2 * 3600)).toBe('oscuridad');
  });
});

describe('sentidos', () => {
  it('lee los de una criatura en inglés o en español', () => {
    expect(sentidosDeTexto('darkvision 60 ft., blindsight 10 ft., passive Perception 12')).toEqual({ oscuridad: 60, ciega: 10, temblor: 0, verdadera: 0 });
    expect(sentidosDeTexto('Visión en la oscuridad 120 pies, sentido de la vibración 30 pies')).toEqual({ oscuridad: 120, ciega: 0, temblor: 30, verdadera: 0 });
    expect(sentidosDeTexto(undefined).oscuridad).toBe(0);
  });
});

describe('lo que ve cada uno', () => {
  const x: EscenaVision = { muros: [pared] };

  it('de día, ve todo lo que no tapan los muros', () => {
    const c: Campo = { ambiente: 'brillante', luces: [], ojos: [ojoEn({ x: 5, y: 15 }, [pared])] };
    expect(vistoEn(c, x, { x: 8, y: 2 })).toBe('brillante');
    expect(vistoEn(c, x, { x: 15, y: 15 })).toBe('no');
  });

  it('a oscuras, solo lo que alumbra una luz, y la luz no pasa los muros', () => {
    const o = { x: 5, y: 15 };
    const luz = { id: 'l', o, brillante: 4, tenue: 8, zona: poligonoVisible(o, [pared], 'luz', caja, 8) };
    const c: Campo = { ambiente: 'oscuridad', luces: [luz], ojos: [ojoEn(o, [pared])] };
    expect(vistoEn(c, x, { x: 7, y: 15 })).toBe('brillante');
    expect(vistoEn(c, x, { x: 5, y: 21 })).toBe('tenue');
    expect(vistoEn(c, x, { x: 5, y: 25 })).toBe('no');
    // Una luz al otro lado del muro alumbra allí, pero no se ve desde aquí
    const otra = { id: 'o', o: { x: 15, y: 15 }, brillante: 4, tenue: 8, zona: [] };
    expect(luzEn({ ambiente: 'oscuridad', luces: [otra] }, x, { x: 15, y: 16 })).toBe('brillante');
    expect(luzEn({ ambiente: 'oscuridad', luces: [otra] }, x, { x: 9, y: 15 })).toBe('oscuridad');
    expect(vistoEn({ ...c, luces: [otra] }, x, { x: 15, y: 16 })).toBe('no');
  });

  it('la visión en la oscuridad ve en gris a oscuras y como con luz en penumbra', () => {
    const o = { x: 5, y: 15 };
    const ojo = ojoEn(o, [pared], { oscuridad: poligonoVisible(o, [pared], 'vista', caja, 12) });
    expect(vistoEn({ ambiente: 'oscuridad', luces: [], ojos: [ojo] }, x, { x: 5, y: 25 })).toBe('gris');
    expect(vistoEn({ ambiente: 'oscuridad', luces: [], ojos: [ojo] }, x, { x: 5, y: 28 })).toBe('no');
    expect(vistoEn({ ambiente: 'tenue', luces: [], ojos: [ojo] }, x, { x: 5, y: 25 })).toBe('brillante');
    expect(vistoEn({ ambiente: 'tenue', luces: [], ojos: [ojo] }, x, { x: 5, y: 28 })).toBe('tenue');
  });

  it('un cono solo alumbra hacia donde apunta', () => {
    const l = { id: 'c', o: { x: 5, y: 5 }, brillante: 12, tenue: 24, zona: [], cono: [-Math.PI / 6, Math.PI / 6] as [number, number] };
    expect(luzEn({ ambiente: 'oscuridad', luces: [l] }, {}, { x: 9, y: 5 })).toBe('brillante');
    expect(luzEn({ ambiente: 'oscuridad', luces: [l] }, {}, { x: 1, y: 5 })).toBe('oscuridad');
  });

  it('una ficha se ve si asoma; la que pisa el suelo, también con el sentido de la vibración', () => {
    const o = { x: 5, y: 15 };
    const c: Campo = { ambiente: 'brillante', luces: [], ojos: [ojoEn(o, [pared], { temblor: 8 })] };
    // Una ficha grande con una casilla a este lado del muro
    expect(fichaVista(c, x, { x: 9, y: 15 }, { ancho: 2, alto: 2 })).toBe(true);
    expect(fichaVista({ ...c, ojos: [ojoEn(o, [pared])] }, x, { x: 12, y: 15 }, { ancho: 1, alto: 1 })).toBe(false);
    expect(fichaVista(c, x, { x: 12, y: 15 }, { ancho: 1, alto: 1 })).toBe(true);
    expect(fichaVista(c, x, { x: 12, y: 15 }, { ancho: 1, alto: 1 }, false)).toBe(false);
  });

  it('una ficha medio iluminada se ve aunque tenga el centro a oscuras (encargo de la dueña, 2026-12-25)', () => {
    const o = { x: 2.5, y: 2.5 };
    // Una antorcha de 6 casillas en el ojo, de noche: su borde corta la ficha en (8,2; 2) y le deja el centro a oscuras
    const l = { id: 't', o, brillante: 2, tenue: 6, zona: poligonoVisible(o, [], 'luz', caja, 6) };
    const c: Campo = { ambiente: 'oscuridad', luces: [l], ojos: [ojoEn(o, [])] };
    expect(vistoEn(c, {}, { x: 8.7, y: 2.5 })).toBe('no');
    expect(fichaVista(c, {}, { x: 8.2, y: 2 }, { ancho: 1, alto: 1 })).toBe(true);
    expect(fichaVista(c, {}, { x: 12, y: 2 }, { ancho: 1, alto: 1 })).toBe(false);
  });
});

describe('visión con la campaña de verdad', () => {
  const e0: Estado = migrar(estadoInicial());
  const pj = e0.personajes[0];
  const conAntorcha = (equipada: boolean): Estado => {
    const base = e0.objetos[0];
    const antorcha: Objeto = {
      ...base, id: 'antorcha', nombre: 'Antorcha', propietario: { tipo: 'personaje', id: pj.id }, modificadores: [], cantidad: 1,
      equipadoEn: equipada ? { ranura: 'cuerpoACuerpo', indice: 1 } : null, contenedor: undefined, dentroDe: undefined,
    };
    return { ...e0, objetos: [...e0.objetos, antorcha] };
  };

  it('la antorcha alumbra solo si está equipada', () => {
    expect(lucesDeActor(conAntorcha(true), pj.id)).toContainEqual({ brillante: 20, tenue: 40, origen: 'Antorcha' });
    expect(lucesDeActor(conAntorcha(false), pj.id).some((l) => l.origen === 'Antorcha')).toBe(false);
  });

  it('el campo junta las luces de las fichas y los sentidos de la hoja; el reloj apaga el día', () => {
    const e = fijarReloj(conAntorcha(true), 1, 23);
    const f = { actorId: pj.id, centro: { x: 5.5, y: 5.5 } };
    const c = campoDeVision(e, { ambiente: 'reloj' }, caja, [f], [f]);
    expect(c.ambiente).toBe('oscuridad');
    expect(c.luces.some((l) => l.id.startsWith(pj.id) && l.brillante === 4 && l.tenue === 8)).toBe(true);
    expect(c.ojos).toHaveLength(1);
    // Con la antorcha (20 pies de luz brillante = 4 casillas) ve a su lado; a 10 casillas, solo con visión en la oscuridad
    expect(vistoEn(c, {}, { x: 7.5, y: 5.5 })).toBe('brillante');
    const lejos = vistoEn(c, {}, { x: 15.5, y: 5.5 });
    expect(lejos).toBe(sentidosDe(e, pj.id).oscuridad >= 50 ? 'gris' : 'no');
  });
});

describe('las luces hechas de la paleta', () => {
  it('tienen los radios de los objetos del manual (los mismos en 2014 y en 2024)', () => {
    const de = (id: string) => LUCES_HECHAS.find((h) => h.id === id)!.luz;
    expect(de('antorcha')).toEqual(luzDeObjeto({ nombre: 'Torch' }));
    expect(de('vela')).toEqual(luzDeObjeto({ nombre: 'Candle' }));
    expect(de('lampara')).toEqual(luzDeObjeto({ nombre: 'Lamp' }));
    expect(de('linterna')).toEqual(luzDeObjeto({ nombre: 'Hooded Lantern' }));
    expect(de('ojo-de-buey')).toEqual(luzDeObjeto({ nombre: 'Bullseye Lantern' }));
    expect(de('luz-del-dia')).toEqual(luzDeEfecto('Daylight'));
  });
  it('cambiar una luz a otra hecha le deja el sitio y el color; el cono, solo si lo tiene', () => {
    const l = { id: 'l', x: 3, y: 4, brillante: 20, tenue: 40, color: '#9fc4ff' };
    const cono = conLuzHecha(l, LUCES_HECHAS.find((h) => h.id === 'ojo-de-buey')!.luz);
    expect(cono).toEqual({ ...l, brillante: 60, tenue: 120, angulo: 60, giro: 0 });
    expect(motivoLuz(cono)).toBeNull();
    expect(luzHecha(cono)?.id).toBe('ojo-de-buey');
    expect(conLuzHecha(cono, { brillante: 20, tenue: 40 })).toEqual(l);
    expect(luzHecha({ brillante: 25, tenue: 40 })).toBeUndefined();
  });
});

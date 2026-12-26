// Fallos de objetos mágicos (revisión del 2026-12-25), con los JSON de verdad.

import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { esObjeto, type EntradaCompendio, type EntradaObjeto } from './compendio';
import { basesDeMagico, conBase } from './objetosMagicos';
import { conPasivas, modsDeObjeto, NOMBRES, pideSoloEsta, vaSinCompetencia } from './pasivasObjeto';
import { actorDe } from './actor';
import { caPorAlcance } from './apuntar';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { alternarSintonia, moverObjeto, RANURAS, ranuraDe } from './reglas';
import { requisitoSintonia } from './requisitoSintonia';
import { precioSugeridoPo, precioVentaPc } from './tiendas';
import type { Estado, Objeto } from './tipos';

let todo: EntradaCompendio[] = [];
let magicos: EntradaObjeto[] = [];
beforeAll(async () => {
  todo = await cargarCompendio();
  magicos = todo.filter(esObjeto).filter((x) => x.categoria === 'magico');
});
const de = (nombre: string, version = '2014') => magicos.find((x) => x.nombre === nombre && x.version === version)!;
const sobre = (nombre: string, base: string, version = '2014') => {
  const x = de(nombre, version), b = basesDeMagico(x, todo).find((y) => y.nombre === base)!;
  expect(b, `${nombre} sobre ${base}`).toBeTruthy();
  return { ...conBase(x, b).objeto, edicion: version } as unknown as Objeto;
};
const clave = (s: string) => s.trim().toLowerCase().replace(/[’`]/g, "'");

describe('1. Armas y armaduras mágicas con su base conservan lo que hacen siempre', () => {
  it('Berserker Battleaxe: +1 PV por nivel y la maldición de las otras armas', () => {
    const o = sobre('Berserker Axe', 'Battleaxe');
    expect(o.nombre).toBe('Berserker Battleaxe');
    expect(modsDeObjeto(o).some((m) => m.objetivo === 'pvNivel')).toBe(true);
    expect(pideSoloEsta(o)).toBe(true);
  });
  it('Greatsword of Sharpness y Vorpal Glaive: su 20', () => {
    expect(conPasivas(sobre('Sword of Sharpness', 'Greatsword')).efectosAtaque?.length).toBeTruthy();
    expect(conPasivas(sobre('Vorpal Sword', 'Glaive', '2024')).efectosAtaque?.length).toBeTruthy();
  });
  it('Elven Chain Shirt: sin competencia', () => {
    const x = de('Elven Chain', '2024'), b = basesDeMagico(x, todo).find((y) => y.nombre.startsWith('Chain Shirt'))!;
    expect(vaSinCompetencia(conBase(x, b).objeto as unknown as Objeto)).toBe(true);
  });
  it('todas las de la tabla, con cada base, hacen lo mismo que con su nombre del compendio', () => {
    let vistas = 0;
    for (const x of magicos.filter((y) => y.bases?.length && NOMBRES.includes(clave(y.nombre)))) {
      const original = conPasivas({ nombre: x.nombre, edicion: x.version } as Objeto);
      for (const b of basesDeMagico(x, todo)) {
        const o = conPasivas({ nombre: conBase(x, b).nombre, edicion: x.version } as Objeto);
        expect({ ...o, nombre: x.nombre }, `${x.nombre} ${x.version} sobre ${b.nombre}`).toEqual(original);
        vistas++;
      }
    }
    expect(vistas).toBeGreaterThan(100);
  });
  it('lo que no es «sobre base» no se confunde con otro', () => {
    for (const x of todo.filter(esObjeto).filter((y) => !y.bases?.length && !NOMBRES.includes(clave(y.nombre)))) {
      const o = conPasivas({ nombre: x.nombre, edicion: x.version } as Objeto);
      expect(o.modificadores ?? [], x.nombre).toEqual([]);
      expect(o.efectosAtaque ?? [], x.nombre).toEqual([]);
    }
  });
});

describe('2. La sintonía respeta su requisito («Requires attunement by…»)', () => {
  const conObjeto = (e: Estado, nombre: string, version = '2014', mas: Partial<Objeto> = {}) => {
    const x = de(nombre, version), p = e.personajes[0];
    const o = { ...(x.objeto as Objeto), descripcion: x.descripcion, edicion: version, id: 'om', cantidad: 1, propietario: { tipo: 'personaje', id: p.id }, equipadoEn: null, ...mas } as Objeto;
    return { ...e, objetos: [...e.objetos.filter((y) => !(y.propietario.tipo === 'personaje' && y.propietario.id === p.id)), o] };
  };
  it('Robe of the Archmagi: un guerrero no puede; un mago sí (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const guerrero = conObjeto(heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), 'Robe of the Archmagi', ed);
      const r = alternarSintonia(guerrero, 'om');
      expect(r.ok).toBe(false);
      expect(!r.ok && r.motivo).toMatch(/hechicero, brujo o mago/i);
      const mago = conObjeto(heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 5), 'Robe of the Archmagi', ed);
      expect(alternarSintonia(mago, 'om').ok).toBe(true);
    }
  });
  it('Multiclase: Guerrero 3 / Paladín 2 vale para Holy Avenger', () => {
    const e = heroe('clase:fighter', 3, undefined, { clases: [{ clase: 'Guerrero', nivel: 3 }, { clase: 'Paladina', nivel: 2 }] });
    expect(alternarSintonia(conObjeto(e, 'Holy Avenger'), 'om').ok).toBe(true);
    expect(alternarSintonia(conObjeto(heroe('clase:rogue', 5), 'Holy Avenger'), 'om').ok).toBe(false);
  });
  it('Artífice de nivel 14 (Magic Item Savant) se salta el requisito; uno de nivel 13 no', () => {
    expect(alternarSintonia(conObjeto(heroe('clase:artificer', 14), 'Robe of the Archmagi'), 'om').ok).toBe(true);
    expect(alternarSintonia(conObjeto(heroe('clase:artificer', 13), 'Robe of the Archmagi'), 'om').ok).toBe(false);
  });
  it('Raza: Dwarven Thrower, solo un enano (o, en 2024, quien lleve sintonizado el Belt of Dwarvenkind)', () => {
    const humano = heroe('clase:fighter', 5, undefined, { raza: 'Humano' });
    const enano = heroe('clase:fighter', 5, undefined, { raza: 'Enano de las colinas' });
    const r = alternarSintonia(conObjeto(humano, 'Dwarven Thrower'), 'om');
    expect(!r.ok && r.motivo).toMatch(/enano/i);
    expect(alternarSintonia(conObjeto(enano, 'Dwarven Thrower'), 'om').ok).toBe(true);
    const conCinturon = { ...conObjeto(humano, 'Dwarven Thrower', '2024'), };
    const cinto = { ...(de('Belt of Dwarvenkind', '2024').objeto as Objeto), id: 'cinto', cantidad: 1, sintonizado: true, propietario: { tipo: 'personaje', id: humano.personajes[0].id }, equipadoEn: null } as Objeto;
    expect(alternarSintonia(conObjeto(humano, 'Dwarven Thrower', '2024'), 'om').ok).toBe(false);
    expect(alternarSintonia({ ...conCinturon, objetos: [...conCinturon.objetos, cinto] }, 'om').ok).toBe(true);
  });
  it('«a spellcaster»: un pícaro normal no; un paladín sí', () => {
    const x = magicos.find((y) => /^Requires attunement by a spellcaster\./.test(y.descripcion ?? '') && y.version === '2014')!;
    expect(x).toBeTruthy();
    expect(alternarSintonia(conObjeto(heroe('clase:rogue', 5), x.nombre), 'om').ok).toBe(false);
    expect(alternarSintonia(conObjeto(heroe('clase:paladin', 5), x.nombre), 'om').ok).toBe(true);
  });
  it('lo que no se puede comprobar (gremio, alineamiento) no bloquea, y sin requisito tampoco', () => {
    const x = magicos.find((y) => /^Requires attunement by a member of the Azorius guild/.test(y.descripcion ?? ''))!;
    expect(alternarSintonia(conObjeto(heroe('clase:fighter', 5), x.nombre, x.version), 'om').ok).toBe(true);
    expect(alternarSintonia(conObjeto(heroe('clase:fighter', 5), 'Cloak of Protection'), 'om').ok).toBe(true);
  });
  it('todas las frases de requisito del compendio se leen sin romperse', () => {
    for (const y of magicos) requisitoSintonia(y.descripcion);
  });
});

describe('3 y 4. Escudos mágicos', () => {
  const puesto = (e: Estado, nombre: string, version: '2014' | '2024', mas: Partial<Objeto> = {}): Objeto => ({
    ...(de(nombre, version).objeto as Objeto), edicion: version, id: `o-${nombre}`, cantidad: 1, propietario: { tipo: 'personaje', id: e.personajes[0].id }, equipadoEn: null, ...mas,
  } as Objeto);
  const conObjetos = (e: Estado, ...os: Objeto[]): Estado => ({ ...e, objetos: [...e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === e.personajes[0].id)), ...os] });
  const MANO = { equipadoEn: { ranura: 'cuerpoACuerpo' as const, indice: 1 } };
  const BRAZOS = { equipadoEn: { ranura: 'guantes' as const, indice: 0 } };

  it('Spellguard Shield sin sintonizar: sigue siendo un escudo (+2), sin su ventaja mágica', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
      const sin = hoja(conObjetos(e0), e0.personajes[0]).ca.total;
      const h = hoja(conObjetos(e0, puesto(e0, 'Spellguard Shield', ed, MANO)), e0.personajes[0]);
      expect(h.ca.total).toBe(sin + 2);
      expect(h.mods.some((m) => m.origen === 'Spellguard Shield')).toBe(false);
    }
  });
  it('Bracers of Defense no suman con un escudo mágico sin sintonizar en la mano', () => {
    const e0 = heroe('clase:wizard', 5);
    const brazales = puesto(e0, 'Bracers of Defense', '2014', { ...BRAZOS, sintonizado: true });
    const solo = hoja(conObjetos(e0, brazales), e0.personajes[0]).ca.total;
    const conEscudo = hoja(conObjetos(e0, brazales, puesto(e0, 'Spellguard Shield', '2014', MANO)), e0.personajes[0]).ca;
    expect(JSON.stringify(conEscudo)).not.toContain('Bracers of Defense');
    expect(conEscudo.total).toBe(solo - 2 + 2);
  });
  it('Monje: sin Defensa sin armadura ni Artes marciales con un escudo mágico sin sintonizar', () => {
    const e0 = heroe('clase:monk', 5);
    const sin = hoja(conObjetos(e0), e0.personajes[0]);
    const e = conObjetos(e0, puesto(e0, 'Spellguard Shield', '2014', MANO));
    const h = hoja(e, e0.personajes[0]);
    expect(h.ca.total).toBe(sin.ca.total - sin.mod.sab + 2);
    expect(h.escudos.map((o) => o.nombre)).toEqual(['Spellguard Shield']);
  });
  it('Arrow-Catching Shield: +2 de escudo siempre y +2 más solo contra ataques a distancia', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
      const sin = hoja(conObjetos(e0), e0.personajes[0]).ca.total;
      const e = conObjetos(e0, puesto(e0, 'Arrow-Catching Shield', ed, { ...MANO, sintonizado: true }));
      const h = hoja(e, e0.personajes[0]);
      expect(h.ca.total).toBe(sin + 2);
      expect(h.caDistancia).toEqual({ valor: 2, origen: 'Arrow-Catching Shield' });
      const a = actorDe(e, e0.personajes[0].id)!;
      expect([caPorAlcance(a, false), caPorAlcance(a, true)]).toEqual([2, 0]);
      // Sin sintonizar: solo el escudo
      const e2 = conObjetos(e0, puesto(e0, 'Arrow-Catching Shield', ed, MANO));
      expect(hoja(e2, e0.personajes[0]).ca.total).toBe(sin + 2);
      expect(hoja(e2, e0.personajes[0]).caDistancia).toBeUndefined();
    }
  });
  it('un +1 Shield sigue sumando +3', () => {
    const e0 = heroe('clase:fighter', 5);
    const sin = hoja(conObjetos(e0), e0.personajes[0]).ca.total;
    const x = de('+1 Shield'), b = basesDeMagico(x, todo)[0];
    const o = { ...conBase(x, b).objeto, edicion: '2014', id: 'esc', cantidad: 1, propietario: { tipo: 'personaje', id: e0.personajes[0].id }, ...MANO } as unknown as Objeto;
    expect(hoja(conObjetos(e0, o), e0.personajes[0]).ca.total).toBe(sin + 3);
  });
});

describe('5. Vender pociones y aceites sin precio en el compendio', () => {
  const ficha = (nombre: string) => todo.filter(esObjeto).find((x) => x.nombre === nombre && x.objeto.valorPo === 0)!;
  it('Oil of Sharpness (muy rara) y una poción poco común valen lo de su rareza, a la mitad por ser pociones', () => {
    const aceite = ficha('Oil of Sharpness');
    expect(aceite).toBeTruthy();
    expect(precioVentaPc({ ventaPct: 50 }, aceite.objeto as Objeto)).toBe(Math.floor((precioSugeridoPo(aceite.objeto) * 100 * 50) / 100));
    expect(precioVentaPc({ ventaPct: 50 }, aceite.objeto as Objeto)).toBeGreaterThan(0);
  });
  it('lo normal no cambia: con precio, el suyo; un objeto común sin precio, nada', () => {
    expect(precioVentaPc({ ventaPct: 50 }, { valorPo: 10, rareza: 'raro', tipo: 'pocion', categoria: 'Pociones' } as Objeto)).toBe(500);
    expect(precioVentaPc({ ventaPct: 50 }, { valorPo: 0, rareza: 'común', tipo: 'varios', categoria: 'Varios' } as Objeto)).toBe(0);
  });
});

describe('6. Guantes y brazales, cada uno en su hueco (DMG 2014, «Multiple Items of the Same Kind»)', () => {
  it('Bracers of Defense van a los brazales y dejan sitio a unos Gauntlets of Ogre Power', () => {
    const e0 = heroe('clase:monk', 5);
    const id = e0.personajes[0].id;
    const nuevo = (nombre: string, oid: string) => ({ ...(de(nombre).objeto as Objeto), id: oid, cantidad: 1, edicion: '2014', propietario: { tipo: 'personaje', id }, equipadoEn: null } as Objeto);
    const brazales = nuevo('Bracers of Defense', 'b1'), guanteletes = nuevo('Gauntlets of Ogre Power', 'g1');
    expect(ranuraDe(brazales)).toBe('brazales');
    expect(ranuraDe(guanteletes)).toBe('guantes');
    expect(RANURAS.brazales).toBe(1);
    let e: Estado = { ...e0, objetos: [...e0.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === id)), brazales, guanteletes] };
    e = moverObjeto(e, 'b1', { propietario: { tipo: 'personaje', id }, equipar: { ranura: 'brazales', indice: 0 } }, 'DM');
    e = moverObjeto(e, 'g1', { propietario: { tipo: 'personaje', id }, equipar: { ranura: 'guantes', indice: 0 } }, 'DM');
    expect(e.objetos.find((o) => o.id === 'b1')?.equipadoEn).toEqual({ ranura: 'brazales', indice: 0 });
    expect(e.objetos.find((o) => o.id === 'g1')?.equipadoEn).toEqual({ ranura: 'guantes', indice: 0 });
  });
  it('unos brazales guardados de antes en el hueco de guantes pasan solos al suyo', () => {
    const e0 = heroe('clase:fighter', 5), id = e0.personajes[0].id;
    const viejo = { ...(de('Bracers of Archery').objeto as Objeto), id: 'v', cantidad: 1, propietario: { tipo: 'personaje', id }, equipadoEn: { ranura: 'guantes', indice: 0 } } as Objeto;
    const guantes = { ...(de('Gloves of Thievery').objeto as Objeto), id: 'w', cantidad: 1, propietario: { tipo: 'personaje', id }, equipadoEn: null } as Objeto;
    const m = migrar({ ...e0, objetos: [viejo, guantes] });
    expect(m.objetos.find((o) => o.id === 'v')).toMatchObject({ ranuraEquipo: 'brazales', equipadoEn: { ranura: 'brazales', indice: 0 } });
    expect(m.objetos.find((o) => o.id === 'w')?.ranuraEquipo).toBe('guantes');
    expect(migrar(m)).toBe(m);
  });
});

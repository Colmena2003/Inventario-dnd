// Lo que las dotes hacen sin pulsar nada (pasivasDote.ts), visto en la hoja, en la tirada o en el golpe. Cada una cita su texto.
import { describe, expect, it } from 'vitest';
import { hacerAccionComun } from './accionesComunes';
import { contraObjetivo } from './apuntar';
import { con, dote, yo } from './dotePrueba';
import { escondido } from './economia';
import { hoja } from './hoja';
import { dificilDe } from './movimiento';
import { ajusteCura, ajusteDanoConjuro, alcanceConDotes, conAjuste, concentracionDeConjuracion, dadoDeGolpe, precisionElfica, reduccionArmadura, resistenciasIgnoradas, temporalesGanados } from './pasivasDote';
import { opcionesDe } from './conjuros';
import { conjurosAlDia } from './conjurosOtorgados';
import { cambiarPv } from './personajes';
import type { Estado, HabilidadPj, Objeto } from './tipos';

const poner = (e: Estado, ...l: (Partial<Objeto> & { ranura: string; indice?: number })[]): Estado => ({
  ...e, objetos: [...e.objetos, ...l.map(({ ranura, indice = 0, ...o }, i) => ({ id: `o${i}`, nombre: 'Arma', tipo: 'arma', categoria: 'arma', rareza: 'común', cantidad: 1, propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura, indice }, ...o }) as unknown as Objeto)],
});
const h = (e: Estado) => hoja(e, yo(e));
const sin = (e: Estado): Estado => ({ ...e, personajes: [{ ...yo(e), habilidades: yo(e).habilidades!.filter((x) => x.id !== 'dote') }, ...e.personajes.slice(1)] });
const ca = (e: Estado) => h(e).ca.total - h(sin(e)).ca.total;
const cota = (tipo: string, base: number) => ({ nombre: 'Armadura', tipo: 'armadura', ranura: 'armadura', armadura: { tipo, caBase: base } }) as never;

describe('En la hoja', () => {
  it('Dual Wielder: +1 a la CA con dos armas en 2014; en 2024 ya no', () => {
    const dos = [{ ranura: 'cuerpoACuerpo', dado: '1d8' }, { ranura: 'cuerpoACuerpo', indice: 1, dado: '1d8' }];
    expect([ca(poner(con('Dual Wielder', '2014'), ...dos)), ca(poner(con('Dual Wielder', '2014'), dos[0])), ca(poner(con('Dual Wielder', '2024'), ...dos))]).toEqual([1, 0, 0]);
  });
  it('Medium Armor Master: hasta +3 de DES en las dos ediciones', () => {
    for (const v of ['2014', '2024'] as const) expect(ca(poner(con('Medium Armor Master', v, { pj: { des: 18 }, mas: { modificadores: [] } }), cota('media', 14)))).toBe(1);
  });
  it('[2014] Dragon Hide: 13 + DES sin armadura', () => {
    expect(h(con('Dragon Hide', '2014', { pj: { des: 14 } })).ca.total).toBe(15);
  });
  it('Athlete: trepa a su velocidad en 2024; en 2014 solo no le cuesta de más', () => {
    expect(h(con('Athlete', '2024')).velocidad.trepar.total).toBe(h(con('Athlete', '2024')).velocidad.caminar.total);
    expect(h(con('Athlete', '2014')).velocidad.trepar?.total ?? 0).not.toBe(h(con('Athlete', '2014')).velocidad.caminar.total);
  });
  it('[2024] Boon of Desperate Resilience: resiste casi todo solo ensangrentado', () => {
    const n = (pv: number) => h(con('Boon of Desperate Resilience', '2024', { nivel: 19, pj: { pvActual: pv } })).resistencias.length;
    expect(n(100)).toBe(0);
    expect(n(20)).toBeGreaterThan(8);
  });
});

describe('En sus dados', () => {
  it('Elemental Adept: los 1 cuentan como 2 e ignora esa resistencia, y solo la de su tipo', () => {
    const p = yo(con('Elemental Adept', '2024', { mas: { opcionElegida: 'Fuego' } }));
    expect(ajusteDanoConjuro(p, 'fuego')?.minimo).toBe(2);
    expect(ajusteDanoConjuro(p, 'frío')).toBeUndefined();
    expect(resistenciasIgnoradas(p, 'Fireball')).toEqual(['fuego']);
    expect(resistenciasIgnoradas(p)).toEqual([]);
  });
  it('[2014] Flames of Phlegethos repite los 1 de fuego', () => {
    expect(ajusteDanoConjuro(yo(con('Flames of Phlegethos', '2014')), 'fuego')).toMatchObject({ repetir: 1 });
  });
  it('[2024] los dones encendidos cuentan el máximo o el 3, y lo dicen', () => {
    const p = { ...yo(con('Boon of Exquisite Radiance', '2024')), efectos: [{ id: 'x', nombre: 'Radiancia poderosa', modificadores: [], duracion: { tipo: 'indefinida' as const } }] };
    expect(conAjuste('Sol · daño radiante', ajusteDanoConjuro(p, 'radiante'))).toContain('dados al máximo');
    expect(ajusteDanoConjuro(p, 'fuego')).toBeUndefined();
  });
  it('Poisoner ignora la resistencia al veneno con lo que sea', () => {
    for (const v of ['2014', '2024'] as const) expect(resistenciasIgnoradas(yo(con('Poisoner', v)))).toEqual(['veneno']);
  });
  it('Healer repite los 1 al curar en 2024, no en 2014; Greater Mark of Healing, solo en Cure Wounds', () => {
    expect(ajusteCura(yo(con('Healer', '2024')), '2024')).toMatchObject({ repetir: 1 });
    expect(ajusteCura(yo(con('Healer', '2014')), '2014')).toBeUndefined();
    const m = yo(con('Greater Mark of Healing', '2024'));
    expect([ajusteCura(m, '2024', 'Cure Wounds')?.minimo, ajusteCura(m, '2024', 'Healing Word')]).toEqual([3, undefined]);
  });
  it('[2014] Elven Accuracy: con DES, INT, SAB o CAR; no con FUE', () => {
    const p = yo(con('Elven Accuracy', '2014'));
    expect([precisionElfica(p, 'des'), precisionElfica(p, 'fue')]).toEqual(['Elven Accuracy', null]);
  });
  it('Durable (2014), Bloodlust y Boon of Bountiful Health al gastar un dado de golpe', () => {
    expect(dadoDeGolpe(yo(con('Durable', '2014')), '2014', 1, 10, 3, 0).cura).toBe(6);
    expect(dadoDeGolpe(yo(con('Bloodlust', '2024')), '2024', 1, 10, 3, 1)).toEqual({ valor: 3, cura: 6 });
    const p = yo(con('Boon of Bountiful Health', '2024'));
    expect([dadoDeGolpe(p, '2024', 1, 10, 3, 1).cura, temporalesGanados(p, 4), temporalesGanados(p, 0)]).toEqual([13, 9, 0]);
  });
});

describe('Conjuros', () => {
  const rayo = { tiradas: [{ tipo: 'ataque', formula: '1d20' }] } as unknown as HabilidadPj;
  it('Spell Sniper: el doble en 2014, +60 pies en 2024, y nada al toque', () => {
    const a = (v: '2014' | '2024', pies: number, tipo = 'distancia') => alcanceConDotes(yo(con('Spell Sniper', v)), v, rayo, { tipo, pies }).pies;
    expect([a('2014', 120), a('2024', 120), a('2024', 5), a('2014', 5, 'toque')]).toEqual([240, 180, 5, 5]);
  });
  it('[2024] Conjuration Adept suma su característica a mantener la concentración, solo en conjuración', () => {
    const cj = (nombre: string, escuela: string) => ({ id: nombre, nombre, tipo: 'conjuro', conjuro: { nivel: 3, escuela } }) as unknown as HabilidadPj;
    const e = con('Conjuration Adept', '2024', { mas: { modificadores: [{ objetivo: 'car:int', valor: 1 }] }, otras: [cj('Entangle', 'Conjuración'), cj('Fly', 'Transmutación')] });
    expect(concentracionDeConjuracion(yo(e), h(e).mod, 'Entangle')?.valor).toBe(3);
    expect(concentracionDeConjuracion(yo(e), h(e).mod, 'Fly')).toBeNull();
  });
  const deMarca = (nombre: string, origen: string, nivel: number) => ({ id: 'm', nombre, tipo: 'conjuro', origen, usosGratis: true, usosMax: 1, usos: 1, conjuro: { nivel } }) as unknown as HabilidadPj;
  it('[2024] Greater Mark of Shadow y of Making lanzan su conjuro gratis a nivel 3', () => {
    const inv = deMarca('Invisibility', 'dote:mark-of-shadow-2024-efa', 2);
    expect(opcionesDe(yo(con('Greater Mark of Shadow', '2024')), inv)[0]).toMatchObject({ gratis: true, nivel: 3 });
    expect(opcionesDe(yo(con('Greater Mark of Making', '2024')), inv)[0].nivel).toBe(2);
  });
  it('[2024] Greater Mark of Healing: Cure Wounds gratis tantas veces como su competencia', () => {
    const e = con('Greater Mark of Healing', '2024', { otras: [deMarca('Cure Wounds', 'dote:mark-of-healing-2024-efa', 1)] });
    expect(conjurosAlDia(yo(e), [], [], () => 'n').habilidades!.find((x) => x.id === 'm')).toMatchObject({ usosMax: 3, usos: 3 });
  });
});

describe('En el golpe', () => {
  it('Heavy Armor Master: −3 a lo no mágico en 2014; − competencia, mágico o no, en 2024; solo con armadura pesada', () => {
    const r = (v: '2014' | '2024', magico: boolean, tipo = 'pesada', dano = 'cortante') => { const e = poner(con('Heavy Armor Master', v, { nivel: 9 }), cota(tipo, 18)); return reduccionArmadura(e, yo(e).id, dano, magico)?.n ?? 0; };
    expect([r('2014', false), r('2014', true), r('2024', true), r('2024', false, 'media'), r('2014', false, 'pesada', 'fuego')]).toEqual([3, 0, 4, 0, 0]);
  });
  it('[2024] Boon of Fortitude suma su CON al curarse, una vez por turno', () => {
    const e = con('Boon of Fortitude', '2024', { nivel: 19 }), id = yo(e).id;
    const a = cambiarPv(e, id, 5).estado, b = cambiarPv(a, id, 5).estado, m = h(e).mod.con;
    expect([yo(a).pvActual - 50, yo(b).pvActual - yo(a).pvActual]).toEqual([5 + m, 5]);
  });
  it('[2024] Street Justice: los aliados atacan con ventaja a quien tiene agarrado, él no', () => {
    const e0 = con('Street Justice', '2024');
    const e = { ...e0, instancias: [{ ...e0.instancias![0], condiciones: ['Agarrado'], detalleCondiciones: { agarrado: { origen: yo(e0).id } } }] } as unknown as Estado;
    const v = (id: string) => contraObjetivo(e, 'i1', { cac: true, pies: 5, atacante: id }).vent.join();
    expect(v(e.personajes[1].id)).toContain('Street Justice');
    expect(v(yo(e).id)).not.toContain('Street Justice');
  });
});

describe('Al moverse y al ser atacado', () => {
  it('[2024] Fairy Trickster: tras retirarse, el terreno difícil no le cuesta de más; sin retirarse, sí', () => {
    const e0 = con('Fairy Trickster', '2024');
    const e = { ...e0, escenas: [{ ...e0.escenas![0], dificil: [{ x: 1, y: 1, ancho: 2, alto: 2 }] }] } as unknown as Estado;
    const retirado = hacerAccionComun(e, yo(e).id, 'retirarse', false, { id: 'r9', creada: 9, tipo: 'accion', texto: '' } as never);
    expect([dificilDe(e, 's', yo(e).id).length, dificilDe(retirado, 's', yo(e).id).length, dificilDe(sin(retirado), 's', yo(e).id).length]).toEqual([2, 0, 2]); // lo pintado y el espacio del trasgo (en 2024 el del aliado no frena)
  });
  it('[2014] Alert: quien le ataca escondido no gana ventaja; en 2024 sí', () => {
    const vent = (v: '2014' | '2024') => { const e0 = con('Alert', v), otro = e0.personajes[1]; const e = { ...e0, encuentro: { ...e0.encuentro!, orden: [...e0.encuentro!.orden, { id: otro.id, tipo: 'personaje', iniciativa: 1 }] }, personajes: e0.personajes.map((q) => (q.id === otro.id ? { ...q, economia: { escondido: { total: 25, desde: 1 } } } : q)) } as unknown as Estado;
      return [escondido(e, otro.id), contraObjetivo(e, yo(e).id, { cac: false, pies: 5, atacante: otro.id }).vent.includes('no le ven')]; };
    expect([vent('2014'), vent('2024')]).toEqual([[true, false], [true, true]]);
  });
});

it('una ficha guardada sin nada de esto sigue igual', () => {
  const e = sin(con('Dragon Hide', '2014'));
  expect(dote(e)).toBeUndefined();
  expect(() => h(e)).not.toThrow();
});

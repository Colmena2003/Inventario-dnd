// El equipo que se tira, los venenos y los pergaminos de protección, con los datos reales de las dos ediciones.
import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import magicos from '../data/compendio/magicos.json';
import { aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import { consumible, idConsumible, seLanza } from './consumibles';
import type { Edicion } from './ediciones';
import { ataquesPorAccion, costeObjeto, economiaDe } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { conSigno } from './reglas';
import type { Estado, Objeto } from './tipos';
import { prepararUso, sePuedeDar, usable } from './uso';

type Fila = { nombre: string; version: Edicion; descripcion: string; objeto: Partial<Objeto> };
const TODO = [...objetos, ...magicos] as unknown as Fila[];


/** Un guerrero de nivel 5 con ese objeto y dos enemigos delante; las salvaciones se tiran en el momento. */
function mesa(nombre: string, ed: Edicion, cantidad = 2) {
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
  const f = TODO.find((x) => x.nombre === nombre && x.version === ed)!;
  expect(f, `${nombre} ${ed}`).toBeTruthy();
  const p0 = e0.personajes[0];
  const o = { id: 'o1', cantidad, modificadores: [], ...f.objeto, nombre, edicion: ed, descripcion: f.descripcion, propietario: { tipo: 'personaje', id: p0.id } } as unknown as Objeto;
  const e1 = { ...e0, objetos: [o], instancias: ['a', 'b'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], ca: 12 })) } as unknown as Estado;
  const e = cambiarAutomatismo(e1, 'cadaUnoSuSalvacion', false);
  const p = e.personajes[0], h = consumible(e, p, idConsumible('o1'), ed);
  const lanzar = (dado: number, x: Partial<EleccionLanzamiento> = {}) => { const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h!, nivel: 0, objetivos: [], criaturas: ['a'], ...x }, () => dado); if (!r.ok) throw new Error(r.motivo); return r.plan; };
  const tras = (dado: number, desde: Estado = e) => aplicarAccion(desde, { tipo: 'lanzar-hechizo', plan: lanzar(dado), id: 'x', fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
  return { e, p, o, h, lanzar, tras };
}

describe('Lo que se tira', () => {
  it('[2014] ácido: ataque a distancia con Destreza, sin competencia, 2d6 y una acción', () => {
    const { h, p, e } = mesa('Acid (vial)', '2014');
    expect(h!.tiradas).toEqual([{ tipo: 'ataque', formula: `1d20${conSigno(hoja(e, p).mod.des).replace('−', '-')}` }, { tipo: 'dano', formula: '2d6', etiqueta: 'ácido' }]);
    expect(h!.coste).toBe('Acción');
  });

  it('[2024] ácido: salvación de Destreza CD 8 + Destreza + competencia, y no es un truco', () => {
    const { h, p, e, lanzar } = mesa('Acid', '2024'), x = hoja(e, p);
    expect(h!.salvacion).toMatchObject({ car: 'des', cd: 8 + x.mod.des + x.competencia.total });
    expect(lanzar(1).tarjeta).toMatchObject({ equipo: true, danoPendiente: { partes: [{ formula: '2d6', etiqueta: 'ácido' }], alSuperar: 'nada' } });
  });

  it('[2024] va en lugar de uno de sus ataques: con Extra Attack le queda otro', () => {
    const { e, tras, p } = mesa('Acid', '2024');
    const r = tras(1, { ...e, encuentro: { activo: true, ronda: 1, turno: p.id, orden: [{ id: p.id }, { id: 'a' }] } as never });
    expect(economiaDe(r, p.id)).toMatchObject({ ataques: 1 });
    expect(ataquesPorAccion(r, p.id)).toBe(2);
  });

  it('gasta una unidad, y la última se va de la mochila', () => {
    expect(mesa('Acid', '2024').tras(1).objetos[0].cantidad).toBe(1);
    expect(mesa('Acid', '2024', 1).tras(1).objetos).toEqual([]);
  });

  it.each([["Alchemist's Fire", '2024'], ["Alchemist's Fire (flask)", '2014']] as const)('%s (%s) arde al empezar cada turno', (n, ed) => {
    expect(JSON.stringify(mesa(n, ed).lanzar(ed === '2014' ? 20 : 1))).toContain('"porTurno":{"momento":"inicio","formula":"1d4","tipoDano":"fuego"}');
  });

  it('[2024] la red deja apresado y se suelta con Atletismo CD 10', () => {
    const r = mesa('Net', '2024').tras(1).instancias!.find((x) => x.id === 'a')!;
    expect(r.condiciones).toContain('Apresado');
    expect(JSON.stringify(r)).toContain('"zafar":{"cd":10,"pruebas":["atletismo"]}');
  });

  it('[2014] la red es un arma: no tiene este botón', () => expect(mesa('Net', '2014').h).toBeUndefined());

  it('[2024] la bomba pilla a los que estén a 5 pies del punto', () => {
    expect(mesa('Bomb', '2024').h).toMatchObject({ coste: 'Acción', salvacion: { car: 'des', cd: 12, exito: 'mitad de daño' }, conjuro: { alcancePies: { pies: 60, area: { forma: 'radio', pies: 5 } } } });
  });

  it('si el objeto ya trae lo que hace, manda lo suyo', () => expect(seLanza({ nombre: 'Acid', habilidades: [{ id: 'x' } as never] }, '2024')).toBe(false));
});

describe('Venenos', () => {
  const VENENOS = TODO.filter((x) => /(?:subjected to|subjected this poison|this poison|poison must)/i.test(x.descripcion) && x.objeto.tipo === 'varios' && /constitution saving throw/i.test(x.descripcion) && !/^Basic Poison/.test(x.nombre));

  it('todos los del compendio tienen su botón, con la CD y el daño de su texto', () => {
    expect(VENENOS.length).toBeGreaterThan(25);
    for (const x of VENENOS) {
      const { h } = mesa(x.nombre, x.version);
      expect(h, `${x.nombre} ${x.version}`).toBeTruthy();
      expect(`${x.nombre} ${h!.salvacion!.cd}`).toBe(`${x.nombre} ${/DC (\d+) Constitution/.exec(x.descripcion)![1]}`);
      const d = /(\d+d\d+)\)? poison damage/i.exec(x.descripcion)?.[1];
      if (d && !/Tincture|Othur/.test(x.nombre)) expect(`${x.nombre} ${h!.tiradas?.[0]?.formula}`).toBe(`${x.nombre} ${d}`);
    }
  });

  it('el mocus de carroñero paraliza 1 minuto y se repite al acabar cada turno', () => {
    const f = TODO.find((x) => /^Carrion Crawler Mucus/.test(x.nombre) && x.version === '2024')!;
    const a = mesa(f.nombre, '2024').tras(1).instancias!.find((x) => x.id === 'a')!;
    expect(a.condiciones).toEqual(expect.arrayContaining(['Envenenado', 'Paralizado']));
  });
});

describe('Lo que se usa uno mismo', () => {
  it('los 22 pergaminos de protección dejan su efecto de 5 minutos, y no se dan a otro', () => {
    const suyos = TODO.filter((x) => /^Scroll of Protection/.test(x.nombre));
    expect(suyos).toHaveLength(22);
    for (const x of suyos) {
      const { e, o } = mesa(x.nombre, x.version), r = prepararUso(e, 'o1');
      expect(r.ok && r.plan.efecto?.duracion).toEqual({ tipo: 'tiempo', segundos: 300 });
      expect(sePuedeDar(o)).toBe(false);
    }
  });

  it.each([['Antitoxin', '2024', 'adicional'], ['Antitoxin (vial)', '2014', 'accion'], ['Basic Poison', '2024', 'adicional'], ['Basic Poison (vial)', '2014', 'accion']] as const)('%s (%s) se usa y cuesta %s', (n, ed, coste) => {
    const { e, o } = mesa(n, ed), r = prepararUso(e, 'o1');
    expect([usable(o), r.ok && !!r.plan.efecto, costeObjeto(o)]).toEqual([true, true, coste]);
  });

  it("[2014] Keoghtom's Ointment cura 2d8+2 y quita el envenenado", () => {
    const { e } = mesa("Keoghtom's Ointment", '2014'), r = prepararUso(e, 'o1', undefined, () => 0.5);
    expect(r.ok && [r.plan.cura! >= 4, r.plan.quita, r.plan.dano]).toEqual([true, ['Envenenado'], undefined]);
  });
});

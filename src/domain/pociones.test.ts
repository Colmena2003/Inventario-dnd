// Las pociones oficiales de las dos ediciones hacen algo al beberlas, con los datos reales.
import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import magicos from '../data/compendio/magicos.json';
import { aplicarAccion } from './acciones';
import { accionesActivas } from './accionesActivas';
import type { EntradaObjeto } from './compendio';
import { costeObjeto } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { prepararLanzamiento, aplicarLanzamiento } from './lanzamiento';
import { pocionDe, textoDeObjeto } from './pociones';
import type { Estado, Objeto, Personaje } from './tipos';
import { prepararUso, quitarEfecto } from './uso';

const todos = [...objetos, ...magicos] as unknown as EntradaObjeto[];
const bebibles = todos.filter((x) => /^(?:Potion of|Elixir of|Philter of|Oil of (?!Taggit))/.test(x.nombre) && !x.objeto.tiradaUso);

function beber(nombre: string, ed: '2014' | '2024', cambios: Partial<Personaje> = {}, a = 1) {
  const x = todos.find((y) => y.nombre === nombre && y.version === ed)!;
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
  const p0 = { ...e0.personajes[0], ...cambios };
  const o = { ...x.objeto, edicion: ed, descripcion: x.descripcion, id: 'o', cantidad: 2, propietario: { tipo: 'personaje', id: p0.id }, equipadoEn: null } as unknown as Objeto;
  const e = { ...e0, personajes: [p0, { ...p0, id: 'otro', nombre: 'Otro' }], objetos: [o] } as Estado;
  const r = prepararUso(e, 'o', undefined, () => 0.5, a === 2 ? 'otro' : undefined);
  if (!r.ok) throw new Error(r.motivo);
  const tras = aplicarAccion(e, { tipo: 'usar-objeto', plan: r.plan, nombre: o.nombre, id: 'a', fecha: 1, quien: { id: p0.id, nombre: 'P', rol: { tipo: 'dm' } } } as never);
  const p = tras.personajes[a - 1];
  return { e: tras, p, o, texto: r.texto, h: hoja(tras, p), antes: hoja(e, p0) };
}

describe('Las pociones hacen lo que dicen', () => {
  it('todas las oficiales sin curación tienen su regla', () => {
    expect(bebibles.length).toBeGreaterThan(80);
    expect(bebibles.filter((x) => !pocionDe({ nombre: x.nombre, edicion: x.version })).map((x) => `${x.nombre} ${x.version}`)).toEqual([]);
    for (const x of bebibles) expect(beber(x.nombre, x.version as '2014').texto).toContain('usa ');
  });

  it.each(['2014', '2024'] as const)('fuerza de gigante, resistencia y vuelo (%s)', (ed) => {
    expect(beber('Potion of Fire Giant Strength', ed, { fue: 16 }).h.mod.fue).toBe(7);
    expect(beber('Potion of Cloud Giant Strength', ed, { fue: 30 }).h.mod.fue).toBe(10);
    expect(beber('Potion of Cold Resistance', ed).h.resistencias.map((x) => x.texto)).toContain('frío');
    const v = beber('Potion of Flying', ed);
    expect(v.h.velocidad.volar?.total).toBe(v.h.velocidad.caminar.total);
  });

  it('velocidad y heroísmo: CA +2, 10 PV temporales sin bajar los que ya tuviera, y se puede dar a otro', () => {
    const s = beber('Potion of Speed', '2024');
    expect(s.h.ca.total).toBe(s.antes.ca.total + 2);
    expect(beber('Potion of Heroism', '2014').p.pvTemporales).toBe(10);
    expect(beber('Potion of Heroism', '2014', { pvTemporales: 14 }).p.pvTemporales).toBe(14);
    expect(beber('Potion of Heroism', '2024', {}, 2).p.pvTemporales).toBe(10);
  });

  it('la invisibilidad pone su condición y se va con el efecto', () => {
    const x = beber('Potion of Invisibility', '2014');
    expect(x.p.condiciones).toContain('Invisible');
    expect(x.p.efectos![0].acabaAl).toBe('atacar-o-lanzar');
    expect(quitarEfecto(x.e, x.p.id, x.p.efectos![0].id).personajes[0].condiciones).toEqual([]);
    expect(beber('Potion of Greater Invisibility', '2024').p.efectos![0].acabaAl).toBeUndefined();
  });

  it('curan condiciones y agotamiento', () => {
    expect(beber('Elixir of Health', '2014', { condiciones: ['Envenenado', 'Derribado'] }).p.condiciones).toEqual(['Derribado']);
    const v = beber('Potion of Vitality', '2024', { condiciones: ['Envenenado'], agotamiento: 3 });
    expect([v.p.condiciones, v.p.agotamiento ?? 0]).toEqual([[], 0]);
  });

  it('el veneno hace daño, con sus resistencias', () => {
    const x = beber('Potion of Poison', '2024', { pvActual: 40 });
    const n = 40 - x.p.pvActual;
    expect(n).toBeGreaterThanOrEqual(4);
    expect(40 - beber('Potion of Poison', '2024', { pvActual: 40, resistencias: ['veneno'] }).p.pvActual).toBe(Math.floor(n / 2));
  });

  it('la de crecer dura 1d4 horas en 2014 y 10 minutos en 2024; la de tamaño gigante dobla los PV', () => {
    const d = beber('Potion of Growth', '2014').p.efectos![0].duracion as { segundos: number };
    expect(d.segundos % 3600).toBe(0);
    expect(beber('Potion of Growth', '2024').p.efectos![0].duracion).toEqual({ tipo: 'tiempo', segundos: 600 });
    const g = beber('Potion of Giant Size', '2014', { pvActual: 20 });
    expect(g.h.pvMax.total).toBeGreaterThanOrEqual(g.antes.pvMax.total * 2);
    expect(g.p.pvActual).toBe(20 + g.antes.pvMax.total);
  });

  it('el aliento de fuego sale en la barra tres veces', () => {
    const x = beber('Potion of Fire Breath', '2014');
    const e = { ...x.e, instancias: [{ id: 'g', nombre: 'Goblin', pvActual: 90, pvMax: 90, condiciones: [], creada: 0 }] } as unknown as Estado;
    let r = e;
    for (let i = 0; i < 3; i++) {
      const p = r.personajes[0], h = accionesActivas(p)[0];
      expect(h.usos).toBe(3 - i);
      const l = prepararLanzamiento(r, { lanzadorId: p.id, hechizo: h, nivel: 0, objetivos: [], criaturas: ['g'] }, () => 3);
      if (!l.ok) throw new Error(l.motivo);
      expect(l.plan.tarjeta!.salvacion?.cd).toBe(13);
      r = aplicarLanzamiento(r, l.plan);
    }
    expect(accionesActivas(r.personajes[0])).toEqual([]);
  });

  it('beberla cuesta la adicional en 2024 y la acción en 2014, diga lo que diga su texto', () => {
    const gas = (edicion: '2014' | '2024') => costeObjeto({ nombre: 'Potion of Gaseous Form', edicion, descripcion: 'until you end the effect as a bonus action' });
    expect([gas('2014'), gas('2024')]).toEqual(['accion', 'adicional']);
  });

  it('queda dicho en el registro aunque no tire dados', () => {
    const x = beber('Potion of Flying', '2014');
    const entrada = { id: 'n', fecha: 1, autor: 'P', quien: x.p.id, tipo: 'mensaje', emote: true, texto: 'usa Potion of Flying' };
    const r = prepararUso(x.e, 'o');
    expect(r.ok && aplicarAccion(x.e, { tipo: 'usar-objeto', plan: r.plan, nombre: 'x', entrada, id: 'b', fecha: 2, quien: { id: x.p.id, nombre: 'P', rol: { tipo: 'dm' } } } as never).registro?.[0].id).toBe('n');
  });

  it('lo puesto a mano manda y ningún texto trae marcas del importador', () => {
    expect(pocionDe({ nombre: 'Potion of Speed', alUsar: { nombre: 'x', duracion: { tipo: 'indefinida' }, modificadores: [] } })).toBeNull();
    expect(todos.filter((x) => x.descripcion.includes('{#')).map((x) => x.id)).toEqual([]);
    expect(textoDeObjeto({ nombre: 'Potion of Fire Resistance', descripcion: '{#itemEntry Potion of Resistance}' })).toContain('fire damage for 1 hour');
  });
});

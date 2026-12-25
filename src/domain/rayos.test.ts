// A quién va cada rayo, haz o dardo de un conjuro que los reparte, con los datos reales y en las dos ediciones.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { heroe } from './heroePrueba';
import { motivoNoLanzar, prepararDanoConjuro, prepararLanzamiento, rayosDeConjuro, repartirRayos, vistaLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { Estado, HabilidadPj } from './tipos';

const EDS = [['clase:wizard', '2014'], ['clase:wizard-2024', '2024']] as const;
const conjuro = (nombre: string, ed: string) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, `h-${nombre}`);

function mesa(clase: string, ed: string, nombre: string, nivelPj: number, sub?: string, mas: HabilidadPj[] = []) {
  const h = conjuro(nombre, ed), e0 = heroe(clase, nivelPj, sub, { espaciosUsados: [], int: 18, car: 18 });
  const e = {
    ...e0, personajes: e0.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...p.habilidades!, h, ...mas] })),
    instancias: ['a', 'b', 'c'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], creada: 0 })),
  } as unknown as Estado;
  const el = (x: Partial<EleccionLanzamiento>): EleccionLanzamiento => ({ lanzadorId: e.personajes[0].id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...x });
  const plan = (x: Partial<EleccionLanzamiento>) => { const r = prepararLanzamiento(e, el(x), () => 2); if (!r.ok) throw new Error(r.motivo); return r.plan; };
  const aQuien = (x: Partial<EleccionLanzamiento>) => plan(x).ataques.map((y) => y.objetivos?.[0]);
  return { e, h, el, plan, aQuien };
}

describe('repartirRayos', () => {
  it('manda los dichos y reparte los que sobran, primero a quien no tiene', () => {
    expect(repartirRayos(3, ['a'])).toEqual(['a', 'a', 'a']);
    expect(repartirRayos(3, ['a', 'b'])).toEqual(['a', 'b', 'a']);
    expect(repartirRayos(4, ['a', 'b'], ['b', 'b'])).toEqual(['b', 'b', 'a', 'a']);
    expect(repartirRayos(2, ['a', 'b'], ['b', 'b', 'b'])).toEqual(['b', 'b']);
    expect(repartirRayos(3, [])).toEqual([]);
  });
});

describe('cada rayo a quien se le dice', () => {
  // «You can hurl them at one target or several»
  it.each(EDS)('Scorching Ray (%s)', (c, ed) => {
    const m = mesa(c, ed, 'Scorching Ray', 5);
    expect(rayosDeConjuro(m.h, 3, 5)).toBe(4);
    expect(m.aQuien({ criaturas: ['a', 'b'], rayos: ['a', 'b', 'b'] })).toEqual(['a', 'b', 'b']);
    // Antes, con dos elegidos para tres rayos, ninguno decía a quién iba
    expect(m.aQuien({ criaturas: ['a', 'b'] })).toEqual(['a', 'b', 'a']);
    expect(m.aQuien({ criaturas: ['a'] })).toEqual(['a', 'a', 'a']);
    expect(m.aQuien({})).toEqual([undefined, undefined, undefined]);
  });

  // «You can direct the beams at the same target or at different ones»
  it.each([['clase:warlock', '2014'], ['clase:warlock-2024', '2024']])('Eldritch Blast (%s): tantos objetivos como haces', (c, ed) => {
    const m = mesa(c, ed, 'Eldritch Blast', 5);
    expect(vistaLanzamiento(m.e, m.e.personajes[0], m.h, 0).maximo).toBe(2);
    expect(m.aQuien({ criaturas: ['a', 'b'] })).toEqual(['a', 'b']);
    expect(motivoNoLanzar(m.e, m.el({ criaturas: ['a', 'b', 'c'] }))).toMatch(/como mucho a 2/);
    const n1 = mesa(c, ed, 'Eldritch Blast', 4);
    expect(rayosDeConjuro(n1.h, 0, 4)).toBe(0);
    expect(motivoNoLanzar(n1.e, n1.el({ criaturas: ['a', 'b'] }))).toMatch(/como mucho a 1 /);
  });

  // «A dart deals 1d4 + 1 force damage to its target»
  it.each(EDS)('Magic Missile (%s): a cada uno, el daño de sus dardos', (c, ed) => {
    const m = mesa(c, ed, 'Magic Missile', 5);
    const d = m.plan({ criaturas: ['a', 'b'], rayos: ['a', 'a', 'b'] }).tarjeta!.danoPendiente!;
    expect(d.partes.map((x) => x.formula)).toEqual(['2d4+2', '1d4+1']);
    const p = m.e.personajes[0];
    expect(prepararDanoConjuro(m.e, { quien: p.id, nombre: 'x', estilo: undefined as never }, d, () => 2).danos).toEqual([{ personajeId: 'a', n: 6 }, { personajeId: 'b', n: 3 }]);
    expect(m.plan({ criaturas: ['a'] }).tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(['3d4+3']);
    expect(m.plan({ criaturas: ['a', 'b'], nivel: 2 }).tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(['2d4+2', '2d4+2']);
  });

  it('Magic Missile de un evocador: el INT, en una sola tirada', () => {
    const m = mesa('clase:wizard', '2014', 'Magic Missile', 10, 'subclase:wizard-evocation');
    expect(m.plan({ criaturas: ['a', 'b'] }).tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(['2d4+2+4', '1d4+1']);
  });

  // [2014] Twinned Spell: «target a second creature in range with the same spell»
  it('Hechizo gemelo sobre Ray of Frost: un ataque a cada uno', () => {
    const o = (opciones as unknown as { nombre: string; version: string; id: string; descripcion: string }[]).find((x) => /^Twinned/.test(x.nombre) && x.version === '2014')!;
    const gem = { id: 'g', nombre: o.nombre, tipo: 'clase', compendioId: o.id, mecanica: 'texto', descripcion: o.descripcion } as unknown as HabilidadPj;
    const m = mesa('clase:sorcerer', '2014', 'Ray of Frost', 5, undefined, [gem]);
    expect(m.aQuien({ criaturas: ['a', 'b'], metamagia: ['gemelo'] })).toEqual(['a', 'b']);
    expect(m.aQuien({ criaturas: ['a'] })).toEqual(['a']);
  });
});

// Dispel Magic, Remove Curse y la prueba de Counterspell, con los conjuros reales de cada edición y de punta a punta.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { conjurosSobre, maldicionesDe, pruebaDeConjuro } from './disipar';
import { heroe } from './heroePrueba';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { crearEntrada } from './registro';
import type { Estado, HabilidadPj } from './tipos';

const todos = hechizos as unknown as EntradaConjuro[];
const hechizo = (nombre: string, ed: '2014' | '2024') => rasgoDeEntrada(todos.find((x) => x.nombre === nombre && x.version === ed)!, nombre);
/** El mago (0), dos compañeros (1 y 2) que también saben los conjuros, y dos criaturas. */
function mesa(ed: '2014' | '2024', sabe: string[], sub?: string, nivel = 20): Estado {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', nivel, sub);
  const hs = sabe.map((n) => hechizo(n, ed));
  return {
    ...e0, registro: [], personajes: e0.personajes.slice(0, 3).map((p, i) => ({ ...e0.personajes[0], id: p.id, nombre: p.nombre, agotamiento: 0, espaciosUsados: [], habilidades: [...(i ? [] : e0.personajes[0].habilidades!), ...hs] })),
    instancias: ['a', 'b'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], creada: 0 })),
  } as unknown as Estado;
}
/** Lanza de verdad: aplica y deja su tarjeta en el registro (salvo que se pida que ya no esté). */
function lanza(e: Estado, quien: number, nombre: string, nivel: number, x: Partial<EleccionLanzamiento> = {}, d20 = 1, conTarjeta = true) {
  const p = e.personajes[quien], h = p.habilidades!.find((y) => y.nombre === nombre) as HabilidadPj;
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel, objetivos: [], ...x }, (c) => (c === 20 ? d20 : 1));
  if (!r.ok) throw new Error(r.motivo);
  const y = aplicarLanzamiento(e, r.plan);
  return { plan: r.plan, e: conTarjeta && r.plan.tarjeta ? { ...y, registro: [crearEntrada({ autor: 'x', quien: p.id, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }), ...(y.registro ?? [])] } : y };
}
const id = (e: Estado, i: number) => e.personajes[i].id;
const lleva = (e: Estado, i: number) => (e.personajes[i].efectos ?? []).map((x) => x.nombre);
const cambiosDe = (p: { tarjeta: { objetivos: { cambios: string[] }[] } | null }) => p.tarjeta!.objetivos.flatMap((o) => o.cambios).join(' · ');

describe.each(['2014', '2024'] as const)('Dispel Magic (%s)', (ed) => {
  it('«Any spell of 3rd level or lower on the target ends», sin tirar, y quien lo mantenía deja de concentrarse', () => {
    const a = lanza(mesa(ed, ['Haste', 'Dispel Magic']), 1, 'Haste', 3, { objetivos: [id(mesa(ed, []), 2)] }).e;
    expect(conjurosSobre(a, id(a, 2))).toMatchObject([{ nombre: 'Haste', nivel: 3 }]);
    expect(conjurosSobre(a, id(a, 1))).toEqual([]);
    const r = lanza(a, 0, 'Dispel Magic', 3, { criaturas: [id(a, 2)] });
    expect(r.plan.dados).toHaveLength(0);
    expect(cambiosDe(r.plan)).toContain('Se acaba Haste');
    expect(lleva(r.e, 2)).not.toContain('Haste');
    expect(r.e.personajes[1].efectos!.some((x) => x.concentracion)).toBe(false);
  });
  it('uno de nivel mayor pide una prueba contra 10 + su nivel; con un espacio de su nivel, no', () => {
    const a = lanza(mesa(ed, ['Haste', 'Dispel Magic']), 1, 'Haste', 6, { objetivos: [id(mesa(ed, []), 2)] }).e;
    const falla = lanza(a, 0, 'Dispel Magic', 3, { criaturas: [id(a, 2)] }, 2);
    expect(falla.plan.dados[0].motivo).toContain('CD 16');
    expect(lleva(falla.e, 2)).toContain('Haste');
    // d20 + 3 de INT
    expect(lleva(lanza(a, 0, 'Dispel Magic', 3, { criaturas: [id(a, 2)] }, 13).e, 2)).not.toContain('Haste');
    const igual = lanza(a, 0, 'Dispel Magic', 6, { criaturas: [id(a, 2)] });
    expect(igual.plan.dados).toHaveLength(0);
    expect(lleva(igual.e, 2)).not.toContain('Haste');
  });
  it('solo se acaba en el objetivo: los demás lo conservan y quien lo mantiene sigue concentrado', () => {
    const m = mesa(ed, ['Bless', 'Dispel Magic']);
    const a = lanza(m, 1, 'Bless', 1, { objetivos: [id(m, 0), id(m, 1), id(m, 2)] }).e;
    const uno = lanza(a, 0, 'Dispel Magic', 3, { criaturas: [id(a, 2)] }).e;
    expect([0, 1, 2].map((i) => conjurosSobre(uno, id(uno, i)).length)).toEqual([1, 1, 0]);
    // Sobre quien lo lanzó: deja de hacerle efecto, pero lo sigue manteniendo
    const suyo = lanza(uno, 0, 'Dispel Magic', 3, { criaturas: [id(a, 1)] }).e;
    expect([0, 1, 2].map((i) => conjurosSobre(suyo, id(suyo, i)).length)).toEqual([1, 0, 0]);
    expect(suyo.personajes[1].efectos!.some((x) => x.concentracion)).toBe(true);
  });
  it('se lleva también la condición que puso (Hold Person) en una criatura', () => {
    const m = mesa(ed, ['Hold Person', 'Dispel Magic']);
    const e0 = { ...m, instancias: m.instancias!.map((i) => ({ ...i, condiciones: ['Paralizado'], detalleCondiciones: { paralizado: { desde: 0, origen: id(m, 1), fuente: 'Hold Person', lanzamientoId: 'lz-000000000000' } } })) } as Estado;
    expect(conjurosSobre(e0, 'a')).toMatchObject([{ nombre: 'Hold Person', nivel: 2 }]);
    const r = lanza(e0, 0, 'Dispel Magic', 3, { criaturas: ['a'] }).e;
    expect(r.instancias!.map((i) => i.condiciones)).toEqual([[], ['Paralizado']]);
  });
  it('sin tarjeta en el registro, el nivel es el del conjuro; si no se sabe, no se inventa', () => {
    const m = mesa(ed, ['Haste', 'Dispel Magic']);
    const a = lanza(m, 1, 'Haste', 3, { objetivos: [id(m, 2)] }, 1, false).e;
    expect(conjurosSobre(a, id(a, 2))[0].nivel).toBe(3);
    const raro = { ...m, personajes: m.personajes.map((p, i) => (i === 2 ? { ...p, efectos: [{ id: 'x', nombre: 'Luz rara', lanzamientoId: 'lz-111111111111', modificadores: [], duracion: { tipo: 'indefinida' } }] } : p)) } as Estado;
    const r = lanza(raro, 0, 'Dispel Magic', 3, { criaturas: [id(m, 2)] });
    expect(cambiosDe(r.plan)).toContain('no se sabe a qué nivel');
    expect(lleva(r.e, 2)).toContain('Luz rara');
  });
  it('sin nada encima lo dice, y sin marcar a nadie se lanza igual (un área, un objeto)', () => {
    const m = mesa(ed, ['Dispel Magic']);
    expect(cambiosDe(lanza(m, 0, 'Dispel Magic', 3, { criaturas: ['a'] }).plan)).toContain('No lleva ningún conjuro');
    expect(lanza(m, 0, 'Dispel Magic', 3).plan.tarjeta!.pasivas!.join()).toContain('lo quita el Máster');
  });
});

it('un rasgo no es un conjuro: Dispel Magic no lo quita', () => {
  const m = mesa('2014', ['Dispel Magic']);
  const e = { ...m, personajes: m.personajes.map((p, i) => (i === 1 ? { ...p, habilidades: [...p.habilidades!, { id: 'r', nombre: 'Emboldening Bond', tipo: 'clase', mecanica: 'texto' }] } : i === 2 ? { ...p, efectos: [{ id: 'x', nombre: 'Emboldening Bond', lanzadorId: id(m, 1), lanzamientoId: 'lz-222222222222', modificadores: [], duracion: { tipo: 'indefinida' } }] } : p)) } as Estado;
  expect(conjurosSobre(e, id(e, 2))).toEqual([]);
});

describe('La prueba de quien es bueno en abjuración', () => {
  const con = (ed: '2014' | '2024', sub: string, nivel: number, n: string) => { const e = mesa(ed, ['Dispel Magic', 'Counterspell'], sub, nivel), p = e.personajes[0]; return pruebaDeConjuro(e, p, p.habilidades!.find((h) => h.nombre === n)!).total; };
  it('[2014] Improved Abjuration suma la competencia en Dispel Magic y en Counterspell desde el nivel 10', () => {
    expect([con('2014', 'subclase:wizard-abjuration', 9, 'Dispel Magic'), con('2014', 'subclase:wizard-abjuration', 10, 'Dispel Magic'), con('2014', 'subclase:wizard-abjuration', 10, 'Counterspell')]).toEqual([3, 7, 7]);
  });
  it('[2024] Spell Breaker suma la competencia, y si no acaba con ninguno el espacio no se gasta', () => {
    expect(con('2024', 'subclase:wizard-abjurer-2024', 10, 'Dispel Magic')).toBe(7);
    const m = mesa('2024', ['Haste', 'Dispel Magic'], 'subclase:wizard-abjurer-2024', 12);
    const a = lanza(m, 1, 'Haste', 6, { objetivos: [id(m, 2)] }).e;
    const gastados = (d20: number) => lanza(a, 0, 'Dispel Magic', 3, { criaturas: [id(a, 2)] }, d20).e.personajes[0].espaciosUsados?.[2] ?? 0;
    expect([gastados(2), gastados(19)]).toEqual([0, 1]);
  });
});

it.each(['2014', '2024'] as const)('Remove Curse (%s): «all curses affecting one creature… end»', (ed) => {
  const m = mesa(ed, ['Remove Curse', 'Haste']);
  const ef = (n: string) => ({ id: n, nombre: n, lanzadorId: 'a', modificadores: [], duracion: { tipo: 'indefinida' } });
  const e = { ...m, personajes: m.personajes.map((p, i) => (i === 2 ? { ...p, efectos: [ef('Bestow Curse'), ef('Hex'), ef('Haste')] } : p)) } as unknown as Estado;
  expect(maldicionesDe(e, id(e, 2)).map((x) => x.nombre)).toEqual(['Bestow Curse', 'Hex']);
  const r = lanza(e, 0, 'Remove Curse', 3, { objetivos: [id(e, 2)] });
  expect(lleva(r.e, 2)).toEqual(['Haste']);
  expect(cambiosDe(r.plan)).toContain('Se acaba Bestow Curse y Hex');
});

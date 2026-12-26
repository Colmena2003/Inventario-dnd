// Los conjuros lanzados con un espacio mayor hacen lo que dice su «At Higher Levels», con los datos reales.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { formulaLanzada } from './conjuros';
import { conReglaConjuro } from './efectosConjuro';
import { heroe } from './heroePrueba';
import { prepararLanzamiento, rayosDeConjuro, reglaAlLanzar, vistaLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { Estado } from './tipos';

const todos = hechizos as unknown as EntradaConjuro[];
function mesa(nombre: string, ed: '2014' | '2024') {
  const h = rasgoDeEntrada(todos.find((x) => x.nombre === nombre && x.version === ed)!, 'h');
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 20, undefined, { espaciosUsados: [] });
  const e = { ...e0, personajes: e0.personajes.map((p, i) => (i ? p : { ...p, habilidades: [h] })), instancias: ['a', 'b', 'c'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], creada: 0 })) } as unknown as Estado;
  const p = e.personajes[0], r = conReglaConjuro(h, reglaAlLanzar(e, p, h));
  const lanzar = (nivel: number, x: Partial<EleccionLanzamiento> = {}) => { const y = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel, objetivos: [], ...x }, () => 1); if (!y.ok) throw new Error(y.motivo); return y.plan; };
  return { e, p, r, lanzar, dano: (nivel: number) => formulaLanzada(r, r.tiradas!.find((t) => t.tipo === 'dano')!, nivel, 20), vista: (nivel: number) => vistaLanzamiento(e, p, r, nivel) };
}

describe('Con un espacio mayor', () => {
  it.each([
    ['Frost Fingers', '2014', 3, '4d8'], ['Festering Blast', '2024', 6, '6d10'], ['Grave Ground', '2024', 7, '8d6'], ['Negative Energy Flood', '2024', 7, '5d10+25'],
    ['Transfix', '2024', 9, '6d8'], ['Wither and Bloom', '2024', 4, '5d6'], ['Chaos Bolt', '2014', 3, '2d8+3d6'], ['Chaos Bolt', '2014', 1, '2d8+1d6'],
  ] as const)('%s (%s) a nivel %i hace %s', (n, ed, nivel, f) => expect(mesa(n, ed).dano(nivel)).toBe(f));

  it('Spirit Shroud sube cada dos niveles y Conjure Minor Elementals (2024), cada uno', () => {
    const extra = (x: ReturnType<typeof mesa>, nivel: number, el = {}) => JSON.stringify(x.lanzar(nivel, el).efectos);
    const s = mesa('Spirit Shroud', '2014');
    expect(extra(s, 4, { elegido: 'frío' })).toContain('"1d8 frío"');
    expect(extra(s, 7, { elegido: 'frío' })).toContain('"3d8 frío"');
    expect(extra(mesa('Conjure Minor Elementals', '2024'), 6)).toContain('"4d8 (');
  });

  it.each([["Tasha's Hideous Laughter", '2024', 3, 3], ["Tasha's Hideous Laughter", '2014', 3, 1], ['Freedom of Movement', '2024', 5, 2], ['Gaseous Form', '2024', 5, 3], ['Spider Climb', '2024', 4, 3], ['Spider Climb', '2014', 4, 1]] as const)(
    '%s (%s) a nivel %i admite %i', (n, ed, nivel, max) => expect(mesa(n, ed).vista(nivel).maximo).toBe(max));

  it("Spellfire Flare lanza un rayo más por nivel y Jim's Magic Missile, tres dardos", () => {
    const f = mesa('Spellfire Flare', '2024'), j = mesa("Jim's Magic Missile", '2014');
    expect([rayosDeConjuro(f.r, 1, 20), rayosDeConjuro(f.r, 3, 20), rayosDeConjuro(j.r, 1, 20), rayosDeConjuro(j.r, 2, 20)]).toEqual([0, 3, 3, 4]);
    expect(f.lanzar(3, { criaturas: ['a', 'b'], rayos: ['b', 'b', 'a'] }).ataques.map((x) => x.objetivos![0])).toEqual(['b', 'b', 'a']);
  });

  it('Hex dura 1 hora, 8 a nivel 3 y 24 a nivel 5; en 2024, 4 a nivel 2', () => {
    const dura = (ed: '2014' | '2024', nivel: number) => mesa('Hex', ed).lanzar(nivel, { criaturas: ['a'], elegido: 'Fuerza' }).efectos.find((x) => x.efecto.concentracion)!.efecto.duracion;
    expect([1, 2, 3, 5].map((x) => dura('2014', x))).toEqual([3600, 3600, 28800, 86400].map((segundos) => ({ tipo: 'tiempo', segundos })));
    expect(dura('2024', 2)).toEqual({ tipo: 'tiempo', segundos: 14400 });
  });

  it.each(['2014', '2024'] as const)('Bestow Curse (%s) a nivel 5 no pide concentración', (ed) => {
    const m = mesa('Bestow Curse', ed), con = (nivel: number) => m.lanzar(nivel, { criaturas: ['a'], modo: 'Contra ti' });
    expect(con(4).tarjeta!.concentracion).toBe(true);
    expect(con(5).tarjeta!.concentracion).toBeUndefined();
    expect(con(5).efectos.some((x) => x.efecto.concentracion)).toBe(false);
  });

  it.each(['2014', '2024'] as const)('Geas (%s): 30 días, un año a nivel 7 y sin fin a nivel 9', (ed) => {
    const m = mesa('Geas', ed), dura = (nivel: number) => {
      const y = m.lanzar(nivel, { criaturas: ['a'] });
      return JSON.stringify(y).match(/"duracion":\{[^}]*\}/)?.[0];
    };
    expect(dura(5)).toContain('2592000');
    expect(dura(7)).toContain(String(365 * 86400));
    expect(dura(9)).toContain('indefinida');
  });

  it.each(['2014', '2024'] as const)('Etherealness (%s): solo tú a nivel 7; tres a nivel 8 y seis a nivel 9', (ed) => {
    const m = mesa('Etherealness', ed), ids = m.e.personajes.map((x) => x.id);
    expect(m.vista(8).maximo).toBe(3);
    expect(m.vista(9).maximo).toBe(6);
    const pj = (nivel: number, objetivos: string[]) => m.lanzar(nivel, { objetivos }).efectos.map((x) => (x as unknown as { personajeId: string }).personajeId);
    expect(pj(7, [])).toEqual([ids[0]]);
    expect(pj(8, ids.slice(0, 3))).toHaveLength(3);
  });

  it('los nombres de las tablas están en el compendio', async () => {
    const texto = (await import('node:fs')).readFileSync('src/domain/espacioMayor.ts', 'utf8');
    const claves = [...texto.matchAll(/^ {2}(?:'([^']+)'|"([^"]+)"|([a-z]+)): (?:\{|igual)/gm)].map((m) => m[1] ?? m[2] ?? m[3]);
    expect(claves.length).toBeGreaterThan(20);
    expect(claves.filter((k) => !todos.some((x) => x.nombre.toLowerCase() === k))).toEqual([]);
  });
});

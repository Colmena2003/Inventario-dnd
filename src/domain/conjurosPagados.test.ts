// Conjuros que se pagan con ki, puntos de hechicería o Canalizar divinidad (conjurosPagados.ts), con el texto de su edición.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaConjuro } from './compendio';
import { lanzarConjuro, opcionesDe } from './conjuros';
import { CONJUROS_CONOCIDOS, CONJUROS_PAGADOS } from './conjurosPagados';
import { conConjurosDeSubclase } from './conjurosSubclase';
import { clases, heroe } from './heroePrueba';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';
import { usoDe } from './usoTexto';

const conjuros = hechizos as unknown as EntradaConjuro[];
const yo = (e: Estado) => e.personajes[0];
function de(sub: string, nivel: number): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = heroe(c.id, nivel, `subclase:${sub}`);
  let i = 0;
  const p = conConjurosDeSubclase({ edicion: c.version, clases, conjuros: conjuros.filter((x) => x.version === c.version) }, yo(e), () => `c${i++}`);
  return ajustarUsosPorNivel({ ...e, personajes: [p, ...e.personajes.slice(1)] }, p.id);
}
const pagado = (e: Estado, n: string) => yo(e).habilidades!.find((h) => h.conjuro && h.nombre === n && h.origen?.includes(':gratis:pago-'))!;
const rasgo = (e: Estado, r: RegExp) => yo(e).habilidades!.find((h) => !h.conjuro && r.test(h.nombre))!;
const opciones = (e: Estado, h: HabilidadPj) => opcionesDe(yo(e), h, [], yo(e).edicion);
const quedan = (e: Estado, r: RegExp) => rasgo(e, r).usos ?? rasgo(e, r).usosMax;

it('cada rasgo y cada conjuro de las tablas existen en su edición', () => {
  for (const x of [...CONJUROS_PAGADOS, ...CONJUROS_CONOCIDOS.map((y) => ({ ...y, conjuros: [y.conjuro] }))]) {
    const c = clases.find((y) => y.id === x.de || y.subclases?.some((s) => s.id === x.de))!;
    const r = (c.id === x.de ? c.rasgos! : c.subclases!.find((s) => s.id === x.de)!.rasgos).find((y) => y.nombre === x.rasgo);
    expect(r, `${x.de} ${x.rasgo}`).toBeTruthy();
    for (const n of x.conjuros) expect(conjuros.some((y) => y.version === c.version && y.nombre.toLowerCase() === n.toLowerCase()), n).toBe(true);
  }
});

describe('Shadow Arts', () => {
  it('[2014] cuatro conjuros por 2 de ki y Minor Illusion; el rasgo ya no lleva botón', () => {
    const e = de('monk-shadow', 5);
    expect(['Darkness', 'Darkvision', 'Pass without Trace', 'Silence'].map((n) => opciones(e, pagado(e, n)).map((o) => [o.nivel, o.pago?.cuesta, o.pago?.quedan]))).toEqual(Array(4).fill([[2, 2, 5]]));
    expect(yo(e).habilidades!.some((h) => h.conjuro && h.nombre === 'Minor Illusion')).toBe(true);
    const x = lanzarConjuro(e, yo(e).id, pagado(e, 'Silence').id, { nivel: 2 });
    expect(quedan(x, /^Ki$/)).toBe(3);
    const y = lanzarConjuro(x, yo(x).id, pagado(x, 'Darkness').id, { nivel: 2 });
    expect(opciones(y, pagado(y, 'Darkness'))).toEqual([]);
    expect(() => lanzarConjuro(y, yo(y).id, pagado(y, 'Darkness').id, { nivel: 2 })).toThrow(/2 de ki/);
    expect(usoDe(rasgo(e, /^Shadow Arts$/))).toBeNull();
  });
  it('[2024] Darkness por 1 de foco', () => {
    const e = de('monk-shadow-2024', 5), h = pagado(e, 'Darkness');
    expect(h.coste).toContain('1 Foco');
    expect(opciones(e, h)[0].pago).toMatchObject({ reserva: 'ki', cuesta: 1, foco: true });
    expect(quedan(lanzarConjuro(e, yo(e).id, h.id, { nivel: 2 }), /^Monk's Focus$/)).toBe(4);
  });
});

it('Searing Arc Strike [2014]: acción adicional, 2 de ki y uno más por nivel, hasta la mitad de su nivel de monje', () => {
  const niveles = (n: number) => { const e = de('monk-sun-soul-xge', n); return opciones(e, pagado(e, 'Burning Hands')).map((o) => [o.nivel, o.pago!.cuesta]); };
  expect(niveles(6)).toEqual([[1, 2], [2, 3]]);
  expect(niveles(10)).toEqual([[1, 2], [2, 3], [3, 4], [4, 5]]);
  const e = de('monk-sun-soul-xge', 10), h = pagado(e, 'Burning Hands');
  expect(h.coste).toMatch(/^Acción adicional · /);
  expect(quedan(lanzarConjuro(e, yo(e).id, h.id, { nivel: 3 }), /^Ki$/)).toBe(6);
  expect(() => lanzarConjuro(e, yo(e).id, h.id, { nivel: 5 })).toThrow(/subir/);
});

it('disciplinas elementales [2014]: desde el nivel 5 se suben con más ki, solo las que mejoran', () => {
  const disciplina = (n: number, nombre: string, nivel: number, cuesta: number) => {
    const c = conjuros.find((x) => x.version === '2014' && x.nombre === nombre)!, e = de('monk-four-elements', n);
    return opciones(e, { id: 'd', nombre, tipo: 'conjuro', origen: 'opcion:x', descripcion: c.descripcion, coste: `Acción · ${cuesta} Ki · X`, conjuro: { ...c.conjuro, nivel, innato: true } } as HabilidadPj).map((o) => o.pago!.cuesta);
  };
  expect([disciplina(3, 'Burning Hands', 1, 2), disciplina(5, 'Burning Hands', 1, 2), disciplina(9, 'Burning Hands', 1, 2), disciplina(17, 'Burning Hands', 1, 2)]).toEqual([[2], [2, 3], [2, 3, 4], [2, 3, 4, 5, 6]]);
  expect(disciplina(17, 'Gust of Wind', 2, 2)).toEqual([2]);
});

it("War God's Blessing [2024]: Canalizar divinidad, sin concentración y 1 minuto; el de siempre no cambia", () => {
  const e = de('cleric-war-2024', 6);
  for (const n of ['Shield of Faith', 'Spiritual Weapon']) {
    const h = pagado(e, n), suyo = yo(e).habilidades!.find((x) => x.nombre === n && x !== h)!;
    expect([h.conjuro!.concentracion, h.conjuro!.duracion]).toEqual([undefined, { tipo: 'tiempo', segundos: 60 }]);
    expect(suyo.conjuro!.concentracion).toBe(true);
    expect(quedan(lanzarConjuro(e, yo(e).id, h.id, { nivel: h.conjuro!.nivel }), /^Channel Divinity$/)).toBe(2);
  }
  // Sin haber gastado nunca un uso, la ficha no guarda el máximo: sale de su nivel
  const nueva = { ...e, personajes: e.personajes.map((p) => ({ ...p, habilidades: p.habilidades?.map(({ usos: _u, usosMax: _m, ...h }) => h as HabilidadPj) })) };
  expect(opciones(nueva, pagado(nueva, 'Shield of Faith'))[0].pago).toMatchObject({ cuesta: 1, quedan: 3 });
  expect(recetaDe(e, yo(e), rasgo(e, /^War God's Blessing$/))).toBeNull();
});

it('Eyes of the Dark [2014]: Darkness con espacio o por 2 puntos de hechicería, desde el nivel 3', () => {
  expect(pagado(de('sorcerer-shadow-xge', 2), 'Darkness')).toBeUndefined();
  const e = de('sorcerer-shadow-xge', 3);
  expect(yo(e).habilidades!.filter((h) => h.conjuro && h.nombre === 'Darkness')).toHaveLength(2);
  expect(quedan(lanzarConjuro(e, yo(e).id, pagado(e, 'Darkness').id, { nivel: 2 }), /^Font of Magic/)).toBe(1);
});

it.each(['sorcerer-aberrant-mind-tce', 'sorcerer-aberrant-2024'])('Psionic Sorcery (%s): sus conjuros psiónicos, por tantos puntos como su nivel', (sub) => {
  const hadar = (e: Estado) => yo(e).habilidades!.find((h) => h.conjuro && h.nombre === 'Hunger of Hadar')!;
  const e = de(sub, 6);
  expect(opciones(e, hadar(e)).filter((o) => o.dote)).toEqual([{ nivel: 3, pacto: false, libres: 1, dote: 'psionica' }]);
  const x = lanzarConjuro(e, yo(e).id, hadar(e).id, { nivel: 3, dote: 'psionica' });
  expect(quedan(x, /^Font of Magic/)).toBe(3);
  expect(yo(x).espaciosUsados).toBeUndefined();
  const y = lanzarConjuro(x, yo(x).id, hadar(x).id, { nivel: 3, dote: 'psionica' });
  expect(opciones(y, hadar(y)).some((o) => o.dote)).toBe(false);
  const antes = de(sub, 5);
  expect(opciones(antes, hadar(antes)).some((o) => o.dote)).toBe(false);
});

it('volver a abrir la ficha no los duplica', () => {
  const e = de('monk-shadow', 5), c = clases.find((x) => x.subclases?.some((s) => s.id === 'subclase:monk-shadow'))!;
  expect(conConjurosDeSubclase({ edicion: '2014', clases, conjuros: conjuros.filter((x) => x.version === '2014') }, yo(e), () => 'otro')).toBe(yo(e));
  expect(c.version).toBe('2014');
});

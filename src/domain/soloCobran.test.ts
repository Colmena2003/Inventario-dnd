// Los rasgos de clase cuyo botón gastaba puntos o usos y no hacía nada más, con los rasgos reales del compendio. El trinquete
// del final es la lista de los que aún dicen solo «Gasta…»: los que quedan hacen lo suyo en la tirada que mejoran.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaConjuro } from './compendio';
import { conConjurosDeSubclase } from './conjurosSubclase';
import { clases, heroe } from './heroePrueba';
import { motivoCanje } from './formasDruida';
import { hoja } from './hoja';
import { aplicarRasgo, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import { norm } from './texto';
import type { Estado } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const rasgo = (e: Estado, n: string) => yo(e).habilidades!.find((h) => norm(h.nombre) === n)!;
const usar = (e: Estado, n: string, opcion: string, mas: Partial<EleccionRasgo> = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, n).id, objetivoId: yo(e).id, opcion, ...mas } as EleccionRasgo);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarRasgo(e, r.plan);
};

describe.each([['2014', 'clase:sorcerer', 'subclase:sorcerer-aberrant-mind-tce'], ['2024', 'clase:sorcerer-2024', 'subclase:sorcerer-aberrant-2024']])('Revelation in Flesh (%s)', (_ed, c, s) => {
  const e = heroe(c, 14, s), n = 'revelation in flesh';
  it('cada cambio cuesta un punto y se juntan de una vez', () => {
    const o = recetaDe(e, yo(e), rasgo(e, n))!.opciones!;
    expect(o).toHaveLength(15);
    expect(o.at(-1)).toMatchObject({ texto: 'Los cuatro', coste: 4 });
    const r = usar(e, n, 'volar-nadar');
    expect(rasgo(r, 'font of magic').usos).toBe(12);
    expect(o.find((x) => x.id === 'volar-nadar')!.lema).toContain('gasta 2 de tus puntos');
    const pies = hoja(e, yo(e)).velocidad.caminar.total;
    expect(hoja(r, yo(r)).velocidad.volar.total).toBe(pies);
    expect(hoja(r, yo(r)).velocidad.nadar.total).toBe(2 * pies);
  });
});

it('Sharpen the Blade: hasta +3 al ataque y al daño, un punto de ki por cada uno', () => {
  const e = heroe('clase:monk', 11, 'subclase:monk-kensei-xge'), r = usar(e, 'sharpen the blade', 'mas-3');
  expect(rasgo(r, 'ki').usos).toBe(8);
  expect(yo(r).efectos![0].modificadores).toContainEqual({ objetivo: 'dano:cac', valor: 3 });
});

it('Wild Resurgence (druida 2024, 5) no lleva botón propio: se canjea en la ventana de Forma salvaje', () => {
  const e = heroe('clase:druid-2024', 5);
  expect(recetaDe(e, yo(e), rasgo(e, 'wild resurgence'))).toBeNull();
  expect(motivoCanje(e, yo(e), { tipo: 'espacio' })).toBeNull();
});

it('Touch of Death (dominio de la Muerte, 2014): 5 más el doble del nivel de clérigo', () => {
  const e = heroe('clase:cleric', 6, 'subclase:cleric-death-dmg');
  const o = recetaDe(e, yo(e), rasgo(e, 'channel divinity: touch of death'))!.opciones![0];
  expect(o).toMatchObject({ dados: '17', tipoDados: 'dano', etiqueta: 'necrótico', marca: true });
});

it('Relentless (Maestro de batalla, 2024): 1d8 sin gastar un dado de superioridad', () => {
  const e = heroe('clase:fighter-2024', 15, 'subclase:fighter-battle-master-2024'), antes = rasgo(e, 'combat superiority').usos ?? 6;
  const r = usar(e, 'relentless', 'usar');
  expect(rasgo(r, 'combat superiority').usos ?? 6).toBe(antes);
});

it('Mind Magic (Conocimiento, 2024): las adivinaciones del dominio se pagan con Canalizar divinidad', () => {
  const e = heroe('clase:cleric-2024', 7, 'subclase:cleric-knowledge-2024-frhof');
  const p0 = { ...yo(e), clases: [{ ...yo(e).clases[0], subclaseId: 'subclase:cleric-knowledge-2024-frhof' }] };
  let i = 0;
  const p = conConjurosDeSubclase({ edicion: '2024', clases, conjuros: hechizos as unknown as EntradaConjuro[] }, p0, () => `n${i++}`);
  const pagados = p.habilidades!.filter((h) => h.conjuro && /Mind Magic$/.test(h.coste ?? ''));
  expect(pagados.map((h) => h.nombre).sort()).toEqual(['Arcane Eye', 'Comprehend Languages', 'Detect Magic', 'Detect Thoughts', 'Identify', 'Mind Spike', 'Tongues']);
  for (const h of pagados) expect(h.coste).toMatch(/^Acción · .*1 Canalizar · Mind Magic$/);
  expect(recetaDe(e, yo(e), rasgo(e, 'mind magic'))).toBeNull();
});

it('trinquete: los que solo dicen «Gasta…» hacen lo suyo en la tirada que mejoran', () => {
  const fuera = new Set<string>();
  for (const c of clases) for (const sub of [undefined, ...c.subclases!.map((s) => s.id)]) {
    const e = heroe(c.id, 20, sub), p = yo(e);
    for (const h of p.habilidades!) if (recetaDe(e, p, h)?.opciones?.some((o) => /^Gasta (?:\d+|los que elijas) /.test(o.lema) && !o.dados && !o.efecto && !o.pendiente)) fuera.add(`${c.version} ${h.nombre}`);
  }
  expect([...fuera].sort()).toMatchInlineSnapshot(`
    [
      "2014 Channel Divinity: Guided Strike",
      "2014 Diamond Soul",
      "2014 Drunkard's Luck",
      "2014 Elemental Wild Shape",
      "2014 Focused Aim",
      "2014 Guided Strike",
      "2014 Magical Guidance",
      "2014 Mastery of Death",
      "2014 Peerless Skill",
      "2014 Soul Blades",
      "2024 Disciplined Survivor",
      "2024 Guided Strike",
      "2024 Peerless Skill",
    ]
  `);
});

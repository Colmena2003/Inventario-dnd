// Lo que da un conjuro de mejora, contra su texto en cada edición (src/data/compendio/hechizos.json).

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { modosDe } from './modosConjuro';
import type { Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, ed: Edicion) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === ed)!, 'h');

/** Un clérigo de nivel 17 que se lo lanza a sí mismo. */
function lanzado(nombre: string, ed: Edicion, modo?: string) {
  const h = rasgo(nombre, ed), e0 = estadoInicial();
  const p: Personaje = { ...e0.personajes[0], id: 'yo', edicion: ed, clases: [{ clase: 'Clérigo', nivel: 17 }], sab: 18, caracteristicaConjuros: 'sab', espaciosMax: undefined, espaciosUsados: [], efectos: [], condiciones: [], habilidades: [h], pvTemporales: 0 };
  const e: Estado = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: ed } }, personajes: [p], objetos: [], instancias: [] };
  const r = prepararLanzamiento(e, { lanzadorId: 'yo', hechizo: h, nivel: h.conjuro!.nivel, objetivos: ['yo'], ...(modo ? { modo } : {}) }, () => 2);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  const d = aplicarLanzamiento(e, r.plan);
  const mods = d.personajes[0].efectos!.flatMap((x) => x.modificadores);
  const de = (objetivo: string) => mods.filter((m) => m.objetivo === objetivo).map((m) => m.texto);
  return { antes: hoja(e, p), hoja: hoja(d, d.personajes[0]), p: d.personajes[0], de, mods };
}

describe('conjuros de mejora: lo que da cada edición', () => {
  it('Mind Blank: inmune al psíquico, no solo resistente', () => {
    for (const ed of ['2014', '2024'] as const) {
      const r = lanzado('Mind Blank', ed);
      expect([r.de('inmunidad'), r.de('resistencia'), r.de('inmuneCondicion')]).toEqual([['psíquico'], [], ['hechizado']]);
    }
  });

  it('Stoneskin: en 2014 solo resiste lo no mágico; en 2024, todo', () => {
    expect(lanzado('Stoneskin', '2014').de('resistencia')).toContain('cortante no mágico');
    expect(lanzado('Stoneskin', '2024').de('resistencia')).toEqual(['contundente', 'perforante', 'cortante']);
  });

  it("Heroes' Feast: ventaja en SAB solo en 2014; resistencia al veneno solo en 2024", () => {
    const v = lanzado("Heroes' Feast", '2014'), n = lanzado("Heroes' Feast", '2024');
    expect([v.de('ventaja').length, v.de('resistencia').length]).toEqual([1, 0]);
    expect([n.de('ventaja').length, n.de('resistencia')]).toEqual([0, ['veneno']]);
    expect(n.hoja.pvMax.total).toBeGreaterThan(n.antes.pvMax.total);
  });

  it('Feign Death: en 2024, inmune a envenenado', () => {
    expect(lanzado('Feign Death', '2014').de('inmuneCondicion')).toEqual([]);
    expect(lanzado('Feign Death', '2024').de('inmuneCondicion')).toEqual(['envenenado']);
  });

  it('Gaseous Form y Wind Walk: vuelan y resisten según la edición', () => {
    for (const ed of ['2014', '2024'] as const) {
      const g = lanzado('Gaseous Form', ed), w = lanzado('Wind Walk', ed);
      expect(g.mods).toContainEqual({ objetivo: 'vel:volar', valor: 10, fijar: true });
      expect(w.mods).toContainEqual({ objetivo: 'vel:volar', valor: 300, fijar: true });
      for (const x of [g, w]) expect(x.de('resistencia')).toContain(ed === '2014' ? 'cortante no mágico' : 'cortante');
      expect(g.de('inmuneCondicion')).toEqual(ed === '2014' ? [] : ['derribado']);
    }
  });

  it('Spider Climb trepa, y Freedom of Movement de 2024 nada, como anda', () => {
    expect(lanzado('Spider Climb', '2014').mods).toContainEqual({ objetivo: 'vel:trepar', texto: 'caminar' });
    expect(lanzado('Freedom of Movement', '2024').mods).toContainEqual({ objetivo: 'vel:nadar', texto: 'caminar' });
    expect(lanzado('Freedom of Movement', '2014').mods.some((m) => m.objetivo === 'vel:nadar')).toBe(false);
  });

  it('Enhance Ability: la ventaja va sola a las pruebas y sus habilidades; en 2014, Constitución da 2d6 temporales', () => {
    expect(modosDe(rasgo('Enhance Ability', '2014')).map((m) => m.nombre)).toContain('Constitución');
    expect(modosDe(rasgo('Enhance Ability', '2024')).map((m) => m.nombre)).toEqual(['Fuerza', 'Destreza', 'Inteligencia', 'Sabiduría', 'Carisma']);
    const r = lanzado('Enhance Ability', '2024', 'Destreza');
    expect(r.hoja.habilidades.sigilo.vent?.length ?? 0).toBeGreaterThan(r.antes.habilidades.sigilo.vent?.length ?? 0);
    expect(r.hoja.iniciativa.vent?.length ?? 0).toBeGreaterThan(r.antes.iniciativa.vent?.length ?? 0);
    expect(lanzado('Enhance Ability', '2014', 'Constitución').p.pvTemporales).toBeGreaterThanOrEqual(2);
    expect(lanzado('Enhance Ability', '2014', 'Fuerza').p.pvTemporales).toBe(0);
  });

  it('Ceremony: seis ritos; la boda da +2 a la CA y la dedicación 1d4 a las salvaciones', () => {
    expect(modosDe(rasgo('Ceremony', '2014'))).toHaveLength(6);
    const boda = lanzado('Ceremony', '2014', 'Boda');
    expect(boda.hoja.ca.total - boda.antes.ca.total).toBe(2);
    expect(lanzado('Ceremony', '2014', 'Dedicación').mods).toContainEqual({ objetivo: 'salv:todas', dado: '1d4' });
  });
});

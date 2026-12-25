// Los conjuros que un rasgo, una dote o una invocación dejan lanzar como ritual, con el texto real del compendio
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaConjuro } from './compendio';
import { lanzarConjuro, opcionesDe } from './conjuros';
import { conConjurosDeSubclase, conjurosQueDan } from './conjurosSubclase';
import { clases, heroe } from './heroePrueba';
import type { HabilidadPj, Personaje } from './tipos';

const todos = hechizos as unknown as EntradaConjuro[];
const catDe = (p: Personaje) => ({ edicion: p.edicion!, clases, conjuros: todos.filter((x) => x.version === p.edicion) });
let n = 0;
const alDia = (p: Personaje) => conConjurosDeSubclase(catDe(p), p, () => `z${n++}`);
const conjuro = (nombre: string, version: string, mas: Partial<HabilidadPj>): HabilidadPj => {
  const c = todos.find((x) => x.nombre === nombre && x.version === version)!;
  return { id: nombre, nombre, tipo: 'conjuro', compendioId: c.id, mecanica: c.mecanica, coste: c.coste, conjuro: c.conjuro, ...mas } as HabilidadPj;
};
const pagos = (p: Personaje, h: HabilidadPj) => opcionesDe(p, h).map((o) => (o.ritual ? 'ritual' : o.nivel));

describe('«but only as a ritual»', () => {
  it.each([
    ['subclase:barbarian-totem-warrior', 3, ['Beast Sense', 'Speak with Animals'], undefined], ['subclase:barbarian-totem-warrior', 10, ['Beast Sense', 'Speak with Animals', 'Commune with Nature'], undefined],
    ['subclase:barbarian-wild-heart-2024', 3, ['Beast Sense', 'Speak with Animals'], 'sab'], ['subclase:barbarian-wild-heart-2024', 10, ['Beast Sense', 'Speak with Animals', 'Commune with Nature'], 'sab'],
    ['subclase:fighter-banneret-2024-frhof', 3, ['Comprehend Languages'], 'car'],
  ] as const)('%s a nivel %i', (sub, nivel, nombres, car) => {
    const clase = clases.find((c) => c.subclases?.some((s) => s.id === sub))!;
    const e = heroe(clase.id, nivel, sub), p = alDia(e.personajes[0]);
    const suyos = p.habilidades!.filter((h) => h.conjuro);
    expect(suyos.map((h) => h.nombre).sort()).toEqual([...nombres].sort());
    for (const h of suyos) {
      expect(pagos(p, h), h.nombre).toEqual(['ritual']);
      expect(h.conjuro!.caracteristica, h.nombre).toBe(car);
      expect(() => lanzarConjuro({ ...e, personajes: [p] }, p.id, h.id, { nivel: h.conjuro!.nivel, ritual: true })).not.toThrow();
    }
    // Al volver a abrir la ficha no se repiten, y al cambiar de subclase se van
    expect(alDia(p)).toBe(p);
    expect(alDia({ ...p, clases: [{ ...p.clases[0], subclaseId: undefined }] }).habilidades!.filter((h) => h.conjuro)).toEqual([]);
    expect(conjurosQueDan(catDe(p), p)).toEqual([]);
  });
  it('quien ya lo tenga de otra clase conserva el suyo, con sus espacios', () => {
    const p0 = heroe('clase:barbarian', 3, 'subclase:barbarian-totem-warrior').personajes[0];
    const suyo = conjuro('Speak with Animals', '2014', { id: 'mio', preparado: true });
    const p = alDia({ ...p0, clases: [...p0.clases, { clase: 'Druida', nivel: 1 }], habilidades: [...p0.habilidades!, suyo] });
    const dos = p.habilidades!.filter((h) => h.nombre === 'Speak with Animals');
    expect(dos.map((h) => pagos(p, h))).toEqual([[1, 'ritual'], ['ritual']]);
  });
});

describe('[2014] rituales sin Ritual Casting', () => {
  const guerrero = heroe('clase:fighter', 5).personajes[0], brujo = heroe('clase:warlock', 3).personajes[0], mago = heroe('clase:wizard', 5).personajes[0];
  it('Pact of the Chain: «You learn the find familiar spell and can cast it as a ritual», y también con un espacio', () => {
    const h = conjuro('Find Familiar', '2014', { origen: 'opcion:pact-of-the-chain', preparado: true });
    expect(pagos(brujo, h)).toContain('ritual');
    expect(pagos(brujo, h).length).toBeGreaterThan(1);
    // El mismo conjuro sin el pacto, no
    expect(pagos(brujo, conjuro('Find Familiar', '2014', { preparado: true }))).not.toContain('ritual');
  });
  it('Strixhaven Mascot, Ritual Caster y Book of Ancient Secrets: solo como ritual, sin gastar espacios', () => {
    expect(pagos(guerrero, conjuro('Find Familiar', '2014', { origen: 'dote:strixhaven-mascot-scc', preparado: true }))).toEqual(['ritual']);
    expect(pagos(mago, conjuro('Speak with Animals', '2014', { origen: 'dote:ritual-caster', preparado: true }))).toEqual(['ritual']);
    expect(pagos(brujo, conjuro('Speak with Animals', '2014', { origen: 'opcion:book-of-ancient-secrets', preparado: true }))).toEqual(['ritual']);
  });
  it('[2024] Ritual Caster: «You always have those spells prepared… cast them with any spell slots you have»', () => {
    const p = heroe('clase:wizard-2024', 5).personajes[0];
    expect(pagos(p, conjuro('Speak with Animals', '2024', { origen: 'dote:ritual-caster-2024', preparado: true }))).toEqual([1, 2, 3, 'ritual']);
  });
});

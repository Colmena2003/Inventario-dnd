// Los conjuros y los aumentos de todas las razas, contra lo que dice su texto.
import { describe, expect, it } from 'vitest';
import razasJson from '../../src/data/compendio/razas.json';
import type { EntradaRaza } from '../../src/domain/compendio';
import { AUMENTOS_CORREGIDOS, corregirAumentos } from './curadoAumentosRaza';
import { corregirConjurosRaza, RAZAS_CORREGIDAS } from './curadoConjurosRaza';

const razas = razasJson as unknown as EntradaRaza[];
const clave = (r: EntradaRaza) => `${r.nombre}@${r.version}`;
/** Los párrafos de la raza que lanzan conjuros. */
const parrafos = (r: EntradaRaza) => r.descripcion.split(/\n\n+/).filter((p) => /\b(?:cast|cantrip)\b/i.test(p) && !/^Spells of the Mark/.test(p));

describe('conjuros de raza', () => {
  it('las razas con corrección existen y aplicarla otra vez no cambia nada', () => {
    const hay = new Set(razas.map(clave));
    expect([...RAZAS_CORREGIDAS, ...AUMENTOS_CORREGIDOS].filter((k) => !hay.has(k))).toEqual([]);
    for (const r of razas) {
      expect(corregirConjurosRaza(r.nombre, r.version, r.descripcion, r.conjuros), clave(r)).toEqual(r.conjuros);
      expect(corregirAumentos(r.nombre, r.version, r), clave(r)).toEqual(r);
    }
  });

  it('toda raza cuyo texto da conjuros los trae, y ninguna los trae sin que su texto los nombre', () => {
    const da = (r: EntradaRaza) => parrafos(r).some((p) => /\byou (?:also )?know (?:the|one|two)\b[^.]*\bcantrips?\b|\byou can (?:also )?cast (?:the )?[a-z]/i.test(p));
    expect(razas.filter((r) => da(r) && !r.conjuros?.length).map(clave)).toEqual([]);
    const sinNombrar = razas.flatMap((r) => (r.conjuros ?? []).flatMap((l) => l.conjuros).filter((c) => c.nombre && !r.descripcion.toLowerCase().includes(c.nombre.toLowerCase())).map((c) => `${clave(r)}: ${c.nombre}`));
    expect(sinNombrar).toEqual([]);
  });

  it('lo que solo vuelve con un descanso no sale a voluntad ni como conocido', () => {
    const mal: string[] = [];
    for (const r of razas) for (const c of (r.conjuros ?? []).flatMap((l) => l.conjuros)) {
      if (!c.nombre || c.adicional || (c.uso !== 'voluntad' && c.uso !== 'conocido')) continue;
      // La frase que lo nombra, y que no sea la del truco («You know the …»)
      const p = parrafos(r).find((x) => x.toLowerCase().includes(c.nombre!.toLowerCase()));
      const frase = p?.split(/(?<=\.)\s+/).find((x) => x.toLowerCase().includes(c.nombre!.toLowerCase())) ?? '';
      if (/until you finish|once with (?:this|it)|when you finish/i.test(p ?? '') && !/cantrip|unlimited|at will|any number|you know/i.test(frase)) mal.push(`${clave(r)}: ${c.nombre} (${c.uso})`);
    }
    expect(mal).toEqual([]);
  });

  it('el nivel al que llega cada conjuro es el de su texto', () => {
    const mal: string[] = [];
    for (const r of razas) for (const c of (r.conjuros ?? []).flatMap((l) => l.conjuros)) {
      if (!c.nombre || c.desde === 1) continue;
      const t = parrafos(r).join(' ');
      if (!new RegExp(`\\b${c.desde}(?:st|nd|rd|th)\\b|\\blevels? (?:3 and )?${c.desde}\\b`, 'i').test(t) && !/Level 3 Spell/i.test(r.descripcion) && !/\b3 \| |\b3rd\b|\blevel 3\b/i.test(r.descripcion)) mal.push(`${clave(r)}: ${c.nombre} al ${c.desde}`);
    }
    expect(mal).toEqual([]);
  });

  it('donde el texto deja lanzarlos con espacios, los de usos lo dicen', () => {
    const mal = razas.filter((r) => /also cast[^.]*spell slots?/i.test(r.descripcion) && !r.conjuros?.some((l) => l.conjuros.some((c) => c.espacios))).map(clave);
    expect(mal).toEqual([]);
  });

  it('las subrazas de 2014 no suman dos veces el aumento de su raza', () => {
    const de = (n: string) => Object.fromEntries(razas.find((r) => clave(r) === `${n}@2014`)!.modificadores.filter((m) => m.objetivo.startsWith('car:')).map((m) => [m.objetivo.slice(4), m.valor]));
    expect(de('Tiefling (Zariel)')).toEqual({ car: 2, fue: 1 });
    expect(de('Half-Elf (Variant; Mark of Storm)')).toEqual({ car: 2, des: 1 });
    expect(de('Half-Orc (Variant; Mark of Finding)')).toEqual({ sab: 2, con: 1 });
    // Ninguna raza de 2014 da más de +2 fijo a una característica
    expect(razas.filter((r) => r.modificadores.some((m) => m.objetivo.startsWith('car:') && (m.valor ?? 0) > 2)).map(clave)).toEqual([]);
  });
});

describe('habilidades a elegir de la raza', () => {
  it('Ancestral Legacy y Skill Versatility de 2014 dan dos, ni cero ni cuatro', () => {
    const l = razas
      .filter((x) => x.version === '2014' && /gain proficiency in two skills of your choice/i.test(x.descripcion));
    expect(l.length).toBeGreaterThanOrEqual(8);
    expect(l.filter((x) => x.eligeHabilidades !== 2).map((x) => x.id)).toEqual([]);
  });
});

// Los conjuros de las dotes, contra lo que dice el texto de cada una: gratis, con qué descanso vuelven y con qué característica.
import { describe, expect, it } from 'vitest';
import dotesJson from '../../src/data/compendio/dotes.json';
import type { EntradaDote } from '../../src/domain/compendio';
import { DOTES_CORREGIDAS } from './curadoConjurosDote';

const DOTES = dotesJson as unknown as EntradaDote[];
const clave = (d: EntradaDote) => `${d.nombre}@${d.version}`;
const conConjuros = DOTES.filter((d) => d.conjuros?.length);
const usos = (d: EntradaDote) => new Set(d.conjuros!.flatMap((l) => l.conjuros.map((c) => c.uso)));
const de = (nombre: string, version: string) => DOTES.find((d) => d.nombre === nombre && d.version === version)!;

describe('conjuros de las dotes, contra su texto', () => {
  it('las dotes corregidas siguen en el compendio y dan conjuros', () => {
    expect(DOTES_CORREGIDAS.filter((k) => !conConjuros.some((d) => clave(d) === k))).toEqual([]);
  });
  it('«without a spell slot»: se lanza gratis, no solo queda preparado', () => {
    const mal = conConjuros.filter((d) => /without (?:expending )?a spell slot/i.test(d.descripcion) && !['largo', 'corto', 'voluntad'].some((u) => usos(d).has(u as 'largo'))).map(clave);
    expect(mal).toEqual([]);
  });
  it('«ability increased by this feat»: usa la que sube la dote', () => {
    const mal = conConjuros.filter((d) => /ability (?:score )?increased by this feat/i.test(d.descripcion) && d.conjuros!.some((l) => l.car && l.car !== 'heredada')).map(clave);
    expect(mal).toEqual([]);
  });
  it('vuelve con un descanso corto solo si lo dice', () => {
    expect(conConjuros.filter((d) => usos(d).has('corto')).map(clave).sort()).toEqual(['Aberrant Dragonmark@2014', 'Aberrant Dragonmark@2024', 'Boon of Siberys@2024', 'Fey Teleportation@2014']);
    for (const d of conConjuros.filter((x) => usos(x).has('corto'))) expect(d.descripcion).toMatch(/Short or Long Rest/i);
  });
  it('[5e] Ritual Caster: solo como ritual; [5.5e] preparados', () => {
    expect([...usos(de('Ritual Caster', '2014'))]).toEqual(['ritual']);
    expect([...usos(de('Ritual Caster', '2024'))]).toEqual(['preparado']);
  });
  it('[5e] Magic Initiate fija la característica por su lista; [5.5e] deja elegir entre las tres', () => {
    expect(de('Magic Initiate', '2014').conjuros!.every((l) => l.car!.length === 1)).toBe(true);
    expect(de('Magic Initiate', '2024').conjuros!.map((l) => l.car)).toEqual(Array(3).fill(['int', 'sab', 'car']));
  });
  it('[5e] Strixhaven Initiate: cinco universidades, dos trucos de tres', () => {
    const l = de('Strixhaven Initiate', '2014').conjuros!;
    expect(l).toHaveLength(5);
    for (const x of l) expect(x.conjuros[0].elige).toMatchObject({ cuantos: 2, de: expect.objectContaining({ length: 3 }) });
  });
});

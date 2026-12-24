// Todo lo que se elige al crear y al subir de nivel sale con su icono: opciones de clase, dotes y subclases.

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import opciones from '../data/compendio/opciones.json';
import { normalizarBg3 } from '../domain/nombresBg3';
import { ALIAS_COMPENDIO } from './iconosAlias';
import { iconoBg3DeNombre } from './iconosBg3';
import { iconoSubclase } from './iconosSubclase';
import { eleccionesTexto, subDeClase } from '../domain/decisiones';
import type { EntradaClase } from '../domain/compendio';
import { NOMBRE_HAB } from '../domain/catalogo';
import { iconoCar, iconoHabilidad, urlDeOpcion } from './iconosEleccion';
import { CARS } from '../domain/avanceNivel';

const NOMBRES = [...opciones, ...dotes, ...clases.flatMap((c) => c.subclases)].map((x) => x.nombre);
const ARCHIVOS = new Set(Object.keys(import.meta.glob('../assets/bg3/*.webp')).map((r) => r.replace(/^.*\/|\.webp$/g, '')));

describe('iconos de lo que se elige', () => {
  it('cada opción de clase, dote y subclase de las dos ediciones tiene el suyo', () => {
    expect([...new Set(NOMBRES.filter((n) => !iconoBg3DeNombre(n)))]).toEqual([]);
  });
  it('cada subclase de 2014 y de 2024 lleva su insignia, y no sobra ninguna', () => {
    const subs = clases.flatMap((c) => c.subclases.map((s) => ({ clase: c.ingles, nombre: s.nombre })));
    expect(subs.filter((s) => !iconoSubclase(s.nombre))).toEqual([]);
    // Ninguna insignia sirve a dos clases, y todas se usan
    const de = new Map<string, Set<string>>();
    for (const s of subs) de.set(iconoSubclase(s.nombre)!, (de.get(iconoSubclase(s.nombre)!) ?? new Set()).add(s.clase));
    expect([...de].filter(([, c]) => c.size > 1)).toEqual([]);
    expect(de.size).toBe(Object.keys(import.meta.glob('../assets/subclases/*.webp')).length);
    // Las que cambian de nombre comparten la suya
    expect(iconoSubclase('Way of Shadow')).toBe(iconoSubclase('Warrior of Shadow'));
    expect(iconoSubclase('The Fiend')).toBe(iconoSubclase('Fiend Patron'));
  });
  it('un rasgo que se llama como una subclase de otra clase no coge su insignia (War Magic del Caballero arcano)', () => {
    expect(iconoBg3DeNombre('War Magic')).not.toBe(iconoSubclase('War Magic'));
    const l = clases as unknown as EntradaClase[];
    const ajenos = l.flatMap((c) => [...(c.rasgos ?? []), ...c.subclases!.flatMap((s) => s.rasgos.filter((r) => iconoSubclase(r.nombre) !== iconoSubclase(s.nombre)))]);
    expect([...new Set(ajenos.map((r) => r.nombre))].filter((n) => iconoSubclase(n) && iconoBg3DeNombre(n) === iconoSubclase(n))).toEqual([]);
  });
  it('cada alias apunta a un icono que existe y a algo del compendio, una sola vez', () => {
    expect(ALIAS_COMPENDIO.filter(([, i]) => !ARCHIVOS.has(i))).toEqual([]);
    const hay = new Set(NOMBRES.map(normalizarBg3));
    expect(ALIAS_COMPENDIO.filter(([n]) => !hay.has(normalizarBg3(n))).map(([n]) => n)).toEqual([]);
    const l = ALIAS_COMPENDIO.map(([n]) => n);
    expect(l.filter((n, i) => l.indexOf(n) !== i)).toEqual([]);
  });

  it('también lo que se elige del texto de un rasgo, las maestrías con armas, las habilidades y las características', () => {
    const l = clases as unknown as EntradaClase[];
    const texto = l.flatMap((c) => [subDeClase(c), ...c.subclases!].flatMap((s) => Array.from({ length: 20 }, (_, i) => eleccionesTexto(s, i + 1)).flat())).flatMap((e) => e.opciones ?? []);
    const armas = l.flatMap((c) => c.elecciones ?? []).filter((e) => e.tipo.includes('maestria')).flatMap((e) => e.opciones ?? []);
    expect(texto.length + armas.length).toBeGreaterThan(400);
    expect([...new Set([...texto, ...armas].filter((o) => !urlDeOpcion(o)).map((o) => o.nombre))]).toEqual([]);
    expect(new Set(CARS.map(iconoCar)).size).toBe(6);
    expect(new Set(Object.keys(NOMBRE_HAB).map(iconoHabilidad)).size).toBe(18);
  });
});

// Opciones que se eligen cada vez que se usa un rasgo (A2.12), con los JSON reales.
import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import type { EntradaClase } from './compendio';
import { textoDeOpcion } from './decisiones';
import { conOpcion, reglaUsoDe, REGLAS_USO, slugUso } from './opcionesUso';
import { slug } from './subclases';
import type { HabilidadPj } from './tipos';

const clases = clasesJson as unknown as EntradaClase[];
const rasgoDe = (id: string, nombre: string, nivel: number) => {
  for (const c of clases) {
    if (c.id === id) return c.rasgos?.find((r) => r.nombre === nombre && r.nivel === nivel);
    for (const s of c.subclases ?? []) if (s.id === id) return s.rasgos.find((r) => r.nombre === nombre && r.nivel === nivel);
  }
};

describe('opciones al usar un rasgo', () => {
  it('cada regla es de un rasgo real de su edición y cada opción tiene texto', () => {
    for (const r of REGLAS_USO) {
      const f = rasgoDe(r.id, r.rasgo, r.nivel);
      expect(f, `${r.id} ${r.rasgo}`).toBeTruthy();
      const h: HabilidadPj = { id: 'h', nombre: r.rasgo, tipo: 'subclase', mecanica: 'texto', descripcion: f!.descripcion, compendioId: `${r.id}:${slug(r.rasgo)}` };
      expect(reglaUsoDe(h)).toBe(r);
      for (const op of r.opciones) expect(conOpcion(h, op).descripcion, `${r.rasgo}: ${op.nombre}`).toBeTruthy();
    }
  });

  it('las copias pequeñas dan lo mismo que las originales', () => {
    for (const n of ["Stalker's Flurry", 'Mérida Ñu', 'Channel Divinity: Arcane Abjuration']) expect(slugUso(n)).toBe(slug(n));
    const f = rasgoDe('subclase:barbarian-wild-heart-2024', 'Rage of the Wilds', 3)!;
    const h: HabilidadPj = { id: 'h', nombre: 'x', tipo: 'subclase', mecanica: 'texto', descripcion: f.descripcion };
    expect(conOpcion(h, { nombre: 'Bear' }).descripcion).toBe(textoDeOpcion(f.descripcion, 'Bear'));
  });

  it('la tarjeta lleva la opción en el nombre, su texto y sus dados', () => {
    const r = REGLAS_USO.find((x) => x.rasgo === 'Arcane Jolt' && x.version === '2024')!;
    const h: HabilidadPj = { id: 'h', nombre: 'Arcane Jolt', tipo: 'subclase', mecanica: 'texto', descripcion: 'x', usosMax: 3, usos: 3 };
    const t = conOpcion(h, r.opciones[0]);
    expect(t.nombre).toBe('Arcane Jolt: Destructive Energy');
    expect(t.tiradas).toEqual([{ tipo: 'dano', formula: '2d6', etiqueta: 'fuerza' }]);
    expect(t.mecanica).toBe('tirada');
    // Una opción sin dados queda en texto, con el párrafo del rasgo
    const lobo = REGLAS_USO.find((x) => x.rasgo === 'Rage of the Wilds')!;
    const f = rasgoDe(lobo.id, lobo.rasgo, lobo.nivel)!;
    const w = conOpcion({ ...h, descripcion: f.descripcion }, lobo.opciones[2]);
    expect(w).toMatchObject({ nombre: 'Arcane Jolt: Wolf', mecanica: 'texto' });
    expect(w.descripcion).toMatch(/allies have Advantage/i);
  });
});

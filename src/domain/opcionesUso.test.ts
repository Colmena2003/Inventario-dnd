// Opciones que se eligen cada vez que se usa un rasgo (A2.12), con los JSON reales.
import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import dotesJson from '../data/compendio/dotes.json';
import { rasgoDeEntrada, type EntradaClase, type EntradaDote } from './compendio';
import { textoDeOpcion } from './decisiones';
import { cdOpcion, conOpcion, reglaUsoDe, REGLAS_USO, slugUso } from './opcionesUso';
import { slug } from './subclases';
import type { HabilidadPj } from './tipos';

const clases = clasesJson as unknown as EntradaClase[];
const dotes = dotesJson as unknown as EntradaDote[];
const rasgoDe = (id: string, nombre: string, nivel: number) => {
  // En una dote, el rasgo es la dote entera
  if (!nombre) return dotes.find((d) => d.id === id);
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
      const h: HabilidadPj = { id: 'h', nombre: r.rasgo, tipo: 'subclase', mecanica: 'texto', descripcion: f!.descripcion, compendioId: r.rasgo ? `${r.id}:${slug(r.rasgo)}` : r.id };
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
    const r = REGLAS_USO.find((x) => x.rasgo === 'Elemental Rebuke' && x.version === '2024')!;
    const h: HabilidadPj = { id: 'h', nombre: 'Elemental Rebuke', tipo: 'subclase', mecanica: 'texto', descripcion: 'x', usosMax: 3, usos: 3 };
    const t = conOpcion(h, r.opciones[0]);
    expect(t.nombre).toBe('Elemental Rebuke: Ácido');
    expect(t.tiradas).toEqual([{ tipo: 'dano', formula: '2d10', etiqueta: 'ácido' }]);
    expect(t.mecanica).toBe('tirada');
    // Una opción sin dados queda en texto, con el párrafo del rasgo
    const surge = REGLAS_USO.find((x) => x.rasgo === 'Rallying Surge')!;
    const f = rasgoDe(surge.id, surge.rasgo, surge.nivel)!;
    const w = conOpcion({ ...h, descripcion: f.descripcion }, surge.opciones[1]);
    expect(w).toMatchObject({ nombre: 'Elemental Rebuke: Move', mecanica: 'texto' });
    expect(w.descripcion).toBe(textoDeOpcion(f.descripcion, 'Move'));
  });

  it('Strike of the Giants: el golpe se elige al coger la dote y la tarjeta solo ofrece ese, con sus dados y su CD', () => {
    const dote = dotes.find((d) => d.id === 'dote:strike-of-the-giants-bgg')!;
    expect(dote.eligeOpcion?.opciones).toHaveLength(6);
    expect(() => rasgoDeEntrada(dote, 'h')).toThrow(/golpe de gigante/);
    expect(() => rasgoDeEntrada(dote, 'h', { opcion: 'Ice Strike' })).toThrow(/golpe de gigante/);
    const h = rasgoDeEntrada(dote, 'h', { opcion: 'Frost Strike' });
    expect(h.opcionElegida).toBe('Frost Strike');
    const r = reglaUsoDe(h)!;
    expect(r.opciones.map((o) => o.nombre)).toEqual(['Frost Strike']);
    // Las 6 opciones están en el texto de la dote, con sus dados
    const todas = reglaUsoDe({ compendioId: dote.id })!.opciones;
    expect(todas.map((o) => o.nombre)).toEqual(dote.eligeOpcion!.opciones);
    for (const o of todas) expect(dote.descripcion).toContain(`${o.nombre}. The target takes an extra ${o.tiradas![0].formula}`);
    // CD 8 + competencia + la mejor de FUE y CON: competencia 3, FUE +1, CON +4 → 15
    const op = r.opciones[0];
    expect(cdOpcion(op, 3, { fue: 1, con: 4 })).toBe(15);
    const t = conOpcion(h, op, 15);
    expect(t).toMatchObject({ nombre: 'Strike of the Giants: Frost Strike', mecanica: 'salvacion', salvacion: { car: 'con', cd: 15 } });
    expect(t.tiradas).toEqual([{ tipo: 'dano', formula: '1d6', etiqueta: 'frío' }]);
    // Fire Strike no pide salvación: solo sus dados
    expect(conOpcion(h, todas[1])).toMatchObject({ mecanica: 'tirada', salvacion: undefined });
    expect(cdOpcion(todas[1], 3, { fue: 5 })).toBeUndefined();
  });

  it('rasgos con dados o tabla: Wild Surge, Arcane Abjuration, Spell Bombardment y Guardian Coil', () => {
    const regla = (rasgo: string) => REGLAS_USO.find((x) => x.rasgo === rasgo)!;
    // La tabla de magia salvaje: la tirada del d8 y sus 8 efectos, con la CD de CON
    const ws = regla('Wild Surge');
    expect(ws.opciones).toHaveLength(9);
    const f = rasgoDe(ws.id, ws.rasgo, ws.nivel)!;
    for (let i = 1; i <= 8; i++) expect(f.descripcion).toMatch(new RegExp(`\\n${i} \\| `));
    const zarcillos = ws.opciones[1];
    expect(cdOpcion(zarcillos, 2, { con: 3, fue: 5 })).toBe(13);
    const h: HabilidadPj = { id: 'h', nombre: 'Wild Surge', tipo: 'subclase', mecanica: 'texto' };
    expect(conOpcion(h, zarcillos, 13)).toMatchObject({ mecanica: 'salvacion', salvacion: { car: 'con', cd: 13 } });
    // Arcane Abjuration: salvación de SAB con la CD de conjuros (la pone la tarjeta), sin CD propia
    const aa = regla('Channel Divinity: Arcane Abjuration').opciones[0];
    expect(cdOpcion(aa, 3, {})).toBeUndefined();
    expect(conOpcion(h, aa).salvacion).toMatchObject({ car: 'sab', cdConjuros: true });
    // Spell Bombardment: un dado de cada tamaño; Guardian Coil: 1d8 y 2d8
    expect(regla('Spell Bombardment').opciones.map((o) => o.tiradas![0].formula)).toEqual(['1d4', '1d6', '1d8', '1d10', '1d12']);
    expect(regla('Guardian Coil').opciones.map((o) => o.tiradas![0].formula)).toEqual(['1d8', '2d8']);
  });

  it('Golpe astuto y Golpes taimados (2024): la salvación con su CD de 8 + DES + competencia', () => {
    const h: HabilidadPj = { id: 'h', nombre: 'Cunning Strike', tipo: 'clase', mecanica: 'texto' };
    const golpe = REGLAS_USO.find((x) => x.rasgo === 'Cunning Strike')!;
    const [veneno, zancadilla, retirada] = golpe.opciones;
    // Pícaro de nivel 5: competencia +3 y DES +4 → CD 15
    expect(cdOpcion(veneno, 3, { des: 4, fue: 5 })).toBe(15);
    expect(conOpcion(h, veneno, 15)).toMatchObject({ mecanica: 'salvacion', salvacion: { car: 'con', cd: 15 } });
    expect(conOpcion(h, zancadilla, 15).salvacion).toMatchObject({ car: 'des', cd: 15, alFallar: 'queda derribado' });
    // Withdraw no pide salvación
    expect(cdOpcion(retirada, 3, { des: 4 })).toBeUndefined();
    expect(conOpcion(h, retirada)).toMatchObject({ mecanica: 'texto', salvacion: undefined });
    const taimados = REGLAS_USO.find((x) => x.rasgo === 'Devious Strikes')!.opciones;
    expect(taimados.map((o) => o.salvacion?.car)).toEqual(['con', 'con', 'des']);
  });
});

describe('la línea de la carta de cada opción', () => {
  it('lleva sus dados delante y la primera frase, sin pasarse', async () => {
    const { resumenDeUso, REGLAS_USO } = await import('./opcionesUso');
    const brutal = REGLAS_USO.find((r) => r.rasgo === 'Wild Surge')!;
    const r = resumenDeUso({ descripcion: '' }, brutal.opciones[1]);
    expect(r).toMatch(/^1d12 necrótico \+ 1d12 PV temporales · Cada criatura/);
    expect(r.length).toBeLessThanOrEqual(140);
    expect(resumenDeUso({ descripcion: 'Uno.\n\nBear. Te vuelves duro. Y más.' }, { nombre: 'Bear' })).toBe('Te vuelves duro.');
  });
});

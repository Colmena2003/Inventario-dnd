import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import companeros from '../data/criaturas/companeros.json';
import { APLICADO_EN_SU_MODULO } from './auditoriaCompendio';
import type { EntradaClase, SubclaseCompendio } from './compendio';
import { claveEnBestiario, fichaInvocada, limiteForma, type DatosLanzamiento, type EntradaCriatura } from './compendioCriaturas';
import { CLAVE_COMPANERO_REANIMADO, MODIFICACIONES_COMPANERO, MODIFICACIONES_DEL_ARTIFICE, modificacionesDe } from './companeroReanimado';
import { eleccionesTexto, REGLAS_TEXTO, rasgoDeOpcionTexto, sinMenus } from './decisiones';
import type { HabilidadPj } from './tipos';

// Los tres huecos de combate de la auditoría (2026-12-21): las modificaciones del compañero reanimado (Strange y
// Macabre Modifications, Reanimador 2024) y Circle Forms (Luna 2024), que ya aplicaba formaSalvaje.ts.
const subclases = (clases as unknown as EntradaClase[]).flatMap((c) => c.subclases ?? []);
const reanimador = subclases.find((s) => s.id === 'subclase:artificer-reanimator-2024-rhw') as SubclaseCompendio;
const companero = (companeros as unknown as EntradaCriatura[]).find((c) => c.clave === CLAVE_COMPANERO_REANIMADO)!;
const lanz = (nivelClase: number, opciones: string[] = []): DatosLanzamiento => ({ nivel: 0, ataque: 7, cd: 15, competencia: 3, nivelClase, mod: 4, lanzador: 'Vex', opciones });
const elegida = (titulo: string, opcion: string): HabilidadPj => rasgoDeOpcionTexto(reanimador, REGLAS_TEXTO.find((r) => r.sub === reanimador.id && r.titulo === titulo)!, opcion, opcion)!;
const swipe = (l: DatosLanzamiento) => fichaInvocada(companero, l).habilidades.find((h) => h.nombre === 'Dreadful Swipe')!;
const burst = (l: DatosLanzamiento) => fichaInvocada(companero, l).habilidades.find((h) => h.nombre === 'Death Burst')!.descripcion;

describe('modificaciones del compañero reanimado', () => {
  it('las que elige el artífice en el creador se leen de su ficha', () => {
    const p = { habilidades: [elegida('Modificación del compañero', 'Ferocity'), elegida('Segunda modificación del compañero', 'Gaunt'), { id: 'x', nombre: 'Otro rasgo' }] };
    expect(modificacionesDe(p)).toEqual(['Ferocity', 'Gaunt']);
    expect(modificacionesDe({ habilidades: [elegida('Modificación del compañero', 'Arcane Conduit')] })).toEqual(['Arcane Conduit']);
  });

  it('cada opción del creador que dice ir en el compañero lo cambia de verdad', () => {
    const reglas = REGLAS_TEXTO.filter((r) => r.sub === reanimador.id && /compañero/.test(r.titulo));
    expect(reglas.map((r) => r.rasgo)).toEqual(['Strange Modifications', 'Macabre Modifications', 'Refined Reanimation']);
    for (const f of reglas.flatMap((r) => r.fijas ?? [])) {
      if (f.enCompanero) expect(MODIFICACIONES_COMPANERO).toContain(f.nombre);
      else expect([...MODIFICACIONES_DEL_ARTIFICE]).toContain(f.nombre);
      if (!f.enCompanero) expect(f.mecanicas?.length).toBeGreaterThan(0);
    }
    const base = fichaInvocada(companero, lanz(5));
    for (const o of MODIFICACIONES_COMPANERO) expect(fichaInvocada(companero, lanz(5, [o]))).not.toEqual({ ...base, nombre: expect.anything() });
  });

  it('Superior Modifications (15): una tercera, al subir al 15 y no antes, sin tocar el resto de Refined Reanimation', () => {
    const titulos = (n: number) => eleccionesTexto(reanimador, n).map((e) => e.nombre);
    expect(titulos(14)).not.toContain('Tercera modificación del compañero');
    expect(titulos(15)).toContain('Tercera modificación del compañero');
    expect(eleccionesTexto(reanimador, 15).find((e) => e.nombre === 'Tercera modificación del compañero')!.opciones!.map((o) => o.nombre))
      .toEqual(['Arcane Conduit', 'Ferocity', 'Bloated', 'Gaunt', 'Moist']);
    const tercera = elegida('Tercera modificación del compañero', 'Moist');
    expect(tercera.descripcion).toMatch(/nadar/);
    expect(modificacionesDe({ habilidades: [elegida('Modificación del compañero', 'Ferocity'), elegida('Segunda modificación del compañero', 'Bloated'), tercera] })).toEqual(['Bloated', 'Ferocity', 'Moist']);
    const refinada = reanimador.rasgos.find((f) => f.nombre === 'Refined Reanimation')!;
    const p = sinMenus({ habilidades: [{ id: 'r', nombre: 'Refined Reanimation', descripcion: refinada.descripcion, compendioId: `${reanimador.id}:refined-reanimation` }] } as never, reanimador);
    expect(p.habilidades![0].descripcion).toMatch(/Life Transfer/);
  });

  it('Ferocity: Dreadful Swipe de 1d6 (con INT y el ataque del artífice)', () => {
    expect(swipe(lanz(5)).ataque!.danos[0]).toMatchObject({ cantidad: 1, caras: 4, bono: 4 });
    const s = swipe(lanz(5, ['Ferocity']));
    expect(s.ataque!.danos[0]).toMatchObject({ cantidad: 1, caras: 6, bono: 4 });
    expect(s.descripcion).toMatch(/1d6 \+ 4 Necrotic/);
  });

  it('Bloated: Grande, empuja con el golpe y suma INT al Death Burst', () => {
    const f = fichaInvocada(companero, lanz(9, ['Bloated']));
    expect(f.tamano).toBe('Grande');
    expect(swipe(lanz(9, ['Bloated'])).descripcion).toMatch(/pushed up to 10 feet/);
    expect(burst(lanz(9, ['Bloated']))).toMatch(/DC 15.*4d4 \+ 4 Necrotic/);
  });

  it('Gaunt y Moist: velocidades y sus rasgos con la CD y la INT del artífice', () => {
    const g = fichaInvocada(companero, lanz(9, ['Gaunt']));
    expect(g.velocidad).toBe('45 pies, trepar 45 pies');
    expect(g.habilidades.find((h) => h.nombre === 'Gaunt')?.descripcion).toMatch(/Wisdom saving throw against your spell save DC/);
    const m = fichaInvocada(companero, lanz(9, ['Moist']));
    expect(m.velocidad).toBe('30 pies, nadar 30 pies');
    expect(m.habilidades.find((h) => h.nombre === 'Moist')?.descripcion).toMatch(/takes 4 Acid damage/);
    expect(fichaInvocada(companero, lanz(9, ['Gaunt', 'Moist'])).velocidad).toBe('45 pies, trepar 45 pies, nadar 45 pies');
  });

  it('Improved Reanimation (9): Death Burst de 4d4 que ignora la resistencia; antes, 2d4', () => {
    expect(burst(lanz(5))).toMatch(/2d4 Necrotic/);
    expect(burst(lanz(9))).toMatch(/4d4 Necrotic.*ignores Resistance/);
  });

  it('cada combinación es su propia entrada del bestiario', () => {
    expect(claveEnBestiario(companero, lanz(5, ['Ferocity']))).not.toBe(claveEnBestiario(companero, lanz(5, ['Bloated'])));
    expect(claveEnBestiario(companero, lanz(5))).toBe(claveEnBestiario(companero, { ...lanz(5), opciones: undefined }));
  });
});

describe('Circle Forms (Luna 2024) lo aplica su módulo', () => {
  it('la auditoría solo lo excusa porque está hecho: VD nivel/3 (aquí; CA y PV temporales en formaSalvaje.test.ts)', () => {
    expect(APLICADO_EN_SU_MODULO.has('subclase:druid-moon-2024|3|circle forms')).toBe(true);
    expect(limiteForma({ edicion: '2024', nivel: 9, luna: true })?.cr).toBe(3);
    expect(limiteForma({ edicion: '2024', nivel: 3, luna: true })?.cr).toBe(1);
    expect(limiteForma({ edicion: '2024', nivel: 9 })?.cr).toBe(1);
  });

  it('cada rasgo excusado existe en el compendio', () => {
    for (const k of APLICADO_EN_SU_MODULO.keys()) {
      const [sub, nivel, nombre] = k.split('|');
      expect(subclases.find((s) => s.id === sub)?.rasgos.some((f) => f.nivel === Number(nivel) && f.nombre.toLowerCase() === nombre)).toBe(true);
    }
  });
});

// Opciones de clase que antes se quedaban en texto (A2.12): runas, invocaciones, disciplinas e infusiones. Con los JSON
// reales: lo que la hoja sabe aplicar (ventajas, resistencias, usos por descanso) y lo demás como recordatorio.
import { describe, expect, it } from 'vitest';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaOpcion } from './compendio';
import { hoja } from './hoja';
import type { Personaje } from './tipos';

const opcion = (nombre: string, version = '2014') => (opciones as unknown as EntradaOpcion[]).find((x) => x.nombre === nombre && x.version === version)!;
const e0 = estadoInicial();
const conRasgo = (nombre: string, version?: string): Personaje => ({ ...e0.personajes[0], habilidades: [rasgoDeEntrada(opcion(nombre, version), 'h1')] });
const hojaCon = (nombre: string, version?: string) => { const p = conRasgo(nombre, version); return hoja({ ...e0, personajes: [p] }, p); };

describe('opciones de clase de combate (A2.12)', () => {
  it('ninguna runa, invocación, disciplina o infusión de las 33 se queda solo en texto', () => {
    const nombres = ['Cloud Rune', 'Fire Rune', 'Frost Rune', 'Hill Rune', 'Storm Rune', 'Cloak of Flies', 'Tomb of Levistus', 'Maddening Hex',
      'Fangs of the Fire Snake', 'Unbroken Air', 'Water Whip', 'Enhanced Defense', 'Enhanced Weapon', 'Resistant Armor', 'Mind Sharpener'];
    for (const n of nombres) expect(opcion(n).automatizacion, n).not.toBe('texto');
    for (const n of ['Pact of the Blade', 'Gift of the Protectors', 'Investment of the Chain Master']) {
      expect(opcion(n, '2014').automatizacion, `${n} 2014`).not.toBe('texto');
      expect(opcion(n, '2024').automatizacion, `${n} 2024`).not.toBe('texto');
    }
  });

  it('la runa de la colina da resistencia al veneno y una invocación por descanso corto', () => {
    const r = rasgoDeEntrada(opcion('Hill Rune'), 'h');
    expect(r).toMatchObject({ usosMax: 1, usos: 1, recarga: 'Descanso corto' });
    expect(hojaCon('Hill Rune').resistencias.map((x) => x.texto)).toContain('veneno');
  });

  it('la runa de escarcha da ventaja en Trato con animales e Intimidación, no en Persuasión', () => {
    const h = hojaCon('Frost Rune');
    expect(h.habilidades.tratoConAnimales.vent?.length).toBeGreaterThan(0);
    expect(h.habilidades.intimidacion.vent?.length).toBeGreaterThan(0);
    expect(h.habilidades.persuasion.vent ?? []).toEqual([]);
  });

  it('la infusión no le da nada al artífice: es un recordatorio para el objeto', () => {
    const r = rasgoDeEntrada(opcion('Enhanced Defense'), 'h');
    expect(r.modificadores).toEqual([expect.objectContaining({ objetivo: 'nota', texto: expect.stringMatching(/objeto infundido.*\+1 a la CA/) })]);
    const sin = { ...e0.personajes[0], habilidades: [] };
    expect(hojaCon('Enhanced Defense').ca.total).toBe(hoja({ ...e0, personajes: [sin] }, sin).ca.total);
  });
});

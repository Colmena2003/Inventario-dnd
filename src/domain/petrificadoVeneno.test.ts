import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { danarActor } from './actor';
import { efectosCondiciones, reglaDe } from './condiciones';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import type { Criatura, Estado, Instancia } from './tipos';

// [5e] Petrificado y el veneno. 2014: «immune to poison and disease» → inmune al daño de veneno y a Envenenado.
// 2024: «Immunity to the Poisoned condition» → solo a la condición; el daño de veneno lo reduce la resistencia a todo.
const base = estadoInicial();
const golem = { id: 'c-gol', nombre: 'Gólem', actitud: 'agresiva', ca: 15, pv: 50, habilidades: [], botin: [], creada: 1, actualizada: 1 } as unknown as Criatura;

function campana(ed: Edicion, condiciones: string[]): Estado {
  const p = { ...base.personajes[0], edicion: ed, condiciones };
  const i = { id: 'i-gol', criaturaId: 'c-gol', nombre: 'Gólem 1', pvActual: 50, pvMax: 50, condiciones } as unknown as Instancia;
  return cambiarEdicion({ ...base, personajes: [p, ...base.personajes.slice(1)], bestiario: [golem], instancias: [i] }, ed);
}
const veneno = (e: Estado, id: string) => danarActor(e, id, 10, { tipo: 'veneno' }).dano;

describe('Petrificado y el veneno', () => {
  it('2014: inmune al daño de veneno (personaje y criatura)', () => {
    const e = campana('2014', ['Petrificado']);
    expect(veneno(e, e.personajes[0].id)).toBe(0);
    expect(veneno(e, 'i-gol')).toBe(0);
  });

  it('2024: el veneno solo se reduce a la mitad, como todo el daño', () => {
    const e = campana('2024', ['Petrificado']);
    expect(veneno(e, e.personajes[0].id)).toBe(5);
    expect(veneno(e, 'i-gol')).toBe(5);
  });

  it('en las dos ediciones, Envenenado no le afecta mientras esté petrificado', () => {
    for (const ed of ['2014', '2024'] as const) {
      const c = efectosCondiciones({ condiciones: ['Petrificado', 'Envenenado'], agotamiento: 0 }, ed);
      expect(c.activas).toEqual(['petrificado']);
      expect(c.inmunes).toContain('Envenenado');
      // En la hoja, sus ataques quedan igual que si no estuviera envenenado
      const con = campana(ed, ['Petrificado', 'Envenenado']);
      const sin = campana(ed, ['Petrificado']);
      expect(JSON.stringify(hoja(con, con.personajes[0]).ataques.map((a) => a.bono))).toBe(JSON.stringify(hoja(sin, sin.personajes[0]).ataques.map((a) => a.bono)));
    }
  });

  it('sin petrificar, Envenenado y el veneno funcionan como siempre', () => {
    const e = campana('2014', ['Envenenado']);
    expect(efectosCondiciones({ condiciones: ['Envenenado'], agotamiento: 0 }, '2014').activas).toEqual(['envenenado']);
    expect(veneno(e, e.personajes[0].id)).toBe(10);
  });

  it('cada edición enseña su texto', () => {
    expect(reglaDe('petrificado', '2014').texto.join(' ')).toMatch(/inmunidad al veneno/);
    expect(reglaDe('petrificado', '2024').texto.join(' ')).toMatch(/condición Envenenado/);
  });
});

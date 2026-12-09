import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import type { Tirada } from './dados';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { contraCa } from './objetivos';

const e = migrar(estadoInicial());
const pj = e.personajes[0];
const ca = hoja(e, pj).ca.total;
const t = (d20: number, mod: number): Tirada => ({ id: 't', fecha: 0, quien: 'dm', nombre: 'DM', estilo: { color: '#000000', tinta: '#ffffff', acabado: 'mate' }, dados: [{ tipo: 'd20', valor: d20 }], modificador: mod, motivo: 'Garra · ataque' });

describe('objetivos (A2.8)', () => {
  it('compara el total con la CA del objetivo', () => {
    expect(contraCa(e, t(10, ca - 10), [pj.id])).toEqual([{ id: pj.id, nombre: pj.nombre, ca, impacta: true }]);
    expect(contraCa(e, t(10, ca - 11), [pj.id])[0].impacta).toBe(false);
  });
  it('un 20 natural impacta y un 1 natural falla, sea cual sea la CA', () => {
    expect(contraCa(e, t(20, -50), [pj.id])[0].impacta).toBe(true);
    expect(contraCa(e, t(1, 50), [pj.id])[0].impacta).toBe(false);
  });
  it('la cobertura del tablero sube la CA (M-6)', () => {
    const [c] = contraCa(e, t(10, ca - 10 + 2), [pj.id], { [pj.id]: 2 });
    expect(c).toEqual({ id: pj.id, nombre: pj.nombre, ca: ca + 2, cobertura: 2, impacta: true });
    expect(contraCa(e, t(10, ca - 10 + 1), [pj.id], { [pj.id]: 2 })[0].impacta).toBe(false);
    // Un 20 natural sigue acertando
    expect(contraCa(e, t(20, -50), [pj.id], { [pj.id]: 5 })[0].impacta).toBe(true);
  });
  it('sin CA no se sabe; los que ya no están se saltan', () => {
    const sinCa = { ...e, bestiario: [{ id: 'c', nombre: 'Sombra', actitud: 'agresiva' as const, habilidades: [], botin: [], creada: 1, actualizada: 1 }], instancias: [{ id: 'i', criaturaId: 'c', nombre: 'Sombra 1', pvActual: 5, pvMax: 5, condiciones: [], creada: 1 }] };
    expect(contraCa(sinCa, t(15, 3), ['i', 'nadie'])).toEqual([{ id: 'i', nombre: 'Sombra 1', impacta: null }]);
  });
});

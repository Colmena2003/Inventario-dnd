import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { exportarCampana, leerCopia, nombreArchivo } from './copia';
import { migrar } from './objetos';

const e0 = migrar(estadoInicial());

describe('copia de una campaña (A4.7)', () => {
  it('se exporta y se vuelve a leer igual, con el nombre de copia y sin el combate en marcha', () => {
    const conCombate = { ...e0, encuentro: { activo: true, ronda: 2, turno: null, orden: [] } };
    const r = leerCopia(exportarCampana(conCombate, 123));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.exportada).toBe(123);
    expect(r.estado.party.nombre).toBe(`${e0.party.nombre} (copia)`);
    expect(r.estado.encuentro).toBeUndefined();
    expect(r.estado.personajes).toEqual(JSON.parse(JSON.stringify(e0.personajes)));
    expect(r.estado.objetos).toHaveLength(e0.objetos.length);
  });

  it('admite el estado suelto (un JSON de antes del formato)', () => {
    const r = leerCopia(JSON.stringify(e0));
    expect(r.ok && r.estado.personajes.length).toBe(e0.personajes.length);
  });

  it('rechaza lo que no es una copia', () => {
    expect(leerCopia('no es json')).toEqual({ ok: false, motivo: 'El archivo no es un JSON válido' });
    expect(leerCopia('{"hola":1}')).toEqual({ ok: false, motivo: 'No es una copia de una campaña del Cofre' });
    expect(leerCopia(JSON.stringify({ formato: 'cofre-campana', version: 99, estado: e0 })).ok).toBe(false);
  });

  it('el nombre del archivo lleva la campaña y la fecha, sin tildes ni espacios', () => {
    expect(nombreArchivo({ ...e0, party: { ...e0.party, nombre: 'La Mina Perdida de Phandelver' } }, Date.UTC(2026, 10, 22))).toBe('cofre-la-mina-perdida-de-phandelver-2026-11-22.json');
  });
});

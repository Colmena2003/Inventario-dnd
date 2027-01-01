import { describe, expect, it } from 'vitest';
import {
  cambiarDatosCampana, diasParaSesion, haceCuanto, nivelMedio, nuevaCampana, ordenarCampanas, resumenDe, validarCampana,
} from './campanas';
import { edicionDe } from './ediciones';

describe('campañas', () => {
  it('una campaña nueva está vacía, con sus datos limpios y la edición elegida', () => {
    const e = nuevaCampana({ nombre: '  Strahd  ', premisa: ' Niebla ', ambientacion: '' }, '2024', 1000);
    expect(e.personajes).toEqual([]);
    expect(e.objetos).toEqual([]);
    expect(e.party).toMatchObject({ nombre: 'Strahd', premisa: 'Niebla', creada: 1000 });
    expect(e.party.ambientacion).toBeUndefined();
    expect(edicionDe(e)).toBe('2024');
  });

  it('valida el nombre, la premisa y la fecha', () => {
    expect(validarCampana({ nombre: ' ' })).toMatch(/nombre/);
    expect(validarCampana({ nombre: 'a'.repeat(61) })).toMatch(/60/);
    expect(validarCampana({ nombre: 'Ok', premisa: 'x'.repeat(601) })).toMatch(/600/);
    expect(validarCampana({ nombre: 'Ok', proximaSesion: 'mañana' })).toMatch(/fecha/);
    expect(validarCampana({ nombre: 'Ok', proximaSesion: '2026-11-07' })).toBeNull();
  });

  it('cambiar los datos no toca el tesoro ni las reglas y borra lo que se vacía', () => {
    const e0 = nuevaCampana({ nombre: 'A', premisa: 'vieja', dirige: 'Ana' }, '2014');
    const e1 = { ...e0, party: { ...e0.party, tesoro: { ...e0.party.tesoro, po: 50 } } };
    const e2 = cambiarDatosCampana(e1, { nombre: 'B', premisa: '' });
    expect(e2.party).toMatchObject({ nombre: 'B', tesoro: { po: 50 }, reglas: { edicion: '2014' } });
    expect(e2.party.premisa).toBeUndefined();
    expect(e2.party.dirige).toBeUndefined();
    expect(() => cambiarDatosCampana(e1, { nombre: '' })).toThrow();
  });

  it('el resumen solo guarda lo que enseña la pantalla de inicio', () => {
    const e = nuevaCampana({ nombre: 'C' });
    const pj = { id: 'p', nombre: 'Aldric', raza: 'Humano', clases: [{ clase: 'Guerrero', nivel: 3 }, { clase: 'Mago', nivel: 2 }], pvActual: 20, pvMax: 30, color: '#fff' };
    const r = resumenDe('ABC', false, { party: e.party, personajes: [{ ...pj, habilidades: [] } as never] }, 5);
    expect(r.personajes[0]).not.toHaveProperty('habilidades');
    expect(nivelMedio(r)).toBe(5);
    expect(nivelMedio({ personajes: [] })).toBe(0);
  });

  it('ordena por la última vez que se jugó', () => {
    const e = nuevaCampana({ nombre: 'x' });
    const l = ordenarCampanas([resumenDe('a', false, e, 1), resumenDe('b', true, e, 3), resumenDe('c', false, e, 2)]);
    expect(l.map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });

  it('cuenta los días y el tiempo pasado', () => {
    const hoy = new Date(2026, 10, 2, 18);
    expect(diasParaSesion('2026-11-02', hoy)).toBe(0);
    expect(diasParaSesion('2026-11-09', hoy)).toBe(7);
    expect(diasParaSesion('2026-11-01', hoy)).toBeNull();
    expect(diasParaSesion(undefined, hoy)).toBeNull();
    const ahora = new Date(2026, 10, 2, 10).getTime();
    // Anoche a las 23:00, mirado a las 10:00: es «ayer», aunque no hayan pasado 24 horas
    expect(haceCuanto(new Date(2026, 10, 1, 23).getTime(), ahora)).toBe('ayer');
    expect(haceCuanto(ahora - 3600_000, ahora)).toBe('hoy');
    expect(haceCuanto(ahora - 86_400_000, ahora)).toBe('ayer');
    expect(haceCuanto(ahora - 5 * 86_400_000, ahora)).toBe('hace 5 días');
    expect(haceCuanto(ahora - 65 * 86_400_000, ahora)).toBe('hace 2 meses');
  });
});

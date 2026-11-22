import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { calendarioParaHoy, conInicio, diaDeFecha, fechaDeDia, leerMeses, textoFecha, textoReloj, validarCalendario } from './calendario';
import { migrar } from './objetos';
import { DIA } from './reloj';
import type { Calendario } from './tipos';

const harptos: Calendario = { tipo: 'harptos', anyo: 1492, era: 'DR' };
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

describe('calendario de la campaña (A4.4)', () => {
  it('sin calendario, el reloj sigue contando días', () => {
    expect(textoReloj(undefined, 2 * DIA + 14 * 3600 + 20 * 60)).toBe('Día 3 · 14:20');
    expect(textoReloj({ tipo: 'dias' }, 8 * 3600)).toBe('Día 1 · 08:00');
  });

  it('Harptos: meses de 30 días y festivos de un día', () => {
    const t = (d: number, c = harptos) => textoFecha(c, fechaDeDia(c, d));
    expect(t(1)).toBe('1 de Hammer de 1492 DR');
    expect(t(30)).toBe('30 de Hammer de 1492 DR');
    expect(t(31)).toBe('Pleno Invierno de 1492 DR');
    expect(t(32)).toBe('1 de Alturiak de 1492 DR');
    // 1492 % 4 = 0: tiene Encuentro de Escudos y dura 366 días
    expect(t(366)).toBe('30 de Nightal de 1492 DR');
    expect(t(367)).toBe('1 de Hammer de 1493 DR');
    expect(t(367 + 365)).toBe('1 de Hammer de 1494 DR');
    const verano = conInicio(harptos, { anyo: 1492, mes: 9, dia: 1 })!;
    expect(t(1, verano)).toBe('Pleno Verano de 1492 DR');
    expect(t(2, verano)).toBe('Encuentro de Escudos de 1492 DR');
    expect(t(3, verano)).toBe('1 de Eleasis de 1492 DR');
  });

  it('el día 1 en cualquier fecha, y de una fecha a su día del reloj (también antes del día 1)', () => {
    const c = conInicio(harptos, { anyo: 1492, mes: 6, dia: 3 })!;
    expect(textoReloj(c, 14 * 3600)).toBe('3 de Mirtul de 1492 DR · 14:00');
    expect(diaDeFecha(c, { anyo: 1492, mes: 6, dia: 3 })).toBe(1);
    expect(diaDeFecha(c, { anyo: 1492, mes: 6, dia: 10 })).toBe(8);
    expect(diaDeFecha(c, { anyo: 1492, mes: 6, dia: 1 })).toBe(-1);
    expect(diaDeFecha(c, { anyo: 1493, mes: 0, dia: 1 })).toBe(fechaDiaInverso(c, 1493));
    expect(diaDeFecha(c, { anyo: 1492, mes: 1, dia: 2 })).toBeNull();
    for (const d of [1, 50, 400, 2000]) expect(diaDeFecha(c, fechaDeDia(c, d))).toBe(d);
    expect(textoFecha(c, fechaDeDia(c, -1))).toBe('1 de Mirtul de 1492 DR');
  });

  it('elegir el calendario deja el día de hoy en la fecha que se diga', () => {
    const c = calendarioParaHoy(harptos, 40, { anyo: 1492, mes: 0, dia: 1 })!;
    expect(textoFecha(c, fechaDeDia(c, 40))).toBe('1 de Hammer de 1492 DR');
    expect(textoFecha(c, fechaDeDia(c, 1))).toBe('23 de Uktar de 1491 DR');
  });

  it('un calendario propio, escrito por el DM', () => {
    const r = leerMeses('Germinal 30\nFloreal: 30\nFiesta 1\nTermidor');
    expect(r).toEqual({ ok: true, meses: [{ nombre: 'Germinal', dias: 30 }, { nombre: 'Floreal', dias: 30 }, { nombre: 'Fiesta', dias: 1, festivo: true }, { nombre: 'Termidor', dias: 30 }] });
    if (!r.ok) return;
    const c: Calendario = { tipo: 'propio', meses: r.meses, anyo: 7 };
    expect(textoFecha(c, fechaDeDia(c, 61))).toBe('Fiesta de 7');
    expect(textoFecha(c, fechaDeDia(c, 92))).toBe('1 de Germinal de 8');
    expect(leerMeses('')).toMatchObject({ ok: false });
    expect(leerMeses('Mes 0')).toMatchObject({ ok: false });
  });

  it('lo elige el DM y se valida', () => {
    const e = migrar(estadoInicial());
    const pj = e.personajes[0].id;
    const r = aplicarAccion(e, accion({ tipo: 'calendario', calendario: harptos }, dm));
    expect(r.party.calendario).toEqual(harptos);
    expect(motivoAccion(e, { tipo: 'calendario', calendario: harptos, quien: { rol: { tipo: 'jugador', personajeId: pj }, actor: 'x' } })).not.toBeNull();
    expect(validarCalendario({ tipo: 'harptos', inicio: 400, anyo: 1491 })).toMatch('inicio');
    expect(validarCalendario({ tipo: 'propio', meses: [] })).toMatch('al menos un mes');
    expect(() => aplicarAccion(e, accion({ tipo: 'calendario', calendario: { tipo: 'propio' } }, dm))).toThrow();
  });
});

/** Días del reloj hasta el 1 de Hammer de ese año, contados a mano. */
function fechaDiaInverso(c: Calendario, anyo: number): number {
  let d = 1;
  while (fechaDeDia(c, d).anyo < anyo) d++;
  return d;
}

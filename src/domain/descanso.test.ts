import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion } from './ediciones';
import { cambiarHerramientas } from './herramientas';
import { hoja } from './hoja';
import {
  aplicarDescanso, dadoDeClase, dadosGolpeDe, dadosQuedan, gastarDadoGolpe, prepararDescanso, recuperarDados, tirarDadosGolpe,
} from './descanso';
import type { Estado, Personaje } from './tipos';

const e0 = estadoInicial();
const sinHambre = cambiarHerramientas(e0, { hambre: false });
const con = (e: Estado, id: string, cambio: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, ...cambio } : p)) });
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const id = e0.personajes[0].id;
/** Siempre saca el máximo / el mínimo del dado. */
const maximo = (caras: number) => caras;
const uno = () => 1;

describe('dados de golpe', () => {
  it('salen de la clase, con multiclase y d8 para las caseras', () => {
    expect(dadoDeClase({}, { clase: 'Bárbara', nivel: 1 })).toBe(12);
    expect(dadoDeClase({}, { clase: 'Mago', nivel: 1 })).toBe(6);
    expect(dadoDeClase({}, { clase: 'Cazador de brujas', nivel: 1 })).toBe(8);
    expect(dadosGolpeDe({ clases: [{ clase: 'Guerrero', nivel: 3 }, { clase: 'Mago', nivel: 2 }, { clase: 'Paladín', nivel: 1 }] }))
      .toEqual([{ caras: 10, total: 4, usados: 0 }, { caras: 6, total: 2, usados: 0 }]);
  });

  it('se gastan a mano y no bajan de cero', () => {
    const p = pj(e0, id);
    const caras = dadosGolpeDe(p)[0].caras;
    const e1 = gastarDadoGolpe(e0, id, caras, 1);
    expect(dadosQuedan(pj(e1, id))).toBe(dadosQuedan(p) - 1);
    expect(pj(gastarDadoGolpe(gastarDadoGolpe(e1, id, caras, -1), id, caras, -1), id).dadosGolpeUsados).toBeUndefined();
    const agotados = con(e0, id, { dadosGolpeUsados: { [caras]: dadosGolpeDe(p)[0].total } });
    expect(() => gastarDadoGolpe(agotados, id, caras, 1)).toThrow();
  });

  it('curan dado + CON, con el mínimo de cada edición', () => {
    const torpe = con(e0, id, { con: 1, pvActual: 1 }); // CON −5
    const p = pj(torpe, id);
    const caras = dadosGolpeDe(p)[0].caras;
    expect(tirarDadosGolpe(torpe, p, { [caras]: 2 }, uno)!.cura).toBe(0);
    expect(tirarDadosGolpe(cambiarEdicion(torpe, '2024'), p, { [caras]: 2 }, uno)!.cura).toBe(2);
    expect(tirarDadosGolpe(torpe, p, {}, uno)).toBeNull();
    // No se gastan más de los que quedan
    expect(tirarDadosGolpe(torpe, p, { [caras]: 99 }, uno)!.dados).toHaveLength(dadosGolpeDe(p)[0].total);
  });

  it('el descanso largo devuelve la mitad en 2014 y todos en 2024, los grandes primero', () => {
    const p = { ...pj(e0, id), clases: [{ clase: 'Guerrero', nivel: 3 }, { clase: 'Mago', nivel: 2 }], dadosGolpeUsados: { 10: 3, 6: 2 } };
    expect(recuperarDados(p, '2014')).toEqual({ dadosGolpeUsados: { 10: 1, 6: 2 }, recuperados: 2 });
    expect(recuperarDados(p, '2024')).toEqual({ dadosGolpeUsados: undefined, recuperados: 5 });
    expect(recuperarDados({ ...p, clases: [{ clase: 'Mago', nivel: 1 }], dadosGolpeUsados: { 6: 1 } }, '2014').recuperados).toBe(1);
  });
});

describe('descansos', () => {
  it('el corto gasta los dados elegidos y cura lo que salió', () => {
    const e1 = con(sinHambre, id, { pvActual: 1 });
    const caras = dadosGolpeDe(pj(e1, id))[0].caras;
    const plan = prepararDescanso(e1, [id], 'corto', { [id]: { [caras]: 1 } }, Math.random, maximo);
    expect(plan.curas).toHaveLength(1);
    const e2 = aplicarDescanso(e1, plan);
    const max = hoja(e2, pj(e2, id)).pvMax.total;
    expect(pj(e2, id).pvActual).toBe(Math.min(max, 1 + plan.curas[0].cura));
    expect(pj(e2, id).dadosGolpeUsados).toEqual({ [caras]: 1 });
  });

  it('el largo da todos los PV, quita los temporales, un nivel de agotamiento y los espacios', () => {
    const caras = dadosGolpeDe(pj(e0, id))[0].caras;
    const e1 = con(sinHambre, id, { pvActual: 3, pvTemporales: 5, agotamiento: 2, espaciosUsados: [1], dadosGolpeUsados: { [caras]: 1 } });
    const plan = prepararDescanso(e1, [id], 'largo');
    expect(plan.textos.some((t) => t.includes('PV 3 →'))).toBe(true);
    const e2 = aplicarDescanso(e1, plan);
    const p = pj(e2, id);
    expect(p.pvActual).toBe(hoja(e2, p).pvMax.total);
    expect(p.pvTemporales).toBeUndefined();
    expect(p.agotamiento).toBe(1);
    expect(p.espaciosUsados).toEqual([]);
    expect(p.dadosGolpeUsados).toBeUndefined();
  });

  it('con 0 PV o sin saciedad no se empieza un descanso largo', () => {
    const otro = e0.personajes[1].id;
    const e1 = con(con(e0, id, { pvActual: 0 }), otro, { saciedad: 0 });
    const plan = prepararDescanso(e1, [id, otro], 'largo');
    expect(plan.hechos).toEqual([]);
    expect(plan.bloqueados.map((b) => b.id)).toEqual([id, otro]);
    expect(pj(aplicarDescanso(e1, plan), id).pvActual).toBe(0);
  });

  it('con hambre, descansar gasta saciedad', () => {
    const e1 = con(e0, id, { saciedad: 7 });
    expect(pj(aplicarDescanso(e1, prepararDescanso(e1, [id], 'largo')), id).saciedad).toBe(3);
    expect(pj(aplicarDescanso(e1, prepararDescanso(e1, [id], 'corto')), id).saciedad).toBe(6);
  });

  it('el aviso dice los PV con los que se despierta de verdad: el hambre y el agotamiento de después cuentan', () => {
    const p = pj(e0, id), entero = hoja(e0, { ...p, saciedad: 7 }).pvMax.total;
    for (const cambio of [{ saciedad: 4 }, { saciedad: 7, agotamiento: 4 }, { saciedad: 7 }] as Partial<Personaje>[]) {
      const e = con(e0, id, { ...cambio, pvActual: 1, efectos: [] });
      const plan = prepararDescanso(e, [id], 'largo');
      const fin = pj(aplicarDescanso(e, plan), id).pvActual;
      expect(plan.textos.some((t) => t.endsWith(`PV 1 → ${fin}`))).toBe(true);
      expect(fin).toBe(cambio.saciedad === 4 ? Math.floor(entero / 2) : entero);
      expect(plan.textos.some((t) => /sin saciedad/.test(t))).toBe(cambio.saciedad === 4);
    }
  });
});

describe('Resumen del descanso con dos personajes del mismo nombre', () => {
  it('quien cambia de personaje («Mérida» y «Mérida de DunBroch») no se lleva las líneas del otro', async () => {
    const { migrar } = await import('./objetos');
    const { estadoInicial } = await import('../data/semilla');
    const { nombreEnDescanso, prepararDescanso } = await import('./descanso');
    const e0 = migrar(estadoInicial());
    const [a, b, c] = e0.personajes;
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === a.id ? { ...p, nombre: 'Mérida', pvActual: 1 } : p.id === b.id ? { ...p, nombre: 'Mérida de DunBroch' } : p)) };
    expect(nombreEnDescanso(e, e.personajes[0])).toBe('Mérida');
    expect(nombreEnDescanso(e, e.personajes[1])).toBe('Mérida de DunBroch');
    // Uno que no comparte nombre sigue con el primero
    expect(nombreEnDescanso(e, { id: c.id, nombre: 'Ariel la Sirena' })).toBe('Ariel');
    const plan = prepararDescanso(e, e.personajes.map((p) => p.id), 'largo');
    const deMerida = plan.textos.filter((t) => t.startsWith('Mérida:'));
    expect(deMerida.some((t) => /PV 1 →/.test(t))).toBe(true);
    expect(plan.textos.filter((t) => t.startsWith('Mérida de DunBroch:')).some((t) => /PV 1 →/.test(t))).toBe(false);
  });
});

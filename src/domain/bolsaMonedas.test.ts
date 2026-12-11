// Bolsa de monedas (2026-12-11): cambio de divisa, juntar, reparto desde la bolsa común, historial por bolsa, la regla
// «Las monedas pesan» y que el dinero de las campañas que ya existen se conserva hasta la última moneda.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import {
  aplicarMonedas, cambioDivisa, cambiosReparto, CERO, historialDe, juntarMonedas, monedasDeBolsa, valorPc,
} from './monedas';
import { pesoPersonajeKg } from './reglas';
import { juntar as juntarFilas, repartir as repartirFilas } from './tablas';
import type { Estado, Monedas } from './tipos';

const m = (x: Partial<Monedas>) => ({ ...CERO, ...x });
const e0 = estadoInicial();
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const nerys: Quien = { rol: { tipo: 'jugador', personajeId: 'nerys' }, actor: 'Nerys' };

describe('cambio de divisa', () => {
  it('a una moneda mayor: lo que no llega a una entera se queda como estaba', () => {
    expect(cambioDivisa(15, 'pc', 'pp')).toEqual({ entrega: 10, recibe: 1 });
    expect(cambioDivisa(7, 'pp', 'pe')).toEqual({ entrega: 5, recibe: 1 });
    expect(cambioDivisa(25, 'pp', 'po')).toEqual({ entrega: 20, recibe: 2 });
    expect(cambioDivisa(3, 'pe', 'po')).toEqual({ entrega: 2, recibe: 1 });
    expect(cambioDivisa(19, 'po', 'ppt')).toEqual({ entrega: 10, recibe: 1 });
  });
  it('a una moneda menor: todo', () => {
    expect(cambioDivisa(3, 'ppt', 'po')).toEqual({ entrega: 3, recibe: 30 });
    expect(cambioDivisa(1, 'pe', 'pp')).toEqual({ entrega: 1, recibe: 5 });
    expect(cambioDivisa(2, 'po', 'pc')).toEqual({ entrega: 2, recibe: 200 });
  });
  it('nada si no llega a una moneda, si son la misma o si es cero', () => {
    expect(cambioDivisa(9, 'pc', 'pp')).toBeNull();
    expect(cambioDivisa(5, 'po', 'po')).toBeNull();
    expect(cambioDivisa(0, 'pc', 'pp')).toBeNull();
  });
  it('nunca crea ni pierde valor', () => {
    const claves = ['ppt', 'po', 'pe', 'pp', 'pc'] as const;
    for (const de of claves) for (const a of claves) for (let n = 1; n <= 60; n++) {
      const c = cambioDivisa(n, de, a);
      if (c) expect(valorPc(m({ [a]: c.recibe }))).toBe(valorPc(m({ [de]: c.entrega })));
    }
  });
});

describe('juntar monedas', () => {
  it('las más grandes posibles, sin electro y con el mismo valor', () => {
    const antes = m({ po: 142, pe: 3, pp: 85, pc: 135 });
    const despues = juntarMonedas(antes);
    expect(despues).toEqual(m({ ppt: 15, po: 3, pp: 3, pc: 5 }));
    expect(valorPc(despues)).toBe(valorPc(antes));
  });
  it('respeta las monedas de la campaña', () => {
    expect(juntarMonedas(m({ pp: 25, pc: 3 }), ['po', 'pp', 'pc'])).toEqual(m({ po: 2, pp: 5, pc: 3 }));
  });
  it('sin plata ni cobre, lo que no llega a oro se queda en electro', () => {
    expect(juntarMonedas(m({ pe: 3 }), ['po', 'pe'])).toEqual(m({ po: 1, pe: 1 }));
  });
});

describe('reparto desde la bolsa común', () => {
  it('a partes iguales; el resto se queda en la bolsa', () => {
    const e1: Estado = { ...e0, party: { ...e0.party, tesoro: m({ po: 10, pp: 5 }) } };
    const ids = e1.personajes.slice(0, 3).map((p) => p.id);
    const { cambios, cada, resto } = cambiosReparto(m({ po: 10, pp: 5 }), ids);
    expect(cada).toEqual(m({ po: 3, pp: 1 }));
    expect(resto).toEqual(m({ po: 1, pp: 2 }));
    const r = aplicarMonedas(e1, cambios, 'Máster', 'Reparto');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.party.tesoro).toEqual(m({ po: 1, pp: 2 }));
    for (const id of ids) {
      const antes = e1.personajes.find((p) => p.id === id)!.monedas;
      expect(r.estado.personajes.find((p) => p.id === id)!.monedas).toEqual({ ...antes, po: antes.po + 3, pp: antes.pp + 1 });
    }
    const total = (e: Estado) => valorPc(e.party.tesoro) + e.personajes.reduce((s, p) => s + valorPc(p.monedas), 0);
    expect(total(r.estado)).toBe(total(e1));
  });
});

describe('historial de cada bolsa', () => {
  it('cada bolsa ve lo que entró y salió de ella', () => {
    const r = aplicarMonedas(e0, [
      { bolsa: 'tesoro', delta: m({ po: -5 }) },
      { bolsa: { personajeId: 'nerys' }, delta: m({ po: 5 }) },
    ], 'Nerys', 'Coge 5 po de la bolsa común');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(historialDe(r.estado, { personajeId: 'nerys' })[0]).toMatchObject({ d: m({ po: 5 }), anterior: false });
    expect(historialDe(r.estado, 'tesoro')[0]).toMatchObject({ d: m({ po: -5 }), anterior: false });
    expect(historialDe(r.estado, { personajeId: 'ysolde' })).toEqual([]);
  });
  it('los apuntes de antes (sin bolsa) salen en la bolsa común como anteriores', () => {
    const e1: Estado = { ...e0, registroMonedas: [{ id: 'v1', fecha: 1, actor: 'DM', texto: 'Repartió 10 PO' }] };
    expect(historialDe(e1, 'tesoro')).toEqual([{ r: e1.registroMonedas![0], d: null, anterior: true }]);
    expect(historialDe(e1, { personajeId: 'nerys' })).toEqual([]);
  });
  it('un cambio de divisa en la bolsa se apunta como entrada y salida a la vez', () => {
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'nerys' ? { ...p, monedas: m({ pc: 15 }) } : p)) };
    const r = aplicarAccion(e1, accion({ tipo: 'monedas', cambios: [{ bolsa: { personajeId: 'nerys' }, delta: m({ pc: -10, pp: 1 }) }], descripcion: 'Cambia 10 PC por 1 PP' }, nerys));
    expect(r.personajes.find((p) => p.id === 'nerys')!.monedas).toEqual(m({ pp: 1, pc: 5 }));
    expect(historialDe(r, { personajeId: 'nerys' })[0].d).toEqual(m({ pc: -10, pp: 1 }));
  });
});

describe('quién puede tocar cada bolsa', () => {
  const quita = (id: string) => ({ tipo: 'monedas' as const, cambios: [{ bolsa: { personajeId: id }, delta: m({ po: -1 }) }, { bolsa: 'tesoro' as const, delta: m({ po: 1 }) }], descripcion: 'x' });
  it('el jugador gestiona la suya, pero no saca de la de otro', () => {
    expect(motivoAccion(e0, accion(quita('nerys'), nerys))).toBeNull();
    expect(motivoAccion(e0, accion(quita('ysolde'), nerys))).not.toBeNull();
  });
  it('cualquiera saca de la bolsa común (como antes con el tesoro) y da a quien quiera', () => {
    const c = { tipo: 'monedas' as const, cambios: [{ bolsa: 'tesoro' as const, delta: m({ po: -1 }) }, { bolsa: { personajeId: 'ysolde' }, delta: m({ po: 1 }) }], descripcion: 'x' };
    expect(motivoAccion(e0, accion(c, nerys))).toBeNull();
  });
  it('el Máster añade o quita en cualquiera', () => {
    expect(motivoAccion(e0, accion(quita('ysolde'), dm))).toBeNull();
    expect(motivoAccion(e0, accion({ tipo: 'monedas', cambios: [{ bolsa: { personajeId: 'ysolde' }, delta: m({ po: -1 }) }], descripcion: 'x' }, dm))).toBeNull();
  });
});

describe('las monedas pesan (regla de mesa)', () => {
  const conPeso = (e: Estado): Estado => ({ ...e, party: { ...e.party, reglas: { ...e.party.reglas, mesa: { ...e.party.reglas?.mesa, monedasPesan: 'si' } } } });
  it('apagada por defecto: las monedas no cuentan para la carga', () => {
    const p = e0.personajes[0];
    const mas = { ...e0, personajes: e0.personajes.map((x) => (x.id === p.id ? { ...x, monedas: sumar50(x.monedas) } : x)) };
    expect(pesoPersonajeKg(mas, mas.personajes[0])).toBeCloseTo(pesoPersonajeKg(e0, p));
  });
  it('encendida: 50 monedas = 1 libra (0,45 kg)', () => {
    const p = e0.personajes[0];
    const e1 = conPeso(e0);
    const mas = { ...e1, personajes: e1.personajes.map((x) => (x.id === p.id ? { ...x, monedas: sumar50(x.monedas) } : x)) };
    expect(pesoPersonajeKg(mas, mas.personajes[0]) - pesoPersonajeKg(e1, e1.personajes[0])).toBeCloseTo(0.45);
  });
});
const sumar50 = (x: Monedas) => ({ ...x, pc: x.pc + 50 });

describe('migración: el dinero de las campañas que ya existen se conserva', () => {
  it('cada bolsa enseña exactamente lo que había (personajes y tesoro común)', () => {
    for (const p of e0.personajes) expect(monedasDeBolsa(e0, { personajeId: p.id })).toEqual(p.monedas);
    expect(monedasDeBolsa(e0, 'tesoro')).toEqual(e0.party.tesoro);
  });
  it('guardar y leer de las tablas del servidor no cambia ni una moneda ni el historial de antes', () => {
    const e1: Estado = { ...e0, registroMonedas: [{ id: 'v1', fecha: 1, actor: 'DM', texto: 'Apunte antiguo' }] };
    const vuelta = juntarFilas(repartirFilas(e1));
    expect(vuelta.party.tesoro).toEqual(e1.party.tesoro);
    for (const p of e1.personajes) expect(vuelta.personajes.find((x) => x.id === p.id)!.monedas).toEqual(p.monedas);
    expect(vuelta.registroMonedas).toEqual(e1.registroMonedas);
  });
  it('el historial nuevo (con sus bolsas) también viaja entero', () => {
    const r = aplicarMonedas(e0, [{ bolsa: 'tesoro', delta: m({ pp: 3 }) }], 'DM', 'Mete 3 pp');
    if (!r.ok) throw new Error(r.motivo);
    expect(juntarFilas(repartirFilas(r.estado)).registroMonedas?.[0].mov).toEqual([{ b: 'tesoro', d: m({ pp: 3 }) }]);
  });
});

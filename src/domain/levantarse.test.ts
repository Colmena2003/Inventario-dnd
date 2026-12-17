import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { alcanzables } from './alcanceMovimiento';
import { moverse } from './economia';
import { derribado, levantarse, restanteDe, rutaPor } from './movimiento';
import { migrar } from './objetos';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const base = migrar(estadoInicial());
const id = base.personajes[0].id;
const con = (cambios: Partial<Personaje>): Estado => ({
  ...base, encuentro: { activo: true, ronda: 1, turno: id, orden: [{ id, tipo: 'personaje', iniciativa: 10, desempate: 0 }] },
  personajes: base.personajes.map((p) => (p.id === id ? { ...p, ...cambios } : p)),
});
const vel = restanteDe(con({ condiciones: [] }), id).velocidad;

describe('en el suelo', () => {
  it('arrastrarse cuesta un pie más por pie, y se suma al terreno difícil', () => {
    const o = { regla: '5' as const };
    const dificil = [{ x: 1, y: 0, ancho: 1, alto: 1 }];
    const coste = (x: object) => rutaPor([{ x: 0, y: 0 }, { x: 1, y: 0 }], { ...o, ...x }).pies;
    expect([coste({}), coste({ arrastra: true }), coste({ dificil }), coste({ arrastra: true, dificil })]).toEqual([5, 10, 10, 15]);
    // La mancha del mapa echa las mismas cuentas
    const tam = { ancho: 1, alto: 1 };
    expect(Math.max(...alcanzables({ x: 0, y: 0 }, 30, { ...o, tam, arrastra: true }).map((p) => p.x))).toBe(3);
  });

  it('levantarse cuesta la mitad de la velocidad, o 5 pies con Atleta', () => {
    const e = con({ condiciones: ['Derribado'] });
    expect(derribado(e, id)).toBe(true);
    expect(levantarse(e, id)).toEqual({ pies: Math.floor(vel / 10) * 5, quitar: ['Derribado'], motivo: null });
    const atleta = con({ condiciones: ['Derribado'], habilidades: [{ id: 'a', nombre: 'Athlete', tipo: 'dote' } as HabilidadPj] });
    expect(levantarse(atleta, id)?.pies).toBe(5);
    expect(levantarse(con({ condiciones: [] }), id)).toBeNull();
  });

  it('sin movimiento de sobra, a 0 PV o incapacitado, no puede', () => {
    const e = con({ condiciones: ['Derribado'] });
    expect(levantarse(moverse(e, id, vel - 5), id)?.motivo).toMatch(/no le quedan/);
    expect(levantarse(con({ condiciones: ['Derribado'], pvActual: 0 }), id)?.motivo).toBeTruthy();
    expect(levantarse(con({ condiciones: ['Derribado', 'Paralizado'] }), id)?.motivo).toBeTruthy();
    expect(levantarse(con({ condiciones: ['Derribado', 'Apresado'] }), id)?.motivo).toBeTruthy();
  });

  it('agarrado o apresado, velocidad 0: antes salían los 30 pies de siempre', () => {
    expect(restanteDe(con({ condiciones: ['Apresado'] }), id).velocidad).toBe(0);
    expect(restanteDe(con({ condiciones: ['Agarrado'] }), id).velocidad).toBe(0);
    const lobo = (condiciones: string[]): Estado => ({
      ...base, bestiario: [{ id: 'l', nombre: 'Lobo', velocidad: '40 pies, nadar 20 pies', habilidades: [], botin: [], creada: 0, actualizada: 0 }],
      instancias: [{ id: 'l1', criaturaId: 'l', nombre: 'Lobo', numero: 1, pvActual: 9, pvMax: 9, condiciones, creada: 0 }],
    }) as unknown as Estado;
    expect(restanteDe(lobo([]), 'l1').velocidad).toBe(40);
    expect(restanteDe(lobo(['Apresado']), 'l1').velocidad).toBe(0);
  });
});

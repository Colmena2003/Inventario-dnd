// Lo que quedaba de la auditoría (docs/auditoria/INFORME.md), revisado el 2026-12-17: un caso por arreglo.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { ajustarAMesa, dadosCriticos, dadosEnMesa, MAX_DADOS, rango } from './dados';
import { prepararDescanso } from './descanso';
import { cambiarEdicion } from './ediciones';
import { cambiarHerramientas } from './herramientas';
import { hoja } from './hoja';
import { mitadDelTotal } from './lanzamiento';
import { migrar } from './objetos';
import { aplicarEfecto, EFECTOS_COMUNES } from './uso';
import type { Estado, Personaje } from './tipos';

const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const [A, B] = e0.personajes;
const con = (e: Estado, id: string, cambio: Partial<Personaje>): Estado =>
  ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, ...cambio } : p)) });

describe('crítico con más dados de los que caben en la mesa', () => {
  it('11d6 doblado: 20d6 y los 2d6 que sobran, como media (+7)', () => {
    const r = dadosCriticos({ seleccion: { d6: 11 }, modificador: 0 });
    expect(r.seleccion).toEqual({ d6: 20 });
    expect(r.modificador).toBe(7);
    expect(r.fuera).toBe(2);
  });

  it('varios tipos: nunca más de 20 dados y la media se conserva', () => {
    const r = dadosCriticos({ seleccion: { d6: 8, d8: 4 }, modificador: 3 });
    expect(dadosEnMesa(r.seleccion)).toBe(MAX_DADOS);
    // 16d6 + 8d8 + 3 de media: 56 + 36 + 3 = 95
    expect(rango(r.seleccion, r.modificador).media).toBeCloseTo(95, 0);
  });

  it('lo que cabe no se toca', () => {
    const comps = [{ seleccion: { d6: 4 }, modificador: 2 }];
    expect(ajustarAMesa(comps)).toEqual({ comps, fuera: 0 });
  });
});

describe('mitad por salvación sobre el total', () => {
  it('7 de fuego y 7 de frío: 7, no 3 + 3', () => {
    const r = mitadDelTotal([7, 7]);
    expect(r[0] + r[1]).toBe(7);
  });
  it('un solo tipo, igual que antes', () => {
    expect(mitadDelTotal([9])).toEqual([4]);
    expect(mitadDelTotal([8, 6])).toEqual([4, 3]);
  });
});

describe('descansos', () => {
  it('[2024] con 0 PV no se puede empezar un descanso corto; en 2014 sí', () => {
    const caido = con(e0, A.id, { pvActual: 0 });
    const en24 = prepararDescanso(cambiarEdicion(caido, '2024'), [A.id], 'corto');
    expect(en24.bloqueados.map((x) => x.id)).toEqual([A.id]);
    const en14 = prepararDescanso(cambiarEdicion(caido, '2014'), [A.id], 'corto');
    expect(en14.hechos).toEqual([A.id]);
  });

  it('el tiempo pasa también para quien no descansa', () => {
    const e = aplicarEfecto(e0, [B.id], { nombre: 'Bendecir', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [] });
    const plan = prepararDescanso(e, [A.id], 'corto');
    const r = hacer(e, { tipo: 'descansar', plan });
    expect(r.personajes.find((p) => p.id === B.id)!.efectos ?? []).toEqual([]);
  });

  it('las condiciones con duración de tiempo bajan al descansar', () => {
    const e = con(e0, A.id, { condiciones: ['Envenenado'], detalleCondiciones: { envenenado: { desde: 0, duracion: { tipo: 'tiempo', segundos: 600 } } } });
    const plan = prepararDescanso(e, [A.id], 'corto');
    const r = hacer(e, { tipo: 'descansar', plan });
    expect(r.personajes.find((p) => p.id === A.id)!.condiciones).toEqual([]);
  });
});

describe('efectos de un clic', () => {
  const comun = (n: string) => EFECTOS_COMUNES.find((x) => x.nombre === n)!;

  it('Acelerar dobla la velocidad: un enano de 25 pasa a 50', () => {
    const e = cambiarEdicion({ ...con(e0, A.id, { raza: 'Enano', velocidad: 25, agotamiento: 0, saciedad: 7 }), objetos: [] }, '2014');
    const r = aplicarEfecto(e, [A.id], comun('Acelerar'));
    const p = r.personajes.find((x) => x.id === A.id)!;
    expect(hoja(r, p).velocidad.caminar.total).toBe(50);
    expect(p.efectos?.some((x) => 'subePvActual' in x)).toBe(false);
  });

  it('Ayuda sube el máximo y los PV actuales; ponerla otra vez no suma dos veces', () => {
    const e = con(e0, A.id, { pvActual: 3 });
    const r = aplicarEfecto(e, [A.id], comun('Ayuda'));
    expect(r.personajes.find((x) => x.id === A.id)!.pvActual).toBe(8);
    const otra = aplicarEfecto(r, [A.id], comun('Ayuda'));
    expect(otra.personajes.find((x) => x.id === A.id)!.pvActual).toBe(8);
  });
});

describe('carga variante como herramienta', () => {
  it('apagada, el peso no tiene tramos ni penalizaciones', () => {
    // FUE 10: máximo 68 kg; 60 kg es Sobrecargado con la regla variante
    const p = { ...A, fue: 10 };
    const yunque = { ...e0.objetos[0], id: 'yunque', nombre: 'Yunque', pesoKg: 60, cantidad: 1, propietario: { tipo: 'personaje' as const, id: A.id }, dentroDe: undefined, equipado: undefined };
    const e = { ...e0, personajes: [p], objetos: [yunque] };
    expect(hoja(e, p).tramo.id).toBe('sobrecargado');
    const sin = cambiarHerramientas(e, { carga: false });
    expect(hoja(sin, p).tramo.id).toBe('normal');
    expect(hoja(sin, p).velocidad.caminar.total).toBe(hoja(e, p).velocidad.caminar.total + 20);
  });
});

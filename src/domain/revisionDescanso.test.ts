// Fallo encontrado en la revisión del 2026-12-05: dos descansos cortos pedidos mientras ruedan los dados
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { dadosGolpeDe, prepararDescanso } from './descanso';
import { cambiarHerramientas } from './herramientas';
import type { Estado, Personaje } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

describe('descanso corto: cada dado de golpe cura una sola vez', () => {
  it('el segundo descanso preparado con el mismo dado ya gastado se rechaza', () => {
    const e0 = cambiarHerramientas(estadoInicial(), { hambre: false });
    const id = e0.personajes[0].id;
    const g = dadosGolpeDe(e0.personajes[0])[0];
    // Solo le queda un dado libre
    const e: Estado = { ...e0, personajes: e0.personajes.map((p): Personaje => (p.id === id ? { ...p, pvActual: 1, pvMax: 200, dadosGolpeUsados: { [g.caras]: g.total - 1 } } : p)) };
    const plan1 = prepararDescanso(e, [id], 'corto', { [id]: { [g.caras]: 1 } });
    const plan2 = prepararDescanso(e, [id], 'corto', { [id]: { [g.caras]: 1 } });
    const r = aplicarAccion(e, accion({ tipo: 'descansar', plan: plan1 }, dm));
    const p1 = r.personajes.find((p) => p.id === id)!;
    expect(p1.dadosGolpeUsados).toEqual({ [g.caras]: g.total });
    expect(() => aplicarAccion(r, accion({ tipo: 'descansar', plan: plan2 }, dm))).toThrow(/dados de golpe/);
  });
});

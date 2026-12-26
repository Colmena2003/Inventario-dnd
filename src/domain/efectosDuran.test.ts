// Efectos que duran e invocaciones (revisión de reglas 2026-12-25)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

/** El primer personaje con un efecto y una condición «hasta el final de su próximo turno». */
function conTurnos(e: Estado): Estado {
  const p = e.personajes[0];
  return {
    ...e,
    personajes: e.personajes.map((x) => x.id !== p.id ? x : {
      ...x,
      efectos: [{ id: 'ef-t', nombre: 'Color Spray', modificadores: [], duracion: { tipo: 'turno', momento: 'fin' } }],
      condiciones: ['Cegado'],
      detalleCondiciones: { cegado: { desde: 0, fuente: 'Color Spray', duracion: { tipo: 'turno', momento: 'fin' } } },
    }),
  };
}

describe('los efectos «hasta su próximo turno» fuera de combate', () => {
  it('acaban al terminar el combate', () => {
    const enCombate: Estado = { ...conTurnos(e0), encuentro: { activo: true, ronda: 2, turno: null, orden: [] } as unknown as Estado['encuentro'] };
    const e = hacer(enCombate, { tipo: 'terminar-combate' });
    expect(e.encuentro).toBeUndefined();
    const p = e.personajes[0];
    expect(p.efectos ?? []).toHaveLength(0);
    expect(p.condiciones).not.toContain('Cegado');
  });

  it('acaban al pasar una ronda o más fuera de combate', () => {
    const e = hacer(conTurnos(e0), { tipo: 'pasar-tiempo', segundos: 3600 });
    expect(e.personajes[0].efectos ?? []).toHaveLength(0);
    expect(e.personajes[0].condiciones).not.toContain('Cegado');
  });

  it('menos de una ronda no basta', () => {
    const e = hacer(conTurnos(e0), { tipo: 'pasar-tiempo', segundos: 3 });
    expect(e.personajes[0].efectos ?? []).toHaveLength(1);
    expect(e.personajes[0].condiciones).toContain('Cegado');
  });
});

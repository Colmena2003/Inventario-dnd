import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import { casillasEnArea, danoCritico, OPCIONES_REGLAS_MESA, piesEntreCasillas, REGLAS_MESA_DEFECTO, reglasMesaDe, segundosDescanso } from './reglasMesa';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: e0.personajes[0].id }, actor: 'Uno' };

describe('reglas de mesa (M-1f)', () => {
  it('por defecto, las del Manual: diagonales de 5 pies y el centro de la casilla', () => {
    expect(reglasMesaDe(e0)).toEqual({ diagonales: '5', plantillas: 'centro', critico: 'doblar', descansos: 'normal', vidaMonstruos: 'barra', defensasMonstruos: 'visibles', empateIniciativa: 'des', iniciativaJugadores: 'antes', monedasPesan: 'no', tiradasMaster: 'visibles', rehacerNiveles: 'master' });
    // La opción de por defecto es la primera de cada lista (la que se enseña marcada)
    for (const k of Object.keys(REGLAS_MESA_DEFECTO) as (keyof typeof REGLAS_MESA_DEFECTO)[]) {
      expect(OPCIONES_REGLAS_MESA[k][0].id).toBe(REGLAS_MESA_DEFECTO[k]);
    }
  });

  it('solo el Máster las cambia; las que no se pasan se quedan', () => {
    expect(motivoAccion(e0, { tipo: 'reglas-mesa', reglas: { diagonales: '5-10-5' }, quien: jug })).toMatch('Máster');
    let e = aplicarAccion(e0, accion({ tipo: 'reglas-mesa', reglas: { diagonales: '5-10-5' } }, dm));
    e = aplicarAccion(e, accion({ tipo: 'reglas-mesa', reglas: { plantillas: 'mitad' } }, dm));
    expect(reglasMesaDe(e)).toMatchObject({ diagonales: '5-10-5', plantillas: 'mitad' });
    // Lo demás de las reglas de la partida, intacto
    expect(e.party.reglas?.edicion).toBe(e0.party.reglas?.edicion);
    expect(() => aplicarAccion(e, accion({ tipo: 'reglas-mesa', reglas: { plantillas: 'todo' as never } }, dm))).toThrow('no existe');
  });

  it('descansos y críticos según la regla', () => {
    expect(segundosDescanso('normal', 'largo')).toBe(8 * 3600);
    expect(segundosDescanso('heroico', 'corto')).toBe(300);
    expect(segundosDescanso('realista', 'largo')).toBe(7 * 24 * 3600);
    expect(danoCritico('doblar', 6, [2, 3], [1, 4])).toBe(10);
    expect(danoCritico('maximo', 6, [2, 3], [1, 4])).toBe(17);
  });

  it('diagonales: siempre 5 pies o 5-10-5', () => {
    expect(piesEntreCasillas(3, 3, '5')).toBe(15);
    expect(piesEntreCasillas(3, 3, '5-10-5')).toBe(20);
    expect(piesEntreCasillas(4, 1, '5-10-5')).toBe(20);
    expect(piesEntreCasillas(-2, 2, '5-10-5')).toBe(15);
    // Medido por tramos: la cuenta de diagonales sigue
    expect(piesEntreCasillas(1, 1, '5-10-5', 1)).toBe(10);
    expect(piesEntreCasillas(1, 1, '5-10-5', 0)).toBe(5);
  });

  it('plantillas: un círculo de 20 pies sobre casillas de 5 (px 10)', () => {
    // Bola de fuego en el cruce de cuatro casillas: 20 pies de radio = 4 casillas
    const area = { tipo: 'circulo' as const, cx: 0, cy: 0, r: 40 };
    const g = { px: 10 };
    const centro = casillasEnArea(area, 'centro', g).length;
    const mitad = casillasEnArea(area, 'mitad', g).length;
    const cualquiera = casillasEnArea(area, 'cualquiera', g).length;
    expect(centro).toBeLessThanOrEqual(mitad);
    expect(mitad).toBeLessThan(cualquiera);
    // Simétrico: tantas casillas en cada cuadrante
    expect(centro % 4).toBe(0);
    expect(casillasEnArea(area, 'centro', g)).toContainEqual([0, 0]);
    expect(casillasEnArea(area, 'centro', g)).toContainEqual([-1, -1]);
    expect(casillasEnArea(area, 'centro', g)).not.toContainEqual([4, 0]);
  });

  it('las plantillas siguen el desplazamiento de la cuadrícula', () => {
    const a = casillasEnArea({ tipo: 'circulo', cx: 5, cy: 5, r: 4 }, 'centro', { px: 10 });
    expect(a).toEqual([[0, 0]]);
    const b = casillasEnArea({ tipo: 'circulo', cx: 5, cy: 5, r: 4 }, 'centro', { px: 10, dx: 5, dy: 5 });
    expect(b).toEqual([]);
  });
});

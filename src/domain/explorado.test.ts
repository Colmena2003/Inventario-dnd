import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { codificar, decodificar, ESCENAS_EXPLORADAS_MAX, exploradoDe, juntarExplorado, motivoExplorado } from './explorado';
import { migrar } from './objetos';
import type { Estado } from './tipos';

describe('explorado: compacto por filas y tramos', () => {
  it('ida y vuelta, con negativos, sueltas y tramos', () => {
    const celdas = ['0,0', '1,0', '2,0', '5,0', '-2,3', '-1,3', '7,-1'];
    const t = codificar(celdas);
    expect(t).toBe('-1:7;0:0-2,5;3:-2--1');
    expect([...decodificar(t)].sort()).toEqual([...celdas].sort());
  });

  it('un mapa entero de 200 × 200 cabe en poco', () => {
    const todas: string[] = [];
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) todas.push(`${x},${y}`);
    const t = codificar(todas);
    expect(t.length).toBeLessThan(2000);
    expect(decodificar(t).size).toBe(40_000);
  });

  it('lo que no se entiende no vale', () => {
    expect(motivoExplorado('0:1-3;2:5', 0)).toBeNull();
    expect(motivoExplorado('', 0)).toBeNull();
    expect(motivoExplorado('hola', 0)).not.toBeNull();
    expect(motivoExplorado('0:1-3', -1)).not.toBeNull();
    expect(motivoExplorado(42, 0)).not.toBeNull();
    expect(decodificar('basura;0:1;x:y')).toEqual(new Set(['1,0']));
  });

  it('juntar suma (no pisa), olvida otra vuelta y se queda con las escenas más recientes', () => {
    const a = juntarExplorado(undefined, 'e1', 0, ['0,0', '1,0'], 1)!;
    const b = juntarExplorado(a, 'e1', 0, ['3,0'], 2)!;
    expect([...exploradoDe(b, 'e1', 0)].sort()).toEqual(['0,0', '1,0', '3,0']);
    // Nada nuevo: null
    expect(juntarExplorado(b, 'e1', 0, ['0,0'], 3)).toBeNull();
    // El Máster lo borró (vuelta 1): lo de antes no cuenta
    expect(exploradoDe(b, 'e1', 1).size).toBe(0);
    const c = juntarExplorado(b, 'e1', 1, ['9,9'], 4)!;
    expect([...exploradoDe(c, 'e1', 1)]).toEqual(['9,9']);
    let muchas = c;
    for (let i = 0; i < ESCENAS_EXPLORADAS_MAX + 3; i++) muchas = juntarExplorado(muchas, `x${i}`, 0, ['0,0'], 10 + i)!;
    expect(Object.keys(muchas)).toHaveLength(ESCENAS_EXPLORADAS_MAX);
    expect(muchas.e1).toBeUndefined();
  });
});

describe('explorado: la acción', () => {
  const e0: Estado = migrar(estadoInicial());
  const [pj1, pj2] = e0.personajes;
  const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
  const cuerpo = (personajeId: string, celdas = '0:0-2'): CuerpoAccion => ({ tipo: 'explorar', personajeId, escenaId: 'a', reinicio: 0, celdas });

  it('un jugador guarda lo suyo, no lo de otro', () => {
    expect(motivoAccion(e0, { ...cuerpo(pj1.id), quien: jug })).toBeNull();
    expect(motivoAccion(e0, { ...cuerpo(pj2.id), quien: jug })).toBe('Solo guardas lo que explora tu personaje');
    expect(motivoAccion(e0, { ...cuerpo(pj1.id, 'nada'), quien: jug })).toBe('Eso explorado no es válido');
  });

  it('se suma a lo que ya tenía, desde otro dispositivo también', () => {
    let e = aplicarAccion(e0, accion(cuerpo(pj1.id, '0:0-2'), jug, 1000));
    e = aplicarAccion(e, accion(cuerpo(pj1.id, '1:4'), jug, 2000));
    const pj = e.personajes.find((p) => p.id === pj1.id)!;
    expect([...exploradoDe(pj.explorado, 'a', 0)].sort()).toEqual(['0,0', '1,0', '2,0', '4,1']);
    // Lo mismo otra vez no cambia el estado
    expect(aplicarAccion(e, accion(cuerpo(pj1.id, '0:1'), jug, 3000)).personajes).toBe(e.personajes);
  });
});

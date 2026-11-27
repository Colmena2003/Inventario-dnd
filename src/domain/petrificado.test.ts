import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { danarActor } from './actor';
import type { Criatura, Estado, Instancia } from './tipos';

// [5e] Petrificado: resistencia a todo el daño, también al que se pone a mano sin tipo, y una sola vez aunque haya
// otras resistencias. Vale para personajes y para las criaturas del encuentro.
const base = estadoInicial();
const golem: Criatura = { id: 'c-gol', nombre: 'Gólem', actitud: 'agresiva', ca: 15, pv: 50, inmunidades: 'veneno', habilidades: [], botin: [], creada: 1, actualizada: 1 } as unknown as Criatura;
const instancia = (condiciones: string[]): Instancia => ({ id: 'i-gol', criaturaId: 'c-gol', nombre: 'Gólem 1', pvActual: 50, pvMax: 50, condiciones } as unknown as Instancia);

function campana(petrificados: boolean): Estado {
  const cond = petrificados ? ['Petrificado'] : [];
  const [a, b, ...resto] = base.personajes;
  return {
    ...base,
    personajes: [{ ...a, condiciones: cond }, { ...b, condiciones: cond, resistencias: ['fuego'] }, ...resto],
    bestiario: [golem],
    instancias: [instancia(cond)],
  };
}
const recibe = (e: Estado, id: string, tipo?: string) => danarActor(e, id, 10, tipo ? { tipo } : {}).dano;

describe('Petrificado: resistencia a todo el daño', () => {
  const e = campana(true);
  const [aldric, nerys] = e.personajes;

  it('un personaje petrificado recibe la mitad de cualquier daño, también sin tipo (a mano)', () => {
    for (const tipo of [undefined, 'fuego', 'cortante']) expect(recibe(e, aldric.id, tipo)).toBe(5);
  });

  it('con otra resistencia al mismo tipo se aplica una sola vez', () => {
    for (const tipo of [undefined, 'fuego', 'cortante']) expect(recibe(e, nerys.id, tipo)).toBe(5);
  });

  it('una criatura petrificada también la tiene', () => {
    for (const tipo of [undefined, 'fuego', 'cortante']) expect(recibe(e, 'i-gol', tipo)).toBe(5);
  });

  it('las inmunidades siguen mandando', () => {
    expect(recibe(e, 'i-gol', 'veneno')).toBe(0);
  });

  it('sin petrificar no cambia nada', () => {
    const libre = campana(false);
    const [a, n] = libre.personajes;
    expect(recibe(libre, a.id)).toBe(10);
    expect(recibe(libre, a.id, 'cortante')).toBe(10);
    expect(recibe(libre, n.id, 'fuego')).toBe(5);
    expect(recibe(libre, 'i-gol', 'cortante')).toBe(10);
  });

  it('dice que ha resistido', () => {
    expect(danarActor(e, aldric.id, 10).defensa).toBe('resistente');
  });
});

// El tamaño de una criatura le llega a los jugadores aunque no reciban su plantilla (auditoría de combate 2026-12-31).
// Visto en la mesa: un ogro (Grande) traído del compendio salía «Criatura desconocida» y, para la jugadora, mediano: su
// estoque «llega a 5» y el ogro «está a 10 pies» estando pegada a él. El Ogre del Monster Manual: «Large giant».
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { actorDe } from './actor';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { sincronizarDefensas } from './fichaCriatura';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const ogro: Criatura = { id: 'ogro', nombre: 'Ogre', actitud: 'agresiva', tamano: 'Grande', pv: 59, ca: 11, acceso: 'ninguno', habilidades: [], botin: [], creada: 1, actualizada: 1 };
const goblin: Criatura = { id: 'gob', nombre: 'Goblin', actitud: 'agresiva', tamano: 'Pequeño', pv: 7, ca: 15, acceso: 'ninguno', habilidades: [], botin: [], creada: 1, actualizada: 1 };
const humano: Criatura = { id: 'bandido', nombre: 'Bandit', actitud: 'agresiva', tamano: 'Mediano', pv: 11, ca: 12, habilidades: [], botin: [], creada: 1, actualizada: 1 };

function mesa(): Estado {
  let e: Estado = { ...migrar(estadoInicial()), bestiario: [ogro, goblin, humano], instancias: [] };
  for (const id of ['ogro', 'gob', 'bandido']) {
    const r = prepararInstancias(e, id, 1, { idBase: id, ahora: 1, desconocida: true });
    if (!r.ok) throw new Error(r.motivo);
    e = anadirInstancias(e, r.instancias);
  }
  return sincronizarDefensas(e);
}
/** Lo que tiene el navegador de una jugadora: la criatura sin su fila del bestiario (oculta). */
const deJugadora = (e: Estado): Estado => ({ ...e, bestiario: [] });

describe('tamaño de las criaturas para los jugadores', () => {
  it('un ogro desconocido es Grande (10 pies) también sin su plantilla', () => {
    const e = mesa();
    expect(e.instancias!.find((i) => i.criaturaId === 'ogro')!.tamanoVisto).toBe('Grande');
    const a = actorDe(deJugadora(e), 'ogro:0')!;
    expect(a.tamano).toBe('grande');
    expect(a.espacio).toEqual({ ancho: 10, largo: 10 });
  });

  it('uno pequeño también; uno mediano no lleva nada de más', () => {
    const e = mesa();
    expect(actorDe(deJugadora(e), 'gob:0')!.tamano).toBe('pequeño');
    expect(e.instancias!.find((i) => i.criaturaId === 'bandido')!.tamanoVisto).toBeUndefined();
    expect(actorDe(deJugadora(e), 'bandido:0')!.espacio).toEqual({ ancho: 5, largo: 5 });
  });

  it('el Máster sigue usando su plantilla, y una instancia de antes se pone al día', () => {
    const e = mesa();
    const vieja = { ...e, instancias: e.instancias!.map(({ tamanoVisto: _t, ...i }) => i) };
    expect(actorDe(vieja, 'ogro:0')!.espacio).toEqual({ ancho: 10, largo: 10 });
    expect(sincronizarDefensas(vieja).instancias!.find((i) => i.criaturaId === 'ogro')!.tamanoVisto).toBe('Grande');
  });
});

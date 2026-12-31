// La tirada de iniciativa del grupo no dice qué es una «Criatura desconocida» (auditoría de combate 2026-12-31).
// Visto en la mesa: en el registro de las jugadoras salía «Criatura desconocida 4 · Iniciativa · Ogre (todas)».
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { prepararIniciativa } from './iniciativa';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const ogro: Criatura = { id: 'ogro', nombre: 'Ogre', actitud: 'agresiva', tamano: 'Grande', pv: 59, ca: 11, caracteristicas: { fue: 19, des: 8, con: 16, int: 5, sab: 7, car: 7 }, habilidades: [], botin: [], creada: 1, actualizada: 1 } as Criatura;

function mesa(desconocida: boolean): Estado {
  const e: Estado = { ...migrar(estadoInicial()), bestiario: [ogro], instancias: [] };
  const r = prepararInstancias(e, 'ogro', 2, { idBase: 'o', ahora: 1, desconocida });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}

describe('iniciativa del grupo de criaturas', () => {
  it('con el nombre escondido, la tirada no nombra la plantilla', () => {
    const e = mesa(true);
    const { tiradas } = prepararIniciativa(e, e.instancias!.map((i) => i.id), { agrupar: true, generar: () => 10 });
    expect(tiradas).toHaveLength(1);
    expect(tiradas[0].motivo).not.toMatch(/Ogre/);
    expect(tiradas[0].nombre).toMatch(/^Criatura desconocida/);
  });
  it('con el nombre a la vista, sigue diciendo de qué grupo es', () => {
    const e = mesa(false);
    const { tiradas } = prepararIniciativa(e, e.instancias!.map((i) => i.id), { agrupar: true, generar: () => 10 });
    expect(tiradas[0].motivo).toMatch(/Ogre \(todas\)/);
  });
});

// Personajes de prueba con los rasgos reales del compendio. Solo lo usan las pruebas (*.test.ts).

import clasesJson from '../data/compendio/clases.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase } from './compendio';
import { migrar } from './objetos';
import { idRasgoClase } from './progresion';
import { conSubclase } from './subclases';
import type { Estado, Personaje } from './tipos';

export const clases = clasesJson as unknown as EntradaClase[];

/** Un personaje de esa clase y subclase con todos sus rasgos, como los deja el creador (sin usos, sin coste). */
export function heroe(claseId: string, nivel: number, subId?: string, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.id === claseId)!;
  const e = migrar(estadoInicial());
  let i = 0;
  const ids = () => `t${i++}`;
  const p0: Personaje = {
    ...e.personajes[0], edicion: c.version, clases: [{ clase: c.nombre, nivel }], fue: 16, des: 14, con: 14, int: 16, sab: 16, car: 16, pvMax: 100, pvActual: 50, pvTemporales: 0,
    efectos: [], condiciones: [], espaciosUsados: undefined,
    habilidades: c.rasgos!.filter((r) => r.nivel <= nivel && !r.deSubclase).map((r) => ({ id: ids(), nombre: r.nombre, tipo: 'clase', compendioId: idRasgoClase(c, r.nombre), mecanica: 'texto', descripcion: r.descripcion })),
    ...cambios,
  };
  const s = subId && c.subclases!.find((x) => x.id === subId)!;
  return { ...e, personajes: [s ? conSubclase(p0, 0, s, ids) : p0, ...e.personajes.slice(1)] };
}

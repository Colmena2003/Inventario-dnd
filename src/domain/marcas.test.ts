import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion } from './ediciones';
import { danoDeMarcas } from './marcas';
import type { EfectoTemporal, Estado } from './tipos';

const base = estadoInicial();
const [a, b, c] = base.personajes;
const marca = (nombre: string, lanzadorId: string): EfectoTemporal => ({ id: `ef-${nombre}`, nombre, modificadores: [{ objetivo: 'nota', texto: 'x' }], duracion: { tipo: 'tiempo', segundos: 3600 }, lanzadorId });
/** `b` lleva las marcas dadas. */
const con = (efectos: EfectoTemporal[], e: Estado = base): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === b.id ? { ...p, efectos } : { ...p, efectos: [] })) });

describe('Marcas que suman daño (Marca del cazador, Maleficio)', () => {
  it('Marca del cazador: +1d6 con armas a quien la puso (2014 sin tipo: el del arma)', () => {
    const e = con([marca("Hunter's Mark", a.id)]);
    expect(danoDeMarcas(e, a.id, b.id, true)).toEqual([{ dado: '1d6', origen: "Hunter's Mark" }]);
    expect(danoDeMarcas(e, a.id, b.id, false)).toEqual([]);
    expect(danoDeMarcas(e, c.id, b.id, true)).toEqual([]);
  });

  it('Marca del cazador de 2024 es de fuerza', () => {
    const e = con([marca("Hunter's Mark", a.id)], cambiarEdicion({ ...base, personajes: base.personajes.map((p) => ({ ...p, edicion: undefined })) }, '2024'));
    expect(danoDeMarcas(e, a.id, b.id, true)).toEqual([{ dado: '1d6', tipo: 'fuerza', origen: "Hunter's Mark" }]);
    // [2024] «whenever you hit it with an attack roll»: también con un ataque de conjuro (2014: «weapon attack»)
    expect(danoDeMarcas(e, a.id, b.id, false)).toEqual([{ dado: '1d6', tipo: 'fuerza', origen: "Hunter's Mark" }]);
  });

  it('Maleficio: +1d6 necrótico con cualquier ataque, también en castellano', () => {
    expect(danoDeMarcas(con([marca('Hex', a.id)]), a.id, b.id, false)).toEqual([{ dado: '1d6', tipo: 'necrótico', origen: 'Hex' }]);
    expect(danoDeMarcas(con([marca('Maleficio', a.id)]), a.id, b.id, true)).toEqual([{ dado: '1d6', tipo: 'necrótico', origen: 'Maleficio' }]);
  });

  it('sin objetivo, o con otro efecto cualquiera, nada', () => {
    expect(danoDeMarcas(con([marca('Bless', a.id)]), a.id, b.id, true)).toEqual([]);
    expect(danoDeMarcas(con([marca('Hex', a.id)]), a.id, undefined, true)).toEqual([]);
  });
});

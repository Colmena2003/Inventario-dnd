// Split del Ochre Jelly y del Black Pudding, con sus fichas de los dos manuales.
import { describe, expect, it } from 'vitest';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion, type Accion } from './acciones';
import { actorDe } from './actor';
import { divisionDe, divisionesPendientes, seParte } from './divide';
import { heroe } from './heroePrueba';
import type { Criatura, Estado, Instancia } from './tipos';

const todas = manual as unknown as { edicion: string; ficha: Criatura }[];
const CASOS = [['Ochre Jelly', '2014'], ['Ochre Jelly', '2024'], ['Black Pudding', '2014'], ['Black Pudding', '2024']] as const;
const mesa = (n: string, ed: string, i: Partial<Instancia> = {}): Estado => {
  const e = heroe('clase:fighter', 5), yo = e.personajes[0].id;
  return {
    ...e, registro: [], bestiario: [{ ...todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha, id: 'c' }],
    instancias: [{ id: 'a', criaturaId: 'c', nombre: `${n} 1`, numero: 1, pvActual: 45, pvMax: 52, condiciones: [], creada: 1, ...i }],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20, creada: 1, actualizada: 1 }], fichas: [{ id: 'f', escenaId: 's', actorId: 'a', x: 4, y: 4, creada: 1, actualizada: 1 }],
    encuentro: { activo: true, ronda: 1, turno: yo, turnoDesde: 1, orden: [{ id: yo, tipo: 'personaje', iniciativa: 20, desempate: 2 }, { id: 'a', tipo: 'criatura', iniciativa: 7, desempate: -2 }] },
  } as unknown as Estado;
};
let n = 0;
const parte = (e: Estado, id = 'a', fecha = 100) => aplicarAccion(e, { id: `p${++n}`, fecha, quien: { rol: { tipo: 'dm' }, actor: 'x' }, tipo: 'reaccion-criatura', instanciaId: id, habilidadId: e.bestiario![0].habilidades.find(seParte)!.id } as Accion);
const dano = (tipoDano: string, pv: [number, number], fecha = 50) => ({ id: `d${++n}`, fecha, autor: 'P', tipo: 'aplicacion', estado: 'hecha', tipoDano, objetivos: [{ id: 'a', nombre: 'x', cantidad: 9, hecho: pv[0] - pv[1], pv }] }) as never;
const pendientes = (e: Estado, ...registro: never[]) => divisionesPendientes({ ...e, registro }, 60, 1000).length;

it('solo ellos dos, en las dos ediciones', () => {
  expect(todas.filter((x) => x.ficha.habilidades.some(seParte)).map((x) => `${x.ficha.nombre} ${x.edicion}`).sort()).toEqual(CASOS.map((x) => x.join(' ')).sort());
});

describe.each(CASOS)('%s (%s)', (nombre, ed) => {
  it('quedan dos con la mitad hacia abajo, medianas, a su lado, en su iniciativa y sin su reacción', () => {
    const e = parte(mesa(nombre, ed)), [a, b] = e.instancias!;
    expect([a, b].map((x) => [x.pvActual, x.pvMax])).toEqual([[22, 22], [22, 22]]);
    expect([a, b].map((x) => actorDe(e, x.id)!.tamano)).toEqual(['mediano', 'mediano']);
    expect(b.nombre).toBe(`${nombre} 2`);
    const f = e.fichas!.find((x) => x.actorId === b.id)!;
    expect(f.escenaId).toBe('s');
    expect([f.x, f.y]).not.toEqual([4, 4]);
    expect(e.encuentro!.orden.map((x) => [x.id, x.iniciativa])).toEqual([[e.personajes[0].id, 20], ['a', 7], [b.id, 7]]);
    expect([divisionDe(e, 'a'), divisionDe(e, b.id)?.nombre]).toEqual([null, 'Split']);
  });
  it('la nueva se parte otra vez, y pequeña ya no', () => {
    const e1 = parte(mesa(nombre, ed)), b = e1.instancias![1].id, e2 = parte(e1, b, 200);
    expect(e2.instancias!.map((x) => x.pvActual)).toEqual([22, 11, 11]);
    expect(actorDe(e2, e2.instancias![2].id)!.tamano).toBe('pequeño');
    expect(divisionDe(e2, e2.instancias![2].id)).toBeNull();
    expect(() => parte(e2, e2.instancias![2].id)).toThrow(/no se puede partir/);
  });
  it('con menos de 10 PV no se parte', () => {
    expect(divisionDe(mesa(nombre, ed, { pvActual: 9 }), 'a')).toBeNull();
    expect(divisionDe(mesa(nombre, ed, { pvActual: 10 }), 'a')).not.toBeNull();
  });
  it('se ofrece con cortante o relámpago, aunque no le haga nada, y no con fuego', () => {
    const e = mesa(nombre, ed);
    expect(pendientes(e, dano('cortante', [45, 45]))).toBe(1);
    expect(pendientes(e, dano('relámpago', [45, 45]))).toBe(1);
    expect(pendientes(e, dano('fuego', [50, 45]))).toBe(0);
    expect(pendientes(e, { id: 'z', fecha: 50, autor: 'P', tipo: 'tirada', tirada: { dados: [], modificador: 0, motivo: 'Lightning Bolt · daño relámpago' }, golpes: [{ personajeId: 'a', nombre: 'x', n: 0 }] } as never)).toBe(1);
    // Solo en 2024 también al quedar a la mitad
    expect(pendientes({ ...e, instancias: [{ ...e.instancias![0], pvActual: 20 }] }, dano('fuego', [45, 20]))).toBe(ed === '2024' ? 1 : 0);
    // El mismo golpe no la parte dos veces
    const d = dano('cortante', [45, 45]), ya = parte({ ...e, encuentro: null as never });
    expect(divisionesPendientes({ ...ya, registro: [d] }, 60, 1000)).toEqual([]);
  });
});

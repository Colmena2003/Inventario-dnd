// Dar objetos a otro personaje (auditoría jugable 2026-12-26): un jugador no puede cambiar las filas de otro personaje
// (el servidor lo rechaza con «pídeselo»), así que lo que da no se junta con sus pilas ni le recoloca la rejilla.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { igualDatos } from './igual';
import { migrar } from './objetos';
import type { Estado, Objeto } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador1: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));

/** Diez flechas iguales para cada uno (sin posición en la rejilla, como las que salen del creador). */
const flechas = (id: string, dueno: string): Objeto => ({
  id, nombre: 'Arrows', tipo: 'municion', categoria: 'Munición', rareza: 'común', icono: 'arrow', pesoKg: 0.025, valorPo: 0.05,
  cantidad: 10, propietario: { tipo: 'personaje', id: dueno }, equipadoEn: null,
} as Objeto);
// Pasado ya una vez por el reductor (que pone al día la biblioteca de los objetos de la semilla)
const conFlechas: Estado = hacer({ ...e0, objetos: [...e0.objetos, { ...flechas('f1', pj1.id), cantidad: 9 }, flechas('f2', pj2.id)] }, { tipo: 'cantidad', objetoId: 'f1', cantidad: 10 });
/** Las filas de otro personaje que cambian (las que el servidor no deja tocar a un jugador). */
const ajenasCambiadas = (antes: Estado, despues: Estado, dueno: string) =>
  antes.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === dueno)
    .filter((o) => !igualDatos(despues.objetos.find((x) => x.id === o.id), o)).map((o) => o.nombre);

describe('dar objetos a otro personaje', () => {
  it('un jugador que da flechas a quien ya tiene no toca la pila del otro: llegan aparte', () => {
    const r = hacer(conFlechas, { tipo: 'mover-objeto', objetoId: 'f1', destino: { propietario: { tipo: 'personaje', id: pj2.id } }, cantidad: 4 }, jugador1);
    expect(ajenasCambiadas(conFlechas, r, pj2.id)).toEqual([]);
    const suyas = r.objetos.filter((o) => o.nombre === 'Arrows' && o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id);
    expect(suyas.map((o) => o.cantidad).sort()).toEqual([10, 4].sort());
    expect(r.objetos.find((o) => o.id === 'f1')?.cantidad).toBe(6);
  });

  it('soltarlo en una casilla de la rejilla de otro tampoco le recoloca sus cosas', () => {
    const r = hacer(conFlechas, { tipo: 'mover-objeto', objetoId: 'f1', destino: { propietario: { tipo: 'personaje', id: pj2.id }, posicion: 7 } }, jugador1);
    expect(ajenasCambiadas(conFlechas, r, pj2.id)).toEqual([]);
    expect(r.objetos.find((o) => o.id === 'f1')?.propietario).toEqual({ tipo: 'personaje', id: pj2.id });
  });

  it('el Máster sí las junta (puede cambiarlo todo), y entre las cosas propias se juntan como siempre', () => {
    const r = hacer(conFlechas, { tipo: 'mover-objeto', objetoId: 'f1', destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    expect(r.objetos.find((o) => o.id === 'f2')?.cantidad).toBe(20);
    const alijo = hacer(conFlechas, { tipo: 'mover-objeto', objetoId: 'f2', destino: { propietario: { tipo: 'alijo' } } });
    const vuelta = hacer(alijo, { tipo: 'mover-objeto', objetoId: 'f1', destino: { propietario: { tipo: 'alijo' } } }, jugador1);
    expect(vuelta.objetos.find((o) => o.id === 'f2')?.cantidad).toBe(20);
  });
});

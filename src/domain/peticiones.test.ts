// Peticiones de objetos entre jugadores (auditoría jugable 2026-12-26).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2, pj3] = e0.personajes;
const jugador = (id: string, nombre: string): Quien => ({ rol: { tipo: 'jugador', personajeId: id }, actor: nombre });
const j1 = jugador(pj1.id, pj1.nombre), j2 = jugador(pj2.id, pj2.nombre);
const hacer = (e: Estado, c: CuerpoAccion, q: Quien) => aplicarAccion(e, accion(c, q));
const deDos = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id && !o.contenedor && !o.dentroDe && !o.equipadoEn)!;
const pedido = hacer(e0, { tipo: 'pedir-objeto', peticion: { id: 'pet1', objetoId: deDos.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } }, cantidad: 1, solicitante: pj1.id, autor: pj1.nombre } }, j1);

describe('peticiones de objetos', () => {
  it('aceptarla le pasa el objeto a quien lo pidió', () => {
    const r = hacer(pedido, { tipo: 'resolver-peticion', peticionId: 'pet1', aceptar: true }, j2);
    expect(r.peticiones?.[0].estado).toBe('aceptada');
    expect(r.objetos.find((o) => o.id === deDos.id)?.propietario).toEqual({ tipo: 'personaje', id: pj1.id });
  });

  it('si mientras tanto el dueño lo dio a otro, aceptarla la cierra con el motivo en vez de dejarla colgada', () => {
    const dado = hacer(pedido, { tipo: 'mover-objeto', objetoId: deDos.id, destino: { propietario: { tipo: 'personaje', id: pj3.id } } }, j2);
    const r = hacer(dado, { tipo: 'resolver-peticion', peticionId: 'pet1', aceptar: true }, j2);
    const p = r.peticiones?.find((x) => x.id === 'pet1');
    expect(p?.estado).toBe('rechazada');
    expect(p?.motivo).toMatch(/ya no está en el inventario/);
    // El objeto sigue donde lo dejó su dueño
    expect(r.objetos.find((o) => o.id === deDos.id)?.propietario).toEqual({ tipo: 'personaje', id: pj3.id });
  });

  it('rechazarla no mueve nada', () => {
    const r = hacer(pedido, { tipo: 'resolver-peticion', peticionId: 'pet1', aceptar: false }, j2);
    expect(r.peticiones?.[0].estado).toBe('rechazada');
    expect(r.peticiones?.[0].motivo).toBeUndefined();
    expect(r.objetos.find((o) => o.id === deDos.id)?.propietario).toEqual(deDos.propietario);
  });
});

describe('peticiones que se quedan sin objeto', () => {
  it('pedir otra vez el mismo objeto a su nuevo dueño cierra la vieja en vez de decir «ya lo has pedido»', () => {
    const dado = hacer(pedido, { tipo: 'mover-objeto', objetoId: deDos.id, destino: { propietario: { tipo: 'personaje', id: pj3.id } } }, j2);
    const r = hacer(dado, { tipo: 'pedir-objeto', peticion: { id: 'pet2', objetoId: deDos.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } }, cantidad: 1, solicitante: pj1.id, autor: pj1.nombre } }, j1);
    expect(r.peticiones?.find((x) => x.id === 'pet1')?.estado).toBe('cancelada');
    expect(r.peticiones?.find((x) => x.id === 'pet2')).toMatchObject({ estado: 'pendiente', dueno: pj3.id });
  });

  it('pedir dos veces lo mismo, mientras su dueño lo tiene, sigue sin dejar', () => {
    expect(() => hacer(pedido, { tipo: 'pedir-objeto', peticion: { id: 'pet3', objetoId: deDos.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } }, cantidad: 1, solicitante: pj1.id, autor: pj1.nombre } }, j1)).toThrow(/Ya has pedido/);
  });
});

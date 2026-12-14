import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES_TIENDAS, esAccionTiendas } from './accionesTiendas';
import { registrarEnBiblioteca } from './biblioteca';
import { DESHACIBLES } from './deshacer';
import { valorPc } from './monedas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import { deltaPago, precioVentaPc, textoPc } from './tiendas';
import type { Estado } from './tipos';

let reloj = 1000;
const e0: Estado = (() => { const e = migrar(estadoInicial()); return registrarEnBiblioteca(e, 's2', 0); })();
const ficha = e0.biblioteca![0];
const [aldric, nerys] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const ner: Quien = { rol: { tipo: 'jugador', personajeId: nerys.id }, actor: 'Nerys' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const tiendaBase = (abierta = true) => hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: ' La Jarra Mellada ', vendedorId: 'v1', abierta, articulos: [{ id: 'a1', datos: ficha, precioPo: 2.5, quedan: 3 }] } });

describe('Tiendas y trueque (C-7)', () => {
  it('pagar con cambio: de la moneda más baja y la vuelta en oro, plata y cobre', () => {
    expect(deltaPago({ ppt: 0, po: 10, pe: 0, pp: 0, pc: 0 }, 250)).toEqual({ ppt: 0, po: -3, pe: 0, pp: 5, pc: 0 });
    expect(deltaPago({ ppt: 0, po: 0, pe: 0, pp: 0, pc: 5 }, 250)).toBeNull();
    expect(deltaPago({ ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 }, -1234)).toEqual({ ppt: 0, po: 12, pe: 0, pp: 3, pc: 4 });
    const bolsa = { ppt: 2, po: 2, pe: 1, pp: 3, pc: 7 };
    const d = deltaPago(bolsa, 1999)!;
    expect(valorPc(bolsa) + valorPc(d)).toBe(valorPc(bolsa) - 1999);
    expect(textoPc(1255)).toBe('12 po 5 pp 5 pc');
    expect(precioVentaPc({}, { valorPo: 3 })).toBe(150);
  });

  it('la vuelta y lo que paga la tienda llegan solo en las monedas que usa la campaña', () => {
    const soloOro = ['po'] as const;
    // 10 po, compra de 2,5 po: paga 3 po y la tienda se queda los 5 pp que no puede devolver en oro
    expect(deltaPago({ ppt: 0, po: 10, pe: 0, pp: 0, pc: 0 }, 250, [...soloOro])).toEqual({ ppt: 0, po: -3, pe: 0, pp: 0, pc: 0 });
    // Vender por 12,34 po: llegan 12 po
    expect(deltaPago({ ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 }, -1234, [...soloOro])).toEqual({ ppt: 0, po: 12, pe: 0, pp: 0, pc: 0 });
    // Con oro y plata, la vuelta en plata y sin cobre
    expect(deltaPago({ ppt: 0, po: 10, pe: 0, pp: 0, pc: 0 }, 255, ['po', 'pp'])).toEqual({ ppt: 0, po: -3, pe: 0, pp: 4, pc: 0 });
    // Las de siempre si la campaña usa todas (sin platino ni electro en la vuelta)
    expect(deltaPago({ ppt: 0, po: 20, pe: 0, pp: 0, pc: 0 }, 50)).toEqual({ ppt: 0, po: -1, pe: 0, pp: 5, pc: 0 });
  });

  it('solo el Máster monta tiendas; cerrada, la party no la ve ni trata en ella', () => {
    expect(motivoAccion(e0, accion({ tipo: 'guardar-tienda', tiendaId: 't', datos: { nombre: 'x', articulos: [] } }, ald, 1))).toMatch(/Máster/);
    const cerrada = tiendaBase(false);
    expect(cerrada.tiendas![0].nombre).toBe('La Jarra Mellada');
    expect(motivoAccion(cerrada, accion({ tipo: 'proponer-trato', tratoId: 'x', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 250 }, ald, 1))).toMatch(/cerrada/);
    expect(juntar(filasPara(repartir(cerrada), { esDm: false, personajes: [aldric.id] })).tiendas).toBeUndefined();
    expect(juntar(filasPara(repartir(tiendaBase()), { esDm: false, personajes: [aldric.id] })).tiendas?.[0].id).toBe('t1');
  });

  it('proponer, contraofertar y aceptar: monedas, objetos y existencias a la vez', () => {
    let e = tiendaBase();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }], vende: [{ objetoId: 's4', cantidad: 1 }], ofertaPc: 200 }, ald);
    const tr = e.tratos![0];
    // 2 × 2,5 po − la mitad de 5 po = 2,5 po
    expect(tr.justoPc).toBe(250);
    expect(tr.estado).toBe('propuesto');
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'tr1', respuesta: 'aceptar' }, ald, 1))).toMatch(/Máster/);
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'tr1', respuesta: 'aceptar' }, ner, 1))).toMatch(/otro personaje/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr1', respuesta: 'contraofertar', precioPc: 230 });
    expect(e.tratos![0].estado).toBe('contraoferta');
    const antes = valorPc(e.personajes.find((p) => p.id === aldric.id)!.monedas);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr1', respuesta: 'aceptar' }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'cerrado', precioPc: 230 });
    expect(valorPc(e.personajes.find((p) => p.id === aldric.id)!.monedas)).toBe(antes - 230);
    expect(e.objetos.some((o) => o.id === 's4')).toBe(false);
    expect(e.objetos.find((o) => o.id === 'tr1-o0')).toMatchObject({ nombre: ficha.nombre, cantidad: 2, propietario: { tipo: 'personaje', id: aldric.id } });
    expect(e.tiendas![0].articulos[0].quedan).toBe(1);
    expect(e.registro?.[0]).toMatchObject({ emote: true });
    // Un trato no se deshace
    expect(DESHACIBLES.has('responder-trato')).toBe(false);
    expect(DESHACIBLES_TIENDAS).toEqual(['guardar-tienda', 'borrar-tienda', 'reputacion-tiendas']);
    expect(esAccionTiendas({ tipo: 'proponer-trato' })).toBe(true);
  });

  it('con el tesoro común, y si no llega el dinero o no quedan existencias, no se cierra nada', () => {
    let e = tiendaBase();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 250 }, ald);
    const tesoro = valorPc(e.party.tesoro);
    const cerrado = hacer(e, { tipo: 'responder-trato', tratoId: 'tr2', respuesta: 'aceptar' });
    expect(valorPc(cerrado.party.tesoro)).toBe(tesoro - 250);
    const caro = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 10_000_000 }, ald);
    expect(() => hacer(caro, { tipo: 'responder-trato', tratoId: 'tr2', respuesta: 'aceptar' })).toThrow(/dinero/);
    const muchos = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 9 }], vende: [], ofertaPc: 1 }, ald);
    expect(() => hacer(muchos, { tipo: 'responder-trato', tratoId: 'tr2', respuesta: 'aceptar' })).toThrow(/No quedan/);
  });

  it('el trato solo lo ven el Máster y quien trata; cancelar y quitar', () => {
    let e = tiendaBase();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr3', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 250 }, ald);
    expect(juntar(filasPara(repartir(e), { esDm: false, personajes: [nerys.id] })).tratos).toBeUndefined();
    expect(juntar(filasPara(repartir(e), { esDm: false, personajes: [aldric.id] })).tratos?.length).toBe(1);
    expect(motivoAccion(e, accion({ tipo: 'borrar-trato', tratoId: 'tr3' }, ald, 1))).toMatch(/Cancélalo/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr3', respuesta: 'cancelar' }, ald);
    expect(e.tratos![0].estado).toBe('cancelado');
    expect(hacer(e, { tipo: 'borrar-trato', tratoId: 'tr3' }, ald).tratos).toBeUndefined();
  });

  it('vender sin precio: el Máster dice cuánto da y el jugador está de acuerdo', () => {
    let e = tiendaBase();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr4', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [], vende: [{ objetoId: 's4', cantidad: 1 }], ofertaPc: -250, sinPrecio: true }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'propuesto', sinPrecio: true });
    // El Máster no puede «aceptar» un precio que nadie ha dicho: lo pone él
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'tr4', respuesta: 'aceptar' }, dm, 1))).toMatch(/precio/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr4', respuesta: 'contraofertar', precioPc: -300 });
    const antes = valorPc(e.personajes.find((p) => p.id === aldric.id)!.monedas);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr4', respuesta: 'aceptar' }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'cerrado', precioPc: -300, vendido: [e0.objetos.find((o) => o.id === 's4')!.nombre] });
    expect(valorPc(e.personajes.find((p) => p.id === aldric.id)!.monedas)).toBe(antes + 300);
    expect(e.objetos.some((o) => o.id === 's4')).toBe(false);
  });

  it('toda tienda tiene su vendedor', () => {
    expect(() => hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't9', datos: { nombre: 'Sin nadie', articulos: [] } })).toThrow(/quién atiende/);
    expect(tiendaBase().tiendas![0].vendedorId).toBe('v1');
  });
});

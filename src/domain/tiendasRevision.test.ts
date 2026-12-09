import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { registrarEnBiblioteca } from './biblioteca';
import { repartir, valorPc, CERO } from './monedas';
import { migrar } from './objetos';
import { validarMovimiento } from './reglas';
import type { Estado } from './tipos';

let reloj = 1000;
const e0: Estado = (() => { const e = migrar(estadoInicial()); return registrarEnBiblioteca(e, 's2', 0); })();
const ficha = e0.biblioteca![0];
const [aldric] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));

// Fallos encontrados en la revisión del 2026-12-05
describe('repartos y tratos sin perder ni crear nada', () => {
  it('repartir convirtiendo no pierde lo que no llega a la moneda más pequeña', () => {
    const botin = { ...CERO, po: 1 };
    const n = 3;
    const { cada, resto } = repartir(botin, n, true, ['po', 'pp']);
    const repartido = valorPc(cada) * n + valorPc(resto);
    expect(repartido).toBe(valorPc(botin));
    expect(resto).toMatchObject({ pp: 1 });
  });

  it('no se vende un objeto maldito que se lleva puesto', () => {
    const o = e0.objetos.find((x) => x.propietario.tipo === 'personaje' && x.propietario.id === aldric.id && x.ranuraEquipo)!;
    let e: Estado = { ...e0, objetos: e0.objetos.map((x) => (x.id === o.id ? { ...x, maldito: true, equipadoEn: { ranura: x.ranuraEquipo!, indice: 0 } } : x)) };
    // mover/dar está prohibido
    expect(validarMovimiento(e, o.id, { propietario: { tipo: 'alijo' } }).ok).toBe(false);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Tienda', vendedorId: 'v1', abierta: true, articulos: [{ id: 'a1', datos: ficha, precioPo: 1 }] } });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [], vende: [{ objetoId: o.id, cantidad: 1 }], ofertaPc: -1 }, ald);
    expect(() => hacer(e, { tipo: 'responder-trato', tratoId: 'tr', respuesta: 'aceptar' })).toThrow(/maldito/);
  });

  it('las líneas repetidas de una cesta se suman: no se vende ni se compra más de lo que hay', () => {
    const o = e0.objetos.find((x) => x.propietario.tipo === 'personaje' && x.propietario.id === aldric.id && !x.contenedor && !x.equipadoEn)!;
    let e: Estado = { ...e0, objetos: e0.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: 4, valorPo: 10 } : x)) };
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Tienda', vendedorId: 'v1', abierta: true, articulos: [{ id: 'a1', datos: ficha, precioPo: 0, quedan: 1 }] } });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }, { articuloId: 'a1', cantidad: 1 }], vende: [{ objetoId: o.id, cantidad: 3 }, { objetoId: o.id, cantidad: 3 }], ofertaPc: -2000 }, ald);
    expect(() => hacer(e, { tipo: 'responder-trato', tratoId: 'tr', respuesta: 'aceptar' })).toThrow(/No quedan tantos|Ya no tienes tantos/);
  });

  it('en una campaña solo con oro, comprar algo de 2,5 po deja oro y nada de plata invisible', () => {
    let e: Estado = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, monedas: ['po'] } }, personajes: e0.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ...CERO, po: 10 } } : p)) };
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Tienda', vendedorId: 'v1', abierta: true, articulos: [{ id: 'a1', datos: ficha, precioPo: 2.5 }] } });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'tr', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 250 }, ald);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'tr', respuesta: 'aceptar' });
    expect(e.personajes.find((p) => p.id === aldric.id)!.monedas).toEqual({ ...CERO, po: 7 });
  });
});

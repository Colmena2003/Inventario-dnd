// La tienda completa (C-7, tercera vuelta): comprar y vender en el acto, negociar a dos lados, servicios, pedidos,
// fichas maestras creadas desde la tienda, reposición, rebajas y quién ve qué.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { registrarEnBiblioteca } from './biblioteca';
import { valorPc } from './monedas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import { comparar, mediaDados, precioArticulo, precioVentaPc, tiendaPara, type Articulo } from './tiendas';
import type { Estado } from './tipos';

let reloj = 1000;
const e0: Estado = (() => { const e = migrar(estadoInicial()); return registrarEnBiblioteca(e, 's2', 0); })();
const ficha = e0.biblioteca![0];
const [aldric, nerys] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const ner: Quien = { rol: { tipo: 'jugador', personajeId: nerys.id }, actor: 'Nerys' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const dinero = (e: Estado, id = aldric.id) => valorPc(e.personajes.find((p) => p.id === id)!.monedas);
const art = (c: Partial<Articulo> = {}): Articulo => ({ id: 'a1', datos: ficha, fichaId: ficha.id, precioPo: 2.5, quedan: 3, ...c });
const montar = (c: Record<string, unknown> = {}) => hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'La Forja', vendedorId: 'v1', abierta: true, articulos: [art()], ...c } as never });
const s4 = e0.objetos.find((o) => o.id === 's4')!;

describe('Comprar al precio de la tienda', () => {
  it('descuenta el dinero, crea los objetos con su ficha maestra, baja las existencias y apunta la compra', () => {
    let e = montar();
    const antes = dinero(e);
    e = hacer(e, { tipo: 'comprar-tienda', tratoId: 'c1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ articuloId: 'a1', cantidad: 2 }], totalPc: 500 }, ald);
    expect(dinero(e)).toBe(antes - 500);
    expect(e.objetos.find((o) => o.id === 'c1-o0')).toMatchObject({ cantidad: 2, fichaId: ficha.id, propietario: { tipo: 'personaje', id: aldric.id } });
    // La segunda compra del mismo objeto se apila con la primera
    const otra = hacer(e, { tipo: 'comprar-tienda', tratoId: 'c1b', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald);
    expect(otra.objetos.find((o) => o.id === 'c1-o0')?.cantidad).toBe(3);
    expect(otra.objetos.some((o) => o.id === 'c1b-o0')).toBe(false);
    // Si el que tiene está equipado o es distinto (otras cargas), no se apila
    const equipado = { ...e, objetos: e.objetos.map((o) => (o.id === 'c1-o0' ? { ...o, cargas: 1 } : o)) };
    const aparte = hacer(equipado, { tipo: 'comprar-tienda', tratoId: 'c1c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald);
    expect(aparte.objetos.find((o) => o.id === 'c1c-o0')?.cantidad).toBe(1);
    expect(e.tiendas![0].articulos[0].quedan).toBe(1);
    expect(e.tratos![0]).toMatchObject({ tipo: 'compra', estado: 'cerrado', precioPc: 500, comprado: [`2 × ${ficha.nombre}`] });
  });

  it('sin dinero, sin existencias, con otro precio o repetida: no se hace nada', () => {
    const e = montar();
    const pobre = { ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 1, pe: 0, pp: 0, pc: 0 } } : p)) };
    expect(() => hacer(pobre, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald)).toThrow(/no tiene tanto dinero/);
    expect(() => hacer(e, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ articuloId: 'a1', cantidad: 4 }], totalPc: 1000 }, ald)).toThrow(/Solo quedan 3/);
    expect(() => hacer(e, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 100 }, ald)).toThrow(/precios han cambiado/);
    const una = hacer(e, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald);
    expect(valorPc(una.party.tesoro)).toBe(valorPc(e.party.tesoro) - 250);
    // El doble clic: la misma operación otra vez no compra dos veces
    expect(() => hacer(una, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald)).toThrow(/ya está hecha/);
    const agotado = hacer(e, { tipo: 'comprar-tienda', tratoId: 'c2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 3 }], totalPc: 750 }, ald);
    expect(() => hacer(agotado, { tipo: 'comprar-tienda', tratoId: 'c3', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald)).toThrow(/Agotado/);
  });

  it('rebajas generales, por personaje y del artículo, y recargo por categoría', () => {
    const t = { descuentoPct: 10, descuentosPj: { [aldric.id]: 50 }, modCategoria: { Varios: 20 } };
    expect(precioArticulo(t, art({ precioPo: 10 }), nerys.id)).toEqual({ basePc: 1200, finalPc: 1080 });
    expect(precioArticulo(t, art({ precioPo: 10, descuentoPct: 50 }), aldric.id).finalPc).toBe(270);
    const e = montar({ descuentoPct: 20 });
    expect(() => hacer(e, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 200 }, ald)).not.toThrow();
  });

  it('artículo en pausa, tienda que no vende o cerrada para ese personaje', () => {
    const pausa = montar({ articulos: [art({ pausado: true })] });
    expect(() => hacer(pausa, { tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [{ articuloId: 'a1', cantidad: 1 }], totalPc: 250 }, ald)).toThrow(/no está a la venta/);
    const sinCompras = montar({ sinCompras: true });
    expect(motivoAccion(sinCompras, accion({ tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [], totalPc: 0 }, ald, 1))).toMatch(/no vende/);
    const soloNerys = montar({ abiertaPara: [nerys.id] });
    expect(motivoAccion(soloNerys, accion({ tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'tesoro', lineas: [], totalPc: 0 }, ald, 1))).toMatch(/cerrada/);
    expect(motivoAccion(soloNerys, accion({ tipo: 'comprar-tienda', tratoId: 'c', tiendaId: 't1', personajeId: nerys.id, pagaCon: 'tesoro', lineas: [], totalPc: 0 }, ner, 1))).toBeNull();
  });
});

describe('Vender', () => {
  it('a precio establecido: recompra del artículo o % general; el objeto pasa al catálogo y los fondos bajan', () => {
    let e = montar({ fondosPc: 1000, ventaPct: 40 });
    expect(precioVentaPc(e.tiendas![0], s4)).toBe(Math.floor((s4.valorPo * 100 * 40) / 100));
    const antes = dinero(e);
    const p = precioVentaPc(e.tiendas![0], s4);
    e = hacer(e, { tipo: 'vender-tienda', tratoId: 'v1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ objetoId: 's4', cantidad: 1 }], totalPc: -p }, ald);
    expect(dinero(e)).toBe(antes + p);
    expect(e.objetos.some((o) => o.id === 's4')).toBe(false);
    expect(e.tiendas![0].fondosPc).toBe(1000 - p);
    expect(e.tiendas![0].articulos.some((a) => a.datos.nombre === s4.nombre && a.quedan === 1)).toBe(true);
    expect(e.tratos![0]).toMatchObject({ tipo: 'venta', estado: 'cerrado', vendido: [s4.nombre] });
  });

  it('la recompra propia de un artículo manda; y si el comerciante no tiene dinero, no compra', () => {
    const e = montar({ fondosPc: 10, articulos: [art(), art({ id: 'a2', datos: { ...s4 }, fichaId: s4.fichaId, recompraPo: 3 })] });
    expect(precioVentaPc(e.tiendas![0], s4)).toBe(300);
    expect(() => hacer(e, { tipo: 'vender-tienda', tratoId: 'v', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ objetoId: 's4', cantidad: 1 }], totalPc: -300 }, ald)).toThrow(/comerciante no tiene tanto/);
  });

  it('lo que no es suyo no lo vende nadie', () => {
    const e = montar();
    expect(motivoAccion(e, accion({ tipo: 'vender-tienda', tratoId: 'v', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', lineas: [{ objetoId: 's4', cantidad: 1 }], totalPc: 0 }, ner, 1))).toMatch(/tu personaje/);
  });
});

describe('Negociar a dos lados', () => {
  it('el Máster contraoferta cambiando lo que da y lo que pide (con mercancía secreta) y el jugador acepta', () => {
    let e = montar({ ocultos: [art({ id: 'sec', precioPo: 50, quedan: 1, datos: { ...ficha, nombre: 'Daga de sombras' }, fichaId: undefined })] });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'n1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [{ objetoId: 's4', cantidad: 1 }], ofertaPc: 0, mensaje: 'Te cambio esto' }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'propuesto', mensaje: 'Te cambio esto' });
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'n1', respuesta: 'contraofertar', precioPc: 1000, compra: [{ articuloId: 'a1', cantidad: 2 }, { articuloId: 'sec', cantidad: 1 }], condiciones: 'Sin devoluciones' });
    const tr = e.tratos![0];
    expect(tr.compra).toEqual([{ articuloId: 'a1', cantidad: 2 }]);
    expect(tr.extra?.[0]).toMatchObject({ cantidad: 1, datos: { nombre: 'Daga de sombras' } });
    expect(tr).toMatchObject({ estado: 'contraoferta', contraofertaPc: 1000, condiciones: 'Sin devoluciones' });
    // El jugador no ve la mercancía secreta en su tienda, pero sí lo que le ofrecen en el trato
    const vista = juntar(filasPara(repartir(e), { esDm: false, personajes: [aldric.id] }));
    expect(vista.tiendas![0].ocultos).toBeUndefined();
    expect(vista.tratos![0].extra?.[0].datos.nombre).toBe('Daga de sombras');
    const antes = dinero(e);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'n1', respuesta: 'aceptar' }, ald);
    expect(dinero(e)).toBe(antes - 1000);
    expect(e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id && o.id.startsWith('n1-')).map((o) => o.nombre).sort()).toEqual(['Daga de sombras', ficha.nombre].sort());
    expect(e.tratos![0].rondas?.map((r) => r.quien)).toEqual(['jugador', 'dm', 'jugador']);
  });

  it('el jugador vuelve a ofertar; el precio fijo no se regatea; lo que falta al aceptar no deja nada a medias', () => {
    let e = montar({ articulos: [art({ negociable: false })] });
    expect(() => hacer(e, { tipo: 'proponer-trato', tratoId: 'n2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 100 }, ald)).toThrow(/precio fijo/);
    e = montar();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'n2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [{ objetoId: 's4', cantidad: 1 }], ofertaPc: 0 }, ald);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'n2', respuesta: 'contraofertar', precioPc: 100 });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'n2', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [{ objetoId: 's4', cantidad: 1 }], ofertaPc: 50 }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'propuesto', ofertaPc: 50 });
    // Mientras, el objeto ya no está: el Máster acepta y no pasa nada (ni dinero ni existencias)
    const sin = { ...e, objetos: e.objetos.filter((o) => o.id !== 's4') };
    expect(() => hacer(sin, { tipo: 'responder-trato', tratoId: 'n2', respuesta: 'aceptar' })).toThrow(/ya no es tuyo/);
  });
});

describe('Servicios y pedidos', () => {
  it('curación: el jugador la pide al precio de la tienda; al aceptar el Máster, paga y recupera los PV', () => {
    let e = montar({ servicios: [{ id: 's-cur', tipo: 'curacion', nombre: 'Sanación del templo', precioPo: 10 }] });
    e = { ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, pvActual: 1 } : p)) };
    e = hacer(e, { tipo: 'proponer-trato', clase: 'servicio', tratoId: 'sv1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [], vende: [], ofertaPc: 1, servicio: { servicioId: 's-cur' } }, ald);
    expect(e.tratos![0]).toMatchObject({ tipo: 'servicio', ofertaPc: 1000 });
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'sv1', respuesta: 'contraofertar', precioPc: 5 }, dm, 1))).toMatch(/servicio/);
    const antes = dinero(e);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'sv1', respuesta: 'aceptar' });
    const p = e.personajes.find((x) => x.id === aldric.id)!;
    expect(p.pvActual).toBeGreaterThan(1);
    expect(dinero(e)).toBe(antes - 1000);
  });

  it('pedido especial: el Máster le pone un objeto y precio; el jugador acepta', () => {
    let e = montar();
    e = hacer(e, { tipo: 'proponer-trato', clase: 'pedido', tratoId: 'pd1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [], vende: [], ofertaPc: 2000, pedido: 'Una cuerda élfica' }, ald);
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'pd1', respuesta: 'aceptar' }, dm, 1))).toMatch(/Di qué le das/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'pd1', respuesta: 'contraofertar', precioPc: 1500, extra: [{ fichaId: ficha.id, datos: { ...ficha, nombre: 'Cuerda élfica' }, cantidad: 1 }] });
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'pd1', respuesta: 'aceptar' }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'cerrado', tipo: 'pedido', pedido: 'Una cuerda élfica' });
    expect(e.objetos.some((o) => o.id === 'pd1-x0' && o.nombre === 'Cuerda élfica')).toBe(true);
  });
});

describe('El Máster administra', () => {
  it('crea un objeto desde la tienda: va a la biblioteca (solo suya mientras está cerrada) y al catálogo', () => {
    let e = montar({ abierta: false });
    e = hacer(e, { tipo: 'crear-ficha-tienda', tiendaId: 't1', fichaId: 'f-nueva', articuloId: 'a-n', datos: { ...ficha, nombre: 'Martillo rúnico', valorPo: 80 }, quedan: 2 });
    expect(e.biblioteca!.find((f) => f.id === 'f-nueva')).toMatchObject({ nombre: 'Martillo rúnico', soloDm: true });
    expect(e.tiendas![0].articulos.find((a) => a.id === 'a-n')).toMatchObject({ fichaId: 'f-nueva', precioPo: 80, quedan: 2, inicial: 2 });
    expect(juntar(filasPara(repartir(e), { esDm: false, personajes: [aldric.id] })).biblioteca?.some((f) => f.id === 'f-nueva')).toBeFalsy();
    // Al abrir la tienda, la party ya lo ve en el escaparate: deja de ser solo del Máster
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...e.tiendas![0], abierta: true } });
    expect(e.biblioteca!.find((f) => f.id === 'f-nueva')?.soloDm).toBeUndefined();
    // Cambiar la ficha maestra cambia el artículo de todas las tiendas
    e = hacer(e, { tipo: 'editar-ficha-tienda', fichaId: 'f-nueva', datos: { ...ficha, nombre: 'Martillo rúnico +1', valorPo: 80 } });
    expect(e.tiendas![0].articulos.find((a) => a.id === 'a-n')?.datos.nombre).toBe('Martillo rúnico +1');
    expect(motivoAccion(e, accion({ tipo: 'crear-ficha-tienda', tiendaId: 't1', fichaId: 'x', articuloId: 'y', datos: ficha }, ald, 1))).toMatch(/Máster/);
  });

  it('un artículo del compendio sin ficha recibe la suya al guardar la tienda', () => {
    const e = montar({ articulos: [{ id: 'a-c', datos: { ...ficha, nombre: 'Espada larga', rareza: 'común' }, precioPo: 15 }] });
    const a = e.tiendas![0].articulos[0];
    expect(a.fichaId).toBe('f-a-c');
    expect(e.biblioteca!.some((f) => f.id === 'f-a-c' && f.nombre === 'Espada larga')).toBe(true);
  });

  it('reponer: a mano hasta el máximo, o solo cada día de la campaña', () => {
    let e = montar({ articulos: [art({ quedan: 0, inicial: 3, maximo: 5, reponer: 2 })], diaRepuesto: 1 });
    e = hacer(e, { tipo: 'reponer-tienda', tiendaId: 't1', dia: 3 });
    expect(e.tiendas![0].articulos[0].quedan).toBe(4);
    expect(hacer(e, { tipo: 'reponer-tienda', tiendaId: 't1', dia: 3 })).toBe(e);
    e = hacer(e, { tipo: 'reponer-tienda', tiendaId: 't1', todo: true });
    expect(e.tiendas![0].articulos[0].quedan).toBe(5);
  });

  it('quién ve la tienda: cerrada, abierta para todos o solo para algunos; nunca lo secreto', () => {
    const datos = { ocultos: [art({ id: 'sec' })], notasDm: 'Es un espía' };
    const lee = (e: Estado, pj: string) => juntar(filasPara(repartir(e), { esDm: false, personajes: [pj] })).tiendas?.[0];
    expect(lee(montar({ ...datos, abierta: false }), aldric.id)).toBeUndefined();
    const algunos = montar({ ...datos, abiertaPara: [nerys.id] });
    expect(lee(algunos, aldric.id)).toBeUndefined();
    expect(lee(algunos, nerys.id)).toMatchObject({ id: 't1' });
    expect(lee(algunos, nerys.id)?.ocultos).toBeUndefined();
    expect(lee(algunos, nerys.id)?.notasDm).toBeUndefined();
    expect(juntar(filasPara(repartir(algunos), { esDm: true, personajes: [] })).tiendas?.[0].notasDm).toBe('Es un espía');
    expect(tiendaPara(algunos.tiendas![0], false, [nerys.id])?.ocultos).toBeUndefined();
    expect(tiendaPara(algunos.tiendas![0], false, [aldric.id])).toBeNull();
  });
});

describe('Comparar con lo equipado', () => {
  it('daño medio, CA, rareza y peso', () => {
    expect(mediaDados('2d6+1')).toBe(8);
    const f = comparar({ dado: '1d8', bonoMagico: 1, rareza: 'raro', pesoKg: 1.5 }, { dado: '1d6', rareza: 'común', pesoKg: 1 });
    expect(f.find((x) => x.etiqueta === 'Daño medio')).toMatchObject({ nuevo: 5.5, actual: 3.5 });
    expect(f.find((x) => x.etiqueta === 'Rareza')).toMatchObject({ nuevo: 2, actual: 0 });
    expect(comparar({ armadura: { tipo: 'media', caBase: 14 } } as never, undefined).find((x) => x.etiqueta === 'Clase de armadura')).toMatchObject({ nuevo: 14, actual: null });
  });
});

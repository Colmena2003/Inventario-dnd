import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { hoja } from './hoja';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES_TIENDAS, esAccionTiendas } from './accionesTiendas';
import { registrarEnBiblioteca } from './biblioteca';
import { DESHACIBLES } from './deshacer';
import { valorPc } from './monedas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import { categoriaTienda, CATEGORIAS_TIENDA, deltaPago, historialTratos, pctPara, precioVentaPc, reponerTiendas, textoPc, tocaReponer } from './tiendas';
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
    expect(DESHACIBLES_TIENDAS).toEqual(['guardar-tienda', 'borrar-tienda', 'reputacion-tiendas', 'configurar-tiradas-tienda', 'reiniciar-tiradas-tienda']);
    expect(esAccionTiendas({ tipo: 'proponer-trato' })).toBe(true);
  });

  it('lo comprado se junta con la pila igual que ya llevaba', () => {
    const compra = (e: Estado, id: string, cantidad: number) => hacer(hacer(e, { tipo: 'proponer-trato', tratoId: id, tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad }], vende: [], ofertaPc: 250 }, ald), { tipo: 'responder-trato', tratoId: id, respuesta: 'aceptar' });
    const suyos = (e: Estado) => e.objetos.filter((o) => o.nombre === ficha.nombre && o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id);
    const uno = compra(tiendaBase(), 'c1', 1), dos = compra(uno, 'c2', 2);
    const total = (e: Estado) => suyos(e).reduce((s, o) => s + o.cantidad, 0);
    expect(total(dos)).toBe(total(uno) + 2);
    expect(suyos(dos)).toHaveLength(suyos(uno).length);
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

  it('historial: los tratos cerrados con lo comprado y lo vendido; cada jugador ve los suyos', () => {
    let e = tiendaBase();
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'h1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }], vende: [], ofertaPc: 500 }, ald);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'h1', respuesta: 'aceptar' });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'h2', tiendaId: 't1', personajeId: nerys.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [], ofertaPc: 100 }, ner);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'h2', respuesta: 'rechazar' });
    expect(e.tratos!.find((x) => x.id === 'h1')!.comprado).toEqual([`2 × ${ficha.nombre}`]);
    const todo = historialTratos(e);
    expect(todo).toHaveLength(1);
    expect(todo[0]).toMatchObject({ id: 'h1', tienda: 'La Jarra Mellada', personaje: aldric.nombre.split(' ')[0], comprado: [`2 × ${ficha.nombre}`], vendido: [], precioPc: 500 });
    expect(historialTratos(e, nerys.id)).toEqual([]);
    expect(historialTratos(e, aldric.id)).toHaveLength(1);
    // Un trato de antes, sin `comprado`: el nombre sale de la tienda; si el artículo ya no está, se dice
    const viejo = { ...e, tratos: e.tratos!.map((x) => (x.id === 'h1' ? { ...x, comprado: undefined } : x)) };
    expect(historialTratos(viejo)[0].comprado).toEqual([`2 × ${ficha.nombre}`]);
    const sinArticulo = { ...viejo, tiendas: viejo.tiendas!.map((t) => ({ ...t, articulos: [] })) };
    expect(historialTratos(sinArticulo)[0].comprado).toEqual(['2 × un artículo que ya no está']);
  });

  it('servicios: el jugador contrata, el Máster acepta y se paga; curación e identificar se hacen solos', () => {
    let e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't2', datos: { nombre: 'Templo', vendedorId: 'v1', abierta: true, articulos: [], servicios: [
      { id: 's-cur', nombre: 'Curación', tipo: 'curacion', precioPo: 10 },
      { id: 's-id', nombre: 'Identificar', tipo: 'identificar', precioPo: 20 },
      { id: 'mal', nombre: '  ', tipo: 'otro', precioPo: 1 },
    ] } });
    expect(e.tiendas![0].servicios!.map((x) => x.id)).toEqual(['s-cur', 's-id']);
    // Herido y con un objeto sin identificar
    const misterio = e.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id)!;
    e = { ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, pvActual: 1 } : p)), objetos: e.objetos.map((o) => (o.id === misterio.id ? { ...o, acceso: 'limitado' as const, aspecto: { nombre: 'Cosa rara' } } : o)) };
    const monedas = () => valorPc(e.personajes.find((p) => p.id === aldric.id)!.monedas);
    const antes = monedas();
    expect(motivoAccion(e, accion({ tipo: 'contratar-servicio', tratoId: 'sv1', tiendaId: 't2', personajeId: aldric.id, servicioId: 's-cur', pagaCon: 'personaje' }, ner, 1))).toMatch(/tu personaje/);
    e = hacer(e, { tipo: 'contratar-servicio', tratoId: 'sv1', tiendaId: 't2', personajeId: aldric.id, servicioId: 's-cur', pagaCon: 'personaje' }, ald);
    expect(e.tratos![0]).toMatchObject({ estado: 'propuesto', justoPc: 1000, servicio: { nombre: 'Curación', tipo: 'curacion' } });
    // Solo el Máster lo acepta
    expect(motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'sv1', respuesta: 'aceptar' }, ald, 1))).toMatch(/Máster/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'sv1', respuesta: 'aceptar' });
    const al = e.personajes.find((p) => p.id === aldric.id)!;
    expect(al.pvActual).toBe(hoja(e, al).pvMax.total);
    expect(monedas()).toBe(antes - 1000);
    expect(historialTratos(e)[0]).toMatchObject({ comprado: [], servicio: 'Curación' });
    // Identificar: hay que decir qué; uno ya identificado no vale
    expect(() => hacer(e, { tipo: 'contratar-servicio', tratoId: 'sv2', tiendaId: 't2', personajeId: aldric.id, servicioId: 's-id', pagaCon: 'personaje' }, ald)).toThrow(/qué objeto/);
    e = hacer(e, { tipo: 'contratar-servicio', tratoId: 'sv2', tiendaId: 't2', personajeId: aldric.id, servicioId: 's-id', pagaCon: 'personaje', objetoId: misterio.id }, ald);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'sv2', respuesta: 'contraofertar', precioPc: 1500 });
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'sv2', respuesta: 'aceptar' }, ald);
    expect(e.objetos.find((o) => o.id === misterio.id)!.acceso).toBeUndefined();
    expect(monedas()).toBe(antes - 2500);
    expect(() => hacer(e, { tipo: 'contratar-servicio', tratoId: 'sv3', tiendaId: 't2', personajeId: aldric.id, servicioId: 's-id', pagaCon: 'personaje', objetoId: misterio.id }, ald)).toThrow(/ya está identificado/);
  });

  it('la curación del templo cura hasta el máximo real de la ficha y no levanta a un muerto', () => {
    let e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't2', datos: { nombre: 'Templo', vendedorId: 'v1', abierta: true, articulos: [], servicios: [{ id: 's-cur', nombre: 'Curación', tipo: 'curacion', precioPo: 10 }] } });
    // Nerys: 31 PV guardados, pero su ficha (CON de objetos, dotes…) da más; con 40 no puede perder ninguno
    const real = hoja(e, nerys).pvMax.total;
    expect(real).toBeGreaterThan(nerys.pvMax);
    const pv = (x: Estado) => x.personajes.find((p) => p.id === nerys.id)!.pvActual;
    const conPv = (x: Estado, n: number, muerte?: { exitos: number; fallos: number }) => ({ ...x, personajes: x.personajes.map((p) => (p.id === nerys.id ? { ...p, pvActual: n, muerte } : p)) });
    const curar = (x: Estado, id: string) => {
      x = hacer(x, { tipo: 'contratar-servicio', tratoId: id, tiendaId: 't2', personajeId: nerys.id, servicioId: 's-cur', pagaCon: 'personaje' }, ner);
      return hacer(x, { tipo: 'responder-trato', tratoId: id, respuesta: 'aceptar' });
    };
    expect(pv(curar(conPv(e, 40), 'c1'))).toBe(real);
    expect(pv(curar(conPv(e, 0, { exitos: 0, fallos: 2 }), 'c2'))).toBe(real);
    // Muerto (3 fallos): ni se contrata ni, si murió después de pedirlo, se cobra al aceptar
    expect(() => curar(conPv(e, 0, { exitos: 0, fallos: 3 }), 'c3')).toThrow(/ha muerto/);
    e = hacer(conPv(e, 5), { tipo: 'contratar-servicio', tratoId: 'c4', tiendaId: 't2', personajeId: nerys.id, servicioId: 's-cur', pagaCon: 'personaje' }, ner);
    const muerta = conPv(e, 0, { exitos: 0, fallos: 3 });
    expect(() => hacer(muerta, { tipo: 'responder-trato', tratoId: 'c4', respuesta: 'aceptar' })).toThrow(/ha muerto/);
  });

  it('rebajas: por categoría, por personaje o de todo, sumadas a la reputación', () => {
    const cat = categoriaTienda(ficha);
    const otra = CATEGORIAS_TIENDA.find((c) => c !== cat)!;
    let e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Jarra', vendedorId: 'v1', abierta: true, articulos: [{ id: 'a1', datos: ficha, precioPo: 2.5, quedan: 9 }], rebajas: [
      { id: 'r1', pct: 10 }, { id: 'r2', pct: 20, personajeId: aldric.id, categoria: cat }, { id: 'r3', pct: 50, categoria: otra }, { id: 'r4', pct: 500 },
    ] } });
    expect(e.tiendas![0].rebajas!.map((r) => r.pct)).toEqual([10, 20, 50, 90]);
    e = { ...e, tiendas: e.tiendas!.map((t) => ({ ...t, rebajas: t.rebajas!.slice(0, 3) })) };
    const a1 = e.tiendas![0].articulos[0];
    expect(pctPara(e, e.tiendas![0], aldric.id)(a1)).toBe(-30);
    expect(pctPara(e, e.tiendas![0], nerys.id)(a1)).toBe(-10);
    expect(pctPara(e, e.tiendas![0], nerys.id)(undefined)).toBe(-10);
    const comprar = (q: Quien, pj: string, id: string) => hacer(e, { tipo: 'responder-trato', tratoId: id, respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: pj, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }] } }, q);
    expect(comprar(ald, aldric.id, 'c1').tratos![0].justoPc).toBe(175);
    expect(comprar(ner, nerys.id, 'c2').tratos![0].justoPc).toBe(225);
  });

  it('reposición diaria: cada día nuevo vuelve a haber al menos lo marcado, y lo hace la app del Máster', () => {
    let e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Jarra', vendedorId: 'v1', abierta: true, repuestaDia: 1, articulos: [
      { id: 'a1', datos: ficha, precioPo: 1, quedan: 3, repone: 3 }, { id: 'a2', datos: ficha, precioPo: 1, quedan: 5, repone: 2 }, { id: 'a3', datos: ficha, precioPo: 1, quedan: 0 },
    ] } });
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }] } }, ald);
    expect(e.tiendas![0].articulos[0].quedan).toBe(1);
    expect(reponerTiendas(e.tiendas!, 1)).toBe(e.tiendas);
    expect(motivoAccion(e, accion({ tipo: 'reponer-tiendas', dia: 2 }, ald, 1))).toMatch(/Máster/);
    e = hacer(e, { tipo: 'reponer-tiendas', dia: 2 });
    expect(e.tiendas![0].articulos.map((a) => a.quedan)).toEqual([3, 5, 0]);
    expect(e.tiendas![0].repuestaDia).toBe(2);
  });

  it('una campaña sin tiendas no tiene nada que reponer (y no se queda pidiéndolo sin parar)', () => {
    expect(tocaReponer(undefined, 3)).toBe(false);
    expect(tocaReponer([], 3)).toBe(false);
  });

  it('toda tienda tiene su vendedor', () => {
    expect(() => hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't9', datos: { nombre: 'Sin nadie', articulos: [] } })).toThrow(/quién atiende/);
    expect(tiendaBase().tiendas![0].vendedorId).toBe('v1');
  });
});

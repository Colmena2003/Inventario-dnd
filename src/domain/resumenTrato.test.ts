// El resumen del final de un trato (2026-12-25): qué se entregó y qué se recibió, con los estados de verdad que dejan
// las acciones de tiendas (trueque equilibrado, varios objetos, compra, servicio, rechazo, cancelación y fallos).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import { causaDeMotivo, conResumen, resumenesConfirmados, resumenTrato, tratosTerminados } from './resumenTrato';
import type { DatosFicha, Estado } from './tipos';
import type { Trato } from './tiendas';
import { valorPc } from './monedas';

let reloj = 1000;
const e0: Estado = migrar(estadoInicial());
const [aldric] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const espada: DatosFicha = { nombre: 'Espada larga', icono: 'sword', categoria: 'Armas', tipo: 'arma', tipoArma: 'marcial', rareza: 'común', pesoKg: 1.4, valorPo: 15 } as DatosFicha;
const pocion: DatosFicha = { nombre: 'Potion of Healing', icono: 'potion', categoria: 'Pociones', tipo: 'pocion', rareza: 'poco común', pesoKg: 0.2, valorPo: 50 } as DatosFicha;
const forja = (e = e0) => hacer(e, {
  tipo: 'guardar-tienda', tiendaId: 't1',
  datos: { nombre: 'La Forja', vendedor: { nombre: 'Brunilda' }, abierta: true, ventaPct: 100, servicios: [{ id: 's1', nombre: 'Afilar', tipo: 'otro', precioPo: 1 }], articulos: [{ id: 'a1', datos: espada, precioPo: 15, quedan: 3 }, { id: 'a2', datos: pocion, precioPo: 50, quedan: 1 }] },
});
const suyos = (e: Estado) => e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id && !o.dentroDe && !e.objetos.some((y) => y.dentroDe === o.id));
const contar = (e: Estado) => e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id).reduce((s, o) => s + o.cantidad, 0);

/** Un trueque abierto por Aldric con lo que se pida, aceptado por el Máster. */
function trueque(c: Omit<Extract<CuerpoAccion, { tipo: 'cambiar-trueque' }>, 'tipo' | 'tratoId'>, e = forja()) {
  let r = hacer(e, { tipo: 'abrir-trueque', tratoId: 'tq1', tiendaId: 't1', personajeId: aldric.id }, ald);
  const { pcDm, ...jug } = c;
  if (Object.keys(jug).length) r = hacer(r, { tipo: 'cambiar-trueque', tratoId: 'tq1', ...jug }, ald);
  if (pcDm != null) r = hacer(r, { tipo: 'cambiar-trueque', tratoId: 'tq1', pcDm }, dm);
  return hacer(r, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, dm);
}

describe('Resumen del final de un trato', () => {
  it('una tirada de habilidad en la tienda no saca el resumen de trato (tiene su propia ventana)', () => {
    const e = forja();
    const tirada = { id: 'tdh1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [], vende: [], justoPc: 0, ofertaPc: 0, creada: 1, actualizada: 1,
      tiradaTienda: { tiradaId: 'reg' } } as unknown as Trato;
    const antes = { ...e, tratos: [{ ...tirada, estado: 'propuesto' }] } as Estado;
    const ahora = { ...e, tratos: [{ ...tirada, estado: 'cerrado' }] } as Estado;
    expect(conResumen(ahora.tratos![0])).toBe(false);
    expect(tratosTerminados(antes, ahora, 0)).toEqual([]);
  });

  it('trueque equilibrado: un objeto por una espada que vale lo mismo, y lo dice', () => {
    const e1 = forja();
    const o = suyos(e1).find((x) => (x.valorPo ?? 0) > 0)!;
    // La tienda paga el 100 %: por la espada pide lo que vale el objeto en monedas (si no da exacto, lo pone en pc)
    const antes = trueque({ vende: [{ objetoId: o.id, cantidad: 1 }], compra: [{ articuloId: 'a1', cantidad: 1 }], pcJug: Math.max(0, 1500 - Math.round((o.valorPo ?? 0) * 100)), pcDm: Math.max(0, Math.round((o.valorPo ?? 0) * 100) - 1500) }, e1);
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, ald);
    expect(ahora.tratos!.find((x) => x.id === 'tq1')!.estado).toBe('cerrado');
    const [r] = tratosTerminados(antes, ahora, 0);
    expect(r).toMatchObject({ tipo: 'trueque', fin: 'cerrado', equilibrado: true, titulo: 'Trato justo' });
    // Lo entregado sale con su objeto, aunque ya no esté en el inventario
    expect(ahora.objetos.some((x) => x.id === o.id && x.propietario.tipo === 'personaje') && o.cantidad === 1).toBe(false);
    expect(r.entrega).toEqual([expect.objectContaining({ nombre: o.nombre, cantidad: 1, objeto: expect.objectContaining({ id: o.id }) })]);
    expect(r.recibe).toEqual([expect.objectContaining({ nombre: 'Espada larga', cantidad: 1, objeto: expect.objectContaining({ rareza: 'común' }) })]);
  });

  it('trueque con varios objetos y monedas de los dos lados', () => {
    const e1 = forja();
    const [o1, o2] = suyos(e1).filter((x) => !x.contenedor);
    const antes = trueque({ vende: [{ objetoId: o1.id, cantidad: 1 }, { objetoId: o2.id, cantidad: 1 }], compra: [{ articuloId: 'a1', cantidad: 2 }, { articuloId: 'a2', cantidad: 1 }], pcJug: 9000, pcDm: 7 }, e1);
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, ald);
    const [r] = tratosTerminados(antes, ahora, 0);
    expect(r.fin).toBe('cerrado');
    expect(r.entrega.map((p) => p.nombre)).toEqual([o1.nombre, o2.nombre]);
    expect(r.recibe.map((p) => [p.nombre, p.cantidad])).toEqual([['Espada larga', 2], ['Potion of Healing', 1]]);
    expect(r.recibe[1].objeto?.rareza).toBe('poco común');
    expect([r.pcEntrega, r.pcRecibe]).toEqual([9000, 7]);
    expect(r.equilibrado).toBeUndefined();
  });

  it('compra del escaparate: nace cerrada y sale una vez; las viejas al cargar, no', () => {
    const antes = forja();
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }] } }, ald);
    const [r] = tratosTerminados(antes, ahora, 0);
    expect(r).toMatchObject({ tipo: 'compra', fin: 'cerrado', titulo: 'Compra hecha', pcEntrega: 3000, pcRecibe: 0 });
    expect(r.recibe[0]).toMatchObject({ nombre: 'Espada larga', cantidad: 2 });
    // Desde después de la compra (lo que pasa al recargar): nada
    expect(tratosTerminados(antes, ahora, reloj + 1)).toEqual([]);
    // Y con el estado ya al día, tampoco se repite
    expect(tratosTerminados(ahora, ahora, 0)).toEqual([]);
  });

  it('servicio contratado y aceptado por el Máster: el dinero por el servicio', () => {
    let e = hacer(forja(), { tipo: 'contratar-servicio', tratoId: 'sv', tiendaId: 't1', personajeId: aldric.id, servicioId: 's1', pagaCon: 'personaje' }, ald);
    const antes = e;
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'sv', respuesta: 'aceptar' }, dm);
    const [r] = tratosTerminados(antes, e, 0);
    expect(r).toMatchObject({ tipo: 'servicio', fin: 'cerrado', servicio: 'Afilar', pcEntrega: 100, entrega: [], recibe: [] });
  });

  it('un trueque que el jugador deja vacío no saca resumen; si lo corta el Máster, sí', () => {
    const e = hacer(forja(), { tipo: 'abrir-trueque', tratoId: 'tq0', tiendaId: 't1', personajeId: aldric.id }, ald);
    const fin = (q: Quien) => tratosTerminados(e, hacer(e, { tipo: 'responder-trato', tratoId: 'tq0', respuesta: 'cancelar' }, q), 0);
    expect(fin(ald)).toEqual([]);
    expect(fin(dm)).toHaveLength(1);
  });

  it('rechazo del Máster y cancelación del jugador: nada cambia de manos', () => {
    const e1 = forja();
    const o = suyos(e1)[0];
    let antes = hacer(e1, { tipo: 'abrir-trueque', tratoId: 'tq1', tiendaId: 't1', personajeId: aldric.id }, ald);
    antes = hacer(antes, { tipo: 'cambiar-trueque', tratoId: 'tq1', vende: [{ objetoId: o.id, cantidad: 1 }] }, ald);
    const rechazado = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'cancelar' }, dm);
    const cancelado = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'cancelar' }, ald);
    const [r1] = tratosTerminados(antes, rechazado, 0);
    const [r2] = tratosTerminados(antes, cancelado, 0);
    expect(r1).toMatchObject({ fin: 'rechazado', titulo: 'El vendedor no acepta' });
    expect(r2).toMatchObject({ fin: 'cancelado', titulo: 'No hay trato' });
    // Lo que había en la mesa se enseña, pero sigue siendo suyo
    expect(r2.entrega[0].nombre).toBe(o.nombre);
    expect(contar(cancelado)).toBe(contar(antes));
  });

  it('sin existencias, objeto que ya no está y falta de dinero: no se cierra y se dice por qué', () => {
    const e1 = forja();
    const o = suyos(e1).find((x) => !x.contenedor)!;
    // Pide la única poción; otro la compra antes de aceptar
    let e = trueque({ compra: [{ articuloId: 'a2', cantidad: 1 }], vende: [{ objetoId: o.id, cantidad: 1 }] }, e1);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...e.tiendas!.find((t) => t.id === 't1')!, articulos: e.tiendas!.find((t) => t.id === 't1')!.articulos.map((a) => (a.id === 'a2' ? { ...a, quedan: 0 } : a)) } });
    const x = e.tratos!.find((y) => y.id === 'tq1')!;
    const motivo = motivoAccion(e, accion({ tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, ald, reloj)) ?? (() => {
      try { hacer(e, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, ald); return null; } catch (err) { return (err as Error).message; }
    })();
    expect(motivo).toMatch(/No quedan tantos/);
    expect(resumenTrato(e, x, motivo!)).toMatchObject({ fin: 'fallido', causa: 'existencias', titulo: 'Sin existencias' });
    expect(resumenTrato(e, x, motivo!).frase).toContain('Nadie ha perdido nada');
    expect(causaDeMotivo('Un objeto que vendes ya no es tuyo')).toBe('invalido');
    expect(causaDeMotivo('Un artículo ya no está en la tienda')).toBe('existencias');
    expect(causaDeMotivo('Aldric no tiene tanto dinero')).toBe('dinero');
    expect(causaDeMotivo('Algo raro')).toBe('otro');
  });

  it('objeto vendido que ya no está ni en el estado de antes: sale con el nombre que guardó el trato', () => {
    const e1 = forja();
    const o = suyos(e1).find((x) => !x.contenedor)!;
    const antes = trueque({ vende: [{ objetoId: o.id, cantidad: 1 }] }, e1);
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq1', respuesta: 'aceptar' }, ald);
    const x = ahora.tratos!.find((y) => y.id === 'tq1')!;
    const r = resumenTrato({ ...antes, objetos: [] }, x);
    expect(r.entrega[0]).toEqual({ nombre: o.nombre, cantidad: 1 });
  });

  it('el resumen no cambia nada: el estado y las monedas quedan como los dejó la acción', () => {
    const antes = forja();
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }] } }, ald);
    const copia = JSON.stringify(ahora);
    tratosTerminados(antes, ahora, 0);
    expect(JSON.stringify(ahora)).toBe(copia);
    const pj = (e: Estado) => e.personajes.find((p) => p.id === aldric.id)!;
    expect(valorPc(pj(antes).monedas) - valorPc(pj(ahora).monedas)).toBe(1500);
  });

  it('una compra que el servidor rechaza no se enseña como hecha (dos jugadoras a la vez por la última poción)', () => {
    const antes = forja();
    const compra = (e: Estado, tratoId: string) => hacer(e, { tipo: 'responder-trato', tratoId, respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a2', cantidad: 1 }] } }, ald);
    // En el navegador, la compra se aplica al momento y sale su resumen…
    const optimista = compra(antes, 'c1');
    const espera = tratosTerminados(antes, optimista, 0);
    expect(espera).toHaveLength(1);
    expect(resumenesConfirmados(espera, optimista)).toHaveLength(1);
    // …pero si el servidor la rechaza, se deshace y el trato no existe: no hay «Compra hecha»
    expect(resumenesConfirmados(espera, antes)).toEqual([]);
    // Lo fallido (que la propia ventana manda) se enseña siempre
    expect(resumenesConfirmados([{ ...espera[0], fin: 'fallido' }], antes)).toHaveLength(1);
  });

  it('un trueque que se deja vacío (se sale de la tienda) se cancela sin animación', () => {
    const antes = hacer(forja(), { tipo: 'abrir-trueque', tratoId: 'tq0', tiendaId: 't1', personajeId: aldric.id }, ald);
    const ahora = hacer(antes, { tipo: 'responder-trato', tratoId: 'tq0', respuesta: 'cancelar' }, ald);
    expect(ahora.tratos!.find((x) => x.id === 'tq0')!.estado).toBe('cancelado');
    expect(tratosTerminados(antes, ahora, 0)).toEqual([]);
    // Con algo puesto, sí se cuenta
    const conAlgo = hacer(antes, { tipo: 'cambiar-trueque', tratoId: 'tq0', compra: [{ articuloId: 'a1', cantidad: 1 }] }, ald);
    expect(tratosTerminados(conAlgo, hacer(conAlgo, { tipo: 'responder-trato', tratoId: 'tq0', respuesta: 'cancelar' }, ald), 0)).toHaveLength(1);
  });
});

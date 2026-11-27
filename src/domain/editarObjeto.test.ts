import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { huella } from './deshacer';
import { cambiosObjeto, migrar } from './objetos';
import type { EntradaRegistro, Estado, Objeto } from './tipos';

// Guardar el editor de objetos solo cambia lo que se ha tocado: no pisa lo que otro hizo mientras estaba abierto
const e0: Estado = sincronizarBiblioteca(migrar(estadoInicial()));
const [pj1] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const obj = (e: Estado, id: string) => e.objetos.find((o) => o.id === id);
const pociones = (e: Estado) => e.objetos.filter((o) => o.nombre === 'Pócima de prueba').reduce((s, o) => s + o.cantidad, 0);
/** Lo que manda el editor al guardar: el borrador y lo tocado desde que se abrió. */
const editar = (e: Estado, abierto: Objeto, borrador: Objeto, q: Quien = dm) =>
  hacer(e, { tipo: 'editar-objeto', objeto: borrador, ...cambiosObjeto(abierto, borrador) }, q);

// Una pila de 5 en el alijo
const POCIMA: Objeto = {
  id: 'o-pocima', nombre: 'Pócima de prueba', rareza: 'común', cantidad: 5, icono: 'potion', categoria: 'Pociones',
  pesoKg: 0.25, valorPo: 50, propietario: { tipo: 'alijo' }, equipadoEn: null,
};
const conPila = hacer(e0, { tipo: 'crear-objeto', objeto: POCIMA });
const abierto = obj(conPila, POCIMA.id)!; // el DM abre el editor

describe('editar un objeto mientras otro lo usa', () => {
  it('si otro se lleva 2 de 5, guardar la descripción no devuelve las 2 a la pila', () => {
    const llevadas = hacer(conPila, { tipo: 'mover-objeto', objetoId: POCIMA.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } }, cantidad: 2 });
    const r = editar(llevadas, abierto, { ...abierto, descripcion: 'Sabe a fresa' });
    expect(obj(r, POCIMA.id)?.cantidad).toBe(3);
    expect(obj(r, POCIMA.id)?.descripcion).toBe('Sabe a fresa');
    expect(pociones(r)).toBe(5);
  });

  it('si otro se lleva la pila entera, guardar no la devuelve al alijo', () => {
    const llevada = hacer(conPila, { tipo: 'mover-objeto', objetoId: POCIMA.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } } });
    const r = editar(llevada, abierto, { ...abierto, descripcion: 'Sabe a fresa' });
    expect(obj(r, POCIMA.id)?.propietario).toEqual({ tipo: 'personaje', id: pj1.id });
    expect(obj(r, POCIMA.id)?.descripcion).toBe('Sabe a fresa');
    expect(r.movimientos.length).toBe(llevada.movimientos.length);
  });

  it('la cantidad que se cambia en el editor sí se guarda (gana la del editor)', () => {
    const llevadas = hacer(conPila, { tipo: 'mover-objeto', objetoId: POCIMA.id, destino: { propietario: { tipo: 'personaje', id: pj1.id } }, cantidad: 2 });
    expect(obj(editar(conPila, abierto, { ...abierto, cantidad: 6 }), POCIMA.id)?.cantidad).toBe(6);
    expect(obj(editar(llevadas, abierto, { ...abierto, cantidad: 6 }), POCIMA.id)?.cantidad).toBe(6);
  });

  it('el dueño que se elige en el editor sí se guarda', () => {
    const r = editar(conPila, abierto, { ...abierto, propietario: { tipo: 'personaje', id: pj1.id } });
    expect(obj(r, POCIMA.id)?.propietario).toEqual({ tipo: 'personaje', id: pj1.id });
    expect(r.movimientos.length).toBe(conPila.movimientos.length + 1);
  });

  it('un campo que se vacía en el editor se quita (también al levantar una maldición)', () => {
    const maldita = editar(conPila, abierto, { ...abierto, maldito: true, descripcion: 'Algo raro' });
    const ya = obj(maldita, POCIMA.id)!;
    const r = editar(maldita, ya, { ...ya, maldito: undefined, descripcion: undefined });
    expect(obj(r, POCIMA.id)?.maldito).toBeUndefined();
    expect(obj(r, POCIMA.id)?.descripcion).toBeUndefined();
  });

  it('cambiar un arma a objeto normal borra sus datos de arma, como antes', () => {
    const arma = e0.objetos.find((o) => o.tipo === 'arma' && !o.equipadoEn && o.dado)!;
    const r = editar(e0, arma, { ...arma, tipo: 'varios' });
    expect(obj(r, arma.id)?.tipo).toBe('varios');
    expect(obj(r, arma.id)?.dado).toBeUndefined();
  });

  it('sigue funcionando guardada en el navegador (JSON) y repetida da lo mismo', () => {
    const borrador = { ...abierto, descripcion: 'Sabe a fresa' };
    const a = accion({ tipo: 'editar-objeto', objeto: borrador, ...cambiosObjeto(abierto, borrador) }, dm);
    const leida = JSON.parse(JSON.stringify(a));
    expect(aplicarAccion(conPila, leida)).toEqual(aplicarAccion(conPila, a));
  });

  it('una edición de antes (sin lista de cambios) se aplica como siempre: el objeto entero', () => {
    const r = hacer(conPila, { tipo: 'editar-objeto', objeto: { ...abierto, descripcion: 'Entera', cantidad: 4 } });
    expect(obj(r, POCIMA.id)?.cantidad).toBe(4);
    expect(obj(r, POCIMA.id)?.descripcion).toBe('Entera');
  });

  it('se puede deshacer y solo deshace lo editado', () => {
    const e1 = editar(conPila, abierto, { ...abierto, descripcion: 'Sabe a fresa' });
    const entrada: EntradaRegistro = { id: 'nota-1', fecha: 1, autor: 'DM', tipo: 'mensaje', emote: true, texto: 'deshace algo' };
    const e2 = hacer(e1, { tipo: 'deshacer', cambios: huella(conPila, e1), entrada });
    expect(obj(e2, POCIMA.id)?.descripcion).toBeUndefined();
    expect(obj(e2, POCIMA.id)?.cantidad).toBe(5);
  });
});

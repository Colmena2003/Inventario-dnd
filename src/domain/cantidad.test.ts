import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarCantidad, crearObjeto } from './objetos';
import type { Objeto } from './tipos';

const e0 = estadoInicial();
const pila = e0.objetos.find((o) => o.cantidad > 1 && o.propietario.tipo === 'personaje' && !o.contenedor)!;

describe('cambiar la cantidad', () => {
  it('suma y resta sin bajar de 1', () => {
    expect(cambiarCantidad(e0, pila.id, pila.cantidad + 3).objetos.find((o) => o.id === pila.id)!.cantidad).toBe(pila.cantidad + 3);
    expect(cambiarCantidad(e0, pila.id, -5).objetos.find((o) => o.id === pila.id)!.cantidad).toBe(1);
    expect(cambiarCantidad(e0, pila.id, pila.cantidad)).toBe(e0);
  });
  it('no deja pasarse de la carga máxima del personaje', () => {
    expect(() => cambiarCantidad(e0, pila.id, 9999)).toThrow(/Sobrepeso/);
  });
  it('una bolsa es siempre una', () => {
    const e = crearObjeto(e0, { id: '', nombre: 'Bolsa', icono: 'bag', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0, valorPo: 0, propietario: { tipo: 'alijo' }, equipadoEn: null, contenedor: {} } as Objeto, 'T');
    expect(() => cambiarCantidad(e, e.objetos[e.objetos.length - 1].id, 3)).toThrow(/una sola/);
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { huecoAlEquipar } from './compararEquipo';
import { economiaDe } from './economia';
import { lucesEnMano, lucesEnMochila } from './luzMano';
import { migrar } from './objetos';
import { ranuraDe } from './reglas';
import type { Estado, Objeto, PuestoIniciativa } from './tipos';
import { lucesDeActor } from './vision';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const base: Estado = migrar(estadoInicial());
const [pj1, pj2] = base.personajes;
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Mérida' };
const otro: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Rapunzel' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = jug) => aplicarAccion(e, accion(c, q));

const objeto = (id: string, nombre: string, extra: Partial<Objeto> = {}): Objeto => ({
  id, nombre, cantidad: 1, pesoKg: 0.5, valorPo: 0, categoria: 'Varios', tipo: 'varios', icono: 'torch', rareza: 'común',
  propietario: { tipo: 'personaje', id: pj1.id }, equipadoEn: null, ...extra,
} as Objeto);

/** Mérida, sin nada equipado, con 10 antorchas y lo que se le añada. */
function conAntorchas(extra: Objeto[] = [], ed: '2014' | '2024' = '2024'): Estado {
  return {
    ...base,
    personajes: base.personajes.map((p) => (p.id === pj1.id ? { ...p, edicion: ed } : p)),
    objetos: [...base.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === pj1.id)), objeto('ant', 'Torch', { cantidad: 10 }), ...extra],
  };
}
const enMano = (e: Estado) => lucesEnMano(e, pj1.id)[0];
const luz = (e: Estado) => lucesDeActor(e, pj1.id).filter((l) => l.origen === 'Torch');

describe('Luz en la mano (antorcha desde el token)', () => {
  it('la antorcha, la lámpara y las linternas se equipan en la mano libre', () => {
    for (const n of ['Torch', 'Antorcha', 'Lamp', 'Hooded Lantern', 'Bullseye Lantern', 'Candle']) expect(ranuraDe({ nombre: n, tipo: 'varios' })).toBe('cuerpoACuerpo');
    expect(huecoAlEquipar(conAntorchas(), objeto('ant', 'Torch'), pj1.id)?.equipar).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
  });

  it('ponerla coge una de la pila encendida; apagarla y encenderla sin quitarla; guardarla', () => {
    let e = hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(enMano(e)?.equipadoEn).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
    expect(enMano(e)?.cantidad).toBe(1);
    expect(lucesEnMochila(e, pj1.id)[0].cantidad).toBe(9);
    expect(luz(e)).toHaveLength(1);
    expect(luz(e)[0]).toMatchObject({ brillante: 20, tenue: 40 });
    const id = enMano(e).id;
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'apagar' });
    expect(enMano(e)?.apagada).toBe(true);
    expect(luz(e)).toHaveLength(0);
    expect(() => hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'apagar' })).toThrow(/ya está apagada/);
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'encender' });
    expect(enMano(e)?.apagada).toBeUndefined();
    expect(luz(e)).toHaveLength(1);
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'guardar' });
    expect(enMano(e)).toBeUndefined();
    expect(luz(e)).toHaveLength(0);
  });

  it('[5e] va en una mano: el escudo vuelve a la mochila; con un arma a dos manos no cabe', () => {
    const escudo = objeto('esc', 'Shield', { tipo: 'escudo', icono: 'shield', ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 1 } });
    let e = hacer(conAntorchas([escudo]), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(e.objetos.find((o) => o.id === 'esc')?.equipadoEn).toBeNull();
    expect(enMano(e)).toBeDefined();
    const mandoble = objeto('gs', 'Greatsword', { tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '2d6', propiedades: ['dosManos'], equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } });
    e = conAntorchas([mandoble]);
    expect(() => hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' })).toThrow(/dos manos/);
  });

  it('[5e] en combate encenderla gasta la adicional (2024) o la acción (2014); apagarla, nada; solo su jugador o el Máster', () => {
    const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
    const combate = (e: Estado) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }, dm), { tipo: 'empezar-combate' }, dm);
    let e = hacer(combate(conAntorchas()), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(economiaDe(e, pj1.id).adicional).toBe(true);
    expect(economiaDe(e, pj1.id).accion).toBeFalsy();
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: enMano(e).id, modo: 'apagar' });
    expect(economiaDe(e, pj1.id).accion).toBeFalsy();
    const e14 = hacer(combate(conAntorchas([], '2014')), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(economiaDe(e14, pj1.id).accion).toBe(true);
    expect(() => hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' }, otro)).toThrow();
    expect(() => hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' }, dm)).not.toThrow();
  });
});

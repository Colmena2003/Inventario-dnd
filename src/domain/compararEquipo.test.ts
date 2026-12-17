import { describe, expect, it } from 'vitest';
import { equipadosAComparar, huecoAlEquipar } from './compararEquipo';
import type { Objeto } from './tipos';

const pj = (id: string) => ({ tipo: 'personaje' as const, id });
const o = (id: string, extra: Partial<Objeto>): Objeto =>
  ({ id, nombre: id, propietario: pj('mulan'), equipadoEn: null, cantidad: 1, pesoKg: 1, ...extra }) as Objeto;

const espada = o('espada', { ranuraEquipo: 'cuerpoACuerpo', dado: '1d8', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } });
const escudo = o('escudo', { ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, icono: 'shield', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 1 } });
const anillo1 = o('anillo1', { ranuraEquipo: 'anillo', equipadoEn: { ranura: 'anillo', indice: 1 } });
const anillo0 = o('anillo0', { ranuraEquipo: 'anillo', equipadoEn: { ranura: 'anillo', indice: 0 } });
const capaAriel = o('capaAriel', { ranuraEquipo: 'capa', propietario: pj('ariel'), equipadoEn: { ranura: 'capa', indice: 0 } });
const e = { objetos: [espada, escudo, anillo1, anillo0, capaAriel] };

describe('comparar con lo equipado', () => {
  it('un arma se compara con la de la mano principal; un escudo, con la otra mano', () => {
    expect(equipadosAComparar(e, o('hacha', { ranuraEquipo: 'cuerpoACuerpo', dado: '1d8' }), null).map((x) => x.id)).toEqual(['espada']);
    expect(equipadosAComparar(e, o('escudo2', { ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, icono: 'shield' }), null).map((x) => x.id)).toEqual(['escudo']);
  });
  it('los anillos, con los dos y en orden', () => {
    expect(equipadosAComparar(e, o('anillo2', { ranuraEquipo: 'anillo' }), null).map((x) => x.id)).toEqual(['anillo0', 'anillo1']);
  });
  it('del alijo o la tienda: con lo del personaje que mira; sin personaje, nada', () => {
    const capa = o('capa', { nombre: 'Capa élfica', propietario: { tipo: 'alijo' } });
    expect(equipadosAComparar(e, capa, 'ariel').map((x) => x.id)).toEqual(['capaAriel']);
    expect(equipadosAComparar(e, capa, null)).toEqual([]);
    // De Mulán: con lo de Mulán aunque mire Ariel (no tiene capa puesta)
    expect(equipadosAComparar(e, o('capa2', { ranuraEquipo: 'capa' }), 'ariel')).toEqual([]);
  });
  it('nada si ya está puesto o no se equipa', () => {
    expect(equipadosAComparar(e, espada, null)).toEqual([]);
    expect(equipadosAComparar(e, o('pocion', { tipo: 'pocion' }), null)).toEqual([]);
  });
});

describe('doble clic para equipar', () => {
  it('armas a la mano principal; un escudo, a la otra', () => {
    expect(huecoAlEquipar(e, o('hacha', { ranuraEquipo: 'cuerpoACuerpo', dado: '1d8' }), null)).toEqual({ personajeId: 'mulan', equipar: { ranura: 'cuerpoACuerpo', indice: 0 } });
    expect(huecoAlEquipar(e, o('arco', { ranuraEquipo: 'distancia', dado: '1d8' }), null)?.equipar).toEqual({ ranura: 'distancia', indice: 0 });
    expect(huecoAlEquipar(e, o('escudo2', { ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, icono: 'shield' }), null)?.equipar).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
  });
  it('anillos: el primer dedo libre; con los dos puestos, el primero', () => {
    const solo1 = { objetos: [anillo1] };
    expect(huecoAlEquipar(solo1, o('anillo2', { ranuraEquipo: 'anillo' }), null)?.equipar).toEqual({ ranura: 'anillo', indice: 0 });
    expect(huecoAlEquipar({ objetos: [anillo0] }, o('anillo2', { ranuraEquipo: 'anillo' }), null)?.equipar).toEqual({ ranura: 'anillo', indice: 1 });
    expect(huecoAlEquipar(e, o('anillo2', { ranuraEquipo: 'anillo' }), null)?.equipar).toEqual({ ranura: 'anillo', indice: 0 });
    // Los anillos de otro personaje no ocupan los dedos de Mulán
    expect(huecoAlEquipar({ objetos: [{ ...anillo0, propietario: pj('ariel') }] }, o('anillo2', { ranuraEquipo: 'anillo' }), null)?.equipar.indice).toBe(0);
  });
  it('del alijo, al personaje del jugador que mira; sin personaje, nada', () => {
    const capa = o('capa', { nombre: 'Capa élfica', propietario: { tipo: 'alijo' } });
    expect(huecoAlEquipar(e, capa, 'ariel')).toEqual({ personajeId: 'ariel', equipar: { ranura: 'capa', indice: 0 } });
    expect(huecoAlEquipar(e, capa, null)).toBeNull();
    // De Mulán se equipa a Mulán aunque mire Ariel
    expect(huecoAlEquipar(e, o('capa2', { ranuraEquipo: 'capa' }), 'ariel')?.personajeId).toBe('mulan');
  });
  it('nada si ya está puesto o no se equipa (el doble clic sigue usando o sintonizando)', () => {
    expect(huecoAlEquipar(e, espada, null)).toBeNull();
    expect(huecoAlEquipar(e, o('pocion', { tipo: 'pocion' }), null)).toBeNull();
    expect(huecoAlEquipar(e, o('mochila', { ranuraEquipo: 'capa', contenedor: {} }), null)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaObjeto } from './compendio';
import { moverObjeto, ranuraDe, ranuraPorNombre, validarMovimiento } from './reglas';
import type { Estado, Objeto } from './tipos';

// Bug de Discord del 2026-12-12: «el personaje tiene una capa y no me deja equiparlo en su slot». La ropa del equipo
// inicial venía del compendio sin ranura.

const LISTA = objetos as unknown as EntradaObjeto[];

describe('Prendas y joyas sencillas: su ranura', () => {
  it('por el nombre: ropa, túnica y disfraz en la capa; amuleto en el cuello; anillo de sello en la mano', () => {
    expect(ranuraPorNombre("Traveler's Clothes")).toBe('capa');
    expect(ranuraPorNombre('Robes')).toBe('capa');
    expect(ranuraPorNombre('Capa de viaje')).toBe('capa');
    expect(ranuraPorNombre('Amulet')).toBe('amuleto');
    expect(ranuraPorNombre('Signet Ring')).toBe('anillo');
    // Nada que no se lleve puesto
    for (const n of ['Ball Bearing', 'Tinderbox', 'String', 'Bedroll', 'Rope']) expect(ranuraPorNombre(n)).toBeNull();
    // Las luces van en la mano (luzMano.ts): la linterna «Hooded» no va a la cabeza
    expect(ranuraPorNombre('Hooded Lantern')).toBe('cuerpoACuerpo');
  });

  it('en el compendio, toda la ropa de 2014 y 2024 sale ya con su ranura', () => {
    const ropa = LISTA.filter((x) => /clothes|robe|costume/i.test(x.nombre));
    expect(ropa.length).toBeGreaterThanOrEqual(9);
    for (const x of ropa) expect(x.objeto.ranuraEquipo, x.id).toBe('capa');
  });

  it('una poción o un arma nunca cambian de ranura por su nombre', () => {
    expect(ranuraDe({ nombre: 'Cloak potion', tipo: 'pocion' })).toBeNull();
    expect(ranuraDe({ nombre: 'Ring blade', tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo' })).toBe('cuerpoACuerpo');
  });
});

describe('Equipar una capa que se creó sin ranura', () => {
  const e0 = estadoInicial();
  const pj = e0.personajes[0];
  const capa: Objeto = {
    ...e0.objetos[0], id: 'capa-vieja', nombre: "Traveler's Clothes", tipo: 'varios', ranuraEquipo: undefined, equipadoEn: null,
    propietario: { tipo: 'personaje', id: pj.id }, dentroDe: undefined, cantidad: 1, armadura: undefined, bonoCa: undefined, maldito: undefined,
  };
  const libre: Estado = { ...e0, objetos: [...e0.objetos.filter((o) => !(o.equipadoEn?.ranura === 'capa' && o.propietario.tipo === 'personaje' && o.propietario.id === pj.id)), capa] };
  const destino = { propietario: { tipo: 'personaje' as const, id: pj.id }, equipar: { ranura: 'capa' as const, indice: 0 } };

  it('se deja equipar en la capa y se queda con esa ranura', () => {
    expect(validarMovimiento(libre, capa.id, destino)).toMatchObject({ ok: true });
    const o = moverObjeto(libre, capa.id, destino, 'Test').objetos.find((x) => x.id === capa.id)!;
    expect(o).toMatchObject({ equipadoEn: { ranura: 'capa', indice: 0 }, ranuraEquipo: 'capa' });
  });

  it('pero no en otra ranura', () => {
    expect(validarMovimiento(libre, capa.id, { ...destino, equipar: { ranura: 'cabeza', indice: 0 } }).ok).toBe(false);
  });
});

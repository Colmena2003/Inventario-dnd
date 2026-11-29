// Espacio propio de criaturas, enemigos y personajes (A2.10 bis): en pies, cuadrado o rectangular, más allá del 4 × 4
// del gargantuesco, leído del texto y editable.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { actorDe } from './actor';
import { crearCriatura, datosParaParty } from './bestiario';
import { casillasDe, espacioDeCriatura, espacioDeTexto, validarEspacio } from './distancias';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { validarPersonaje } from './personajes';
import { criaturaDePersonaje } from './pnj';
import type { Criatura, Estado } from './tipos';

const criatura = (c: Partial<Criatura>): Criatura => ({
  id: 'c-x', nombre: 'Bicho', actitud: 'agresiva', habilidades: [], botin: [], creada: 1, actualizada: 1, ...c,
});

describe('espacio en el texto', () => {
  it('lee el espacio de un bloque de 5etools y de la tabla de tamaños', () => {
    expect(espacioDeTexto('The kraken occupies a 30-by-30-foot space.')).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeTexto('Gargantuan (20 by 20 ft. or larger)')).toEqual({ ancho: 20, largo: 20 });
    expect(espacioDeTexto('The ship is a 10 by 20 ft. space')).toEqual({ ancho: 10, largo: 20 });
    expect(espacioDeTexto('Ocupa un espacio de 40 por 40 pies')).toEqual({ ancho: 40, largo: 40 });
    expect(espacioDeTexto('ocupa un espacio de 12 × 12 m')).toEqual({ ancho: 40, largo: 40 });
  });

  it('no confunde un área con un espacio, ni acepta medidas fuera de la cuadrícula', () => {
    expect(espacioDeTexto('Acid Breath. Exhales acid in a 5 by 30 ft. line')).toBeNull();
    expect(espacioDeTexto('a 30-foot cone')).toBeNull();
    expect(espacioDeTexto('occupies a 7-by-7-foot space')).toBeNull();
    expect(espacioDeTexto(undefined)).toBeNull();
  });

  it('valida múltiplos de 5, el 2,5 de lo diminuto y un tope', () => {
    expect(validarEspacio({ ancho: 2.5, largo: 2.5 })).toBeNull();
    expect(validarEspacio({ ancho: 30, largo: 45 })).toBeNull();
    expect(validarEspacio(undefined)).toBeNull();
    expect(validarEspacio({ ancho: 7, largo: 5 })).toMatch(/múltiplos de 5/);
    expect(validarEspacio({ ancho: 0, largo: 5 })).toMatch(/múltiplos de 5/);
    expect(validarEspacio({ ancho: 305, largo: 5 })).toMatch(/múltiplos de 5/);
  });
});

describe('casillas con el espacio del actor', () => {
  it('6 × 6, 8 × 8, rectangular y por defecto', () => {
    expect(casillasDe({ ancho: 30, largo: 30 })).toEqual({ ancho: 6, largo: 6 });
    expect(casillasDe({ ancho: 40, largo: 40 })).toEqual({ ancho: 8, largo: 8 });
    expect(casillasDe({ ancho: 10, largo: 20 })).toEqual({ ancho: 2, largo: 4 });
    expect(casillasDe(espacioDeCriatura(criatura({})))).toEqual({ ancho: 1, largo: 1 });
  });

  it('la criatura: lo puesto a mano, luego su texto, luego su tamaño', () => {
    const kraken = criatura({ tamano: 'Gargantuan', habilidades: [{ id: 'h', tipo: 'rasgo', nombre: 'Siege Monster', descripcion: 'The kraken occupies a 30-by-30-foot space.' }] });
    expect(espacioDeCriatura(kraken)).toEqual({ ancho: 30, largo: 30 });
    expect(espacioDeCriatura({ ...kraken, espacio: { ancho: 40, largo: 40 } })).toEqual({ ancho: 40, largo: 40 });
    expect(espacioDeCriatura(criatura({ tamano: 'Enorme' }))).toEqual({ ancho: 15, largo: 15 });
    expect(espacioDeCriatura(criatura({ tamano: 'Diminuto' }))).toEqual({ ancho: 2.5, largo: 2.5 });
  });
});

describe('el actor lleva su espacio', () => {
  const base: Estado = migrar(estadoInicial());

  it('la instancia toma el de su plantilla, también rectangular', () => {
    const barco = criatura({ id: 'c-barco', nombre: 'Galera', tamano: 'Gargantuesco', espacio: { ancho: 20, largo: 40 } });
    const e0 = { ...base, bestiario: [barco] };
    const r = prepararInstancias(e0, barco.id, 1, { idBase: 'b', ahora: 1 });
    if (!r.ok) throw new Error(r.motivo);
    const e = anadirInstancias(e0, r.instancias);
    const a = actorDe(e, r.instancias[0].id)!;
    expect(a.espacio).toEqual({ ancho: 20, largo: 40 });
    expect(casillasDe(a.espacio)).toEqual({ ancho: 4, largo: 8 });
  });

  it('el personaje: el suyo o el de su tamaño', () => {
    const [pj] = base.personajes;
    expect(actorDe(base, pj.id)!.espacio.ancho).toBe(5);
    const montado = { ...base, personajes: base.personajes.map((p) => (p.id === pj.id ? { ...p, espacio: { ancho: 10, largo: 10 } } : p)) };
    expect(actorDe(montado, pj.id)!.espacio).toEqual({ ancho: 10, largo: 10 });
    expect(validarPersonaje(base, { ...pj, espacio: { ancho: 12, largo: 10 } })).toMatch(/múltiplos de 5/);
  });

  it('el enemigo (PNJ) pasa su espacio a la criatura del bestiario', () => {
    const [pj] = base.personajes;
    const c = criaturaDePersonaje(base, { ...pj, espacio: { ancho: 10, largo: 15 } }, []);
    expect(c.espacio).toEqual({ ancho: 10, largo: 15 });
    expect(criaturaDePersonaje(base, pj, []).espacio).toBeUndefined();
  });

  it('la criatura no se guarda con un espacio que no cuadra, y pasa a la party con lo básico', () => {
    expect(crearCriatura(base, criatura({ espacio: { ancho: 3, largo: 3 } }), 'DM')).toMatchObject({ ok: false });
    const dm = criatura({ id: 'c-dm', espacio: { ancho: 30, largo: 30 }, libro: 'dm' });
    expect(datosParaParty(dm, []).espacio).toEqual({ ancho: 30, largo: 30 });
  });
});

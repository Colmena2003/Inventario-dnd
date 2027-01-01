import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, type Quien } from './acciones';
import { copiaEnParty, criaturaAlDia, criaturaVacia, datosParaParty, deLibro, libroDe } from './bestiario';
import { migrar } from './objetos';
import { repartir } from './tablas';
import type { Criatura, Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Jugador' };
const crear = (e: Estado, datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, quien = dm) =>
  aplicarAccion(e, accion({ tipo: 'crear-criatura', datos }, quien));
const ultima = (e: Estado) => e.bestiario!.at(-1)!;

const huargo: Omit<Criatura, 'id' | 'creada' | 'actualizada'> = {
  ...criaturaVacia(), nombre: 'Huargo', tipo: 'Monstruosidad', tamano: 'Grande', actitud: 'agresiva', ca: 13, pv: 26,
  caracteristicas: { fue: 16, des: 13 }, sentidos: 'Visión en la oscuridad 60 pies', notas: 'Caza en manada', notasDm: 'Lo manda el jefe orco',
  habilidades: [{ id: 'h1', tipo: 'accion', nombre: 'Mordisco', detalle: '+5, 2d6+3' }], botin: [{ nombre: 'Piel de huargo' }],
};

describe('los dos bestiarios', () => {
  it('las criaturas de antes van al libro que les toca por lo que veía la party', () => {
    expect(libroDe({})).toBe('party');
    expect(libroDe({ acceso: 'observador' })).toBe('party');
    expect(libroDe({ acceso: 'limitado' })).toBe('dm');
    expect(libroDe({ acceso: 'ninguno' })).toBe('dm');
    expect(libroDe({ acceso: 'observador', libro: 'dm' })).toBe('dm');
  });

  it('las del Máster no llegan a los jugadores', () => {
    const e = crear(e0, deLibro(huargo, 'dm'));
    expect(ultima(e)).toMatchObject({ libro: 'dm', acceso: 'ninguno' });
    const filas = filasPara(repartir(e).filter((f) => f.t === 'bestiario'), { esDm: false, personajes: [pj1.id] });
    expect(filas).toHaveLength(0);
  });

  it('lo que apunta un jugador va siempre al de la party, aunque pida el del Máster', () => {
    const e = crear(e0, { ...huargo, libro: 'dm', acceso: 'ninguno' }, jug);
    expect(libroDe(ultima(e))).toBe('party');
    expect(ultima(e).acceso).toBeUndefined();
    expect(ultima(e).notasDm).toBeUndefined();
  });
});

describe('pasar una criatura del Máster a la party', () => {
  const e1 = crear(e0, deLibro(huargo, 'dm'));
  const delDm = ultima(e1);

  it('lo básico va siempre; lo demás, solo lo elegido; las notas del DM, nunca', () => {
    const d = datosParaParty(delDm, ['combate']);
    expect(d).toMatchObject({ nombre: 'Huargo', tipo: 'Monstruosidad', tamano: 'Grande', actitud: 'agresiva', ca: 13, pv: 26, libro: 'party', origen: delDm.id });
    expect(d.caracteristicas).toBeUndefined();
    expect(d.sentidos).toBeUndefined();
    expect(d.habilidades).toEqual([]);
    expect(d.botin).toEqual([]);
    expect(d.notas).toBeUndefined();
    expect(d.notasDm).toBeUndefined();
    expect(d.acceso).toBeUndefined();
  });

  it('al volver a pasarla se actualiza la copia y se queda lo que apuntó la party', () => {
    const e2 = crear(e1, datosParaParty(delDm, ['combate']));
    const copia = copiaEnParty(e2.bestiario, delDm.id)!;
    expect(copia).toBeDefined();
    const apuntada = { ...copia, lugar: 'Ciénaga', notas: 'Huye del fuego', encuentros: 2 };
    const d = datosParaParty(delDm, ['combate', 'habilidades', 'notas'], apuntada);
    expect(d).toMatchObject({ lugar: 'Ciénaga', encuentros: 2, ca: 13 });
    expect(d.habilidades.map((h) => h.nombre)).toEqual(['Mordisco']);
    expect(d.notas).toBe('Huye del fuego\n\nCaza en manada');
    // Pasarla otra vez no repite la nota
    expect(datosParaParty(delDm, ['notas'], { ...apuntada, notas: d.notas }).notas).toBe(d.notas);
  });

  it('el token pasa con lo básico: es lo que se enseña de la que no tiene imagen', () => {
    const d = datosParaParty({ ...delDm, imagenUrl: undefined, tokenUrl: 'https://x/ape.webp' }, []);
    expect(d.imagenUrl).toBeUndefined();
    expect(d.tokenUrl).toBe('https://x/ape.webp');
  });

  it('la copia la ven los jugadores entera', () => {
    const e2 = crear(e1, datosParaParty(delDm, ['combate', 'caracteristicas']));
    const filas = filasPara(repartir(e2).filter((f) => f.t === 'bestiario'), { esDm: false, personajes: [pj1.id] });
    expect(filas.map((f) => f.d.nombre)).toEqual(['Huargo']);
    expect(filas[0].d).toMatchObject({ ca: 13, caracteristicas: { fue: 16, des: 13 } });
    expect(filas[0].d.notasDm).toBeUndefined();
  });
});

it('dos jugadores apuntan a la vez en la misma criatura: se queda lo de los dos', () => {
  const alAbrir: Partial<Criatura> = { nombre: 'Huargo', ca: 13, tipo: 'Bestia', velocidad: '50 pies' };
  const ahora: Partial<Criatura> = { ...alAbrir, pv: 26, encuentros: 1 };
  const { velocidad: _v, ...resto } = alAbrir;
  expect(criaturaAlDia(alAbrir, ahora, { ...resto, ca: 14 })).toEqual({ nombre: 'Huargo', ca: 14, tipo: 'Bestia', pv: 26, encuentros: 1 });
});

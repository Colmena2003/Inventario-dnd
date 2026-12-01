// Lo nuevo de las escenas (2026-12-01): escena principal, retirar de un mapa, color libre, fondo y tamaño del lienzo.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { nuevaCampana } from './campanas';
import {
  colorHex, escenaDe, escenaDelGrupo, FONDO_DEFECTO, ID_PRINCIPAL, leerPlegadas, motivoCuadricula, normalizarHex, porCarpetas, principalDe, rgbAHex,
  hexARgb, tableroDe, type Escena,
} from './escenas';
import { migrar } from './objetos';
import type { Documento, Estado } from './tipos';
import { vistaDeEscena } from '../tablero/vista';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2, pj3] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
const mapa: Documento = {
  id: 'm1', titulo: 'Pantano', texto: '', compartido: 'nadie', imagenUrl: 'https://x/pantano.webp', creado: 0, actualizado: 0,
  recurso: { tipo: 'mapa', ancho: 1460, alto: 1020 },
};
const escenaCon = (cuadricula: Escena['cuadricula'], mapaId?: string): Escena => ({ id: 'e', nombre: 'E', creada: 0, actualizada: 0, ...(mapaId ? { mapaId } : {}), cuadricula });

describe('escena principal', () => {
  it('una campaña nueva nace con ella, a la vista y suelta', () => {
    const e = nuevaCampana({ nombre: 'Cenicienta' });
    expect(e.escenas).toEqual([expect.objectContaining({ id: ID_PRINCIPAL, nombre: 'Escena principal', visible: true, principal: true })]);
    // Sin escena del grupo, todos la ven
    expect(escenaDe(e, 'cualquiera')?.id).toBe(ID_PRINCIPAL);
    expect(escenaDelGrupo(e)?.id).toBe(ID_PRINCIPAL);
  });

  it('a una campaña de antes se le crea una sola vez (y solo el Máster)', () => {
    expect(principalDe(e0)).toBeUndefined();
    const e = hacer(e0, { tipo: 'asegurar-principal' });
    expect(principalDe(e)?.id).toBe(ID_PRINCIPAL);
    expect(hacer(e, { tipo: 'asegurar-principal' }).escenas).toHaveLength(1);
    expect(motivoAccion(e0, { tipo: 'asegurar-principal', quien: jug })).toMatch(/Máster/);
  });

  it('no se puede borrar, esconder ni meter en una carpeta; su copia es una escena más', () => {
    const e = hacer(e0, { tipo: 'asegurar-principal' });
    expect(() => hacer(e, { tipo: 'borrar-escena', escenaId: ID_PRINCIPAL })).toThrow('no se puede borrar');
    expect(() => hacer(e, { tipo: 'editar-escena', escenaId: ID_PRINCIPAL, cambios: { visible: false } })).toThrow('siempre a la vista');
    expect(() => hacer(e, { tipo: 'editar-escena', escenaId: ID_PRINCIPAL, cambios: { carpeta: 'Cripta' } })).toThrow('fuera de las carpetas');
    // Cambiarle el nombre o el mapa, sí
    expect(principalDe(hacer(e, { tipo: 'editar-escena', escenaId: ID_PRINCIPAL, cambios: { nombre: 'Posada del Pony' } }))?.nombre).toBe('Posada del Pony');
    const copia = hacer(e, { tipo: 'duplicar-escena', escenaId: ID_PRINCIPAL, copiaId: 'c' }).escenas!.find((x) => x.id === 'c')!;
    expect(copia.principal).toBeUndefined();
  });

  it('va siempre la primera, aunque se haya movido', () => {
    const e = hacer(hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'A' }), { tipo: 'asegurar-principal' });
    const orden = hacer(e, { tipo: 'ordenar-escenas', orden: ['a', ID_PRINCIPAL] });
    expect(porCarpetas(orden.escenas!)[0].escenas.map((x) => x.id)).toEqual([ID_PRINCIPAL, 'a']);
  });

  it('retirar a un jugador de un mapa lo devuelve a la principal, sin llevarlo a otro', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'mazmorra', nombre: 'Mazmorra', visible: true });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'cueva', nombre: 'Cueva', visible: true });
    // El grupo, en la mazmorra; uno, aparte, en la cueva
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'mazmorra' });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'cueva', personajes: [pj2.id] });
    // Retirarlo de la cueva: a la principal (que se crea si la campaña es de antes), no a la mazmorra
    e = hacer(e, { tipo: 'retirar-de-escena', personajes: [pj2.id] });
    expect(escenaDe(e, pj2.id)?.id).toBe(ID_PRINCIPAL);
    // Retirar a uno de la escena del grupo
    e = hacer(e, { tipo: 'retirar-de-escena', personajes: [pj1.id] });
    expect(escenaDe(e, pj1.id)?.id).toBe(ID_PRINCIPAL);
    expect(escenaDe(e, pj3.id)?.id).toBe('mazmorra');
    // Y luego se le puede llevar a cualquier otra
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'cueva', personajes: [pj1.id] });
    expect(escenaDe(e, pj1.id)?.id).toBe('cueva');
    expect(motivoAccion(e, { tipo: 'retirar-de-escena', personajes: [pj1.id], quien: jug })).toMatch(/Máster/);
  });

  it('si se retira a todos de la escena del grupo, el grupo pasa a la principal', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'mazmorra', nombre: 'Mazmorra', visible: true });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'mazmorra' });
    e = hacer(e, { tipo: 'retirar-de-escena', personajes: e.personajes.map((p) => p.id) });
    expect(e.mesa).toEqual({ activa: ID_PRINCIPAL });
  });

  it('al borrar la escena en la que estaba alguien, vuelve a la principal si el grupo no tiene otra', () => {
    let e = hacer(hacer(e0, { tipo: 'asegurar-principal' }), { tipo: 'crear-escena', escenaId: 'a', nombre: 'A', visible: true });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'a' });
    e = hacer(e, { tipo: 'borrar-escena', escenaId: 'a' });
    expect(escenaDe(e, pj1.id)?.id).toBe(ID_PRINCIPAL);
  });
});

describe('colores, fondo y lienzo de la escena', () => {
  it('cualquier color en RGB; los de siempre siguen valiendo', () => {
    expect(motivoCuadricula({ color: '#12ab34' })).toBeNull();
    expect(motivoCuadricula({ color: 'laton' })).toBeNull();
    expect(motivoCuadricula({ color: 'violeta' })).toMatch(/color/);
    expect(motivoCuadricula({ fondo: '#000' })).toMatch(/fondo/);
    expect(colorHex('negro')).toBe('#0b0907');
    expect(colorHex('#D02020')).toBe('#d02020');
    expect(normalizarHex('ABC')).toBe('#aabbcc');
    expect(normalizarHex('nada')).toBeNull();
    expect(hexARgb('#d02020')).toEqual([208, 32, 32]);
    expect(rgbAHex(300, -4, 15.6)).toBe('#ff0010');
  });

  it('el color y el fondo se guardan en la escena', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'A' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { color: '#D02020', fondo: '#5A1611' } } });
    expect(e.escenas![0].cuadricula).toEqual({ color: '#d02020', fondo: '#5a1611' });
    // Quitar el fondo vuelve al de siempre
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { fondo: null } } });
    expect(tableroDe(e.escenas![0]).fondo).toBe(FONDO_DEFECTO);
  });

  it('el lienzo, en casillas enteras: cambiarlo no deforma las casillas ni estira el mapa', () => {
    expect(motivoCuadricula({ ancho: 20.5 })).toMatch(/casillas enteras/);
    expect(motivoCuadricula({ alto: 0 })).toMatch(/casillas/);
    // Sin tocar, mide lo que el mapa
    const sin = tableroDe(escenaCon({ px: 73 }, 'm1'), mapa);
    expect(sin).toMatchObject({ ancho: 1460, alto: 1020, aMano: false, mapaCortado: false });
    // Más grande que el mapa: lo que sobra es fondo, y el mapa sigue a su tamaño
    const x = escenaCon({ px: 73, ancho: 26, alto: 14 }, 'm1');
    expect(tableroDe(x, mapa)).toMatchObject({ ancho: 26 * 73, alto: 14 * 73, aMano: true, mapaCortado: false });
    const v = vistaDeEscena(x, mapa);
    expect(v.mapa).toMatchObject({ ancho: 1460, alto: 1020 });
    expect(v.ancho / v.pxCasilla).toBe(26);
    // Más pequeño: se avisa de que el mapa se corta
    expect(tableroDe(escenaCon({ px: 73, ancho: 10, alto: 10 }, 'm1'), mapa).mapaCortado).toBe(true);
    // Sin mapa, 40 × 30 de siempre o lo elegido
    expect(tableroDe(escenaCon({ px: 50 }))).toMatchObject({ ancho: 2000, alto: 1500 });
    expect(tableroDe(escenaCon({ px: 50, ancho: 12, alto: 8 }))).toMatchObject({ ancho: 600, alto: 400 });
  });

  it('el fondo solo llega al lienzo si el Máster lo ha elegido (si no, se ve como siempre)', () => {
    expect(vistaDeEscena(escenaCon({}), undefined).fondo).toBeUndefined();
    expect(vistaDeEscena(escenaCon({ fondo: '#102030' }), undefined).fondo).toBe(0x102030);
    expect(vistaDeEscena(escenaCon({ color: '#d02020' }), undefined).rejilla?.color).toBe(0xd02020);
  });
});

describe('carpetas plegadas', () => {
  it('cada navegador las recuerda; lo roto no rompe nada', () => {
    expect([...leerPlegadas('["Bayou","Cripta"]')]).toEqual(['Bayou', 'Cripta']);
    expect(leerPlegadas('no es json').size).toBe(0);
    expect(leerPlegadas('[1, "Bayou"]').has('Bayou')).toBe(true);
    expect(leerPlegadas(null).size).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, huella } from './deshacer';
import { alinearCon, cuadriculaDe, escenaDe, mapaDe, motivoCuadricula, nombreCopia, porCarpetas } from './escenas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Documento, Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
const mapa: Documento = {
  id: 'm1', titulo: 'Cripta', texto: '', compartido: 'nadie', imagenUrl: 'https://x/cripta.webp', creado: 0, actualizado: 0,
  recurso: { tipo: 'mapa', ancho: 3000, alto: 2000, pxCasilla: 100 },
};
const conMapa: Estado = { ...e0, documentos: [mapa] };

describe('escenas del tablero (B1)', () => {
  it('solo el Máster las prepara y lleva al grupo', () => {
    for (const c of [
      { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta' },
      { tipo: 'activar-escena', escenaId: 'a' },
      { tipo: 'borrar-escena', escenaId: 'a' },
    ] as CuerpoAccion[]) {
      expect(motivoAccion(e0, { ...c, quien: jug })).toMatch(/Máster/);
      expect(motivoAccion(e0, { ...c, quien: dm })).toBeNull();
    }
  });

  it('se crean preparadas o a la vista, con su mapa de Recursos', () => {
    let e = hacer(conMapa, { tipo: 'crear-escena', escenaId: 'a', nombre: '  Cripta  ', carpeta: 'Capítulo 1', mapaId: 'm1' });
    expect(e.escenas).toEqual([{ id: 'a', nombre: 'Cripta', carpeta: 'Capítulo 1', mapaId: 'm1', creada: 1000, actualizada: 1000 }]);
    expect(mapaDe(e, e.escenas![0])?.id).toBe('m1');
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Taberna', visible: true });
    expect(e.escenas![1].visible).toBe(true);
    expect(() => hacer(e, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Otra' })).toThrow('ya existe');
    expect(() => hacer(e, { tipo: 'crear-escena', escenaId: 'c', nombre: '   ' })).toThrow('nombre');
    expect(() => hacer(e, { tipo: 'crear-escena', escenaId: 'c', nombre: 'X', mapaId: 'no-hay' })).toThrow('Recursos');
  });

  it('los jugadores no reciben las escenas preparadas; el DM, todas', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Emboscada' });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Camino', visible: true });
    const ids = (esDm: boolean) => filasPara(repartir(e).filter((f) => f.t === 'escenas'), { esDm, personajes: [pj1.id] }).map((f) => f.id);
    expect(ids(false)).toEqual(['b']);
    expect(ids(true)).toEqual(['a', 'b']);
    // Ir y volver de tablas no pierde nada (orden, escena activa)
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b' });
    const vuelta = juntar(repartir(e));
    expect(vuelta.escenas).toEqual(e.escenas);
    expect(vuelta.mesa).toEqual(e.mesa);
  });

  it('editar, duplicar (preparada, detrás de la original) y ordenar', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Torre' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'b', cambios: { nombre: 'Torre negra', carpeta: 'Final' } });
    expect(e.escenas![1]).toMatchObject({ nombre: 'Torre negra', carpeta: 'Final' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'b', cambios: { carpeta: '' } });
    expect(e.escenas![1].carpeta).toBeUndefined();
    e = hacer(e, { tipo: 'duplicar-escena', escenaId: 'a', copiaId: 'a2' });
    expect(e.escenas!.map((x) => x.id)).toEqual(['a', 'a2', 'b']);
    expect(e.escenas![1]).toMatchObject({ nombre: 'Cripta (copia)' });
    expect(e.escenas![1].visible).toBeUndefined();
    e = hacer(e, { tipo: 'ordenar-escenas', orden: ['b', 'a'] });
    expect(e.escenas!.map((x) => x.id)).toEqual(['b', 'a', 'a2']);
  });

  it('llevar al grupo o a uno solo a otra escena; la preparada pasa a la vista', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Pueblo', visible: true });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Sueño' });
    expect(escenaDe(e, pj1.id)).toBeUndefined();
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'a' });
    expect(escenaDe(e, pj1.id)?.id).toBe('a');
    expect(escenaDe(e)?.id).toBe('a');
    // Solo pj1 al sueño
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b', personajes: [pj1.id] });
    expect(e.escenas!.find((x) => x.id === 'b')?.visible).toBe(true);
    expect(escenaDe(e, pj1.id)?.id).toBe('b');
    expect(escenaDe(e, pj2.id)?.id).toBe('a');
    // No se puede esconder mientras alguien está en ella
    expect(() => hacer(e, { tipo: 'editar-escena', escenaId: 'b', cambios: { visible: false } })).toThrow('llévalos');
    // Vuelve con el grupo
    e = hacer(e, { tipo: 'activar-escena', escenaId: null, personajes: [pj1.id] });
    expect(e.mesa).toEqual({ activa: 'a' });
    // Llevar al grupo entero borra a quien estuviera aparte
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b', personajes: [pj2.id] });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b' });
    expect(e.mesa).toEqual({ activa: 'b' });
  });

  it('borrar una escena la quita de la mesa', () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'A', visible: true });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'B', visible: true });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'a' });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b', personajes: [pj1.id] });
    e = hacer(e, { tipo: 'borrar-escena', escenaId: 'a' });
    expect(e.mesa).toEqual({ jugadores: { [pj1.id]: 'b' } });
    e = hacer(e, { tipo: 'borrar-escena', escenaId: 'b' });
    expect(e.mesa).toBeUndefined();
    expect(e.escenas).toBeUndefined();
  });

  it('se puede deshacer, también llevar al grupo', () => {
    const e1 = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'A', visible: true });
    const a = accion({ tipo: 'activar-escena', escenaId: 'a' }, dm, 2000);
    expect(DESHACIBLES.has(a.tipo)).toBe(true);
    const e2 = aplicarAccion(e1, a);
    const h = huella(e1, e2);
    expect(h.some((c) => c.t === 'party' && c.fila === 'mesa')).toBe(true);
    expect(h.some((c) => c.t === 'escenas')).toBe(false);
  });
});

describe('cuadrícula de la escena (M-1c)', () => {
  it('se cambia campo a campo; el desplazamiento queda dentro de una casilla', () => {
    let e = hacer(conMapa, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', mapaId: 'm1' });
    expect(cuadriculaDe(e.escenas![0], mapa)).toEqual({ px: 100, dx: 0, dy: 0, grosor: 1, opacidad: 0.45, color: 'negro' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { px: 64, dx: 150, dy: -10 } } });
    expect(e.escenas![0].cuadricula).toEqual({ px: 64, dx: 22, dy: 54 });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { color: 'laton', grosor: 2 } } });
    expect(e.escenas![0].cuadricula).toEqual({ px: 64, dx: 22, dy: 54, color: 'laton', grosor: 2 });
    // Volver a lo de siempre: quitar el tamaño propio
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { px: null } } });
    expect(cuadriculaDe(e.escenas![0], mapa).px).toBe(100);
    expect(() => hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { px: 3 } } })).toThrow('entre');
    expect(() => hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { cuadricula: { opacidad: 2 } } })).toThrow('opacidad');
    expect(motivoCuadricula({ color: 'verde' as never })).toMatch('color');
  });

  it('sin mapa, de latón y suave', () => {
    expect(cuadriculaDe(undefined)).toMatchObject({ px: 70, color: 'laton', opacidad: 0.16 });
  });

  it('alinear con una casilla marcada en el mapa (en cualquier sentido)', () => {
    expect(alinearCon({ x: 210, y: 150, ancho: 64, alto: 66 })).toEqual({ px: 65, dx: 15, dy: 20 });
    expect(alinearCon({ x: 274, y: 216, ancho: -64, alto: -66 })).toEqual({ px: 65, dx: 15, dy: 20 });
    expect(alinearCon({ x: 0, y: 0, ancho: 2, alto: 2 })).toBeNull();
  });
});

describe('ayudas de las escenas', () => {
  it('carpetas: las sueltas primero, luego cada carpeta en el orden de sus escenas', () => {
    const x = (id: string, carpeta?: string) => ({ id, nombre: id, creada: 0, actualizada: 0, ...(carpeta ? { carpeta } : {}) });
    expect(porCarpetas([x('a', 'Z'), x('b'), x('c', 'Y'), x('d', 'Z')]).map((g) => [g.carpeta, g.escenas.map((y) => y.id)]))
      .toEqual([['', ['b']], ['Z', ['a', 'd']], ['Y', ['c']]]);
  });

  it('el nombre de la copia no se repite', () => {
    expect(nombreCopia('Cripta', ['Cripta'])).toBe('Cripta (copia)');
    expect(nombreCopia('Cripta', ['Cripta', 'Cripta (copia)', 'Cripta (copia 2)'])).toBe('Cripta (copia 3)');
  });
});

describe('cambiar de escena no quita «Parar el movimiento»', () => {
  const dos = () => {
    let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Taberna', visible: true });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'a' });
    return hacer(e, { tipo: 'pausar-mesa', pausa: true });
  };

  it('llevar al grupo a otra escena la mantiene parada', () => {
    const e = hacer(dos(), { tipo: 'activar-escena', escenaId: 'b' });
    expect(e.mesa).toEqual({ activa: 'b', pausa: true });
  });

  it('separar o devolver a un personaje la mantiene parada', () => {
    let e = hacer(dos(), { tipo: 'activar-escena', escenaId: 'b', personajes: [pj1.id] });
    expect(e.mesa).toEqual({ activa: 'a', jugadores: { [pj1.id]: 'b' }, pausa: true });
    e = hacer(e, { tipo: 'retirar-de-escena', personajes: [pj2.id] });
    expect(e.mesa?.pausa).toBe(true);
    e = hacer(e, { tipo: 'retirar-de-escena', personajes: [pj1.id] });
    expect(e.mesa?.pausa).toBe(true);
  });
});

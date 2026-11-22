import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { porCarpetas, puedeVerDocumento } from './diario';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Documento, Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const doc = (id: string, compartido: Documento['compartido'], extra: Partial<Documento> = {}): Documento =>
  ({ id, titulo: `Doc ${id}`, texto: `SECRETO-${id}`, compartido, creado: 0, actualizado: 0, ...extra });
const hacer = (e: Estado, d: Documento) => aplicarAccion(e, accion({ tipo: 'guardar-documento', documento: d }, dm));

describe('el diario (A4.1)', () => {
  it('solo el DM escribe y borra', () => {
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'x' };
    expect(motivoAccion(e0, { tipo: 'guardar-documento', documento: doc('a', 'todos'), quien: jug })).toBe('Solo el DM escribe el diario');
    expect(motivoAccion(e0, { tipo: 'borrar-documento', documentoId: 'a', quien: jug })).not.toBeNull();
  });

  it('guardar crea y luego cambia sin perder cuándo se creó; limpia carpeta y lista vacía', () => {
    let e = aplicarAccion(e0, accion({ tipo: 'guardar-documento', documento: doc('a', [], { carpeta: '  Lugares ', titulo: '  Phandalin ' }) }, dm, 1000));
    expect(e.documentos![0]).toMatchObject({ titulo: 'Phandalin', carpeta: 'Lugares', compartido: 'nadie', creado: 1000, actualizado: 1000 });
    e = aplicarAccion(e, accion({ tipo: 'guardar-documento', documento: { ...e.documentos![0], texto: 'otro', carpeta: '' } }, dm, 2000));
    expect(e.documentos![0]).toMatchObject({ creado: 1000, actualizado: 2000, texto: 'otro' });
    expect(e.documentos![0].carpeta).toBeUndefined();
    e = aplicarAccion(e, accion({ tipo: 'borrar-documento', documentoId: 'a' }, dm));
    expect(e.documentos).toEqual([]);
  });

  it('rechaza lo que no vale', () => {
    expect(() => hacer(e0, doc('a', 'todos', { titulo: ' ' }))).toThrow('título');
    expect(() => hacer(e0, doc('a', ['nadie-existe']))).toThrow('ya no está');
  });

  it('cada uno ve lo compartido con todos y con sus personajes; el DM, todo', () => {
    expect(puedeVerDocumento(doc('a', 'nadie'), true, [])).toBe(true);
    expect(puedeVerDocumento(doc('a', 'todos'), false, [])).toBe(true);
    expect(puedeVerDocumento(doc('a', [pj1.id]), false, [pj1.id])).toBe(true);
    expect(puedeVerDocumento(doc('a', [pj1.id]), false, [pj2.id])).toBe(false);
    expect(puedeVerDocumento(doc('a', 'nadie'), false, [pj1.id])).toBe(false);
  });

  it('con tablas, el servidor no le manda a nadie lo que no puede ver (ni el texto)', () => {
    let e = hacer(e0, doc('todos', 'todos'));
    e = hacer(e, doc('suyo', [pj1.id, pj2.id]));
    e = hacer(e, doc('nadie', 'nadie'));
    const json = (pjs: string[], esDm = false) => JSON.stringify(filasPara(repartir(e), { esDm, personajes: pjs }));
    expect(json([pj1.id])).toContain('SECRETO-todos');
    expect(json([pj1.id])).toContain('SECRETO-suyo');
    expect(json([pj1.id])).not.toContain('SECRETO-nadie');
    expect(json(['otro'])).not.toContain('SECRETO-suyo');
    expect(json([], true)).toContain('SECRETO-nadie');
    // Y vuelve igual al juntar las filas
    expect(juntar(repartir(e)).documentos).toEqual(JSON.parse(JSON.stringify(e.documentos)));
  });

  it('por carpetas, en orden y los sin carpeta al final', () => {
    const r = porCarpetas([doc('b', 'todos', { titulo: 'Zeta' }), doc('c', 'todos', { titulo: 'Alfa', carpeta: 'PNJ' }), doc('d', 'todos', { titulo: 'Beta', carpeta: 'Lugares' })]);
    expect(r.map((x) => x.carpeta)).toEqual(['Lugares', 'PNJ', null]);
  });
});

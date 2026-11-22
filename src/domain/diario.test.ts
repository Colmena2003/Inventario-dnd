import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { compartidoNota, notaNueva, porCarpetas, puedeVerDocumento } from './diario';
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
  it('un jugador no escribe ni borra los documentos del DM', () => {
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'x' };
    expect(motivoAccion(e0, { tipo: 'guardar-documento', documento: doc('a', 'todos'), quien: jug })).toBe('Tus notas del diario van con tu personaje');
    const e = hacer(e0, doc('a', 'todos'));
    expect(motivoAccion(e, { tipo: 'guardar-documento', documento: { ...doc('a', 'todos'), autor: pj1.id }, quien: jug })).toMatch('no es tuyo');
    expect(motivoAccion(e, { tipo: 'borrar-documento', documentoId: 'a', quien: jug })).toMatch('no es tuyo');
  });

  it('un jugador apunta sus notas, para él o para toda la party, y solo cambia las suyas', () => {
    const jug1: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
    const jug2: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Dos' };
    const nota = notaNueva(pj1.id, 'n1');
    expect(nota).toMatchObject({ autor: pj1.id, compartido: [pj1.id] });
    const conTitulo = { ...nota, titulo: 'Pistas', texto: 'El posadero miente' };
    expect(motivoAccion(e0, { tipo: 'guardar-documento', documento: conTitulo, quien: jug1 })).toBeNull();
    let e = aplicarAccion(e0, accion({ tipo: 'guardar-documento', documento: conTitulo }, jug1));
    // Para él solo: el otro jugador no la ve; el DM, sí
    const lector = (pjs: string[], esDm = false) => filasPara(repartir(e).filter((f) => f.t === 'documentos'), { esDm, personajes: pjs }).map((f) => f.id);
    expect(lector([pj1.id])).toEqual(['n1']);
    expect(lector([pj2.id])).toEqual([]);
    expect(lector([], true)).toEqual(['n1']);
    // La comparte con toda la party
    e = aplicarAccion(e, accion({ tipo: 'guardar-documento', documento: { ...e.documentos![0], compartido: compartidoNota(pj1.id, 'todos') } }, jug1));
    expect(lector([pj2.id])).toEqual(['n1']);
    // El otro jugador no la cambia ni la borra; tampoco se la puede quedar
    expect(motivoAccion(e, { tipo: 'guardar-documento', documento: { ...e.documentos![0], texto: 'x' }, quien: jug2 })).toMatch('no es tuyo');
    expect(motivoAccion(e, { tipo: 'guardar-documento', documento: { ...e.documentos![0], autor: pj2.id }, quien: jug2 })).toMatch('no es tuyo');
    expect(motivoAccion(e, { tipo: 'borrar-documento', documentoId: 'n1', quien: jug2 })).toMatch('no es tuyo');
    // Ni compartirla con otro personaje suelto, ni subir un recurso
    expect(motivoAccion(e0, { tipo: 'guardar-documento', documento: { ...conTitulo, compartido: [pj2.id] }, quien: jug1 })).toMatch('para ti o para toda la party');
    expect(motivoAccion(e0, { tipo: 'guardar-documento', documento: { ...conTitulo, recurso: { tipo: 'mapa' } as Documento['recurso'] }, quien: jug1 })).toMatch('recursos');
    // Quien la escribió la borra
    expect(motivoAccion(e, { tipo: 'borrar-documento', documentoId: 'n1', quien: jug1 })).toBeNull();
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

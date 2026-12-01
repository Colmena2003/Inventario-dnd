import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { columnasDocumento, guardarDocumento, puedeVerDocumento } from './diario';
import { escenaDelEspectador, mapaDe } from './escenas';
import { migrar } from './objetos';
import { nuevoRecurso } from './recursos';
import { repartir } from './tablas';
import type { Documento, Estado } from './tipos';

// Tres personajes, para contar quién está en cada escena
const base = migrar(estadoInicial());
const e0: Estado = { ...base, personajes: base.personajes.slice(0, 3) };
const [pj1, pj2, pj3] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

const mapa = (id: string, compartido: Documento['compartido']): Documento => ({
  id, titulo: 'Bosque', texto: '', imagenUrl: `https://x/${id}.webp`, compartido, creado: 0, actualizado: 0,
  recurso: { tipo: 'mapa', ancho: 1400, alto: 1050 },
});
const retrato = (id: string): Documento => ({ ...mapa(id, 'nadie'), recurso: { tipo: 'retrato', ancho: 400, alto: 400 } });

describe('los mapas los ve siempre toda la party (2026-12-01: los jugadores veían la escena vacía)', () => {
  it('un mapa escondido de antes llega igual a los jugadores; un retrato escondido, no', () => {
    expect(puedeVerDocumento(mapa('m', 'nadie'), false, [pj1.id])).toBe(true);
    expect(columnasDocumento(mapa('m', 'nadie'))).toEqual({ acceso: 'observador', para: null });
    expect(puedeVerDocumento(retrato('r'), false, [pj1.id])).toBe(false);
    expect(columnasDocumento(retrato('r')).acceso).toBe('ninguno');
  });

  it('el jugador recibe la fila del mapa de su escena y la escena sale con su mapa', () => {
    let e: Estado = { ...e0, documentos: [mapa('m', 'nadie')] };
    e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true, mapaId: 'm' });
    const filas = filasPara(repartir(e), { esDm: false, personajes: [pj1.id] });
    expect(filas.some((f) => f.t === 'documentos' && f.id === 'm')).toBe(true);
    expect(mapaDe(e, e.escenas![0])?.id).toBe('m');
  });

  it('al guardarlo o importarlo, un mapa queda para todos; lo demás se importa escondido', () => {
    expect(guardarDocumento(e0, mapa('m', 'nadie')).documentos![0].compartido).toBe('todos');
    expect(nuevoRecurso('a', 'mapa.png', 'https://x/a', { ancho: 2000, alto: 1500 }, { ancho: 2000, alto: 1500 }).compartido).toBe('todos');
    expect(nuevoRecurso('b', 'cara.png', 'https://x/b', { ancho: 300, alto: 300 }, { ancho: 300, alto: 300 }).compartido).toBe('nadie');
  });

  it('«ensenar-mapas» comparte los mapas escondidos de antes y deja lo demás como estaba; solo lo hace el Máster', () => {
    const e = hacer({ ...e0, documentos: [mapa('m', 'nadie'), mapa('m2', [pj1.id]), retrato('r')] }, { tipo: 'ensenar-mapas' });
    expect(e.documentos!.map((d) => d.compartido)).toEqual(['todos', 'todos', 'nadie']);
    const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
    expect(motivoAccion(e, accion({ tipo: 'ensenar-mapas' }, jugador, 1000))).toMatch('Máster');
  });
});

describe('el espectador ve la escena con más personajes', () => {
  function tresEscenas(): Estado {
    let e = e0;
    for (const id of ['a', 'b', 'c']) e = hacer(e, { tipo: 'crear-escena', escenaId: id, nombre: id.toUpperCase(), visible: true });
    return e;
  }

  it('va adonde están la mayoría, aunque el grupo esté en otra', () => {
    let e = hacer(tresEscenas(), { tipo: 'activar-escena', escenaId: 'a' });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b', personajes: [pj1.id, pj2.id] });
    expect(escenaDelEspectador(e)?.id).toBe('b');
  });

  it('con empate, la del grupo; sin nadie en ninguna, la del grupo', () => {
    let e = hacer(tresEscenas(), { tipo: 'activar-escena', escenaId: 'a' });
    e = hacer(e, { tipo: 'activar-escena', escenaId: 'b', personajes: [pj1.id] });
    const sinTercero = { ...e, personajes: [pj1, pj2] };
    expect(escenaDelEspectador(sinTercero)?.id).toBe('a');
    expect(escenaDelEspectador({ ...e, personajes: [] })?.id).toBe('a');
  });

  it('no se va a una escena preparada (no está a la vista)', () => {
    let e = hacer(tresEscenas(), { tipo: 'activar-escena', escenaId: 'a' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'c', cambios: { visible: false } });
    e = { ...e, mesa: { ...e.mesa, jugadores: { [pj1.id]: 'c', [pj2.id]: 'c', [pj3.id]: 'c' } } };
    expect(escenaDelEspectador(e)?.id).toBe('a');
  });
});

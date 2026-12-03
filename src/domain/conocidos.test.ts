import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES_CONOCIDOS, esAccionConocidos, TIPOS_CONOCIDOS } from './accionesConocidos';
import {
  conocidoDesdePnj, conocidosPara, limpiarDatosPnj, relacionesHacia, relacionesVisibles, sugerencias, type Conocido, type PnjParaPasar,
} from './conocidos';
import { DESHACIBLES, esSecreto, huella, motivoDeshacer, restaurar } from './deshacer';
import { migrar } from './objetos';
import { conRegistro, pnjParaPasar, pnjSimple } from './pnj';
import { juntar, repartir } from './tablas';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const uno: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const dos: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Dos' };
const miron: Quien = { rol: { tipo: 'espectador' }, actor: 'Espectador' };
let reloj = 1000;
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const por = (e: Estado, id: string) => e.conocidos?.find((c) => c.id === id);

const osric: PnjParaPasar = {
  id: 'pnj-osric', nombre: 'Osric Valdemar', cargo: 'Alcalde', region: 'Costa del Norte', faccion: 'Consejo de Mercaderes',
  estado: 'vivo', actitud: 'amistosa', notas: 'Nos contrató', juego: 'Humano · Noble 3',
  relaciones: [{ tipo: 'Padre de', con: 'pnj-liesl' }, { tipo: 'Le debe dinero a', con: 'pnj-brann' }],
};

describe('Registro de PNJ: pasar del Máster a la party', () => {
  it('lo básico va siempre; el resto, solo las partes elegidas', () => {
    const c = conocidoDesdePnj(osric, []);
    expect(c).toMatchObject({ nombre: 'Osric Valdemar', cargo: 'Alcalde', origen: 'pnj-osric' });
    expect(c.region).toBeUndefined();
    expect(c.relaciones).toBeUndefined();
    expect(c.notas).toBeUndefined();
    expect(c.juego).toBeUndefined();
    const todo = conocidoDesdePnj(osric, ['lugar', 'relaciones', 'notas', 'estado', 'juego']);
    expect(todo).toMatchObject({ region: 'Costa del Norte', faccion: 'Consejo de Mercaderes', estado: 'vivo', actitud: 'amistosa', notas: 'Nos contrató', juego: 'Humano · Noble 3' });
    expect(todo.relaciones).toHaveLength(2);
  });

  it('al volver a pasarlo se conserva lo de la party: sus notas, sus relaciones y no se repiten las notas', () => {
    const antes: Conocido = {
      ...conocidoDesdePnj(osric, ['notas']), id: 'k1', creada: 1, actualizada: 1,
      notasParty: [{ id: 'n', autor: pj1.id, texto: 'Sospechoso', fecha: 1 }], relaciones: [{ tipo: 'Amigo de', con: 'k-tabernera' }],
    };
    const otra = conocidoDesdePnj(osric, ['notas', 'relaciones'], antes);
    expect(otra.notasParty).toEqual(antes.notasParty);
    expect(otra.notas).toBe('Nos contrató');
    expect(otra.relaciones?.map((r) => r.con)).toEqual(['pnj-liesl', 'pnj-brann', 'k-tabernera']);
  });

  it('las notas secretas del Máster no pasan nunca', () => {
    const r = pnjSimple('Brann', { datos: { cargo: 'Prestamista', notas: 'Presta a todos' }, notasDm: 'ES-EL-TRAIDOR' });
    if ('motivo' in r) throw new Error(r.motivo);
    const pasar = pnjParaPasar('pnj-brann', r.ficha);
    expect(JSON.stringify(conocidoDesdePnj(pasar, ['lugar', 'relaciones', 'notas', 'estado', 'juego']))).not.toContain('ES-EL-TRAIDOR');
  });

  it('un PNJ sin ficha de juego necesita nombre, y al darle ficha conserva lo que sabe el Máster', () => {
    expect(pnjSimple('   ')).toEqual({ motivo: 'Ponle un nombre' });
    const r = pnjSimple(' Liesl ', { datos: { region: '  Puertoniebla ', relaciones: [{ tipo: '', con: 'x' }] }, notasDm: '  ' });
    if ('motivo' in r) throw new Error(r.motivo);
    expect(r.ficha).toEqual({ via: 'simple', nombre: 'Liesl', datos: { region: 'Puertoniebla' } });
    const conFicha = conRegistro({ via: 'mano', nombre: 'Liesl', personaje: pj1, equipo: [] }, { datos: { region: 'Puertoniebla' }, notasDm: 'Es espía' });
    expect(conFicha).toMatchObject({ datos: { region: 'Puertoniebla' }, notasDm: 'Es espía' });
  });

  it('limpia los datos: sin vacíos, sin relaciones repetidas y sin estados inventados', () => {
    expect(limpiarDatosPnj({
      cargo: ' ', region: ' Norte ', estado: 'zombi' as never,
      relaciones: [{ tipo: 'Rival de', con: 'a' }, { tipo: 'rival de ', con: 'a' }, { tipo: 'Hija de', con: '' }],
    })).toEqual({ region: 'Norte', relaciones: [{ tipo: 'Rival de', con: 'a' }] });
  });

  it('sugiere regiones sin repetir por mayúsculas o acentos', () => {
    expect(sugerencias(['Puertoniebla', 'puertoniebla ', undefined, 'Ávila', 'avila', ''])).toEqual(['Ávila', 'Puertoniebla']);
  });
});

describe('Registro de PNJ: relaciones', () => {
  const lista: Conocido[] = [
    { ...conocidoDesdePnj(osric, ['relaciones']), id: 'k-osric', creada: 0, actualizada: 0 },
    { id: 'k-liesl', nombre: 'Liesl', origen: 'pnj-liesl', creada: 0, actualizada: 0 },
    { id: 'k-tab', nombre: 'Tabernera', relaciones: [{ tipo: 'Amiga de', con: 'k-liesl' }], creada: 0, actualizada: 0 },
  ];

  it('solo se enseñan las que llevan a alguien que la party conoce', () => {
    expect(relacionesVisibles(lista[0], lista).map((r) => `${r.tipo} ${r.quien.nombre}`)).toEqual(['Padre de Liesl']);
  });

  it('y desde el otro lado: quién tiene relación con ella', () => {
    expect(relacionesHacia(lista[1], lista).map((r) => `${r.quien.nombre} · ${r.tipo}`)).toEqual(['Osric Valdemar · Padre de', 'Tabernera · Amiga de']);
  });

  it('la de alguien que aún no conocen aparece sola cuando el Máster lo pasa', () => {
    const conBrann = [...lista, { id: 'k-brann', nombre: 'Brann', origen: 'pnj-brann', creada: 0, actualizada: 0 }];
    expect(relacionesVisibles(lista[0], conBrann).map((r) => r.quien.nombre)).toEqual(['Liesl', 'Brann']);
  });
});

describe('Registro de PNJ: acciones y permisos', () => {
  const base = hacer(e0, { tipo: 'crear-conocido', conocidoId: 'k1', datos: { ...conocidoDesdePnj(osric, ['lugar']), nombre: 'Osric Valdemar' } });

  it('todas sus acciones se reconocen y se pueden deshacer', () => {
    for (const t of DESHACIBLES_CONOCIDOS) {
      expect(TIPOS_CONOCIDOS.has(t), t).toBe(true);
      expect(DESHACIBLES.has(t), t).toBe(true);
    }
    expect(esAccionConocidos({ tipo: 'crear-marca' })).toBe(false);
  });

  it('el Máster pasa un PNJ, y no dos veces el mismo', () => {
    expect(por(base, 'k1')).toMatchObject({ nombre: 'Osric Valdemar', origen: 'pnj-osric', creadoPor: 'dm', region: 'Costa del Norte' });
    expect(() => hacer(base, { tipo: 'crear-conocido', conocidoId: 'k2', datos: { nombre: 'Otro', origen: 'pnj-osric' } })).toThrow(/ya está/);
  });

  it('un jugador apunta a alguien firmado con su personaje, pero no pone lo que es del Máster', () => {
    const e = hacer(base, { tipo: 'crear-conocido', conocidoId: 'kj', datos: { nombre: ' Tabernera ', origen: 'pnj-x', juego: 'Dragón', loVen: [pj1.id] } }, uno);
    expect(por(e, 'kj')).toEqual({ id: 'kj', nombre: 'Tabernera', creadoPor: pj1.id, creada: expect.any(Number), actualizada: expect.any(Number) });
  });

  it('un jugador cambia lo que se sabe de un PNJ del Máster sin tocar su origen ni su raza', () => {
    const conJuego = hacer(base, { tipo: 'editar-conocido', conocidoId: 'k1', datos: { nombre: 'Osric Valdemar', origen: 'pnj-osric', juego: 'Humano' } });
    const e = hacer(conJuego, { tipo: 'editar-conocido', conocidoId: 'k1', datos: { nombre: 'Osric', cargo: 'Alcalde corrupto' } }, dos);
    expect(por(e, 'k1')).toMatchObject({ nombre: 'Osric', cargo: 'Alcalde corrupto', origen: 'pnj-osric', juego: 'Humano' });
  });

  it('solo borra quien apuntó; lo que pasó el Máster, solo el Máster', () => {
    const e = hacer(base, { tipo: 'crear-conocido', conocidoId: 'kj', datos: { nombre: 'Tabernera' } }, uno);
    expect(motivoAccion(e, accion({ tipo: 'borrar-conocido', conocidoId: 'kj' }, dos, 1))).toMatch(/quien la apuntó/);
    expect(motivoAccion(e, accion({ tipo: 'borrar-conocido', conocidoId: 'k1' }, uno, 1))).toMatch(/Máster/);
    expect(por(hacer(e, { tipo: 'borrar-conocido', conocidoId: 'kj' }, uno), 'kj')).toBeUndefined();
    expect(por(hacer(e, { tipo: 'borrar-conocido', conocidoId: 'kj' }), 'kj')).toBeUndefined();
  });

  it('notas firmadas: cada uno borra las suyas', () => {
    const e = hacer(base, { tipo: 'nota-conocido', conocidoId: 'k1', notaId: 'n1', texto: ' Sospechoso ' }, uno);
    expect(por(e, 'k1')?.notasParty).toEqual([{ id: 'n1', autor: pj1.id, texto: 'Sospechoso', fecha: expect.any(Number) }]);
    expect(motivoAccion(e, accion({ tipo: 'borrar-nota-conocido', conocidoId: 'k1', notaId: 'n1' }, dos, 1))).toMatch(/otro/);
    expect(por(hacer(e, { tipo: 'borrar-nota-conocido', conocidoId: 'k1', notaId: 'n1' }, uno), 'k1')?.notasParty).toBeUndefined();
    expect(() => hacer(e, { tipo: 'nota-conocido', conocidoId: 'k1', notaId: 'n2', texto: '  ' }, uno)).toThrow(/Escribe/);
  });

  it('quién lo ve lo decide el Máster; el espectador solo mira', () => {
    expect(motivoAccion(base, accion({ tipo: 'quien-ve-conocido', conocidoId: 'k1', loVen: [pj1.id] }, uno, 1))).toMatch(/Máster/);
    expect(motivoAccion(base, accion({ tipo: 'crear-conocido', conocidoId: 'x', datos: { nombre: 'x' } }, miron, 1))).not.toBeNull();
    const e = hacer(base, { tipo: 'quien-ve-conocido', conocidoId: 'k1', loVen: [pj1.id, pj1.id, 'no-existe'] });
    expect(por(e, 'k1')?.loVen).toEqual([pj1.id]);
    expect(por(hacer(e, { tipo: 'quien-ve-conocido', conocidoId: 'k1', loVen: [] }), 'k1')?.loVen).toBeUndefined();
  });

  it('lo que solo ve un personaje no le llega a los demás (también por el servidor de mentira)', () => {
    const e = hacer(base, { tipo: 'quien-ve-conocido', conocidoId: 'k1', loVen: [pj1.id] });
    expect(conocidosPara(e, false, [pj2.id])).toEqual([]);
    expect(conocidosPara(e, false, [pj1.id])).toHaveLength(1);
    expect(conocidosPara(e, true, [])).toHaveLength(1);
    expect(motivoAccion(e, accion({ tipo: 'nota-conocido', conocidoId: 'k1', notaId: 'n', texto: 'x' }, dos, 1))).toMatch(/ya no está/);
    const filas = filasPara(repartir(e), { esDm: false, personajes: [pj2.id] });
    expect(juntar(filas).conocidos).toBeUndefined();
    expect(juntar(filasPara(repartir(e), { esDm: false, personajes: [pj1.id] })).conocidos?.[0]?.id).toBe('k1');
  });

  it('se deshace, y el deshacer respeta lo del Máster y lo secreto', () => {
    const e = hacer(base, { tipo: 'crear-conocido', conocidoId: 'kj', datos: { nombre: 'Tabernera' } }, uno);
    const c = huella(base, e);
    expect(motivoDeshacer(e, uno.rol, c)).toBeNull();
    expect(motivoDeshacer(e, dos.rol, c)).not.toBeNull();
    expect(por(restaurar(e, c), 'kj')).toBeUndefined();
    const oculto = hacer(base, { tipo: 'quien-ve-conocido', conocidoId: 'k1', loVen: [pj1.id] });
    expect(esSecreto(oculto, huella(base, oculto))).toBe(true);
    expect(motivoDeshacer(oculto, uno.rol, huella(base, oculto))).toMatch(/Máster/);
  });
});

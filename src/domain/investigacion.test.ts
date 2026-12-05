import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES_INVESTIGACION, esAccionInvestigacion, TIPOS_INVESTIGACION } from './accionesInvestigacion';
import { DESHACIBLES, huella, motivoDeshacer, restaurar } from './deshacer';
import { usa } from './herramientas';
import {
  diasDe, textoDia, zonasDe, cordelesDe, cordelesInv, cordelVisto, piezaVista, vistaPieza, curvaCordel, puntoCordel, tMasCercano, giroDe, marcoDe, motivoDatosPieza, piezaInv, piezasDe, puedeCortar, tableroInicial,
  tablerosInv, type DatosPieza,
} from './investigacion';
import { migrar } from './objetos';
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

const nota: DatosPieza = { titulo: '¿El alcalde miente?', sello: { color: 'oro', dibujo: 'interrogacion' } };
const pista: DatosPieza = { titulo: 'Huellas en el muelle', texto: 'Botas grandes y olor a brea.', sello: { color: 'verde', dibujo: 'pergamino' } };
const poner = (piezaId: string, datos: DatosPieza, x = 0, y = 0, pieza: 'nota' | 'pista' = 'nota'): CuerpoAccion =>
  ({ tipo: 'poner-pieza-inv', piezaId, tableroId: 't1', pieza, x, y, datos });

// Un tablero del DM con una nota de Uno y una pista de Dos
const base: Estado = [
  (e: Estado) => hacer(e, { tipo: 'crear-tablero-inv', tableroId: 't1', nombre: '  Trama principal ', color: 'rojo' }),
  (e: Estado) => hacer(e, poner('p1', nota, 100, 100), uno),
  (e: Estado) => hacer(e, poner('p2', pista, 400, 120, 'pista'), dos),
].reduce((e, f) => f(e), e0);

describe('Tablero de investigación: herramienta y acciones', () => {
  it('es una herramienta opcional, encendida por defecto y que el DM puede apagar', () => {
    expect(usa(e0, 'investigacion')).toBe(true);
    const sin = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, herramientas: { ...e0.party.reglas?.herramientas, investigacion: false } } } } as Estado;
    expect(usa(sin, 'investigacion')).toBe(false);
  });

  it('todas sus acciones se reconocen y se pueden deshacer', () => {
    for (const t of DESHACIBLES_INVESTIGACION) {
      expect(TIPOS_INVESTIGACION.has(t), t).toBe(true);
      expect(DESHACIBLES.has(t), t).toBe(true);
    }
    for (const tipo of ['mover-objeto', 'poner-marca', 'cambiar-pv']) expect(esAccionInvestigacion({ tipo })).toBe(false);
  });

  it('cualquiera que juegue crea tableros, firmados; el espectador solo mira', () => {
    expect(tablerosInv(base)).toEqual([expect.objectContaining({ id: 't1', nombre: 'Trama principal', color: 'rojo', autor: 'dm' })]);
    const c: CuerpoAccion = { tipo: 'crear-tablero-inv', tableroId: 't2', nombre: 'Facciones', color: 'azul' };
    expect(tablerosInv(hacer(base, c, uno)).find((x) => x.id === 't2')?.autor).toBe(pj1.id);
    expect(motivoAccion(base, { ...c, quien: miron })).toMatch(/espectador/);
    expect(() => hacer(base, { ...c, nombre: ' ' } as CuerpoAccion)).toThrow('nombre');
    // Repetir la misma acción no lo duplica
    expect(tablerosInv(hacer(base, { tipo: 'crear-tablero-inv', tableroId: 't1', nombre: 'Otro', color: 'gris' }))).toHaveLength(1);
    expect(tableroInicial(base, 'no-esta')?.id).toBe('t1');
  });

  it('cada pieza va firmada y solo la cambia quien la puso (o el DM); moverla, cualquiera', () => {
    expect(piezaInv(base, 'p1')).toMatchObject({ autor: pj1.id, tipo: 'nota', x: 100, y: 100, titulo: '¿El alcalde miente?' });
    const editar: CuerpoAccion = { tipo: 'editar-pieza-inv', piezaId: 'p1', cambios: { titulo: 'El alcalde miente' } };
    expect(motivoAccion(base, { ...editar, quien: dos })).toMatch(/de .*solo lo cambia quien lo puso/);
    expect(piezaInv(hacer(base, editar, uno), 'p1')?.titulo).toBe('El alcalde miente');
    expect(piezaInv(hacer(base, editar, dm), 'p1')?.titulo).toBe('El alcalde miente');
    expect(motivoAccion(base, { tipo: 'quitar-pieza-inv', piezaId: 'p1', quien: dos })).not.toBeNull();
    // Mover lo de otro sí, salvo bloqueado (ni el DM: hay que desbloquear antes)
    expect(piezaInv(hacer(base, { tipo: 'mover-pieza-inv', piezaId: 'p1', x: 5, y: 6 }, dos), 'p1')).toMatchObject({ x: 5, y: 6 });
    const bloq = hacer(base, { tipo: 'bloquear-pieza-inv', piezaId: 'p1', bloqueada: true }, uno);
    expect(motivoAccion(bloq, { tipo: 'mover-pieza-inv', piezaId: 'p1', x: 1, y: 1, quien: dos })).toMatch(/bloqueado/);
    expect(() => hacer(bloq, { tipo: 'mover-pieza-inv', piezaId: 'p1', x: 1, y: 1 })).toThrow('bloqueado');
    expect(motivoAccion(base, { tipo: 'bloquear-pieza-inv', piezaId: 'p1', bloqueada: true, quien: dos })).not.toBeNull();
  });

  it('editar solo cambia lo que se elige de la pieza, y una nota no se queda en blanco', () => {
    // Lo que esconde el Máster, la firma o el sitio no se cuelan por «editar»
    const colado = { titulo: 'Otro', oculta: null, loVen: [pj2.id], autor: pj2.id, x: 9, bloqueada: true } as never;
    const p = piezaInv(hacer(hacer(base, { tipo: 'ocultar-pieza-inv', piezaId: 'p1', oculta: 'texto', loVen: null }), { tipo: 'editar-pieza-inv', piezaId: 'p1', cambios: colado }, uno), 'p1')!;
    expect(p).toMatchObject({ titulo: 'Otro', oculta: 'texto', autor: pj1.id, x: 100 });
    expect(p.loVen).toBeUndefined();
    expect(p.bloqueada).toBeUndefined();
    expect(() => hacer(base, { tipo: 'editar-pieza-inv', piezaId: 'p1', cambios: { titulo: '  ' } }, uno)).toThrow('Escribe');
    // La pista sin título sigue valiendo si le queda el texto
    expect(piezaInv(hacer(base, { tipo: 'editar-pieza-inv', piezaId: 'p2', cambios: { titulo: '' } }, dos), 'p2')?.titulo).toBeUndefined();
  });

  it('comprueba lo que se clava', () => {
    expect(motivoDatosPieza('nota', { sello: nota.sello })).toMatch(/Escribe/);
    expect(motivoDatosPieza('imagen', { titulo: 'Retrato', sello: nota.sello })).toMatch(/imagen/);
    expect(motivoDatosPieza('imagen', { imagenUrl: 'javascript:alert(1)', sello: nota.sello })).toMatch(/no vale/);
    expect(motivoDatosPieza('enlace', { sello: nota.sello })).toMatch(/campaña/);
    expect(motivoDatosPieza('nota', { titulo: 'x', sello: { color: 'rosa' as never, dibujo: 'liso' } })).toMatch(/lacre/);
    expect(motivoDatosPieza('nota', { texto: 'x'.repeat(300), sello: nota.sello })).toMatch(/largo/);
    expect(motivoDatosPieza('pista', { texto: 'x'.repeat(300), sello: nota.sello })).toBeNull();
    expect(motivoDatosPieza('sello', { sello: nota.sello })).toBeNull();
    expect(() => hacer(base, poner('p9', nota, 1e9, 0))).toThrow('fuera');
    const enlace = hacer(base, { tipo: 'poner-pieza-inv', piezaId: 'p3', tableroId: 't1', pieza: 'enlace', x: 0, y: 300, datos: { enlace: { tipo: 'personaje', id: pj2.id }, sello: { color: 'azul', dibujo: 'persona' } } }, uno);
    expect(piezaInv(enlace, 'p3')?.enlace).toEqual({ tipo: 'personaje', id: pj2.id });
    // También páginas del Diario y lugares del Atlas
    for (const tipo of ['documento', 'lugar'] as const) expect(motivoDatosPieza('enlace', { enlace: { tipo, id: 'x' }, sello: nota.sello })).toBeNull();
    expect(motivoDatosPieza('enlace', { enlace: { tipo: 'hechizo' as never, id: 'x' }, sello: nota.sello })).toMatch(/no vale/);
  });

  it('un sello suelto lleva nombre y tamaño (mediano si no dice nada)', () => {
    const e = hacer(base, { tipo: 'poner-pieza-inv', piezaId: 's1', tableroId: 't1', pieza: 'sello', x: 0, y: 0, datos: { sello: nota.sello, titulo: 'La noche del robo', tamano: 'grande' } }, uno);
    expect(piezaInv(e, 's1')).toMatchObject({ titulo: 'La noche del robo', tamano: 'grande' });
    const med = hacer(e, { tipo: 'editar-pieza-inv', piezaId: 's1', cambios: { tamano: 'mediano' } }, uno);
    expect(piezaInv(med, 's1')).not.toHaveProperty('tamano');
    expect(motivoDatosPieza('nota', { titulo: 'x', tamano: 'grande', sello: nota.sello })).toMatch(/tamaño/);
    expect(motivoDatosPieza('sello', { titulo: 'x'.repeat(41), sello: nota.sello })).toMatch(/largo/);
  });

  it('el cordel une dos piezas del mismo tablero, una sola vez', () => {
    const atar: CuerpoAccion = { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'rojo', trazos: true, etiqueta: ' ¿Traidor? ' } };
    const e = hacer(base, atar, uno);
    expect(cordelesDe(e, 't1')).toEqual([expect.objectContaining({ id: 'c1', desde: 'p1', hasta: 'p2', color: 'rojo', trazos: true, etiqueta: '¿Traidor?', autor: pj1.id })]);
    expect(() => hacer(e, { ...atar, cordelId: 'c2', desde: 'p2', hasta: 'p1' } as CuerpoAccion)).toThrow('ya están atadas');
    expect(() => hacer(e, { ...atar, cordelId: 'c3', hasta: 'p1' } as CuerpoAccion)).toThrow('distintas');
    expect(() => hacer(e, { ...atar, cordelId: 'c4', hasta: 'no' } as CuerpoAccion)).toThrow('ya no está');
    // Solo quien lo ató lo cambia; lo corta él, el DM o quien puso una de sus piezas
    const editar: CuerpoAccion = { tipo: 'editar-cordel-inv', cordelId: 'c1', cambios: { trazos: false, etiqueta: '' } };
    expect(motivoAccion(e, { ...editar, quien: dos })).not.toBeNull();
    const liso = hacer(e, editar, uno);
    expect(cordelesInv(liso)[0]).not.toHaveProperty('trazos');
    expect(cordelesInv(liso)[0]).not.toHaveProperty('etiqueta');
    expect(puedeCortar(e, cordelesInv(e)[0], dos.rol!)).toBe(true);
    expect(cordelesInv(hacer(e, { tipo: 'cortar-cordel-inv', cordelId: 'c1' }, dos))).toEqual([]);
  });

  it('un extremo del cordel se lleva a otra pieza; solo quien lo ató', () => {
    const e = hacer(hacer(base, { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'rojo' } }, uno), poner('p6', nota, 0, 500), uno);
    const r: CuerpoAccion = { tipo: 'reatar-cordel-inv', cordelId: 'c1', extremo: 'hasta', piezaId: 'p6' };
    expect(cordelesInv(hacer(e, r, uno))[0]).toMatchObject({ desde: 'p1', hasta: 'p6', color: 'rojo' });
    expect(motivoAccion(e, { ...r, quien: dos })).not.toBeNull();
    expect(() => hacer(e, { ...r, piezaId: 'p1' } as CuerpoAccion, uno)).toThrow('distintas');
  });

  it('la etiqueta se mueve a lo largo del cordel, sin salirse de él', () => {
    const e = hacer(base, { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'rojo', etiqueta: 'x' } }, uno);
    expect(cordelesInv(hacer(e, { tipo: 'editar-cordel-inv', cordelId: 'c1', cambios: { pos: 0.2 } }, uno))[0].pos).toBe(0.2);
    expect(cordelesInv(hacer(e, { tipo: 'editar-cordel-inv', cordelId: 'c1', cambios: { pos: 0.5 } }, uno))[0]).not.toHaveProperty('pos');
    expect(() => hacer(e, { tipo: 'editar-cordel-inv', cordelId: 'c1', cambios: { pos: 1 } }, uno)).toThrow('sobre el cordel');
    const a = { x: 0, y: 0 }, b = { x: 400, y: 0 };
    expect(puntoCordel(a, b, 0)).toEqual(a);
    expect(tMasCercano(a, b, { x: 100, y: 40 })).toBeLessThan(0.5);
    expect(tMasCercano(a, b, { x: -500, y: 0 })).toBeCloseTo(0.06);
  });

  it('atar y crear de un gesto: la pieza nueva sale ya atada', () => {
    const e = hacer(base, { ...poner('p4', nota, 300, 400), cordel: { cordelId: 'c5', desde: 'p2', datos: { color: 'natural' } } } as CuerpoAccion, uno);
    expect(piezaInv(e, 'p4')).toBeTruthy();
    expect(cordelesInv(e)).toEqual([expect.objectContaining({ id: 'c5', desde: 'p2', hasta: 'p4' })]);
  });

  it('quitar una pieza se lleva sus cordeles; quitar un tablero, todo lo suyo', () => {
    const e = hacer(hacer(base, { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'natural' } }, dos), { tipo: 'crear-tablero-inv', tableroId: 't2', nombre: 'Otro', color: 'gris' }, uno);
    const sin = hacer(e, { tipo: 'quitar-pieza-inv', piezaId: 'p1' }, uno);
    expect(piezaInv(sin, 'p1')).toBeUndefined();
    expect(cordelesInv(sin)).toEqual([]);
    // Un jugador no quita un tablero con cosas de otros; el DM, sí
    const suyo = hacer(e, { tipo: 'crear-tablero-inv', tableroId: 't3', nombre: 'Mío', color: 'gris' }, dos);
    const conAjeno = hacer(suyo, { tipo: 'poner-pieza-inv', piezaId: 'p8', tableroId: 't3', pieza: 'nota', x: 0, y: 0, datos: nota }, uno);
    expect(motivoAccion(conAjeno, { tipo: 'borrar-tablero-inv', tableroId: 't3', quien: dos })).toMatch(/cosas de otros/);
    const fuera = hacer(e, { tipo: 'borrar-tablero-inv', tableroId: 't1' });
    expect(piezasDe(fuera, 't1')).toEqual([]);
    expect(tablerosInv(fuera).map((x) => x.id)).toEqual(['t2']);
  });

  it('se deshace lo propio, y lo que se movió de otro', () => {
    const e = hacer(base, poner('p5', nota, 10, 10), uno);
    const h = huella(base, e).filter((c) => c.t === 'investigacion');
    expect(motivoDeshacer(e, uno.rol, h)).toBeNull();
    expect(motivoDeshacer(e, dos.rol, h)).toMatch(/otro/);
    expect(piezaInv(restaurar(e, h), 'p5')).toBeUndefined();
    const movida = hacer(base, { tipo: 'mover-pieza-inv', piezaId: 'p1', x: 50, y: 60 }, dos);
    const hm = huella(base, movida);
    expect(motivoDeshacer(movida, dos.rol, hm)).toBeNull();
    expect(piezaInv(restaurar(movida, hm), 'p1')).toMatchObject({ x: 100, y: 100 });
  });

  it('se reparte en filas y vuelve igual', () => {
    const e = hacer(base, { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'azul' } }, uno);
    expect(repartir(e).filter((f) => f.t === 'investigacion').map((f) => f.id)).toEqual(['t1', 'p1', 'p2', 'c1']);
    expect(juntar(repartir(e)).investigacion).toEqual(e.investigacion);
  });
});

describe('Tablero de investigación: la party y el Máster', () => {
  const ultimaNota = (e: Estado) => { const x = e.registro?.[0]; return x && 'texto' in x ? String(x.texto) : ''; };

  it('una pieza pasa de teoría a confirmada o descartada; solo quien la puso, y se cuenta en el registro', () => {
    const c = hacer(base, { tipo: 'estado-pieza-inv', piezaId: 'p1', estado: 'confirmado' }, uno);
    expect(piezaInv(c, 'p1')?.estado).toBe('confirmado');
    expect(ultimaNota(c)).toMatch(/confirmó «¿El alcalde miente\?»/);
    expect(() => hacer(base, { tipo: 'estado-pieza-inv', piezaId: 'p1', estado: 'descartado' }, dos)).toThrow(/Uno|solo lo cambia/);
    const t = hacer(c, { tipo: 'estado-pieza-inv', piezaId: 'p1', estado: 'teoria' }, uno);
    expect(piezaInv(t, 'p1')).not.toHaveProperty('estado');
    expect(ultimaNota(t)).toMatch(/devolvió a teoría/);
    // Lo mismo dos veces no cambia nada
    expect(hacer(c, { tipo: 'estado-pieza-inv', piezaId: 'p1', estado: 'confirmado' }, uno)).toBe(c);
  });

  it('solo el Máster pone cosas en secreto; la party no las ve, ni su cordel', () => {
    const secreta: CuerpoAccion = { ...(poner('s1', pista, 700, 100, 'pista') as Extract<CuerpoAccion, { tipo: 'poner-pieza-inv' }>), secreta: true,
      cordel: { cordelId: 'cs', desde: 'p1', datos: { color: 'rojo' } } };
    expect(() => hacer(base, secreta, uno)).toThrow('Máster');
    const e = hacer(base, secreta);
    const s1 = piezaInv(e, 's1')!;
    expect(s1.oculta).toBe('todo');
    expect(cordelesInv(e).find((x) => x.id === 'cs')?.oculta).toBe(true);
    expect(vistaPieza(s1, dm.rol!)).toBe('todo');
    expect(piezaVista(s1, uno.rol!)).toBeNull();
    expect(piezaVista(s1, miron.rol!)).toBeNull();
    expect(cordelVisto(e, cordelesInv(e).find((x) => x.id === 'cs')!, uno.rol!)).toBe(false);
    // Lo secreto no sale en el registro
    expect(e.registro).toEqual(base.registro);
  });

  it('el Máster revela una pista a medias (solo el título) y después entera; se estampa y se cuenta', () => {
    const e = hacer(base, { ...(poner('s1', pista, 700, 100, 'pista') as Extract<CuerpoAccion, { tipo: 'poner-pieza-inv' }>), secreta: true });
    expect(() => hacer(e, { tipo: 'ocultar-pieza-inv', piezaId: 's1', oculta: null, loVen: null }, uno)).toThrow('Máster');
    const medias = hacer(e, { tipo: 'ocultar-pieza-inv', piezaId: 's1', oculta: 'texto', loVen: null });
    const vista = piezaVista(piezaInv(medias, 's1')!, uno.rol!);
    expect(vista).toMatchObject({ titulo: 'Huellas en el muelle', aMedias: true });
    expect(vista).not.toHaveProperty('texto');
    expect(piezaInv(medias, 's1')?.revelada).toBeGreaterThan(0);
    expect(ultimaNota(medias)).toMatch(/pista a medias: «Huellas en el muelle»/);
    const entera = hacer(medias, { tipo: 'ocultar-pieza-inv', piezaId: 's1', oculta: null, loVen: null });
    expect(piezaVista(piezaInv(entera, 's1')!, uno.rol!)).toMatchObject({ texto: 'Botas grandes y olor a brea.' });
    expect(piezaInv(entera, 's1')).not.toHaveProperty('oculta');
    expect(ultimaNota(entera)).toMatch(/reveló .*«Huellas en el muelle»/);
    // Volver a esconderla no la «revela» ni se cuenta
    const otra = hacer(entera, { tipo: 'ocultar-pieza-inv', piezaId: 's1', oculta: 'todo', loVen: null });
    expect(piezaInv(otra, 's1')?.revelada).toBe(piezaInv(entera, 's1')?.revelada);
    expect(otra.registro?.length).toBe(entera.registro?.length);
  });

  it('una pista solo para algunos personajes: la ven ellos (y quien la puso), y no sale en el registro', () => {
    const e = hacer(base, { tipo: 'ocultar-pieza-inv', piezaId: 'p2', oculta: null, loVen: [pj1.id, 'no-existe'] });
    expect(piezaInv(e, 'p2')?.loVen).toEqual([pj1.id]);
    expect(vistaPieza(piezaInv(e, 'p2')!, uno.rol!)).toBe('todo');
    expect(vistaPieza(piezaInv(e, 'p2')!, dos.rol!)).toBe('todo'); // la puso Dos
    expect(vistaPieza(piezaInv(e, 'p2')!, miron.rol!)).toBe('nada');
    expect(e.registro).toEqual(base.registro);
    expect(() => hacer(base, { tipo: 'ocultar-pieza-inv', piezaId: 'p2', oculta: null, loVen: ['nadie'] })).toThrow('personajes');
  });

  it('el Máster esconde y revela un cordel', () => {
    const e = hacer(base, { tipo: 'atar-cordel-inv', cordelId: 'c1', desde: 'p1', hasta: 'p2', datos: { color: 'azul' } }, uno);
    expect(() => hacer(e, { tipo: 'ocultar-cordel-inv', cordelId: 'c1', oculta: true }, uno)).toThrow('Máster');
    const o = hacer(e, { tipo: 'ocultar-cordel-inv', cordelId: 'c1', oculta: true });
    const c = cordelesInv(o)[0];
    expect(cordelVisto(o, c, dos.rol!)).toBe(false);
    expect(cordelVisto(o, c, uno.rol!)).toBe(true); // lo ató Uno
    const r = hacer(o, { tipo: 'ocultar-cordel-inv', cordelId: 'c1', oculta: false });
    expect(cordelesInv(r)[0]).toMatchObject({ revelada: expect.any(Number) });
    expect(cordelesInv(r)[0]).not.toHaveProperty('oculta');
  });

  it('cada pieza guarda el día de la campaña en que se descubrió (lo secreto, el día en que se revela)', () => {
    expect(piezaInv(base, 'p1')?.dia).toBe(1);
    const dia3 = { ...base, reloj: { segundos: 2 * 86400 + 3600 } } as Estado;
    expect(piezaInv(hacer(dia3, poner('p7', nota, 0, 0), uno), 'p7')?.dia).toBe(3);
    expect(piezaInv(hacer(dia3, { ...(poner('p8', nota) as Extract<CuerpoAccion, { tipo: 'poner-pieza-inv' }>), datos: { ...nota, dia: -2 } }, uno), 'p8')?.dia).toBe(-2);
    expect(() => hacer(dia3, { ...(poner('p8', nota) as Extract<CuerpoAccion, { tipo: 'poner-pieza-inv' }>), datos: { ...nota, dia: 1.5 } }, uno)).toThrow('día');
    // Secreta el día 1, revelada el día 5: se descubrió el día 5
    const s = hacer(base, { ...(poner('s1', pista, 0, 0, 'pista') as Extract<CuerpoAccion, { tipo: 'poner-pieza-inv' }>), secreta: true });
    const dia5 = { ...s, reloj: { segundos: 4 * 86400 } } as Estado;
    expect(piezaInv(hacer(dia5, { tipo: 'ocultar-pieza-inv', piezaId: 's1', oculta: null, loVen: null }), 's1')?.dia).toBe(5);
    expect(diasDe([{ dia: 3 }, {}, { dia: 1 }, { dia: 3 }])).toEqual([1, 3]);
    expect(textoDia(base, 4)).toBe('Día 4');
  });

  it('un jugador no deshace lo que el Máster escondió o reveló', () => {
    const e = hacer(base, { tipo: 'ocultar-pieza-inv', piezaId: 'p1', oculta: 'texto', loVen: null });
    const h = huella(base, e).filter((c) => c.t === 'investigacion');
    expect(motivoDeshacer(e, uno.rol, h)).toMatch(/Máster/);
    expect(motivoDeshacer(e, dm.rol, h)).toBeNull();
  });
});

describe('Tablero de investigación: zonas de tinta', () => {
  const zona: CuerpoAccion = { tipo: 'poner-zona-inv', zonaId: 'z1', tableroId: 't1', x: 0, y: 0, ancho: 600, alto: 400, nombre: ' La Mano Negra ', color: 'negro' };

  it('cualquiera que juegue pinta una zona con nombre; la cambia o la quita quien la pintó; moverla, cualquiera', () => {
    const e = hacer(base, zona, uno);
    expect(zonasDe(e, 't1')).toEqual([expect.objectContaining({ id: 'z1', nombre: 'La Mano Negra', color: 'negro', autor: pj1.id })]);
    expect(() => hacer(e, { tipo: 'editar-zona-inv', zonaId: 'z1', cambios: { nombre: 'Otra' } }, dos)).toThrow(/solo lo cambia/);
    expect(zonasDe(hacer(e, { tipo: 'editar-zona-inv', zonaId: 'z1', cambios: { color: 'azul' } }, uno), 't1')[0].color).toBe('azul');
    const movida = hacer(e, { tipo: 'mover-zona-inv', zonaId: 'z1', x: 100, y: 50, ancho: 300, alto: 200 }, dos);
    expect(zonasDe(movida, 't1')[0]).toMatchObject({ x: 100, y: 50, ancho: 300, alto: 200 });
    expect(motivoDeshacer(movida, dos.rol, huella(e, movida))).toBeNull();
    expect(() => hacer(e, { tipo: 'quitar-zona-inv', zonaId: 'z1' }, dos)).toThrow(/solo lo cambia/);
    expect(zonasDe(hacer(e, { tipo: 'quitar-zona-inv', zonaId: 'z1' }, uno), 't1')).toEqual([]);
    expect(motivoAccion(e, { ...zona, zonaId: 'z2', quien: miron })).toMatch(/espectador/);
  });

  it('comprueba el nombre, el color y el tamaño; las grandes van debajo; se van con su tablero', () => {
    expect(() => hacer(base, { ...zona, nombre: ' ' } as CuerpoAccion, uno)).toThrow('nombre');
    expect(() => hacer(base, { ...zona, color: 'rosa' } as never, uno)).toThrow('tinta');
    expect(() => hacer(base, { ...zona, ancho: 50 } as CuerpoAccion, uno)).toThrow('pequeña');
    const dos_ = hacer(hacer(base, { ...zona, zonaId: 'chica', ancho: 200, alto: 200 } as CuerpoAccion), zona);
    expect(zonasDe(dos_, 't1').map((z) => z.id)).toEqual(['z1', 'chica']);
    expect(zonasDe(hacer(dos_, { tipo: 'borrar-tablero-inv', tableroId: 't1' }), 't1')).toEqual([]);
    expect(marcoDe([], [{ x: 10, y: 20, ancho: 300, alto: 200 }])).toEqual({ x: 10, y: 20, ancho: 300, alto: 200 });
  });
});

describe('Tablero de investigación: la mesa', () => {
  it('el giro de cada pergamino es pequeño y siempre el mismo', () => {
    for (const id of ['a', 'p1', 'pieza-larga-123']) {
      expect(Math.abs(giroDe(id))).toBeLessThanOrEqual(3);
      expect(giroDe(id)).toBe(giroDe(id));
    }
  });

  it('el cordel cuelga por debajo de la recta, más cuanto más largo', () => {
    const corto = curvaCordel({ x: 0, y: 0 }, { x: 100, y: 0 });
    const largo = curvaCordel({ x: 0, y: 0 }, { x: 1000, y: 0 });
    expect(corto.control.y).toBeGreaterThan(0);
    expect(largo.control.y).toBeGreaterThan(corto.control.y);
    expect(largo.control.y).toBeLessThanOrEqual(160);
    expect(corto.medio).toEqual({ x: 50, y: corto.control.y / 2 });
    expect(corto.d).toMatch(/^M 0 0 Q /);
  });

  it('el marco abarca todo lo clavado', () => {
    expect(marcoDe([])).toBeNull();
    const m = marcoDe([{ x: 0, y: 0 }, { x: 500, y: 300 }])!;
    expect(m.x).toBeLessThan(0);
    expect(m.x + m.ancho).toBeGreaterThan(500);
    expect(m.y + m.alto).toBeGreaterThan(300);
  });
});

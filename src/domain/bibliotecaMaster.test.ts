import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { registrarEnBiblioteca } from './biblioteca';
import {
  admiteVariantes, arbolCarpetas, conCategoria, coincideBusqueda, datosCopia, datosFichaNueva, enCarpeta, etiquetasUsadas, nombreCopia, normCarpeta,
  normEtiqueta, variantesMagicas,
} from './bibliotecaMaster';
import { DESHACIBLES, huella, restaurar } from './deshacer';
import { editarObjeto, migrar } from './objetos';
import type { Estado, FichaObjeto } from './tipos';
import { vistaPara } from './visibilidad';

let reloj = 1000;
const e0: Estado = (() => { const e = migrar(estadoInicial()); return registrarEnBiblioteca(e, 's2', 0); })();
const [aldric] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const ficha = (e: Estado, id: string) => e.biblioteca!.find((f) => f.id === id)!;

const conTres = () => hacer(e0, {
  tipo: 'bib-crear',
  fichas: [
    { id: 'b1', datos: datosFichaNueva('Daga de hueso', { categoria: 'Armas', carpeta: 'Arco 2 / Cripta', rareza: 'raro' }) },
    { id: 'b2', datos: datosFichaNueva('Poción turbia', { categoria: 'Pociones', carpeta: 'Arco 2', etiquetas: ['Veneno', ' veneno '] }) },
    { id: 'b3', datos: datosFichaNueva('Cuerda élfica', {}) },
  ],
});

describe('Biblioteca del Máster: carpetas, etiquetas y búsqueda', () => {
  it('limpia carpetas y etiquetas', () => {
    expect(normCarpeta('  Arco 2 /  / Cripta  de Vell ')).toBe('Arco 2/Cripta de Vell');
    expect(normCarpeta(' / ')).toBeUndefined();
    expect(normEtiqueta(' #Élfico ')).toBe('élfico');
    expect(normEtiqueta('   ')).toBeUndefined();
  });

  it('el árbol de carpetas cuenta lo de dentro y pone cada subcarpeta detrás de la suya', () => {
    const fichas = [{ carpeta: 'Arco 2/Cripta' }, { carpeta: 'Arco 2' }, { carpeta: 'Arco 10' }, { carpeta: 'Arco 2 b' }, {}];
    expect(arbolCarpetas(fichas).map((n) => [n.ruta, n.nivel, n.total])).toEqual([
      ['Arco 10', 0, 1], ['Arco 2', 0, 2], ['Arco 2/Cripta', 1, 1], ['Arco 2 b', 0, 1],
    ]);
    expect(enCarpeta({ carpeta: 'Arco 2/Cripta' }, 'Arco 2')).toBe(true);
    expect(enCarpeta({ carpeta: 'Arco 2 b' }, 'Arco 2')).toBe(false);
    expect(etiquetasUsadas([{ etiquetas: ['b', 'a'] }, { etiquetas: ['a'] }])).toEqual([{ etiqueta: 'a', total: 2 }, { etiqueta: 'b', total: 1 }]);
  });

  it('busca sin acentos ni mayúsculas, palabra a palabra, también en etiquetas y carpeta', () => {
    const f = { nombre: 'Poción de curación mayor', categoria: 'Pociones' as const, rareza: 'raro' as const, etiquetas: ['élfico'], carpeta: 'Cripta' };
    expect(coincideBusqueda(f, 'pocion curacion')).toBe(true);
    expect(coincideBusqueda(f, 'ELFICO raro')).toBe(true);
    expect(coincideBusqueda(f, 'cripta mayor')).toBe(true);
    expect(coincideBusqueda(f, 'pocion veneno')).toBe(false);
    expect(coincideBusqueda(f, '   ')).toBe(true);
  });

  it('copias con nombre libre y variantes +1/+2/+3 con la rareza de la DMG', () => {
    expect(nombreCopia('Espada', ['Espada', 'Espada (copia)'])).toBe('Espada (copia 2)');
    expect(nombreCopia('Espada (copia)', ['Espada (copia)'])).toBe('Espada (copia 2)');
    const espada = { ...datosFichaNueva('Espada larga', { categoria: 'Armas' }), id: 'x', creada: 0, actualizada: 0, carpeta: 'A' } as FichaObjeto;
    expect(admiteVariantes(espada)).toBe(true);
    expect(variantesMagicas(espada).map((v) => [v.nombre, v.bonoMagico, v.rareza, v.carpeta])).toEqual([
      ['Espada larga +1', 1, 'poco común', 'A'], ['Espada larga +2', 2, 'raro', 'A'], ['Espada larga +3', 3, 'muy raro', 'A'],
    ]);
    const cota = { ...datosFichaNueva('Cota de malla', { categoria: 'Armaduras' }), id: 'y', creada: 0, actualizada: 0 } as FichaObjeto;
    expect(variantesMagicas(cota).map((v) => v.rareza)).toEqual(['raro', 'muy raro', 'legendario']);
    expect(admiteVariantes({ ...espada, bonoMagico: 1 })).toBe(false);
    expect(admiteVariantes(datosFichaNueva('Cuerda') as FichaObjeto)).toBe(false);
    expect(datosCopia(espada)).not.toHaveProperty('id');
  });
});

describe('Biblioteca del Máster: acciones', () => {
  it('solo el Máster ordena la biblioteca', () => {
    expect(motivoAccion(e0, accion({ tipo: 'bib-crear', fichas: [] }, ald, 1))).toMatch(/Máster/);
    expect(motivoAccion(e0, accion({ tipo: 'bib-crear', fichas: [] }, dm, 1))).toBeNull();
  });

  it('crea fichas sin objeto con su carpeta y etiquetas limpias', () => {
    const e = conTres();
    expect(ficha(e, 'b1')).toMatchObject({ nombre: 'Daga de hueso', carpeta: 'Arco 2/Cripta', rareza: 'raro', categoria: 'Armas', tipo: 'arma', creadaPor: 'DM' });
    expect(ficha(e, 'b2').etiquetas).toEqual(['veneno']);
    expect(ficha(e, 'b3')).not.toHaveProperty('carpeta');
    // Nacen secretas: la party no ve el botín que prepara el Máster
    expect(ficha(e, 'b1').soloDm).toBe(true);
    expect(vistaPara(e, { esDm: false, personajes: [aldric.id] }).biblioteca!.map((f) => f.id)).not.toContain('b1');
    const enseñada = hacer(e, { tipo: 'bib-editar', fichaIds: ['b1'], cambios: { soloDm: false } });
    expect(ficha(enseñada, 'b1')).not.toHaveProperty('soloDm');
    expect(() => hacer(e, { tipo: 'bib-crear', fichas: [{ id: 'b1', datos: datosFichaNueva('Otra') }] })).toThrow(/ya existe/);
    expect(() => hacer(e, { tipo: 'bib-crear', fichas: [{ id: 'b9', datos: datosFichaNueva('  ') }] })).toThrow(/nombre/);
  });

  it('cambia en lote carpeta, rareza y etiquetas; el nombre, de uno en uno', () => {
    let e = conTres();
    e = hacer(e, { tipo: 'bib-editar', fichaIds: ['b1', 'b2', 'b3'], cambios: { carpeta: 'Botín/Bandidos', rareza: 'poco común', ponerEtiquetas: ['Bandido'], quitarEtiquetas: ['VENENO'] } });
    for (const id of ['b1', 'b2', 'b3']) expect(ficha(e, id)).toMatchObject({ carpeta: 'Botín/Bandidos', rareza: 'poco común', etiquetas: ['bandido'] });
    e = hacer(e, { tipo: 'bib-editar', fichaIds: ['b1'], cambios: { carpeta: null } });
    expect(ficha(e, 'b1')).not.toHaveProperty('carpeta');
    expect(() => hacer(e, { tipo: 'bib-editar', fichaIds: ['b1', 'b2'], cambios: { nombre: 'X' } })).toThrow(/uno en uno/);
    expect(() => hacer(e, { tipo: 'bib-editar', fichaIds: ['b1'], cambios: { valorPo: -1 } })).toThrow(/valor/);
    // Sin cambios de verdad, el estado no cambia
    expect(hacer(e, { tipo: 'bib-editar', fichaIds: ['b2'], cambios: { rareza: 'poco común' } })).toBe(e);
  });

  it('pasar a Armas un objeto genérico lo vuelve un arma; uno ya hecho solo cambia de categoría', () => {
    const daga = conCategoria(datosFichaNueva('Daga de hueso'), 'Armas');
    expect(daga).toMatchObject({ categoria: 'Armas', tipo: 'arma', icono: 'sword', dado: '1d6', tipoDano: 'cortante' });
    const conDado = conCategoria({ ...datosFichaNueva('Hacha'), dado: '1d8' }, 'Armas');
    expect(conDado.dado).toBe('1d8');
    const pocion = { ...datosFichaNueva('Elixir', { categoria: 'Pociones' }), tipo: 'comida' as const };
    expect(conCategoria(pocion, 'Varios')).toMatchObject({ categoria: 'Varios', tipo: 'comida' });
    let e = conTres();
    e = hacer(e, { tipo: 'bib-editar', fichaIds: ['b3'], cambios: { categoria: 'Armas' } });
    expect(ficha(e, 'b3')).toMatchObject({ tipo: 'arma', dado: '1d6' });
  });

  it('quita varias fichas a la vez, pero no las que alguien lleva', () => {
    const e = conTres();
    const llevada = e.biblioteca!.find((f) => !f.id.startsWith('b'))!;
    const r = hacer(e, { tipo: 'bib-olvidar', fichaIds: ['b1', 'b2', llevada.id] });
    expect(r.biblioteca!.map((f) => f.id)).not.toContain('b1');
    expect(r.biblioteca!.map((f) => f.id)).toContain(llevada.id);
    expect(() => hacer(e, { tipo: 'bib-olvidar', fichaIds: [llevada.id] })).toThrow(/todavía/);
  });

  it('todo se puede deshacer', () => {
    for (const t of ['bib-crear', 'bib-editar', 'bib-olvidar'] as const) expect(DESHACIBLES.has(t)).toBe(true);
    const antes = conTres();
    const despues = hacer(antes, { tipo: 'bib-editar', fichaIds: ['b1', 'b2'], cambios: { carpeta: 'Otra' } });
    expect(restaurar(despues, huella(antes, despues)).biblioteca).toEqual(antes.biblioteca);
  });

  it('editar un objeto de la party no le quita a su ficha la carpeta ni las etiquetas', () => {
    let e = conTres();
    const f = e.biblioteca!.find((x) => !x.id.startsWith('b'))!;
    e = hacer(e, { tipo: 'bib-editar', fichaIds: [f.id], cambios: { carpeta: 'Equipo', ponerEtiquetas: ['inicial'] } });
    const o = e.objetos.find((x) => x.fichaId === f.id)!;
    e = registrarEnBiblioteca(editarObjeto(e, { ...o, valorPo: o.valorPo + 1 }, 'DM'), o.id, 5000);
    expect(ficha(e, f.id)).toMatchObject({ carpeta: 'Equipo', etiquetas: ['inicial'], valorPo: o.valorPo + 1 });
  });
});

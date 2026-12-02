import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { prepararInstancias } from './encuentro';
import { fichasEnCaja, fichasParaVer } from './fichasVista';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';
import { modoVida } from './vidaToken';

const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 0, actualizada: 0 };
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

function conFichas(): Estado {
  const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const p = prepararInstancias(e, 'lobo', 2, { idBase: 'i', ahora: 0 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 0, y: 0 },
      { fichaId: 'f2', actorId: pj2.id, x: 1, y: 0 },
      { fichaId: 'l1', actorId: 'i:0', x: 4, y: 4 },
      { fichaId: 'l2', actorId: 'i:1', x: 6, y: 4, oculta: true },
    ],
  });
}

describe('lo que se pinta de cada ficha (M-2)', () => {
  it('el Máster lo ve todo; un jugador, sin lo escondido, sin la CA de los monstruos y solo mueve la suya', () => {
    const e = conFichas();
    const delDm = fichasParaVer(e, 'esc', { esDm: true, personajes: [] });
    expect(delDm.map((v) => v.ficha.id)).toEqual(['f1', 'f2', 'l1', 'l2']);
    expect(delDm.find((v) => v.ficha.id === 'l2')?.escondida).toBe(true);
    expect(delDm.every((v) => v.modoVida === 'cifras' && v.movible)).toBe(true);
    const delJugador = fichasParaVer(e, 'esc', { esDm: false, personajes: [pj1.id] });
    expect(delJugador.map((v) => v.ficha.id)).toEqual(['f1', 'f2', 'l1']);
    const l1 = delJugador.find((v) => v.ficha.id === 'l1')!;
    expect(l1).toMatchObject({ nombre: 'Lobo 1', modoVida: 'barra', esPersonaje: false, movible: false });
    expect(l1.ca).toBeUndefined();
    expect(delJugador.find((v) => v.ficha.id === 'f1')).toMatchObject({ movible: true, modoVida: 'cifras' });
    expect(delJugador.find((v) => v.ficha.id === 'f2')?.movible).toBe(false);
  });

  it('la niebla (M-5) esconde al jugador lo que tapa, menos su propia ficha; el Máster lo ve todo', () => {
    let e = hacer(conFichas(), { tipo: 'niebla-entera', escenaId: 'esc', tapada: true });
    const ids = (q: { esDm: boolean; personajes: string[] }) => fichasParaVer(e, 'esc', q).map((v) => v.ficha.id);
    expect(ids({ esDm: false, personajes: [pj1.id] })).toEqual(['f1']);
    expect(ids({ esDm: true, personajes: [] })).toEqual(['f1', 'f2', 'l1', 'l2']);
    e = hacer(e, { tipo: 'niebla-trazo', escenaId: 'esc', trazo: { f: 'rect', x: 3, y: 3, ancho: 5, alto: 3, quita: true } });
    expect(ids({ esDm: false, personajes: [pj1.id] })).toEqual(['f1', 'l1']);
  });

  it('la regla de mesa de la vida de los monstruos cambia lo que ven los jugadores', () => {
    const e = hacer(conFichas(), { tipo: 'reglas-mesa', reglas: { vidaMonstruos: 'oculta' } });
    const l1 = fichasParaVer(e, 'esc', { esDm: false, personajes: [pj1.id] }).find((v) => v.ficha.id === 'l1')!;
    expect(l1.modoVida).toBe('oculta');
    expect(modoVida('cifras', { esDm: false, esPersonaje: false })).toBe('cifras');
    expect(modoVida('oculta', { esDm: true, esPersonaje: false })).toBe('cifras');
    expect(modoVida('oculta', { esDm: false, esPersonaje: true })).toBe('cifras');
    expect(modoVida(undefined, { esDm: false, esPersonaje: false })).toBe('barra');
  });

  it('la caja de selección coge lo que toca, aunque sea en parte', () => {
    const vistas = fichasParaVer(conFichas(), 'esc', { esDm: true, personajes: [] });
    expect(fichasEnCaja(vistas, { x: 0.5, y: 0.5, ancho: 1, alto: 1 })).toEqual(['f1', 'f2']);
    expect(fichasEnCaja(vistas, { x: 3, y: 3, ancho: 4, alto: 2 })).toEqual(['l1', 'l2']);
    expect(fichasEnCaja(vistas, { x: 10, y: 10, ancho: 1, alto: 1 })).toEqual([]);
  });

  it('una ficha de otra escena o de una criatura retirada no se pinta', () => {
    const e = conFichas();
    expect(fichasParaVer(e, 'otra', { esDm: true, personajes: [] })).toEqual([]);
    const sinLobo = { ...e, instancias: e.instancias!.filter((i) => i.id !== 'i:0') };
    expect(fichasParaVer(sinLobo, 'esc', { esDm: true, personajes: [] }).map((v) => v.ficha.id)).toEqual(['f1', 'f2', 'l2']);
  });
});

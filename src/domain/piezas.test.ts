import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, nombreDeshacer } from './deshacer';
import { fichasConActor, fichasDeEscena, fichasVivas } from './fichas';
import { migrar } from './objetos';
import { ordenAlExtremo, alCentroDeCasilla, estirarPieza, LADO_PIEZA_MAX, LADO_PIEZA_MIN, piezasDeEscena, tamInicial, type NuevaPieza } from './piezas';
import { juntar, repartir } from './tablas';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
const huevo: NuevaPieza = { piezaId: 'huevo', url: 'https://x/huevo.webp', nombre: 'Huevo de dragón', x: 4.253, y: 3, ancho: 0.8, alto: 1 };
const nido = hacer(hacer(e0, { tipo: 'crear-escena', escenaId: 'nido', nombre: 'Nido', visible: true }), { tipo: 'poner-pieza', escenaId: 'nido', pieza: huevo });
const vistas = (e: Estado, esDm: boolean) => filasPara(repartir(e).filter((f) => f.t === 'fichas'), { esDm, personajes: [pj1.id] }).map((f) => f.id);
const una = (e: Estado) => piezasDeEscena(e, 'nido')[0];

describe('los objetos del mapa', () => {
  it('se ponen donde se sueltan, sin encajarlos en la cuadrícula, y vuelven de las tablas igual', () => {
    expect(una(nido)).toMatchObject({ id: 'huevo', x: 4.25, y: 3, tam: { ancho: 0.8, alto: 1 }, pieza: { nombre: 'Huevo de dragón', url: huevo.url } });
    expect(juntar(repartir(nido)).fichas).toEqual(nido.fichas);
  });

  it('las reglas no los ven: ni ocupan sitio ni se les puede apuntar', () => {
    const e = hacer(nido, { tipo: 'poner-fichas', escenaId: 'nido', fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 4, y: 3 }] });
    for (const f of [fichasDeEscena, fichasConActor, fichasVivas]) expect(f(e, 'nido').map((x) => x.id)).toEqual(['f1']);
  });

  it('solo los toca el Máster, y las acciones de las fichas no les valen', () => {
    for (const c of [
      { tipo: 'poner-pieza', escenaId: 'nido', pieza: { ...huevo, piezaId: 'b' } },
      { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { x: 1 } },
      { tipo: 'quitar-pieza', piezaId: 'huevo' },
      { tipo: 'mover-fichas', movs: [{ fichaId: 'huevo', x: 1, y: 1 }] },
    ] as CuerpoAccion[]) expect(motivoAccion(nido, { ...c, quien: jug })).toBeTruthy();
    expect(() => hacer(nido, { tipo: 'mover-fichas', movs: [{ fichaId: 'huevo', x: 1, y: 1 }] })).toThrow('ya no está');
  });

  it('escondido no llega al navegador del jugador; al enseñarlo, sí', () => {
    expect(vistas(nido, false)).toEqual(['huevo']);
    const e = hacer(nido, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { oculta: true } });
    expect(vistas(e, false)).toEqual([]);
    expect(vistas(e, true)).toEqual(['huevo']);
    expect(vistas(hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { oculta: false } }), false)).toEqual(['huevo']);
    // En una escena preparada, tampoco
    expect(vistas(hacer(nido, { tipo: 'editar-escena', escenaId: 'nido', cambios: { visible: false } }), false)).toEqual([]);
  });

  it('cambiar una cosa no toca las demás', () => {
    let e = hacer(nido, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { encima: true, giro: 370 } });
    e = hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { nombre: '  Cáscara  ', ancho: 2 } });
    expect(una(e)).toMatchObject({ x: 4.25, giro: 10, tam: { ancho: 2, alto: 1 }, pieza: { nombre: 'Cáscara', encima: true, url: huevo.url } });
  });

  it('bloqueado no se mueve ni se estira, pero sí se esconde y se desbloquea', () => {
    const e = hacer(nido, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { bloqueada: true } });
    expect(() => hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { x: 9 } })).toThrow('bloqueado');
    expect(una(hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { oculta: true } })).oculta).toBe(true);
    expect(una(hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { bloqueada: false } })).bloqueada).toBeUndefined();
  });

  it('no vale una imagen que no lo es, ni un tamaño o un sitio imposibles, ni ponerlo dos veces', () => {
    const poner = (p: Partial<NuevaPieza>) => () => hacer(nido, { tipo: 'poner-pieza', escenaId: 'nido', pieza: { ...huevo, piezaId: 'b', ...p } });
    expect(poner({ url: 'javascript:alert(1)' })).toThrow('imagen');
    expect(poner({ ancho: 0 })).toThrow('pies por lado');
    expect(poner({ alto: LADO_PIEZA_MAX + 1 })).toThrow('pies por lado');
    expect(poner({ x: Number.NaN })).toThrow('posición');
    expect(poner({ piezaId: 'huevo' })).toThrow('ya está');
    expect(() => hacer(nido, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { ancho: 0.01 } })).toThrow('pies por lado');
  });

  it('la copia de una escena se lleva sus objetos, y borrar una escena, los suyos', () => {
    const e = hacer(nido, { tipo: 'duplicar-escena', escenaId: 'nido', copiaId: 'nido2' });
    const copia = piezasDeEscena(e, 'nido2')[0];
    expect(copia).toMatchObject({ x: 4.25, pieza: { nombre: 'Huevo de dragón' } });
    expect(copia.id).not.toBe('huevo');
    expect(hacer(e, { tipo: 'borrar-escena', escenaId: 'nido' }).fichas?.map((f) => f.id)).toEqual([copia.id]);
    expect(hacer(nido, { tipo: 'quitar-pieza', piezaId: 'huevo' }).fichas).toBeUndefined();
  });

  it('se deshacen, y el botón los nombra', () => {
    for (const t of ['poner-pieza', 'editar-pieza', 'quitar-pieza'] as const) expect(DESHACIBLES.has(t)).toBe(true);
    expect(nombreDeshacer(nido, { tipo: 'quitar-pieza', piezaId: 'huevo' })).toBe('Quitar del mapa Huevo de dragón');
  });
});

describe('cuál tapa a cuál', () => {
  const con = (...ids: string[]) => ids.reduce((e, piezaId) => hacer(e, { tipo: 'poner-pieza', escenaId: 'nido', pieza: { ...huevo, piezaId } }), nido);
  const orden = (e: Estado) => piezasDeEscena(e, 'nido').map((p) => p.id);
  const llevar = (e: Estado, id: string, a: 'frente' | 'fondo') => {
    const o = ordenAlExtremo(e, piezasDeEscena(e, 'nido').find((p) => p.id === id)!, a);
    return o === null ? null : hacer(e, { tipo: 'editar-pieza', piezaId: id, cambios: { orden: o } });
  };
  it('el último que se pone, encima; al frente o al fondo, y el siguiente sigue saliendo encima', () => {
    const tres = con('b', 'c');
    expect(orden(tres)).toEqual(['huevo', 'b', 'c']);
    const alFrente = llevar(tres, 'huevo', 'frente')!;
    expect(orden(alFrente)).toEqual(['b', 'c', 'huevo']);
    expect(llevar(alFrente, 'huevo', 'frente')).toBeNull();
    expect(orden(llevar(alFrente, 'c', 'fondo')!)).toEqual(['c', 'b', 'huevo']);
    expect(orden(hacer(alFrente, { tipo: 'poner-pieza', escenaId: 'nido', pieza: { ...huevo, piezaId: 'd' } }))).toEqual(['b', 'c', 'huevo', 'd']);
    // Vuelve igual de las tablas, y no se pierde al cambiar otra cosa
    expect(orden(juntar(repartir(alFrente)))).toEqual(['b', 'c', 'huevo']);
    expect(orden(hacer(alFrente, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { x: 9 } }))).toEqual(['b', 'c', 'huevo']);
  });
  it('los que tapan las fichas van por su lado, y un orden imposible no vale', () => {
    const e = hacer(con('b'), { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { encima: true } });
    expect(llevar(e, 'huevo', 'frente')).toBeNull();
    expect(() => hacer(e, { tipo: 'editar-pieza', piezaId: 'b', cambios: { orden: 1.5 } })).toThrow('orden');
  });
});

describe('el tamaño de un objeto', () => {
  it('entra de una casilla con la proporción de la imagen, y de dos si es alargado', () => {
    expect(tamInicial(512, 512)).toEqual({ ancho: 1, alto: 1 });
    expect(tamInicial(400, 500)).toEqual({ ancho: 0.8, alto: 1 });
    expect(tamInicial(1000, 250)).toEqual({ ancho: 2, alto: 0.5 });
    expect(tamInicial(5000, 10).alto).toBe(LADO_PIEZA_MIN);
  });

  it('las esquinas guardan la proporción y la contraria no se mueve; los lados estiran el suyo', () => {
    const r = { x: 2, y: 2, ancho: 2, alto: 1, giro: 0 };
    expect(estirarPieza(r, 'se', { x: 6, y: 3 })).toEqual({ x: 2, y: 2, ancho: 4, alto: 2, giro: 0 });
    expect(estirarPieza(r, 'nw', { x: 0, y: 2 })).toEqual({ x: 0, y: 1, ancho: 4, alto: 2, giro: 0 });
    expect(estirarPieza(r, 'se', { x: 6, y: 3 }, true)).toEqual({ x: 2, y: 2, ancho: 4, alto: 1, giro: 0 });
    expect(estirarPieza(r, 'e', { x: 5, y: 9 })).toEqual({ x: 2, y: 2, ancho: 3, alto: 1, giro: 0 });
    // Ni más pequeño que el mínimo ni más grande que el máximo, sin deformarse
    expect(estirarPieza(r, 'se', { x: -9, y: -9 })).toMatchObject({ ancho: 0.5, alto: 0.25 });
    expect(estirarPieza(r, 'se', { x: 900, y: 900 })).toMatchObject({ ancho: 100, alto: 50 });
  });

  it('girada un cuarto de vuelta, el lado derecho queda abajo y se estira hacia allí', () => {
    // De 2 × 1 con el centro en (3, 2,5): a 90 grados ocupa de y = 1,5 a 3,5
    const r = { x: 2, y: 2, ancho: 2, alto: 1, giro: 90 };
    const g = estirarPieza(r, 'e', { x: 3, y: 5.5 });
    expect(g).toMatchObject({ ancho: 4, alto: 1, giro: 90 });
    // El borde de arriba (y = 1,5) no se ha movido: el centro está dos casillas más abajo
    expect(g.y + g.alto / 2 - g.ancho / 2).toBeCloseTo(1.5);
    expect(g.x + g.ancho / 2).toBeCloseTo(3);
  });

  it('con Mayús, el centro cae en el de una casilla o en su raya', () => {
    expect(alCentroDeCasilla({ x: 4.2, y: 3.1, ancho: 0.8, alto: 1 })).toEqual({ x: 4.1, y: 3 });
  });
});

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, huella, motivoDeshacer } from './deshacer';
import { prepararInstancias } from './encuentro';
import { casillasDe, colocarCerca, dentroDelLienzo, fichaALaVista, fichasVivas, limitesLienzo, motivoMover } from './fichas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Criatura, Estado } from './tipos';

const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, pvDados: '2d8+2', habilidades: [], botin: [], creada: 0, actualizada: 0 };
const ogro: Criatura = { id: 'ogro', nombre: 'Ogro', actitud: 'agresiva', tamano: 'Grande', pv: 59, habilidades: [], botin: [], creada: 0, actualizada: 0 };
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo, ogro] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm, t = 1000) => aplicarAccion(e, accion(c, q, t));

/** Una escena a la vista con los dos personajes y dos lobos (el segundo, escondido). */
function preparada(): Estado {
  const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const p = prepararInstancias(e, 'lobo', 2, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 2, y: 3 },
      { fichaId: 'f2', actorId: pj2.id, x: 3, y: 3 },
      { fichaId: 'l1', actorId: 'i:0', x: 10, y: 4.4 },
      { fichaId: 'l2', actorId: 'i:1', x: 11, y: 4, oculta: true },
    ],
  });
}

describe('fichas en el mapa (M-2)', () => {
  it('el Máster las pone; las criaturas entran numeradas con la misma acción', () => {
    const e = preparada();
    expect(e.fichas!.map((f) => [f.id, f.actorId, f.x, f.y])).toEqual([
      ['f1', pj1.id, 2, 3], ['f2', pj2.id, 3, 3], ['l1', 'i:0', 10, 4.5], ['l2', 'i:1', 11, 4],
    ]);
    expect(e.instancias!.map((i) => i.nombre)).toEqual(['Lobo 1', 'Lobo 2']);
    expect(fichasVivas(e, 'esc')).toHaveLength(4);
  });

  it('solo el Máster pone, quita, esconde, duplica y para el movimiento', () => {
    const e = preparada();
    for (const c of [
      { tipo: 'poner-fichas', escenaId: 'esc', fichas: [] },
      { tipo: 'quitar-fichas', fichaIds: ['f1'] },
      { tipo: 'editar-fichas', fichaIds: ['f1'], cambios: { bloqueada: true } },
      { tipo: 'duplicar-fichas', copias: [] },
      { tipo: 'pausar-mesa', pausa: true },
    ] as CuerpoAccion[]) {
      expect(motivoAccion(e, { ...c, quien: jug })).toMatch(/Máster/);
    }
  });

  it('un actor solo está una vez en cada escena', () => {
    const e = preparada();
    expect(() => hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', fichas: [{ fichaId: 'x', actorId: pj1.id, x: 0, y: 0 }] })).toThrow('ya está');
    expect(() => hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', fichas: [{ fichaId: 'x', actorId: 'nadie', x: 0, y: 0 }] })).toThrow('campaña');
    expect(() => hacer(e, { tipo: 'poner-fichas', escenaId: 'no', fichas: [{ fichaId: 'x', actorId: pj1.id, x: 0, y: 0 }] })).toThrow('escena');
  });

  it('un jugador mueve la suya, no la de otro, ni bloqueada, ni con el movimiento parado', () => {
    let e = preparada();
    const mover = (id: string) => ({ tipo: 'mover-fichas', movs: [{ fichaId: id, x: 5, y: 5 }] }) as CuerpoAccion;
    expect(motivoAccion(e, { ...mover('f1'), quien: jug })).toBeNull();
    expect(motivoAccion(e, { ...mover('f2'), quien: jug })).toMatch('tu personaje');
    expect(motivoAccion(e, { ...mover('l1'), quien: jug })).toMatch('tu personaje');
    e = hacer(e, mover('f1'), jug);
    expect(e.fichas![0]).toMatchObject({ x: 5, y: 5 });
    const parada = hacer(e, { tipo: 'pausar-mesa', pausa: true });
    expect(parada.mesa).toEqual({ pausa: true });
    expect(motivoAccion(parada, { ...mover('f1'), quien: jug })).toMatch('parado');
    // El Máster sí, aunque esté parado
    expect(motivoAccion(parada, { ...mover('f1'), quien: dm })).toBeNull();
    expect(hacer(parada, { tipo: 'pausar-mesa', pausa: false }).mesa).toBeUndefined();
    const bloq = hacer(e, { tipo: 'editar-fichas', fichaIds: ['f1'], cambios: { bloqueada: true } });
    expect(motivoAccion(bloq, { ...mover('f1'), quien: jug })).toMatch('bloqueada');
    expect(() => hacer(bloq, mover('f1'))).toThrow('bloqueada');
  });

  it('altura: se pone al mover o al editar; null la baja al suelo', () => {
    let e = preparada();
    e = hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 2, y: 3, altura: 30 }] }, jug);
    expect(e.fichas![0].altura).toBe(30);
    e = hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 4, y: 3 }] }, jug);
    expect(e.fichas![0].altura).toBe(30);
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['f1'], cambios: { altura: null } });
    expect(e.fichas![0].altura).toBeUndefined();
    expect(() => hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 2, y: 3, altura: -5 }] })).toThrow('altura');
    expect(() => hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: Number.NaN, y: 3 }] })).toThrow('número');
  });

  it('tamaño: el Máster lo cambia (también irregular), vale para todo y null lo devuelve al de su espacio', () => {
    let e = preparada();
    expect(casillasDe(e, e.fichas![2])).toEqual({ ancho: 1, alto: 1 });
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { tam: { ancho: 1, alto: 2 } } });
    expect(e.fichas![2].tam).toEqual({ ancho: 1, alto: 2 });
    expect(casillasDe(e, e.fichas![2])).toEqual({ ancho: 1, alto: 2 });
    // Moverla, esconderla o duplicarla no le quita el tamaño
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { oculta: true } });
    expect(e.fichas![2].tam).toEqual({ ancho: 1, alto: 2 });
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { tam: null } });
    expect(e.fichas![2].tam).toBeUndefined();
    expect(() => hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { tam: { ancho: 0.3, alto: 1 } } })).toThrow('tamaño');
    expect(() => hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { tam: { ancho: 21, alto: 1 } } })).toThrow('tamaño');
    // Estirar desde la izquierda o arriba mueve la esquina en la misma acción; el giro se guarda de 0 a 359
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { tam: { ancho: 2, alto: 2 }, x: 9, y: 3.5, giro: -90 } });
    expect(e.fichas![2]).toMatchObject({ x: 9, y: 3.5, tam: { ancho: 2, alto: 2 }, giro: 270 });
    e = hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1'], cambios: { giro: 360 } });
    expect(e.fichas![2].giro).toBeUndefined();
    expect(() => hacer(e, { tipo: 'editar-fichas', fichaIds: ['l1', 'f1'], cambios: { x: 1 } })).toThrow('una en una');
    // Un jugador no lo cambia
    expect(() => hacer(e, { tipo: 'editar-fichas', fichaIds: ['f1'], cambios: { tam: { ancho: 2, alto: 2 } } }, jug)).toThrow();
  });

  it('duplicar una criatura crea otra instancia; un personaje no se duplica', () => {
    const e = hacer(preparada(), { tipo: 'duplicar-fichas', copias: [{ fichaId: 'l2', copiaId: 'l3', x: 12, y: 4 }] });
    const copia = e.fichas!.find((f) => f.id === 'l3')!;
    const nueva = e.instancias!.find((i) => i.id === copia.actorId)!;
    expect(nueva.nombre).toBe('Lobo 3');
    // La criatura no estaba oculta (solo su ficha): la copia, igual
    expect(nueva.oculta).toBeUndefined();
    expect(copia).toMatchObject({ x: 12, y: 4, oculta: true, escenaId: 'esc' });
    expect(() => hacer(e, { tipo: 'duplicar-fichas', copias: [{ fichaId: 'f1', copiaId: 'f9', x: 0, y: 0 }] })).toThrow('duplicar');
  });

  it('quitar del mapa deja la criatura en la campaña; borrar la escena se lleva sus fichas', () => {
    let e = hacer(preparada(), { tipo: 'quitar-fichas', fichaIds: ['l1'] });
    expect(e.fichas!.map((f) => f.id)).toEqual(['f1', 'f2', 'l2']);
    expect(e.instancias).toHaveLength(2);
    e = hacer(e, { tipo: 'borrar-escena', escenaId: 'esc' });
    expect(e.fichas).toBeUndefined();
  });

  it('los jugadores no reciben las escondidas, las de una escena preparada ni las de una criatura oculta', () => {
    let e = preparada();
    const ids = (x: Estado, esDm: boolean) => filasPara(repartir(x).filter((f) => f.t === 'fichas'), { esDm, personajes: [pj1.id] }).map((f) => f.id);
    expect(ids(e, false)).toEqual(['f1', 'f2', 'l1']);
    expect(ids(e, true)).toEqual(['f1', 'f2', 'l1', 'l2']);
    expect(fichaALaVista(e, e.fichas![3])).toBe(false);
    // Ir y volver de tablas no pierde nada
    expect(juntar(repartir(e)).fichas).toEqual(e.fichas);
    // Una criatura oculta (emboscada) esconde su ficha
    e = { ...e, instancias: e.instancias!.map((i) => (i.id === 'i:0' ? { ...i, oculta: true } : i)) };
    expect(ids(e, false)).toEqual(['f1', 'f2']);
    // En una escena preparada no se manda ninguna
    let p = hacer(e0, { tipo: 'crear-escena', escenaId: 'p', nombre: 'Secreta' });
    p = hacer(p, { tipo: 'poner-fichas', escenaId: 'p', fichas: [{ fichaId: 'z', actorId: pj1.id, x: 0, y: 0 }] });
    expect(ids(p, false)).toEqual([]);
    // Al llevar al grupo allí, la escena pasa a la vista y sus fichas también
    p = hacer(p, { tipo: 'activar-escena', escenaId: 'p' });
    expect(ids(p, false)).toEqual(['z']);
  });

  it('se puede deshacer; un jugador, solo lo que movió de la suya', () => {
    const e1 = preparada();
    const a = accion({ tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 7, y: 7 }] }, jug, 2000);
    expect(DESHACIBLES.has(a.tipo)).toBe(true);
    const h = huella(e1, aplicarAccion(e1, a));
    expect(h.map((c) => c.t)).toEqual(['fichas']);
    expect(motivoDeshacer(e1, jug.rol, h)).toBeNull();
    const ajena = huella(e1, hacer(e1, { tipo: 'mover-fichas', movs: [{ fichaId: 'f2', x: 7, y: 7 }] }));
    expect(motivoDeshacer(e1, jug.rol, ajena)).toMatch('tu personaje');
    const puesta = huella(e0, preparada());
    expect(motivoDeshacer(e0, jug.rol, puesta)).not.toBeNull();
  });
});

describe('ayudas de las fichas', () => {
  it('lo que ocupa en casillas sale de su tamaño', () => {
    const e = preparada();
    const p = prepararInstancias(e, 'ogro', 1, { idBase: 'o', ahora: 0 });
    if (!p.ok) throw new Error(p.motivo);
    const conOgro = { ...e, instancias: [...e.instancias!, ...p.instancias] };
    expect(casillasDe(conOgro, { actorId: 'o:0' })).toEqual({ ancho: 2, alto: 2 });
    expect(casillasDe(conOgro, { actorId: 'i:0' })).toEqual({ ancho: 1, alto: 1 });
  });

  it('colocar varias cerca sin pisarse', () => {
    const ocupadas = [{ x: 0, y: 0, ancho: 1, alto: 1 }];
    expect(colocarCerca(ocupadas, 3, 3, { ancho: 1, alto: 1 })).toEqual({ x: 3, y: 3 });
    const otra = colocarCerca(ocupadas, 0, 0, { ancho: 1, alto: 1 });
    expect(otra).not.toEqual({ x: 0, y: 0 });
    expect(Math.max(Math.abs(otra.x), Math.abs(otra.y))).toBe(1);
  });

  it('motivoMover sirve para la pantalla', () => {
    const e = preparada();
    const f2 = e.fichas![1];
    expect(motivoMover(e, f2, { esDm: false, personajes: [pj1.id] })).toMatch('tu personaje');
    expect(motivoMover(e, f2, { esDm: false, personajes: [pj2.id] })).toBeNull();
  });
});

describe('las fichas caen dentro del lienzo de la escena (INC-6: el mapa ya no se estira)', () => {
  // 10 × 8 casillas de 50 px, con la rejilla corrida 25 px a la derecha: la casilla 0 empieza en x = 25
  const l = limitesLienzo({ ancho: 500, alto: 400, pxCasilla: 50, dx: 25, dy: 0 });
  it('los bordes salen en casillas desde el origen de la cuadrícula', () => {
    expect(l).toEqual({ x0: -0.5, y0: 0, x1: 9.5, y1: 8 });
  });
  it('lo que se sale se lleva a la casilla entera más cercana de dentro; lo de dentro no se toca', () => {
    const uno = { ancho: 1, alto: 1 };
    expect(dentroDelLienzo(3, 4, uno, l)).toEqual({ x: 3, y: 4 });
    expect(dentroDelLienzo(-5, -2, uno, l)).toEqual({ x: 0, y: 0 });
    expect(dentroDelLienzo(20, 20, uno, l)).toEqual({ x: 8, y: 7 });
    expect(dentroDelLienzo(20, 20, { ancho: 2, alto: 2 }, l)).toEqual({ x: 7, y: 6 });
  });
  it('las diminutas van de media en media casilla y una ficha que no cabe se queda arriba a la izquierda', () => {
    expect(dentroDelLienzo(-3, 20, { ancho: 0.5, alto: 0.5 }, l, 0.5)).toEqual({ x: -0.5, y: 7.5 });
    const chico = limitesLienzo({ ancho: 100, alto: 100, pxCasilla: 50 });
    expect(dentroDelLienzo(5, 5, { ancho: 4, alto: 4 }, chico)).toEqual({ x: 0, y: 0 });
  });
});

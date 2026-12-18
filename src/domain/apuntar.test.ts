import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { apuntarArma, bonoCobertura, coberturaEntre, modoConMapa, probabilidadAcierto, textoProbabilidad, unicoEnemigoAlAlcance } from './apuntar';
import { prepararInstancias } from './encuentro';
import type { Muro } from './muros';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, habilidades: [], botin: [], creada: 0, actualizada: 0 };
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

/** Una escena con el personaje 1 en (2, 2), el 2 en (3, 2), un lobo en (10, 2) y otro en (3, 3). */
function escena(muros: Muro[] = []): Estado {
  let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  if (muros.length) e = hacer(e, { tipo: 'poner-muros', escenaId: 'esc', muros });
  const p = prepararInstancias(e, 'lobo', 2, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 },
      { fichaId: 'f2', actorId: pj2.id, x: 3, y: 2 },
      { fichaId: 'l1', actorId: 'i:0', x: 10, y: 2 },
      { fichaId: 'l2', actorId: 'i:1', x: 30, y: 30 },
    ],
  });
}

describe('el único enemigo al alcance', () => {
  const todos = () => true;
  const poner = (e: Estado, id: string, x: number, y: number) => hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: id, x, y }] });
  it('con uno solo pegado, es él; con ninguno o con dos, hay que elegir', () => {
    const e = escena();
    expect(unicoEnemigoAlAlcance(e, 'esc', pj1.id, { cuerpo: 5 }, todos)).toBeNull();
    const uno = poner(e, 'l1', 2, 3);
    expect(unicoEnemigoAlAlcance(uno, 'esc', pj1.id, { cuerpo: 5 }, todos)).toBe('i:0');
    expect(unicoEnemigoAlAlcance(poner(uno, 'l2', 1, 3), 'esc', pj1.id, { cuerpo: 5 }, todos)).toBeNull();
  });
  it('no decide por un arma que también se lanza, ni cuenta a quien no se ve', () => {
    const uno = poner(escena(), 'l1', 2, 3);
    expect(unicoEnemigoAlAlcance(uno, 'esc', pj1.id, { cuerpo: 5, normal: 30, largo: 120 }, todos)).toBeNull();
    expect(unicoEnemigoAlAlcance(uno, 'esc', pj1.id, { cuerpo: 5 }, () => false)).toBeNull();
  });
});

const una = { x: 0, y: 0, ancho: 1, alto: 1 };
const en = (x: number, y: number) => ({ ...una, x, y });

describe('cobertura por muros (DMG, cuadrícula)', () => {
  it('sin muros entre las dos fichas no hay cobertura', () => {
    expect(coberturaEntre([], undefined, en(0, 0), en(5, 0))).toBe(0);
    expect(coberturaEntre([{ id: 'm', p: [20, 0, 20, 5] }], undefined, en(0, 0), en(5, 0))).toBe(0);
  });

  it('un muro entero en medio da cobertura total; una puerta abierta, ninguna', () => {
    const pared: Muro = { id: 'm', p: [3, -5, 3, 5] };
    expect(coberturaEntre([pared], undefined, en(0, 0), en(5, 0))).toBe('total');
    const puerta: Muro = { ...pared, puerta: 'puerta' };
    expect(coberturaEntre([puerta], ['m'], en(0, 0), en(5, 0))).toBe(0);
  });

  it('una esquina de muro que tapa la mitad: media cobertura; una tronera (casi toda tapada): tres cuartos', () => {
    // Un murete hasta y = 0.5 en x = 3: tapa la mitad de arriba del objetivo desde todas las esquinas
    expect(coberturaEntre([{ id: 'm', p: [3, -5, 3, 0.5] }], undefined, en(0, 0), en(5, 0))).toBe(2);
    // Una pared con un hueco estrecho (y de 1,38 a 1,42) por el que solo pasa una de las líneas
    const tronera: Muro[] = [{ id: 'a', p: [3, -5, 3, 1.38] }, { id: 'b', p: [3, 1.42, 3, 10] }];
    expect(coberturaEntre(tronera, undefined, en(0, 0), en(5, 2))).toBe(5);
  });

  it('justo detrás de la pared, cobertura total; pegado a ella por el otro lado, ninguna', () => {
    expect(coberturaEntre([{ id: 'm', p: [5, -5, 5, 5] }], undefined, en(0, 0), en(5, 0))).toBe('total');
    expect(coberturaEntre([{ id: 'm', p: [6, -5, 6, 5] }], undefined, en(0, 0), en(5, 0))).toBe(0);
  });

  it('un muro de terreno (matorral, rocas) da media cobertura como mucho', () => {
    expect(coberturaEntre([{ id: 'm', p: [3, -5, 3, 5], tipo: 'terreno' }], undefined, en(0, 0), en(5, 0))).toBe(2);
    expect(coberturaEntre([{ id: 'm', p: [3, -5, 3, 5], tipo: 'terreno' }, { id: 'n', p: [4, -5, 4, 5] }], undefined, en(0, 0), en(5, 0))).toBe('total');
  });

  it('una ficha grande se mira por la casilla que mejor se ve', () => {
    const grande = { x: 5, y: -1, ancho: 2, alto: 3 };
    // Muro que tapa del todo la fila de arriba (y < 0.5) y deja ver las de abajo
    expect(coberturaEntre([{ id: 'm', p: [3, -5, 3, 0.5] }], undefined, en(0, 0), grande)).toBe(0);
    expect(bonoCobertura(2)).toBe(2);
    expect(bonoCobertura('total')).toBe(0);
  });
});

describe('apuntar con un arma en el tablero', () => {
  it('cuerpo a cuerpo: llega a 5 pies; más lejos, no', () => {
    const e = escena();
    const cerca = apuntarArma(e, 'esc', pj1.id, pj2.id, { cuerpo: 5 }, 'la espada');
    expect(cerca).toMatchObject({ pies: 5, forma: 'cuerpo', cobertura: 0 });
    expect(cerca?.motivoNo).toBeUndefined();
    expect(apuntarArma(e, 'esc', pj1.id, 'i:0', { cuerpo: 5 }, 'la espada')?.motivoNo).toBe('Está a 40 pies y la espada llega a 5');
  });

  it('a distancia: normal sin nada, largo con desventaja, más allá no llega', () => {
    const e = escena();
    expect(apuntarArma(e, 'esc', pj1.id, 'i:0', { normal: 80, largo: 320 })).toMatchObject({ pies: 40, forma: 'distancia', motivos: [] });
    const lejos = apuntarArma(e, 'esc', pj1.id, 'i:0', { normal: 30, largo: 120 });
    expect(lejos).toMatchObject({ modo: 'desventaja', motivos: ['a más de 30 pies'] });
    expect(apuntarArma(e, 'esc', pj1.id, 'i:0', { normal: 20, largo: 30 })?.motivoNo).toBe('Está a 40 pies y el arma llega a 30');
  });

  it('una arrojadiza: cuerpo a cuerpo si está al lado y lanzada si está lejos', () => {
    const e = escena();
    expect(apuntarArma(e, 'esc', pj1.id, pj2.id, { cuerpo: 5, normal: 20, largo: 60 })?.forma).toBe('cuerpo');
    expect(apuntarArma(e, 'esc', pj1.id, 'i:0', { cuerpo: 5, normal: 20, largo: 60 })).toMatchObject({ forma: 'distancia', modo: 'desventaja' });
  });

  it('disparar con un enemigo en pie a 5 pies da desventaja; un aliado al lado, no', () => {
    const e = escena();
    // El personaje 2 está al lado, pero es aliado
    expect(apuntarArma(e, 'esc', pj1.id, 'i:0', { normal: 80, largo: 320 })?.modo).toBeUndefined();
    const conLobo = hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'l2', x: 1, y: 2 }] });
    expect(apuntarArma(conLobo, 'esc', pj1.id, 'i:0', { normal: 80, largo: 320 })).toMatchObject({ modo: 'desventaja', motivos: ['con un enemigo a 5 pies'] });
    // Si el que está al lado ha caído, ya no
    const caido = { ...conLobo, instancias: conLobo.instancias!.map((i) => (i.id === 'i:1' ? { ...i, pvActual: 0 } : i)) };
    expect(apuntarArma(caido, 'esc', pj1.id, 'i:0', { normal: 80, largo: 320 })?.modo).toBeUndefined();
  });

  it('los muros de la escena dan cobertura, y la total impide apuntar', () => {
    const e = escena([{ id: 'm', p: [6, -5, 6, 20] }]);
    const a = apuntarArma(e, 'esc', pj1.id, 'i:0', { normal: 80, largo: 320 });
    expect(a).toMatchObject({ cobertura: 'total', motivoNo: 'Tiene cobertura total: no hay línea hasta él' });
  });

  it('sin ficha en la escena no dice nada (el ataque va como antes)', () => {
    const e = escena();
    expect(apuntarArma(e, 'esc', pj1.id, 'nadie', { cuerpo: 5 })).toBeNull();
    expect(apuntarArma(e, undefined, pj1.id, pj2.id, { cuerpo: 5 })).toBeNull();
  });
});

describe('modo y probabilidad de acertar', () => {
  it('el modo del mapa se suma al elegido o al de la hoja', () => {
    expect(modoConMapa(undefined, undefined, 'desventaja')).toBe('desventaja');
    expect(modoConMapa('ventaja', undefined, 'desventaja')).toBeNull();
    expect(modoConMapa(null, 'ventaja', undefined)).toBeNull();
    expect(modoConMapa(undefined, 'ventaja', undefined)).toBe('ventaja');
  });

  it('1d20 + 5 contra CA 15: necesita un 10 (55 %); el 1 falla y el 20 acierta siempre', () => {
    expect(probabilidadAcierto(5, 15)).toBeCloseTo(0.55);
    expect(probabilidadAcierto(5, 30)).toBeCloseTo(0.05);
    expect(probabilidadAcierto(20, 5)).toBeCloseTo(0.95);
    expect(probabilidadAcierto(5, 30, { critMin: 19 })).toBeCloseTo(0.1);
  });

  it('ventaja, desventaja y los dados del bono', () => {
    expect(probabilidadAcierto(5, 15, { modo: 'ventaja' })).toBeCloseTo(1 - 0.45 ** 2);
    expect(probabilidadAcierto(5, 15, { modo: 'desventaja' })).toBeCloseTo(0.55 ** 2);
    // Bendición (+1d4: 2,5 de media) sube 12,5 puntos
    expect(probabilidadAcierto(5, 15, { dados: ['1d4'] })).toBeCloseTo(0.675);
    expect(probabilidadAcierto(5, 15, { dados: ['-1d4'] })).toBeCloseTo(0.425);
  });

  it('el texto nunca dice 0 % ni 100 % si hay alguna posibilidad', () => {
    expect(textoProbabilidad(0.55)).toBe('55 %');
    expect(textoProbabilidad(0.002)).toBe('<1 %');
    expect(textoProbabilidad(0.9975)).toBe('>99 %');
  });
});

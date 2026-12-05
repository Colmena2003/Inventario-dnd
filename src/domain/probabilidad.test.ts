// Probabilidad de acertar en el tablero (M-6): el cálculo, el alcance, la ventaja y la cobertura con fichas en medio.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { alcanceAtaqueConjuro, analizarAtaque, coberturaPorFichas, cruzaCaja, distanciaFichas, porcentaje, probabilidadImpacto, veProbabilidad } from './probabilidad';
import type { Criatura, Estado } from './tipos';

describe('probabilidad de impactar', () => {
  it('sin ventaja: las caras que llegan, con el 1 que falla y el 20 que acierta siempre', () => {
    expect(probabilidadImpacto(5, 15)).toBeCloseTo(11 / 20); // 10 a 20
    expect(probabilidadImpacto(20, 5)).toBeCloseTo(19 / 20); // el 1 falla igual
    expect(probabilidadImpacto(0, 30)).toBeCloseTo(1 / 20); // solo el 20
    expect(probabilidadImpacto(0, 30, { critico: 19 })).toBeCloseTo(2 / 20);
  });
  it('ventaja y desventaja', () => {
    expect(probabilidadImpacto(5, 15, { modo: 'ventaja' })).toBeCloseTo(1 - (9 / 20) ** 2);
    expect(probabilidadImpacto(5, 15, { modo: 'desventaja' })).toBeCloseTo((11 / 20) ** 2);
    expect(porcentaje(probabilidadImpacto(5, 15, { modo: 'ventaja' }))).toBe(80);
  });
  it('con ventaja y un dado de bono, el dado se tira una vez (no se repite con el d20)', () => {
    // +1d4 con ventaja contra 15 y +0: necesita 14, 13, 12 u 11 según el d4
    const esperado = [7, 8, 9, 10].reduce((s, c) => s + (1 - (1 - c / 20) ** 2) / 4, 0);
    expect(probabilidadImpacto(0, 15, { modo: 'ventaja', dados: ['1d4'] })).toBeCloseTo(esperado);
    expect(probabilidadImpacto(0, 15, { dados: ['-1d4'] })).toBeCloseTo((5 + 4 + 3 + 2) / 4 / 20);
  });
  it('el % nunca dice 0 ni 100 si queda un dado que lo cambie', () => {
    expect(porcentaje(probabilidadImpacto(0, 40, { modo: 'desventaja' }))).toBe(1);
    expect(porcentaje(probabilidadImpacto(30, 5, { modo: 'ventaja' }))).toBe(99);
    expect(porcentaje(0)).toBe(0);
  });
  it('alcance de un conjuro de ataque', () => {
    expect(alcanceAtaqueConjuro({ tipo: 'toque' })).toEqual({ cuerpo: 5 });
    expect(alcanceAtaqueConjuro({ tipo: 'distancia', pies: 120 })).toEqual({ normal: 120 });
    expect(alcanceAtaqueConjuro({ tipo: 'vista' }).normal).toBe(Number.POSITIVE_INFINITY);
  });
  it('la altura cuenta: volar a 30 pies saca de la espada', () => {
    const suelo = { x: 0, y: 0, ancho: 1, alto: 1 };
    expect(distanciaFichas(suelo, { x: 1, y: 0, ancho: 1, alto: 1, altura: 30 }, '5')).toBe(30);
    expect(distanciaFichas(suelo, { x: 1, y: 0, ancho: 1, alto: 1, altura: 0 }, '5')).toBe(5);
    expect(distanciaFichas(suelo, { x: 0, y: 0, ancho: 1, alto: 1, altura: 10 }, '5')).toBe(10);
  });
  it('un bono con dados (Bendición) se reparte cara a cara', () => {
    // +1d4: la media de necesitar 9, 8, 7 o 6 en el d20 con +5 contra 15
    expect(probabilidadImpacto(5, 15, { dados: ['1d4'] })).toBeCloseTo((12 + 13 + 14 + 15) / 4 / 20);
  });
});

describe('cruzar una ficha', () => {
  it('la línea de centro a centro pasa por la casilla de en medio, no por la de al lado', () => {
    expect(cruzaCaja({ x: 0.5, y: 0.5 }, { x: 4.5, y: 0.5 }, { x: 2, y: 0, ancho: 1, alto: 1 })).toBe(true);
    expect(cruzaCaja({ x: 0.5, y: 0.5 }, { x: 4.5, y: 0.5 }, { x: 2, y: 1, ancho: 1, alto: 1 })).toBe(false);
    // Rozar una esquina en diagonal no tapa
    expect(cruzaCaja({ x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }, { x: 1, y: 0, ancho: 1, alto: 1 })).toBe(false);
  });
});

const lobo: Criatura = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, ca: 13, botin: [], creada: 0, actualizada: 0,
  habilidades: [{ id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.' }],
};
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

/** pj1 en (0,0), pj2 en (3,0), lobo 1 en (6,0) y lobo 2 escondido en (1,0), pegado a pj1. */
function preparada(): Estado {
  const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  const p = prepararInstancias(e, 'lobo', 2, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 0, y: 0 },
      { fichaId: 'f2', actorId: pj2.id, x: 3, y: 0 },
      { fichaId: 'l1', actorId: 'i:0', x: 6, y: 0 },
      { fichaId: 'l2', actorId: 'i:1', x: 1, y: 0, oculta: true },
    ],
  });
}

const conCondicion = (e: Estado, id: string, c: string): Estado =>
  ({ ...e, instancias: (e.instancias ?? []).map((i) => (i.id === id ? { ...i, condiciones: [...(i.condiciones ?? []), c] } : i)) });

const arco = { normal: 80, largo: 320 };

describe('un ataque en el mapa', () => {
  it('a distancia: alcance, compañero en medio (cobertura media) y el lobo escondido pegado (desventaja, solo el Máster)', () => {
    const e = preparada();
    const comoJugador = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: arco });
    expect(comoJugador.distancia).toBe(30);
    expect(comoJugador.como).toBe('distancia');
    expect(comoJugador.cobertura).toBe('media');
    expect(comoJugador.ca).toBe(15);
    expect(comoJugador.modo).toBeUndefined();
    expect(comoJugador.probabilidad).toBeCloseTo(11 / 20);

    const comoDm = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: arco, esDm: true });
    expect(comoDm.modo).toBe('desventaja');
    expect(comoDm.motivos.map((m) => m.texto)).toContain('Lobo 2 a 5 pies');
  });

  it('cuerpo a cuerpo fuera de alcance, y distancia larga', () => {
    const e = preparada();
    const espada = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: { cuerpo: 5 } });
    expect(espada.fueraDeAlcance).toBe(true);
    expect(espada.probabilidad).toBeNull();
    const daga = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: { cuerpo: 5, normal: 20, largo: 60 }, cobertura: 'ninguna' });
    expect(daga.como).toBe('distancia');
    expect(daga.modo).toBe('desventaja');
    expect(daga.motivos.some((m) => m.texto === 'Distancia larga')).toBe(true);
  });

  it('un objetivo volando fuera del alcance de la espada', () => {
    const e = hacer(preparada(), { tipo: 'mover-fichas', movs: [{ fichaId: 'l2', x: 1, y: 0, altura: 30 }] });
    const r = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:1', escenaId: 'esc', bono: 5, alcance: { cuerpo: 5 } });
    expect(r.distancia).toBe(30);
    expect(r.fueraDeAlcance).toBe(true);
  });

  it('condiciones del objetivo: derribado cerca da ventaja; paralizado a 5 pies, crítico seguro', () => {
    let e = conCondicion(preparada(), 'i:1', 'Derribado');
    const cerca = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:1', escenaId: 'esc', bono: 5, alcance: { cuerpo: 5 } });
    expect(cerca.modo).toBe('ventaja');
    e = conCondicion(preparada(), 'i:1', 'Paralizado');
    expect(analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:1', escenaId: 'esc', bono: 5, alcance: { cuerpo: 5 } }).criticoSeguro).toBe(true);
  });

  it('ventaja y desventaja se anulan; la cobertura del Máster manda', () => {
    const e = conCondicion(conCondicion(preparada(), 'i:0', 'Invisible'), 'i:0', 'Cegado');
    const r = analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: arco, cobertura: 'tresCuartos' });
    expect(r.modo).toBeUndefined();
    expect(r.ca).toBe(18);
    expect(analizarAtaque(e, { atacanteId: pj1.id, objetivoId: 'i:0', escenaId: 'esc', bono: 5, alcance: arco, cobertura: 'total' }).probabilidad).toBeNull();
  });

  it('la ficha escondida solo tapa para el Máster, y el % de una criatura solo lo ve el Máster', () => {
    const e = preparada();
    expect(coberturaPorFichas(e, 'esc', pj1.id, pj2.id, false).tapan).toEqual([]);
    expect(coberturaPorFichas(e, 'esc', pj1.id, pj2.id, true).tapan).toEqual(['i:1']);
    expect(veProbabilidad(e, 'i:0', false)).toBe(false);
    expect(veProbabilidad(e, 'i:0', true)).toBe(true);
    expect(veProbabilidad(e, pj2.id, false)).toBe(true);
    expect(actorDe(e, 'i:0')?.ca).toBe(13);
  });
});

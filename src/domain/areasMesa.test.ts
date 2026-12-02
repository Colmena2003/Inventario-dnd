// Plantillas de área en el tablero y salvaciones automáticas de las criaturas que pilla un conjuro.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { dentro, pillaFicha, plantillaDe } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { aplicarDanoConjuro, aplicarLanzamiento, prepararDanoConjuro, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === '2014')!, `h-${nombre}`);

describe('plantillas', () => {
  it('un cono de 15 pies sale del borde de quien lanza hacia el puntero y se abre tanto como largo es', () => {
    const p = plantillaDe({ forma: 'cono', pies: 15 }, true, { x: 0.5, y: 0.5 }, { x: 5, y: 0.5 });
    expect(p.forma).toBe('cono');
    expect(dentro(p, 3, 0.5)).toBe(true); // de frente
    expect(dentro(p, 3.5, 1.6)).toBe(true); // cerca de la boca, a un lado
    expect(dentro(p, 1.5, 2)).toBe(false); // demasiado abierto tan cerca
    expect(dentro(p, -1, 0.5)).toBe(false); // detrás
    expect(dentro(p, 4.6, 0.5)).toBe(false); // pasado su largo
  });
  it('la esfera de Bola de fuego va donde el puntero; Guardianes espirituales, alrededor de quien lanza', () => {
    const bola = plantillaDe({ forma: 'esfera', pies: 20 }, false, { x: 0, y: 0 }, { x: 10, y: 10 });
    expect(bola).toMatchObject({ forma: 'circulo', c: { x: 10, y: 10 }, r: 4 });
    const guardianes = plantillaDe({ forma: 'radio', pies: 15 }, true, { x: 2, y: 2 }, { x: 9, y: 9 });
    expect(guardianes).toMatchObject({ forma: 'circulo', c: { x: 2, y: 2 } });
  });
  it('el cubo personal de Ola atronadora queda pegado a quien lanza, en recto hacia el puntero', () => {
    const p = plantillaDe({ forma: 'cubo', pies: 15 }, true, { x: 0.5, y: 0.5 }, { x: 0.8, y: 6 });
    expect(p).toMatchObject({ forma: 'cuadrado', c: { x: 0.5, y: 2.5 }, lado: 3 });
  });
  it('la regla de plantillas decide si una ficha que solo roza está dentro', () => {
    const p = plantillaDe({ forma: 'esfera', pies: 5 }, false, null, { x: 0, y: 0 }); // radio de una casilla en la esquina
    expect(pillaFicha(p, { x: 0, y: 0, ancho: 1, alto: 1 }, 'centro')).toBe(true);
    const lejos = { x: 0.5, y: 0.5, ancho: 1, alto: 1 };
    expect(pillaFicha(p, lejos, 'centro')).toBe(false);
    expect(pillaFicha(p, lejos, 'cualquiera')).toBe(true);
  });
});

/** Un mago de nivel 9 y dos orcos: uno torpe y otro que supera siempre las de DES y SAB. */
function mesa(): { e: Estado; mago: Personaje } {
  const e0 = estadoInicial();
  const mago: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel: 9 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [], condiciones: [], agotamiento: 0 };
  const orco = (id: string) => ({ id, nombre: id, pvActual: 40, pvMax: 40, condiciones: [], criaturaId: `c-${id}` }) as unknown as Instancia;
  const bestia = (id: string, salv: string) => ({ id: `c-${id}`, nombre: id, actitud: 'agresiva', ca: 13, pv: 40, salvaciones: salv, habilidades: [], botin: [], creada: 1, actualizada: 1 });
  return {
    e: { ...e0, personajes: [mago], objetos: [], instancias: [orco('torpe'), orco('agil')], bestiario: [bestia('torpe', ''), bestia('agil', 'Dex +30, Wis +30')] as unknown as Estado['bestiario'] },
    mago,
  };
}

function lanzar(e: Estado, lanzadorId: string, h: HabilidadPj, el: Partial<EleccionLanzamiento>) {
  const con: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === lanzadorId ? { ...p, habilidades: [h] } : p)) };
  const r = prepararLanzamiento(con, { lanzadorId, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 10);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, estado: aplicarLanzamiento(con, r.plan) };
}

describe('salvaciones automáticas de las criaturas', () => {
  it('Bola de fuego sobre dos criaturas: cada una tira la suya, la tarjeta lo dice y el daño les llega según la salvación', () => {
    const { e, mago } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe', 'agil'] });
    const cambios = Object.fromEntries(plan.tarjeta!.objetivos.map((o) => [o.personajeId, o.cambios.join(' ')]));
    expect(cambios.torpe).toMatch(/Salvación de DES: \d+ contra CD \d+, la falla/);
    expect(cambios.agil).toMatch(/la supera/);
    const d = plan.tarjeta!.danoPendiente!;
    expect(d.atrapados).toEqual([{ personajeId: 'torpe', supera: false }, { personajeId: 'agil', supera: true }]);
    // 8d6 con un 6 en cada dado = 48: entero al que falla, la mitad al que supera
    const p = prepararDanoConjuro(estado, { quien: mago.id, nombre: 'Mago', estilo: {} as never }, d, () => 6);
    const tras = aplicarDanoConjuro(estado, 'nada', [], p);
    const pv = (id: string) => tras.instancias!.find((i) => i.id === id)!.pvActual;
    expect(pv('torpe')).toBe(0);
    expect(pv('agil')).toBe(40 - 24);
  });
  it('Inmovilizar persona: solo lleva la marca la criatura que falla la salvación', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Hold Person'), { nivel: 3, criaturas: ['torpe', 'agil'] });
    const efectos = (id: string) => estado.instancias!.find((i) => i.id === id)!.efectos ?? [];
    expect(efectos('torpe').map((x) => x.nombre)).toEqual(['Hold Person']);
    expect(efectos('agil')).toEqual([]);
  });
});

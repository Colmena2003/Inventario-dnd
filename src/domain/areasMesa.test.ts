// Plantillas de área en el tablero y salvaciones automáticas de las criaturas que pilla un conjuro.

import { describe, expect, it, vi } from 'vitest';

// Estas pruebas son del modo «la app tira todas las salvaciones al momento» (automatismo «Cada uno tira su salvación»
// apagado). El modo por defecto, con cada salvación pendiente de su botón, está en salvacionesPendientes.test.ts.
vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { areasAlEmpezarTurno, areasEnEscena, dentro, dentroDeArea, designaInafectados, sinLosSuyos, resolverAreaEnTurno, desplazar, moverAreaEfecto, pillaFicha, plantillaDe } from './areasMesa';
import { terminarConcentracion } from './uso';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { aplicarDanoConjuro, aplicarLanzamiento, prepararDanoConjuro, prepararLanzamiento, prepararRepeticion, type EleccionLanzamiento } from './lanzamiento';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, version = '2014') => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === version)!, `h-${nombre}`);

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
    // Lo suelto se encaja en una esquina o en el centro de una casilla: pilla lo mismo por los cuatro lados
    expect(plantillaDe({ forma: 'esfera', pies: 20 }, false, null, { x: 6.47, y: 4.61 })).toMatchObject({ c: { x: 6.5, y: 4.5 } });
    expect(plantillaDe({ forma: 'cubo', pies: 10 }, false, null, { x: 6.4, y: 3.7 })).toMatchObject({ c: { x: 6, y: 4 } });
    // Un cuadrado de 10 pies pilla 2 × 2 casillas y uno de 15, 3 × 3, caiga donde caiga el puntero
    for (const [pies, casillas] of [[5, 1], [10, 4], [15, 9], [20, 16]]) for (const q of [{ x: 6.5, y: 4.5 }, { x: 6, y: 4 }, { x: 6.3, y: 4.8 }]) {
      const p = plantillaDe({ forma: 'cuadrado', pies }, false, null, q);
      let n = 0;
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (pillaFicha(p, { x, y, ancho: 1, alto: 1 }, 'centro')) n++;
      expect([pies, n]).toEqual([pies, casillas]);
    }
    const guardianes = plantillaDe({ forma: 'radio', pies: 15 }, true, { x: 2, y: 2 }, { x: 9, y: 9 });
    expect(guardianes).toMatchObject({ forma: 'circulo', c: { x: 2, y: 2 } });
  });
  it('el cubo personal de Ola atronadora queda pegado a quien lanza, en recto hacia el puntero', () => {
    const p = plantillaDe({ forma: 'cubo', pies: 15 }, true, { x: 0.5, y: 0.5 }, { x: 0.8, y: 6 });
    expect(p).toMatchObject({ forma: 'cuadrado', c: { x: 0.5, y: 2.5 }, lado: 3 });
  });
  it('la altura cuenta: una esfera de 20 pies no pilla al que vuela a 60; un cilindro de 40 de alto, a 30 sí', () => {
    const bola = plantillaDe({ forma: 'esfera', pies: 20 }, false, null, { x: 5, y: 5 });
    const encima = { x: 4.5, y: 4.5, ancho: 1, alto: 1 };
    expect(pillaFicha(bola, encima, 'centro')).toBe(true);
    expect(pillaFicha(bola, { ...encima, altura: 15 }, 'centro')).toBe(true);
    expect(pillaFicha(bola, { ...encima, altura: 60 }, 'centro')).toBe(false);
    const columna = plantillaDe({ forma: 'cilindro', pies: 10, alto: 40 }, false, null, { x: 5, y: 5 });
    expect(pillaFicha(columna, { ...encima, altura: 30 }, 'centro')).toBe(true);
    expect(pillaFicha(columna, { ...encima, altura: 50 }, 'centro')).toBe(false);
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

describe('conjuros contra enemigos con área', () => {
  const sitio = { escenaId: 'esc', plantilla: { forma: 'circulo' as const, c: { x: 5, y: 5 }, r: 2 }, color: '#fff' };
  it('Confusión (2024) con la plantilla en el tablero llega a todos los que pilla; sin plantilla, a uno', () => {
    const { e, mago } = mesa();
    const { plan } = lanzar(e, mago.id, rasgo('Confusion', '2024'), { criaturas: ['torpe', 'agil'], area: sitio });
    expect(plan.tarjeta!.objetivos.map((o) => o.personajeId)).toEqual(['torpe', 'agil']);
    expect(() => lanzar(e, mago.id, rasgo('Confusion', '2024'), { criaturas: ['torpe', 'agil'] })).toThrow(/como mucho a 1/);
  });
  it('un área instantánea lleva su estallido en la tarjeta; una que dura, no (se queda en el mapa)', () => {
    const { e, mago } = mesa();
    const bola = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe'], area: sitio });
    expect(bola.plan.tarjeta!.estallido).toEqual({ escenaId: 'esc', plantilla: sitio.plantilla, color: '#fff' });
    const luna = lanzar(e, mago.id, rasgo('Moonbeam'), { nivel: 2, criaturas: ['torpe'], area: sitio });
    expect(luna.plan.tarjeta!.estallido).toBeUndefined();
  });
  it('Curar heridas en masa con la plantilla: cura a los marcados (hasta seis) y estalla en verde donde cayó', () => {
    const { e, mago } = mesa();
    const verde = { ...sitio, color: '#5fd17a' };
    const { plan } = lanzar(e, mago.id, rasgo('Mass Cure Wounds'), { objetivos: [mago.id], area: verde });
    expect(plan.tarjeta!.estallido?.color).toBe('#5fd17a');
  });
  it('Guardianes espirituales no afecta a los compañeros de quien lo lanza (los designa al lanzarlo); a los orcos, sí', () => {
    const { e: e0, mago } = mesa();
    const amiga = { ...estadoInicial().personajes[1], efectos: [], condiciones: [] };
    const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc', actorId, x, y, creada: 1, actualizada: 1 });
    const e = { ...e0, personajes: [...e0.personajes, amiga], fichas: [f('f1', mago.id, 5, 5), f('f2', amiga.id, 6, 5), f('f3', 'torpe', 4, 5)] } as unknown as Estado;
    const circulo = { escenaId: 'esc', plantilla: { forma: 'circulo' as const, c: { x: 5.5, y: 5.5 }, r: 3.5 }, color: '#fff', sigue: true };
    const sg = rasgo('Spirit Guardians');
    const { estado } = lanzar(e, mago.id, sg, { area: circulo, elegido: sg.conjuro!.elige?.opciones[0] });
    const ef = estado.personajes.find((p) => p.id === mago.id)!.efectos!.find((x) => x.area)!;
    expect(ef.area!.excluyeAliados).toBe(true);
    expect(dentroDeArea(estado, mago.id, ef.area!, 'centro')).toEqual(['torpe']);
    // Al ponerla (el diálogo y el tablero): los suyos tampoco cuentan como dentro, en las dos ediciones
    expect(sinLosSuyos(e, mago.id, [mago.id, amiga.id, 'torpe'])).toEqual(['torpe']);
    const sg24 = (hechizos as EntradaConjuro[]).find((x) => x.nombre === 'Spirit Guardians' && x.version === '2024')!;
    expect([sg.descripcion, sg24.descripcion].map(designaInafectados)).toEqual([true, true]);
    expect(designaInafectados(rasgo('Fireball').descripcion)).toBe(false);
  });
  it('un conjuro de un objetivo con «radio» (Producir llama) sigue siendo de uno aunque venga con plantilla', () => {
    const { e, mago } = mesa();
    expect(() => lanzar(e, mago.id, rasgo('Produce Flame'), { criaturas: ['torpe', 'agil'], area: sitio })).toThrow(/como mucho a 1/);
  });
});

describe('salvaciones automáticas de las criaturas', () => {
  it('Bola de fuego sobre dos criaturas: cada una tira la suya, la tarjeta lo dice y el daño les llega según la salvación', () => {
    const { e, mago } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe', 'agil'] });
    const salv = Object.fromEntries(plan.tarjeta!.objetivos.map((o) => [o.personajeId, o.salvacion]));
    // Con un 10 en el d20: el torpe (+0) falla y el ágil (+30) supera; la tarjeta guarda su dado y su bono
    expect(salv.torpe).toMatchObject({ car: 'des', total: 10, supera: false, dados: [10], mod: 0 });
    expect(salv.agil).toMatchObject({ total: 40, supera: true, mod: 30 });
    const d = plan.tarjeta!.danoPendiente!;
    expect(d.atrapados).toEqual([{ personajeId: 'torpe', supera: false }, { personajeId: 'agil', supera: true }]);
    // 8d6 con un 6 en cada dado = 48: entero al que falla, la mitad al que supera
    const p = prepararDanoConjuro(estado, { quien: mago.id, nombre: 'Mago', estilo: {} as never }, d, () => 6);
    // Cada uno con su fila: cuánto le llega y su vida antes y después
    expect(p.golpes).toMatchObject([{ personajeId: 'torpe', n: 48, pvAntes: 40, pvDespues: 0 }, { personajeId: 'agil', n: 24, supera: true, pvDespues: 16 }]);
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
  it('Inmovilizar persona no le hace nada a una bestia: no tira y la tarjeta dice por qué', () => {
    const { e, mago } = mesa();
    const conTipo: Estado = { ...e, bestiario: e.bestiario!.map((c) => (c.id === 'c-torpe' ? { ...c, tipo: 'Beast' } : { ...c, tipo: 'Humanoid (orc)' })) };
    const { plan, estado } = lanzar(conTipo, mago.id, rasgo('Hold Person'), { nivel: 3, criaturas: ['torpe', 'agil'] });
    const torpe = plan.tarjeta!.objetivos.find((o) => o.personajeId === 'torpe')!;
    expect(torpe.salvacion).toBeUndefined();
    expect(torpe.cambios.join()).toMatch(/No le afecta: no es humanoide/);
    expect(estado.instancias!.find((i) => i.id === 'torpe')!.efectos ?? []).toEqual([]);
  });
});

describe('áreas que se quedan en el mapa', () => {
  const sitio = { escenaId: 'esc', plantilla: { forma: 'circulo' as const, c: { x: 5, y: 5 }, r: 1 }, color: '#fff' };
  it('Rayo de luna deja su área en el efecto de quien lo lanza, con su salvación y su daño para repetirlo', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Moonbeam'), { nivel: 2, criaturas: ['torpe'], area: sitio });
    const ef = estado.personajes[0].efectos!.find((x) => x.area)!;
    expect(ef.concentracion).toBe(true);
    expect(ef.area).toMatchObject({ escenaId: 'esc', plantilla: sitio.plantilla, salvacion: { car: 'con' }, alcancePies: 120 });
    expect(ef.area!.dano!.partes.length).toBeGreaterThan(0);
    expect(areasEnEscena(estado, 'esc').map((a) => a.efecto.id)).toEqual([ef.id]);
    // Se mueve; al perder la concentración, se va del mapa
    const movida = moverAreaEfecto(estado, mago.id, ef.id, desplazar(sitio.plantilla, 2, -1));
    expect(areasEnEscena(movida, 'esc')[0].area.plantilla).toMatchObject({ c: { x: 7, y: 4 } });
    expect(areasEnEscena(terminarConcentracion(movida, mago.id), 'esc')).toEqual([]);
  });
  it('Bola de fuego es instantánea: no deja nada en el mapa', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe'], area: sitio });
    expect(areasEnEscena(estado, 'esc')).toEqual([]);
  });
  it('repetirla sobre quien está dentro: cada uno tira su salvación y la tarjeta lleva el daño según la suya', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Moonbeam'), { nivel: 2, area: sitio });
    const ef = estado.personajes[0].efectos!.find((x) => x.area)!;
    const r = prepararRepeticion(estado, ef, ['torpe', 'agil'], () => 10)!;
    expect(r.dados).toHaveLength(2);
    expect(r.tarjeta.repeticion).toBe(true);
    expect(r.tarjeta.objetivos.map((o) => o.salvacion?.supera)).toEqual([false, false]);
    expect(r.tarjeta.danoPendiente!.atrapados).toEqual([{ personajeId: 'torpe', supera: false }, { personajeId: 'agil', supera: false }]);
  });
});

describe('al empezar el turno dentro de un área', () => {
  it('quien está dentro tiene su salvación pendiente; resuelta, no vuelve a salir en ese turno', () => {
    const { e, mago } = mesa();
    const sitio = { escenaId: 'esc', plantilla: { forma: 'circulo' as const, c: { x: 5.5, y: 5.5 }, r: 1 }, color: '#fff' };
    const { estado } = lanzar(e, mago.id, rasgo('Moonbeam'), { nivel: 2, area: sitio });
    const conFichas: Estado = {
      ...estado, encuentro: { ...(estado.encuentro ?? {}), activo: true, turno: 'torpe', turnoDesde: 7 } as Estado['encuentro'],
      fichas: [{ id: 'f1', escenaId: 'esc', actorId: 'torpe', x: 5, y: 5 }, { id: 'f2', escenaId: 'esc', actorId: 'agil', x: 12, y: 12 }] as Estado['fichas'],
    };
    const dentro = areasAlEmpezarTurno(conFichas, 'torpe', 'centro', 7);
    expect(dentro).toMatchObject([{ nombre: 'Moonbeam', lanzadorId: mago.id, salvacion: { car: 'con' } }]);
    expect(areasAlEmpezarTurno(conFichas, 'agil', 'centro', 7)).toEqual([]);
    const tras = resolverAreaEnTurno(conFichas, 'torpe', dentro[0].clave);
    expect(areasAlEmpezarTurno(tras, 'torpe', 'centro', 7)).toEqual([]);
    // En el turno siguiente vuelve a tocarle
    expect(areasAlEmpezarTurno(tras, 'torpe', 'centro', 8)).toHaveLength(1);
  });
});

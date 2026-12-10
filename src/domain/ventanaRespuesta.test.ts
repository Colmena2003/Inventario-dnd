// Ventana de respuesta (P1, ventanaRespuesta.ts): el golpe de una criatura espera las reacciones que lo cambian, y se
// aplica con lo que hayan hecho. De punta a punta por las acciones, como en la mesa.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { espaciosMax } from './conjuros';
import { economiaDe } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura, HabilidadPj, TarjetaLanzamiento } from './tipos';
import { ESPERA_MS, quienesPueden, tocaResolver } from './ventanaRespuesta';

const garra: HabilidadCriatura = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
const aliento: HabilidadCriatura = {
  id: 'aliento', tipo: 'accion', nombre: 'Aliento helado', gasto: 'accion',
  ataque: { objetivos: 0, danos: [{ cantidad: 6, caras: 8, tipo: 'frío' }], salvacion: { car: 'con', cdDe: 'con', alSuperar: 'mitad' } },
};
const bestia: Criatura = {
  id: 'c-b', nombre: 'Bestia', actitud: 'agresiva', ca: 15, pv: 60, desafio: '5', velocidad: '30 pies',
  caracteristicas: { fue: 18, des: 12, con: 16, int: 10, sab: 10, car: 8 },
  habilidades: [garra, aliento], botin: [], creada: 1, actualizada: 1,
};

const escudo: HabilidadPj = { id: 'h-escudo', nombre: 'Shield', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } };
const absorber: HabilidadPj = { id: 'h-abs', nombre: 'Absorb Elements', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } };
const esquiva: HabilidadPj = { id: 'h-esq', nombre: 'Esquiva asombrosa', tipo: 'clase', coste: 'Reacción' };

const base0: Estado = migrar(estadoInicial());
const maga = base0.personajes.find((p) => espaciosMax(p).some((n) => n > 0))!;
const otro = base0.personajes.find((p) => p.id !== maga.id)!;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugMaga: Quien = { rol: { tipo: 'jugador', personajeId: maga.id }, actor: maga.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));

function mesa(): Estado {
  let e: Estado = { ...base0, bestiario: [bestia] };
  e = {
    ...e, personajes: e.personajes.map((p) => ({
      ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [],
      habilidades: [...(p.habilidades ?? []), ...(p.id === maga.id ? [escudo, absorber] : p.id === otro.id ? [esquiva] : [])],
    })),
  };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const idBestia = (e: Estado) => e.instancias![0].id;
/** El d20 que se quiera y un 3 en los demás dados. */
const dados = (d20: number) => (caras: number) => (caras === 20 ? d20 : 3);

/** La criatura ataca: el plan, y la acción que lo anuncia con ventana (si alguien puede responder). */
function atacar(e: Estado, objetivo: string, d20: number, habilidadId = 'garra') {
  const r = prepararAtaqueCriatura(e, { instanciaId: idBestia(e), habilidadId, objetivos: [objetivo] }, dados(d20));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  const quienes = quienesPueden(e, r.plan.detalle);
  const despues = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada, ...(quienes.length ? { espera: { hasta: 1000 + ESPERA_MS, quienes } } : {}) });
  return { plan: r.plan, entrada, quienes, e: despues };
}
const tarjeta = (e: Estado, id: string): TarjetaLanzamiento => {
  const x = e.registro!.find((y) => y.id === id)!;
  if (x.tipo !== 'lanzamiento') throw new Error('no es una tarjeta');
  return x.lanzamiento;
};
const pv = (e: Estado, id: string) => actorDe(e, id)!.pvActual;
const responder = (e: Estado, entradaId: string, actorId: string, reaccion: 'escudo' | 'esquiva' | 'absorber' | 'nada', q: Quien = jugMaga) =>
  hacer(e, {
    tipo: 'responder-ventana', entradaId, actorId, reaccion,
    ...(reaccion !== 'nada' ? { entrada: crearEntrada({ autor: 'x', quien: actorId, tipo: 'accion', texto: 'reacción' }), efectoId: `ef-${reaccion}` } : {}),
  }, q);

describe('ventana de respuesta (P1)', () => {
  it('Escudo se ofrece solo si con +5 falla, y entonces el golpe espera', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    // Bono +7: impacta justo (total = CA) → con Escudo fallaría
    const justo = atacar(e0, maga.id, ca - 7);
    expect(justo.quienes).toEqual([{ actorId: maga.id, reacciones: ['escudo'] }]);
    expect(tarjeta(justo.e, justo.entrada.id).espera).toBeDefined();
    expect(pv(justo.e, maga.id)).toBe(60); // aún no le ha llegado nada
    // Impacta por mucho: Escudo no lo cambia, no hay ventana y el golpe se aplica en el acto
    const sobrado = atacar(e0, maga.id, Math.min(19, ca - 7 + 6));
    expect(sobrado.quienes).toEqual([]);
    expect(pv(sobrado.e, maga.id)).toBeLessThan(60);
  });

  it('con Escudo falla: gasta reacción y espacio, y al resolver no recibe nada', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    const a = atacar(e0, maga.id, ca - 7);
    const usados = a.e.personajes.find((p) => p.id === maga.id)!.espaciosUsados?.[0] ?? 0;
    let e = responder(a.e, a.entrada.id, maga.id, 'escudo');
    expect(economiaDe(e, maga.id).reaccion).toBe(true);
    expect(e.personajes.find((p) => p.id === maga.id)!.espaciosUsados?.[0]).toBe(usados + 1);
    const t = tarjeta(e, a.entrada.id);
    expect(t.objetivos[0].cambios.join(' ')).toContain('Escudo: falla');
    expect(tocaResolver(t.espera!, 0)).toBe(true); // ya respondió el único que podía
    e = hacer(e, { tipo: 'resolver-ventana', entradaId: a.entrada.id });
    expect(pv(e, maga.id)).toBe(60);
    expect(tarjeta(e, a.entrada.id).espera).toBeUndefined();
    // Resolver otra vez no hace nada (otro navegador llegó antes)
    expect(hacer(e, { tipo: 'resolver-ventana', entradaId: a.entrada.id }).personajes).toEqual(e.personajes);
  });

  it('sin respuesta, al acabar el tiempo se aplica el golpe entero', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    const a = atacar(e0, maga.id, ca - 7);
    expect(tocaResolver(tarjeta(a.e, a.entrada.id).espera!, 1000 + ESPERA_MS - 1)).toBe(false);
    expect(tocaResolver(tarjeta(a.e, a.entrada.id).espera!, 1000 + ESPERA_MS)).toBe(true);
    const e = hacer(a.e, { tipo: 'resolver-ventana', entradaId: a.entrada.id });
    expect(pv(e, maga.id)).toBe(60 - a.plan.danos[0].n);
    expect(tarjeta(e, a.entrada.id).golpes?.[0].n).toBe(a.plan.danos[0].n);
  });

  it('«nada» cierra la ventana sin gastar la reacción', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    const a = atacar(e0, maga.id, ca - 7);
    const e = responder(a.e, a.entrada.id, maga.id, 'nada');
    expect(economiaDe(e, maga.id).reaccion).toBeUndefined();
    expect(tocaResolver(tarjeta(e, a.entrada.id).espera!, 0)).toBe(true);
  });

  it('Esquiva asombrosa: recibe la mitad del golpe', () => {
    const e0 = mesa();
    const a = atacar(e0, otro.id, 19);
    expect(a.quienes).toEqual([{ actorId: otro.id, reacciones: ['esquiva'] }]);
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: otro.id }, actor: otro.nombre };
    let e = responder(a.e, a.entrada.id, otro.id, 'esquiva', jug);
    e = hacer(e, { tipo: 'resolver-ventana', entradaId: a.entrada.id });
    expect(pv(e, otro.id)).toBe(60 - Math.floor(a.plan.danos[0].n / 2));
  });

  it('Absorber elementos: resiste el frío de un aliento', () => {
    const e0 = mesa();
    const a = atacar(e0, maga.id, 10, 'aliento');
    expect(a.quienes).toEqual([{ actorId: maga.id, reacciones: ['absorber'] }]);
    let e = responder(a.e, a.entrada.id, maga.id, 'absorber');
    e = hacer(e, { tipo: 'resolver-ventana', entradaId: a.entrada.id });
    expect(pv(e, maga.id)).toBe(60 - Math.floor(a.plan.danos[0].n / 2));
  });

  it('permisos: solo respondes por tu personaje, y aplicar es del Máster', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    const a = atacar(e0, maga.id, ca - 7);
    const jugOtro: Quien = { rol: { tipo: 'jugador', personajeId: otro.id }, actor: otro.nombre };
    expect(motivoAccion(a.e, accion({ tipo: 'responder-ventana', entradaId: a.entrada.id, actorId: maga.id, reaccion: 'nada' }, jugOtro))).toBe('Solo respondes por tu personaje');
    expect(motivoAccion(a.e, accion({ tipo: 'resolver-ventana', entradaId: a.entrada.id }, jugMaga))).toBe('Las criaturas las lleva el Máster');
  });

  it('responder tarde (ya aplicado) avisa en vez de cambiar nada', () => {
    const e0 = mesa();
    const ca = actorDe(e0, maga.id)!.ca!;
    const a = atacar(e0, maga.id, ca - 7);
    const e = hacer(a.e, { tipo: 'resolver-ventana', entradaId: a.entrada.id });
    expect(() => responder(e, a.entrada.id, maga.id, 'escudo')).toThrow('Llegas tarde');
  });

  it('con el automatismo «Reacciones» apagado no hay ventana', () => {
    const e0 = mesa();
    const sin = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, automatismos: { reacciones: false as const } } } };
    const ca = actorDe(sin, maga.id)!.ca!;
    expect(atacar(sin, maga.id, ca - 7).quienes).toEqual([]);
  });
});

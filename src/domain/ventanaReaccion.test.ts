// La ventana de reacción (M-6): a quién se pregunta, qué se usa solo y qué no sale, según la preferencia del personaje.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { prepararInstancias } from './encuentro';
import { rutaDeFicha } from './movimiento';
import { migrar } from './objetos';
import type { Criatura, Estado, HabilidadPj, Personaje } from './tipos';
import { camposPreferencia, esParaMi, ofertasAnte, ofertasOportunidad, OPORTUNIDAD, preferenciaDe, REACCIONES_CONFIGURABLES } from './ventanaReaccion';

const lobo: Criatura = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, botin: [], creada: 0, actualizada: 0,
  habilidades: [{ id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.' }],
};
const escudo: HabilidadPj = { id: 'es', nombre: 'Shield', tipo: 'conjuro', mecanica: 'texto', conjuro: { nivel: 1, escuela: 'Abjuración', innato: true } as never };
const base: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj1, pj2] = base.personajes;
const e0: Estado = { ...base, personajes: base.personajes.map((p) => (p.id === pj1.id ? { ...p, habilidades: [escudo] } : p)) };
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
const pj = (e: Estado, id = pj1.id) => e.personajes.find((p) => p.id === id)!;
const conPref = (e: Estado, id: string, reaccion: string, pref: 'preguntar' | 'siempre' | 'nunca') =>
  hacer(e, { tipo: 'cambiar-ficha', personajeId: id, campos: camposPreferencia(pj(e, id), reaccion, pref) });

describe('preferencias de reacción', () => {
  it('preguntar por defecto; se guarda en la ficha con «cambiar-ficha» y la de por defecto no deja rastro', () => {
    expect(preferenciaDe(pj(e0), 'escudo')).toBe('preguntar');
    let e = conPref(e0, pj1.id, 'escudo', 'siempre');
    expect(pj(e).reaccionesPref).toEqual({ escudo: 'siempre' });
    e = conPref(e, pj1.id, OPORTUNIDAD, 'nunca');
    expect(preferenciaDe(pj(e), OPORTUNIDAD)).toBe('nunca');
    e = conPref(conPref(e, pj1.id, 'escudo', 'preguntar'), pj1.id, OPORTUNIDAD, 'preguntar');
    expect(pj(e).reaccionesPref).toBeUndefined();
    expect(REACCIONES_CONFIGURABLES[0].id).toBe(OPORTUNIDAD);
  });

  it('ante un ataque: preguntar sale, siempre sale sola, nunca no sale', () => {
    expect(ofertasAnte(e0, 'te-atacan', [pj1.id, pj2.id]).map((o) => [o.reaccionId, o.sola])).toEqual([['escudo', false]]);
    expect(ofertasAnte(conPref(e0, pj1.id, 'escudo', 'siempre'), 'te-atacan', [pj1.id])[0].sola).toBe(true);
    expect(ofertasAnte(conPref(e0, pj1.id, 'escudo', 'nunca'), 'te-atacan', [pj1.id])).toEqual([]);
    expect(ofertasAnte(hacer(e0, { tipo: 'automatismo', cual: 'reacciones', si: false }), 'te-atacan', [pj1.id])).toEqual([]);
  });
});

describe('ataque de oportunidad en la ventana', () => {
  function preparada(): Estado {
    const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
    const p = prepararInstancias(e, 'lobo', 1, { idBase: 'i', ahora: 1000 });
    if (!p.ok) throw new Error(p.motivo);
    return hacer(e, {
      tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
      fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 }, { fichaId: 'l1', actorId: 'i:0', x: 3, y: 2 }],
    });
  }

  it('el personaje que se aleja provoca al lobo: se pregunta al Máster; el lobo que se aleja, al jugador según su preferencia', () => {
    const e = preparada();
    const huye = ofertasOportunidad(e, 'f1', rutaDeFicha(e, 'f1', [], { x: 0, y: 2 })!);
    expect(huye.map((o) => o.personajeId)).toEqual(['i:0']);
    expect(esParaMi(e, huye[0], { esDm: true, personajes: [] })).toBe(true);
    expect(esParaMi(e, huye[0], { esDm: false, personajes: [pj1.id] })).toBe(false);

    const lobo = ofertasOportunidad(e, 'l1', rutaDeFicha(e, 'l1', [], { x: 6, y: 2 })!);
    expect(lobo.map((o) => [o.personajeId, o.sola])).toEqual([[pj1.id, false]]);
    expect(esParaMi(e, lobo[0], { esDm: false, personajes: [pj1.id] })).toBe(true);
    const nunca = conPref(e, pj1.id, OPORTUNIDAD, 'nunca');
    expect(ofertasOportunidad(nunca, 'l1', rutaDeFicha(nunca, 'l1', [], { x: 6, y: 2 })!)).toEqual([]);
    expect(ofertasOportunidad(e, 'f1', rutaDeFicha(e, 'f1', [], { x: 0, y: 2 })!, { retirado: true })).toEqual([]);
  });
});

// Que el tipo siga diciendo lo que guarda
const _p: Pick<Personaje, 'reaccionesPref'> = { reaccionesPref: { escudo: 'siempre' } };
void _p;

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { espaciosMax } from './conjuros';
import { economiaDe } from './economia';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { espacioPara, reaccionesDe } from './reacciones';
import { crearEntrada } from './registro';
import type { Estado, HabilidadPj, PuestoIniciativa } from './tipos';

const base: Estado = migrar(estadoInicial());
const maga = base.personajes.find((p) => espaciosMax(p).some((n) => n > 0))!;
const otro = base.personajes.find((p) => p.id !== maga.id)!;
const escudo: HabilidadPj = { id: 'h-escudo', nombre: 'Shield', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } };
const esquiva: HabilidadPj = { id: 'h-esq', nombre: 'Esquiva asombrosa', tipo: 'clase', coste: 'Reacción' };
const con = (e: Estado, id: string, h: HabilidadPj): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, habilidades: [...(p.habilidades ?? []), h] } : p)) });
const e0 = con(con(base, maga.id, escudo), otro.id, esquiva);
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugMaga: Quien = { rol: { tipo: 'jugador', personajeId: maga.id }, actor: maga.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = jugMaga) => aplicarAccion(e, accion(c, q));
const usar = (e: Estado, pj: string, h: string, q: Quien = jugMaga) =>
  hacer(e, { tipo: 'usar-reaccion', personajeId: pj, habilidadId: h, efectoId: 'ef-r', entrada: crearEntrada({ autor: 'x', quien: pj, tipo: 'accion', texto: 'reacción' }) }, q);

describe('reacciones como datos (A2.9)', () => {
  it('reconoce las reacciones por su nombre y su disparo', () => {
    expect(reaccionesDe(e0, maga.id, 'te-atacan').map((r) => r.def.id)).toEqual(['escudo']);
    expect(reaccionesDe(e0, otro.id, 'te-atacan').map((r) => r.def.id)).toEqual(['esquiva']);
    expect(reaccionesDe(e0, maga.id, 'te-danan')).toEqual([]);
  });

  it('Escudo: gasta la reacción y un espacio, y da +5 a la CA', () => {
    const ca = hoja(e0, maga).ca.total;
    const usados = maga.espaciosUsados?.[0] ?? 0;
    const e = usar(e0, maga.id, escudo.id);
    const p = e.personajes.find((x) => x.id === maga.id)!;
    expect(economiaDe(e, maga.id).reaccion).toBe(true);
    expect(p.espaciosUsados?.[0]).toBe(usados + 1);
    expect(hoja(e, p).ca.total).toBe(ca + 5);
    expect(e.registro![0].tipo).toBe('accion');
    // Sin reacción ya no se ofrece ni se puede usar otra vez
    expect(reaccionesDe(e, maga.id, 'te-atacan')).toEqual([]);
    expect(() => usar(e, maga.id, escudo.id)).toThrow('ya ha gastado su reacción');
  });

  it('Escudo acaba al inicio de su próximo turno, y la reacción vuelve', () => {
    const P = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
    let e = aplicarAccion(e0, accion({ tipo: 'iniciativa', puestos: [P(otro.id, 20), P(maga.id, 10)] }, dm));
    e = aplicarAccion(e, accion({ tipo: 'empezar-combate' }, dm));
    e = usar(e, maga.id, escudo.id); // en el turno del otro
    e = aplicarAccion(e, accion({ tipo: 'cambiar-turno', dir: 1, desde: otro.id }, dm));
    expect(e.encuentro!.turno).toBe(maga.id);
    expect(e.personajes.find((p) => p.id === maga.id)!.efectos?.some((x) => x.nombre === 'Escudo') ?? false).toBe(false);
    expect(economiaDe(e, maga.id).reaccion).toBeUndefined();
  });

  it('sin espacios de conjuro no se ofrece Escudo', () => {
    const sin = { ...e0, personajes: e0.personajes.map((p) => (p.id === maga.id ? { ...p, espaciosUsados: espaciosMax(p), pactoUsados: 99 } : p)) };
    expect(espacioPara(sin.personajes.find((p) => p.id === maga.id)!, 1)).toBeNull();
    expect(reaccionesDe(sin, maga.id, 'te-atacan')).toEqual([]);
  });

  it('cada uno usa las suyas; el DM, las de cualquiera', () => {
    const c: CuerpoAccion = { tipo: 'usar-reaccion', personajeId: otro.id, habilidadId: esquiva.id, efectoId: 'x', entrada: crearEntrada({ autor: 'x', tipo: 'accion', texto: '' }) };
    expect(motivoAccion(e0, { ...c, quien: jugMaga })).not.toBeNull();
    expect(motivoAccion(e0, { ...c, quien: dm })).toBeNull();
  });
});

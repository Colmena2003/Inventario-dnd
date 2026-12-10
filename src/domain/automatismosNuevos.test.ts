// Interruptores por campaña de lo que se automatizó después (A5.7): 0 PV, recetas, salvaciones de área, reacciones,
// daño por turno y aviso de nivel. Encendidos por defecto; el DM los apaga uno a uno.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { AUTOMATISMOS, automatico, cambiarAutomatismo, modoAutomatismo, type IdAutomatismo } from './automatismos';
import { migrar } from './objetos';
import { recetaDe } from './rasgosAuto';
import { reaccionesDe } from './reacciones';
import { pendientesTurno } from './turnos';
import type { Estado, HabilidadPj, PuestoIniciativa } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const apagar = (e: Estado, cual: IdAutomatismo) => hacer(e, { tipo: 'automatismo', cual, si: false });
const pj = (e: Estado, id = pj1.id) => e.personajes.find((p) => p.id === id)!;
const P = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = (e: Estado) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [P(pj1.id, 20), P(pj2.id, 10)] }), { tipo: 'empezar-combate' });
const NUEVOS: IdAutomatismo[] = ['ceroPv', 'recetas', 'salvacionesArea', 'reacciones', 'porTurno', 'avisoNivel'];

describe('interruptores nuevos (A5.7)', () => {
  it('salen en la lista, encendidos de entrada; se apagan y se vuelven a encender; no piden confirmación', () => {
    for (const id of NUEVOS) {
      expect(AUTOMATISMOS.some((a) => a.id === id), id).toBe(true);
      expect(modoAutomatismo(e0, id), id).toBe('auto');
      const off = apagar(e0, id);
      expect(modoAutomatismo(off, id), id).toBe('apagado');
      expect(modoAutomatismo(hacer(off, { tipo: 'automatismo', cual: id, modo: 'auto' }), id), id).toBe('auto');
      // «Reacciones» tiene el modo «Siempre» (P1, ventanaRespuesta.ts): el golpe espera al Máster
      if (id === 'reacciones') expect(modoAutomatismo(cambiarAutomatismo(e0, id, 'confirmar'), id)).toBe('confirmar');
      else expect(() => cambiarAutomatismo(e0, id, 'confirmar'), id).toThrow(/confirmación/);
    }
    expect(() => cambiarAutomatismo(e0, 'inventado' as IdAutomatismo, false)).toThrow(/no existe/);
  });

  it('0 PV: encendido, cae inconsciente y cada golpe es un fallo; apagado, solo bajan los PV', () => {
    const caer = (e: Estado) => hacer(hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -pj1.pvActual }), { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -1 });
    const on = pj(caer(e0));
    expect(on.condiciones).toContain('inconsciente');
    expect(on.muerte?.fallos).toBe(1);
    const off = pj(caer(apagar(e0, 'ceroPv')));
    expect(off.pvActual).toBe(0);
    expect(off.condiciones).not.toContain('inconsciente');
    expect(off.muerte?.fallos ?? 0).toBe(0);
  });

  it('0 PV: con él apagado, el turno no pide la tirada de muerte; las salvaciones de condiciones van aparte', () => {
    const e = combate(hacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -pj1.pvActual }));
    expect(pendientesTurno(e).some((x) => x.tipo === 'muerte')).toBe(true);
    const sinMuerte = combate(hacer(apagar(e0, 'ceroPv'), { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -pj1.pvActual }));
    expect(pendientesTurno(sinMuerte).some((x) => x.tipo === 'muerte')).toBe(false);
  });

  it('daño por turno: apagado, el turno no trae el daño continuo de sus efectos', () => {
    const quema = (e: Estado) => combate(hacer(e, { tipo: 'aplicar-efecto', ids: [pj1.id], efecto: { id: 'f', nombre: 'Ardiendo', duracion: { tipo: 'indefinida' }, modificadores: [], porTurno: { momento: 'inicio', formula: '1d4', tipo: 'dano', etiqueta: 'fuego' } } as never }));
    expect(pendientesTurno(quema(e0)).some((x) => x.tipo !== 'muerte' && x.tipo !== 'salvacion')).toBe(true);
    expect(pendientesTurno(quema(apagar(e0, 'porTurno'))).some((x) => x.tipo !== 'muerte' && x.tipo !== 'salvacion')).toBe(false);
  });

  it('rasgos con receta: apagado, Segundo aliento se usa a mano', () => {
    const h: HabilidadPj = { id: 'sa', nombre: 'Second Wind', tipo: 'clase', mecanica: 'texto', usosMax: 1, usos: 1, recarga: 'Descanso corto' };
    const p = { ...pj(e0), clases: [{ clase: 'Guerrero', nivel: 2 }], habilidades: [h] };
    const con = (e: Estado) => ({ ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) });
    expect(recetaDe(con(e0), p, h)).not.toBeNull();
    expect(recetaDe(con(apagar(e0, 'recetas')), p, h)).toBeNull();
  });

  it('reacciones: apagado, a nadie le salen (ni Escudo)', () => {
    const escudo: HabilidadPj = { id: 'es', nombre: 'Shield', tipo: 'conjuro', mecanica: 'texto', conjuro: { nivel: 1, escuela: 'Abjuración', innato: true } as never };
    const p = { ...pj(e0), habilidades: [escudo] };
    const con = (e: Estado) => ({ ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) });
    expect(reaccionesDe(con(e0), p.id, 'te-atacan').length).toBe(1);
    expect(reaccionesDe(con(apagar(e0, 'reacciones')), p.id, 'te-atacan')).toEqual([]);
  });

  it('sin la herramienta «Reglas automáticas», ninguno de los nuevos', () => {
    const e = hacer(e0, { tipo: 'herramientas', seleccion: { ...Object.fromEntries(Object.keys(e0.party.reglas?.herramientas ?? {}).map((k) => [k, true])), automatizacion: false } as never });
    for (const id of NUEVOS) expect(automatico(e, id), id).toBe(false);
  });
});

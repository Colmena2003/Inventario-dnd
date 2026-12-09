// Fallos encontrados en la revisión del 2026-12-05 (combate en el cofre)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { tirarSalvacion } from './salvaciones';
import { alCambiarTurno, avisosVisibles } from './turnos';
import type { Criatura, Encuentro, Estado } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const bestia = { id: 'c-b', nombre: 'Asesino', actitud: 'agresiva', ca: 10, pv: 30, desafio: '1', velocidad: '30 pies',
  caracteristicas: { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [], botin: [], creada: 1, actualizada: 1 } as unknown as Criatura;
function mesa(oculta = false): Estado {
  let e: Estado = { ...migrar(estadoInicial()), bestiario: [bestia] };
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 40, pvActual: 40, efectos: [], condiciones: [] })) };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!('instancias' in r)) throw new Error('sin instancias');
  return anadirInstancias(e, r.instancias.map((i) => ({ ...i, ...(oculta ? { oculta: true } : {}) })));
}
const fijo = (n: number) => () => n;

describe('combate en el cofre', () => {
  it('una criatura paralizada falla sola la salvación de DES, aunque saque 20', () => {
    let e = mesa();
    const id = e.instancias![0].id;
    e = { ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones: ['paralizado'] })) };
    expect(tirarSalvacion(e, id, 'des', 10, 'prueba', fijo(20))!.supera).toBe(false);
    expect(tirarSalvacion(e, id, 'sab', 10, 'prueba', fijo(20))!.supera).toBe(true);
  });

  it('un personaje aturdido falla sola la salvación de FUE', () => {
    let e = mesa();
    const pj = e.personajes[0].id;
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj ? { ...p, condiciones: ['aturdido'] } : p)) };
    expect(tirarSalvacion(e, pj, 'fue', 10, 'prueba', fijo(20))!.supera).toBe(false);
  });

  it('en 2024 el agotamiento de una criatura resta 2 por nivel a su salvación', () => {
    let e = mesa();
    e = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion: '2024' } } };
    const id = e.instancias![0].id;
    const sin = tirarSalvacion(e, id, 'sab', 10, 'x', fijo(10))!.total;
    e = { ...e, instancias: e.instancias!.map((i) => ({ ...i, agotamiento: 3 })) };
    expect(tirarSalvacion(e, id, 'sab', 10, 'x', fijo(10))!.total).toBe(sin - 6);
  });

  it('lo que caduca en una criatura oculta no se anuncia a los jugadores', () => {
    let e = mesa(true);
    const id = e.instancias![0].id;
    const pj = e.personajes[0].id;
    e = { ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos: [{ id: 'ef', nombre: 'Bendecir', modificadores: [], duracion: { tipo: 'tiempo', segundos: 6 } }] })) } as Estado;
    const antes = { activo: true, ronda: 1, turno: id, orden: [{ id, tipo: 'criatura', iniciativa: 15 }, { id: pj, tipo: 'personaje', iniciativa: 10 }], turnoDesde: 1 } as unknown as Encuentro;
    const r = alCambiarTurno({ ...e, encuentro: antes }, antes, { turno: id, ronda: 2 }, 2);
    expect(avisosVisibles(r, true).join(' ')).toMatch(/Bendecir \(Asesino/);
    expect(avisosVisibles(r, false).join(' ')).not.toMatch(/Bendecir/);
  });

  it('deshacer una curación a 0 PV devuelve las salvaciones de muerte que tenía', () => {
    let e = mesa();
    const pj = e.personajes[0].id;
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj ? { ...p, pvActual: 0, condiciones: ['inconsciente'], muerte: { exitos: 1, fallos: 2 } } : p)) };
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'cu', peticion: { cura: true, objetivos: [{ id: pj, cantidad: 5 }] } } as CuerpoAccion);
    expect(e.personajes.find((p) => p.id === pj)!.muerte).toBeUndefined();
    e = hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'cu' });
    const p = e.personajes.find((x) => x.id === pj)!;
    expect(p.pvActual).toBe(0);
    expect(p.muerte).toEqual({ exitos: 1, fallos: 2 });
  });
});

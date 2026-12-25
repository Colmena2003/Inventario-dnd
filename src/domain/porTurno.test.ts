// Lo que quedaba de A3.4 (porTurno.ts): daño continuo, regeneración y recarga, leídos del texto, una vez por turno.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { crearTirada, ESTILO_DM } from './dados';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { pendientesPorTurno, porTurnoDeTexto, recargaDe, tirarPorTurno } from './porTurno';
import { pendientesTurno } from './turnos';
import type { Estado } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const fijo = (n: number) => () => n;

describe('leer del texto (A3.4)', () => {
  it('daño al empezar o acabar el turno, en inglés y en español', () => {
    expect(porTurnoDeTexto('At the start of each of its turns until the spell ends, the target must make a Constitution saving throw. On a failed save, it takes 1d6 fire damage.'))
      .toBeNull(); // la salvación y el daño en frases distintas: el DM lo marca a mano
    expect(porTurnoDeTexto('The target takes 2d6 fire damage at the start of each of its turns.')).toMatchObject({ momento: 'inicio', formula: '2d6', tipoDano: 'fuego' });
    expect(porTurnoDeTexto('At the end of each of its turns, the creature takes 1d4 poison damage.')).toMatchObject({ momento: 'fin', formula: '1d4', tipoDano: 'veneno' });
    expect(porTurnoDeTexto('Recibe 1d4 de daño de fuego al comienzo de cada uno de sus turnos.')).toMatchObject({ momento: 'inicio', formula: '1d4', tipoDano: 'fuego' });
    expect(porTurnoDeTexto('Nada que ver')).toBeNull();
  });

  it('regeneración (trol) y recarga (aliento)', () => {
    expect(porTurnoDeTexto('Regeneration. The troll regains 10 hit points at the start of its turn. If the troll takes acid or fire damage, this trait doesn\'t function at the start of the troll\'s next turn.'))
      .toMatchObject({ momento: 'inicio', formula: '10', cura: true });
    expect(porTurnoDeTexto('El trol recupera 10 puntos de golpe al comienzo de su turno.')).toMatchObject({ formula: '10', cura: true });
    expect(recargaDe({ nombre: 'Fire Breath (Recharge 5–6)' })).toBe(5);
    expect(recargaDe({ nombre: 'Aliento', coste: 'Recarga 6' })).toBe(6);
    expect(recargaDe({ nombre: 'Mordisco' })).toBeNull();
  });

  it('de los conjuros del compendio, los que lo dicen en una frase se leen (trinquete)', () => {
    const leidos = (hechizos as { descripcion: string }[]).filter((h) => porTurnoDeTexto(h.descripcion)).length;
    expect(leidos).toBeGreaterThanOrEqual(5);
  });
});

function escena(): Estado {
  const e = migrar(estadoInicial());
  e.bestiario = [{
    id: 'c-trol', nombre: 'Trol', actitud: 'agresiva', ca: 15, pv: 84, botin: [], creada: 1, actualizada: 1,
    habilidades: [
      { id: 'h-reg', tipo: 'rasgo', nombre: 'Regeneration', descripcion: 'The troll regains 10 hit points at the start of its turn.' },
      { id: 'h-aliento', tipo: 'accion', nombre: 'Aliento helado (Recharge 5–6)', descripcion: 'Exhala.' },
    ],
  }] as never;
  const r = prepararInstancias(e, 'c-trol', 1, { idBase: 'i-trol', modo: 'media' });
  if (!r.ok) throw new Error(r.motivo);
  let x = aplicarAccion(e, accion({ tipo: 'crear-instancias', instancias: r.instancias }, dm));
  const trol = x.instancias![0];
  x = { ...x, instancias: x.instancias!.map((i) => ({ ...i, pvActual: 50 })), encuentro: { activo: true, ronda: 1, turno: trol.id, turnoDesde: 7, orden: [{ id: trol.id, tipo: 'criatura', iniciativa: 10 }] } as never };
  return x;
}

describe('en el turno', () => {
  it('el trol regenera al empezar su turno, una vez', () => {
    const e = escena();
    const trol = e.instancias![0].id;
    const p = pendientesTurno(e).filter((x) => x.tipo === 'por-turno');
    expect(p.map((x) => x.nombre)).toEqual(['Regeneration']);
    const t = tirarPorTurno(e, p[0] as never, fijo(1));
    const d = aplicarAccion(e, accion({ tipo: 'resolver-turno', actorId: trol, clave: (p[0] as { clave: string }).clave, tirada: t, aplicar: true }, dm));
    expect(d.instancias![0].pvActual).toBe(60);
    expect(pendientesPorTurno(d, trol, 7)).toEqual([]);
    // Si recibió fuego, el DM dice que no regenera
    const no = aplicarAccion(e, accion({ tipo: 'resolver-turno', actorId: trol, clave: (p[0] as { clave: string }).clave, tirada: t, aplicar: false }, dm));
    expect(no.instancias![0].pvActual).toBe(50);
  });

  it('recarga: después de usar el aliento, al empezar su turno tira el d6', () => {
    let e = escena();
    const trol = e.instancias![0].id;
    e = aplicarAccion(e, accion({ tipo: 'usar-recarga', instanciaId: trol, habilidadId: 'h-aliento' }, dm));
    // «At the start of each of the monster's turns»: en el turno en que lo usa todavía no
    expect(pendientesPorTurno(e, trol, 7).filter((x) => x.tipo === 'recarga')).toEqual([]);
    e = { ...e, encuentro: { ...e.encuentro!, turnoDesde: 8 } };
    const rec = pendientesPorTurno(e, trol, 8).find((x) => x.tipo === 'recarga')!;
    expect(rec).toMatchObject({ minimo: 5 });
    const tres = crearTirada({ quien: 'dm', nombre: 'DM', estilo: ESTILO_DM, seleccion: { d6: 1 }, modificador: 0, motivo: 'x' }, fijo(3));
    const no = aplicarAccion(e, accion({ tipo: 'resolver-turno', actorId: trol, clave: rec.clave, tirada: tres, aplicar: true }, dm));
    expect(no.instancias![0].recargando).toEqual(['h-aliento']);
    const seis = crearTirada({ quien: 'dm', nombre: 'DM', estilo: ESTILO_DM, seleccion: { d6: 1 }, modificador: 0, motivo: 'x' }, fijo(6));
    const si = aplicarAccion(e, accion({ tipo: 'resolver-turno', actorId: trol, clave: rec.clave, tirada: seis, aplicar: true }, dm));
    expect(si.instancias![0].recargando ?? []).toEqual([]);
  });

  it('el DM marca a mano lo que sangra una criatura; un jugador no', () => {
    const e = escena();
    const trol = e.instancias![0].id;
    const d = aplicarAccion(e, accion({ tipo: 'marcar-por-turno', instanciaId: trol, lista: [{ momento: 'fin', formula: '1d6', tipoDano: 'cortante', texto: 'Sangra' }] }, dm));
    expect(pendientesPorTurno(d, trol, 7).map((x) => x.nombre)).toContain('Sangra');
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: e.personajes[0].id }, actor: 'x' };
    expect(motivoAccion(e, accion({ tipo: 'marcar-por-turno', instanciaId: trol, lista: [] }, jug))).toMatch(/DM/);
  });

  it('un personaje con un efecto que dice su daño por turno (en sus notas), con sus resistencias', () => {
    const e0 = escena();
    const pj = e0.personajes[0];
    const e: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj.id ? { ...p, efectos: [{ id: 'ef-ard', nombre: 'Ardiendo', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [{ objetivo: 'nota', texto: 'Recibe 1d4 de daño de fuego al comienzo de cada uno de sus turnos' }] } as never] } : p)),
      encuentro: { ...e0.encuentro!, turno: pj.id } };
    const p = pendientesTurno(e).find((x) => x.tipo === 'por-turno')!;
    expect(p).toMatchObject({ nombre: 'Ardiendo' });
    const t = tirarPorTurno(e, p as never, fijo(4));
    const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj.id }, actor: pj.nombre };
    const d = aplicarAccion(e, accion({ tipo: 'resolver-turno', actorId: pj.id, clave: (p as { clave: string }).clave, tirada: t, aplicar: true }, jug));
    expect(d.personajes.find((x) => x.id === pj.id)!.pvActual).toBe(pj.pvActual - 4);
  });
});

import { describe, expect, it, vi } from 'vitest';

// Estas pruebas son del modo «la app tira todas las salvaciones al momento» (automatismo «Cada uno tira su salvación»
// apagado). El modo por defecto, con cada salvación pendiente de su botón, está en salvacionesPendientes.test.ts.
vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { actorDe } from './actor';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { condicionesDeConjuro } from './condicionesConjuro';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { aplicarSalvacionCondicion } from './turnos';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import { pasarTiempo, terminarConcentracion } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, version = '2014') => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === version)!, `h-${nombre}`);

/** Un mago de nivel 9 y un orco torpe (falla las de SAB con un 10). */
function mesa(): { e: Estado; mago: Personaje } {
  const e0 = estadoInicial();
  const mago: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel: 9 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [], condiciones: [], agotamiento: 0 };
  const orco = { id: 'torpe', nombre: 'Orco', pvActual: 40, pvMax: 40, condiciones: [], criaturaId: 'c-torpe' } as unknown as Instancia;
  const bestia = { id: 'c-torpe', nombre: 'Orco', actitud: 'agresiva', ca: 13, pv: 40, salvaciones: '', habilidades: [], botin: [], creada: 1, actualizada: 1 };
  return { e: { ...e0, personajes: [mago], objetos: [], instancias: [orco], bestiario: [bestia] as unknown as Estado['bestiario'] }, mago };
}

function lanzar(e: Estado, mago: Personaje, h: HabilidadPj, nivel = h.conjuro!.nivel) {
  const con: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, habilidades: [h] } : p)) };
  const r = prepararLanzamiento(con, { lanzadorId: mago.id, hechizo: h, nivel, objetivos: [], criaturas: ['torpe'] }, () => 10);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, estado: aplicarLanzamiento(con, r.plan) };
}

describe('condiciones de los conjuros al fallar la salvación', () => {
  it('la lista solo trae lo comprobado; el resto, nada', () => {
    expect(condicionesDeConjuro('Hold Person')).toEqual({ condiciones: ['Paralizado'], repiteAlFinal: true });
    expect(condicionesDeConjuro('Blindness/Deafness')).toBeNull();
  });

  it('Inmovilizar persona: Paralizado con su salvación al final de sus turnos; se va al acabar la concentración', () => {
    const { e, mago } = mesa();
    const { plan, estado } = lanzar(e, mago, rasgo('Hold Person'), 2);
    const orco = actorDe(estado, 'torpe')!;
    expect(orco.condiciones).toContain('Paralizado');
    expect(orco.detalleCondiciones.paralizado).toMatchObject({ origen: mago.id, fuente: 'Hold Person', lanzamientoId: plan.id, salvacion: { car: 'sab', cuando: 'fin' } });
    expect(plan.tarjeta!.objetivos.find((o) => o.personajeId === 'torpe')!.cambios.join(' ')).toMatch(/Queda paralizado/);
    const sin = terminarConcentracion(estado, mago.id);
    expect(actorDe(sin, 'torpe')!.condiciones).not.toContain('Paralizado');
  });

  it('al superar la salvación del final de su turno se libra de todo lo del conjuro (Risa horrible: Derribado e Incapacitado)', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago, rasgo("Tasha's Hideous Laughter"));
    expect(actorDe(estado, 'torpe')!.condiciones).toEqual(expect.arrayContaining(['Derribado', 'Incapacitado']));
    const libre = aplicarSalvacionCondicion(estado, 'torpe', 'incapacitado', true, undefined);
    const orco = actorDe(libre, 'torpe')!;
    expect(orco.condiciones).toEqual([]);
    expect(orco.efectos.some((x) => x.nombre.includes('Hideous'))).toBe(false);
  });

  it('una compañera atrapada en el Enmarañar también salva y, si falla, queda Apresada', () => {
    const { e, mago } = mesa();
    const amiga: Personaje = { ...estadoInicial().personajes[1], efectos: [], condiciones: [] };
    const h = rasgo('Entangle');
    const con: Estado = { ...e, personajes: [{ ...mago, habilidades: [h] }, amiga] };
    const r = prepararLanzamiento(con, { lanzadorId: mago.id, hechizo: h, nivel: 1, objetivos: [amiga.id], criaturas: ['torpe'] }, () => 1);
    if (!r.ok) throw new Error(r.motivo);
    const x = aplicarLanzamiento(con, r.plan);
    expect(actorDe(x, amiga.id)!.condiciones).toContain('Apresado');
    expect(actorDe(x, 'torpe')!.condiciones).toContain('Apresado');
  });

  it('Enmarañar: Apresado sin salvación al final del turno; al pasar su duración se va', () => {
    const { e, mago } = mesa();
    const { estado } = lanzar(e, mago, rasgo('Entangle'));
    const orco = actorDe(estado, 'torpe')!;
    expect(orco.condiciones).toContain('Apresado');
    expect(orco.detalleCondiciones.apresado.salvacion).toBeUndefined();
    const despues = pasarTiempo(estado, [mago.id], 3600).estado;
    expect(actorDe(despues, 'torpe')!.condiciones).not.toContain('Apresado');
  });
});

describe('Evasión', () => {
  it('con una de Destreza a mitad: nada si la supera, la mitad si la falla; sin Evasión, lo de siempre', async () => {
    const { prepararDanoConjuro, evasionDe } = await import('./lanzamiento');
    const e0 = estadoInicial();
    const picara = { ...e0.personajes[3], efectos: [], condiciones: [], habilidades: [{ id: 'h-ev', nombre: 'Evasion', tipo: 'clase' }] } as unknown as Personaje;
    const otra = { ...e0.personajes[0], efectos: [], condiciones: [], habilidades: [] } as unknown as Personaje;
    const e: Estado = { ...e0, personajes: [picara, otra] };
    expect(evasionDe(e, picara.id)).toBe(true);
    expect(evasionDe(e, otra.id)).toBe(false);
    const d = { partes: [{ formula: '8d6', etiqueta: 'fuego', motivo: 'Bola de fuego' }], alSuperar: 'mitad' as const, car: 'des' as const,
      atrapados: [{ personajeId: picara.id, supera: true }, { personajeId: otra.id, supera: true }] };
    const quien = { quien: 'x', nombre: 'Mago', estilo: {} as never };
    const supera = prepararDanoConjuro(e, quien, d, () => 6);
    const de = (p: typeof supera, id: string) => p.golpes.find((g) => g.personajeId === id)!.n;
    expect(de(supera, picara.id)).toBe(0);
    expect(de(supera, otra.id)).toBe(24);
    const falla = prepararDanoConjuro(e, quien, { ...d, atrapados: d.atrapados.map((x) => ({ ...x, supera: false })) }, () => 6);
    expect(de(falla, picara.id)).toBe(24);
    expect(de(falla, otra.id)).toBe(48);
    // Con una de Constitución, la Evasión no cuenta
    const con = prepararDanoConjuro(e, quien, { ...d, car: 'con' }, () => 6);
    expect(de(con, picara.id)).toBe(24);
  });
});

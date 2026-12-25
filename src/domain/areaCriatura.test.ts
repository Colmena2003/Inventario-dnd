import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import manual from '../data/criaturas/manual.json';
import { alrededorDe, areaDeAccion } from './areaCriatura';
import type { EntradaCriatura } from './compendioCriaturas';
import { estadoInicial } from '../data/semilla';
import type { Estado } from './tipos';

const todas = [...(manual as unknown as EntradaCriatura[]), ...(bestias as unknown as EntradaCriatura[])];
const accion = (nombre: string, edicion: string, hab: string) =>
  todas.find((x) => x.ficha.nombre === nombre && x.edicion === edicion)!.ficha.habilidades!.find((h) => h.nombre === hab)!;

describe('área de las acciones de criatura', () => {
  it('el aliento sale de ella y se apunta (2014 y 2024)', () => {
    expect(areaDeAccion(accion('Adult Red Dragon', '2024', 'Fire Breath'))).toMatchObject({ area: { forma: 'cono', pies: 60 }, personal: true, alrededor: false });
    expect(areaDeAccion(accion('Ancient Blue Dragon', '2014', 'Lightning Breath'))).toMatchObject({ area: { forma: 'linea', pies: 120, ancho: 10 }, personal: true, alrededor: false });
    // Sin el área apuntada en su ficha: se lee de «a line that is 30 feet long and 5 feet wide»
    expect(areaDeAccion(accion('Ankheg', '2014', 'Acid Spray'))).toMatchObject({ area: { forma: 'linea', pies: 30, ancho: 5 } });
  });
  it('a distancia, con hasta dónde llega', () => {
    // «20-foot-radius Sphere centered on a point the dragon can see within 90 feet»
    expect(areaDeAccion(accion('Adult Bronze Dragon', '2024', 'Thunderclap'))).toMatchObject({ area: { forma: 'esfera', pies: 20 }, personal: false, alcancePies: 90 });
  });
  it('lo que la rodea no se apunta, y se sabe si elige ella', () => {
    const [presencia, alas] = [accion('Adult Black Dragon', '2014', 'Frightful Presence'), todas.find((x) => x.ficha.nombre === 'Adult Black Dragon' && x.edicion === '2014')!.ficha.habilidades!.find((h) => /^Wing Attack/.test(h.nombre ?? ''))!];
    expect(areaDeAccion(presencia)).toMatchObject({ area: { pies: 120 }, alrededor: true, elige: true });
    expect(areaDeAccion(alas)).toMatchObject({ area: { pies: 10 }, alrededor: true, elige: false });
  });
  it('un ataque a uno solo no tiene área', () => {
    expect(areaDeAccion(accion('Adult Red Dragon', '2024', 'Rend'))).toBeNull();
  });
  it('solo quedan sin área las que no dicen cuánto miden (su espacio, a quien agarra…)', () => {
    const sin = todas.flatMap((x) => (x.ficha.habilidades ?? []).filter((h) => h.ataque?.objetivos === 0 && !areaDeAccion(h)).map((h) => `${x.ficha.nombre}: ${h.nombre}`));
    expect(sin.length).toBeLessThanOrEqual(13);
  });
  it('a quién pilla alrededor: por distancia y, si elige, solo enemigos', () => {
    const base = estadoInicial(), [a, b, c] = base.personajes;
    const f = (actorId: string, x: number) => ({ id: `f-${actorId}`, escenaId: 'esc', actorId, x, y: 0, creada: 1, actualizada: 1 });
    const bicho = { id: 'b', nombre: 'Lobo', tamano: 'Mediano', actitud: 'agresiva', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 };
    const inst = (id: string) => ({ id, criaturaId: 'b', nombre: id, numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 });
    const e = { ...base, escenas: [{ id: 'esc', nombre: 'E', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }], mesa: { activa: 'esc' }, bestiario: [bicho], instancias: [inst('l1'), inst('l2')],
      fichas: [f('l1', 0), f('l2', 1), f(a.id, 2), f(b.id, 3), f(c.id, 9)] } as unknown as Estado;
    const zona = { area: { forma: 'emanacion' as const, pies: 10 }, personal: true, alrededor: true, elige: false };
    expect(alrededorDe(e, 'esc', 'l1', zona).sort()).toEqual([a.id, 'l2'].sort());
    expect(alrededorDe(e, 'esc', 'l1', { ...zona, elige: true })).toEqual([a.id]);
  });
});

// Los golpes que bajan los PV máximos y curan a quien los da, con las fichas de los dos manuales.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { actorDe } from './actor';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { drenajeDe } from './drenaje';
import { heroe } from './heroePrueba';
import { crearEntrada } from './registro';
import { aplicarConsecuencia } from './salvacionesPendientes';
import type { Criatura, Estado } from './tipos';

const todas = ([manual, bestias, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
const fichaDe = (n: string, ed: string) => todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha;

/** El golpe siempre da y los dados sacan `cara`; `pide`: cada uno tira su salvación. */
function morder(n: string, ed: string, accion: string, { pide = false, cara = 3, veces = 1, d20 = 15 } = {}) {
  const ficha = fichaDe(n, ed), h = ficha.habilidades.find((x) => x.nombre === accion)!, e0 = heroe('clase:fighter', 10, undefined, { agotamiento: 0, con: 10 } as never);
  const id = e0.personajes[0].id;
  let e = { ...cambiarAutomatismo(e0, 'cadaUnoSuSalvacion', pide), objetos: [], personajes: e0.personajes.map((p) => ({ ...p, pvActual: 999, condiciones: ['Agarrado'] })), bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'V', pvActual: 5, pvMax: 90, condiciones: [] }] } as unknown as Estado;
  const max = actorDe(e, id)!.pvMax;
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvActual: max })) };
  let pendiente;
  for (let k = 0; k < veces; k++) {
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId: h.id, objetivos: [id] }, (c) => (c === 20 ? d20 : cara));
    if (!r.ok) throw new Error(r.motivo);
    e = aplicarAtaqueCriatura(e, r.plan, crearEntrada({ id: `x${k}`, fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never));
    pendiente = r.plan.tarjeta.objetivos.find((o) => o.personajeId === id)?.pendiente;
  }
  const mira = (x: Estado) => ({ pierde: max - actorDe(x, id)!.pvActual, baja: max - actorDe(x, id)!.pvMax, recupera: actorDe(x, 'i1')!.pvActual - 5, temp: actorDe(x, 'i1')!.pvTemporales });
  return { e, id, mira, pendiente, ...mira(e) };
}

describe('leerlo', () => {
  it.each([
    ['Vampire Spawn', '2014', 'Bite', { tipo: 'necrótico', baja: true, cura: 'pv' }], ['Vampire', '2024', 'Bite (Bat or Vampire Form Only)', { tipo: 'necrótico', baja: true, cura: 'pv' }],
    ['Wight', '2014', 'Life Drain', { baja: true, siFalla: true }], ['Wraith', '2024', 'Life Drain', { baja: true }], ['Aboleth', '2014', 'Psychic Drain', { cura: 'pv' }],
    ['Demilich', '2014', 'Life Drain', { cura: 'pv' }], ['Lizardfolk Sovereign', '2024', 'Bite', { cura: 'temporales' }], ['Mummy', '2014', 'Rotting Fist', null],
  ] as const)('%s (%s), %s', (n, ed, h, x) => {
    const r = drenajeDe(fichaDe(n, ed).habilidades.find((y) => y.nombre === h)!);
    expect(r && { ...r, ...(r.tipo ? { tipo: 'necrótico' } : {}) }).toEqual(x);
  });
});

describe('el golpe', () => {
  it('Vampire Spawn de 2014: 1d6+3 perforante y 2d6 necrótico; baja y recupera los 6 necróticos', () => {
    expect(morder('Vampire Spawn', '2014', 'Bite')).toMatchObject({ pierde: 12, baja: 6, recupera: 6 });
  });
  it('dos mordiscos se suman, y el efecto acaba con un descanso largo', () => {
    const x = morder('Vampire Spawn', '2014', 'Bite', { veces: 2 });
    expect(x).toMatchObject({ baja: 12, recupera: 12 });
    expect(x.e.personajes[0].efectos?.filter((y) => y.nombre === 'Bite')).toMatchObject([{ duracion: { tipo: 'descanso', descanso: 'largo' } }]);
  });
  it('Vampire Spawn de 2024, con salvación: en su rama si la tira cada uno, y nada si la supera', () => {
    const x = morder('Vampire Spawn', '2024', 'Bite', { pide: true });
    expect(x).toMatchObject({ pierde: 0, baja: 0, recupera: 0 });
    if (x.pendiente?.tipo !== 'salvacion') throw new Error('sin salvación');
    expect(x.mira(aplicarConsecuencia(x.e, x.id, x.pendiente.falla))).toMatchObject({ pierde: 15, baja: 9, recupera: 9 });
    expect(x.mira(aplicarConsecuencia(x.e, x.id, x.pendiente.supera))).toMatchObject({ pierde: 0, baja: 0, recupera: 0 });
    expect(morder('Vampire Spawn', '2024', 'Bite', { d20: 2 })).toMatchObject({ baja: 9, recupera: 9 });
  });
  it('Wight de 2014: el daño llega siempre; que bajen los PV máximos, solo si falla', () => {
    const x = morder('Wight', '2014', 'Life Drain', { pide: true });
    expect(x.pierde).toBeGreaterThan(0);
    expect(x.baja).toBe(0);
    if (x.pendiente?.tipo !== 'salvacion') throw new Error('sin salvación');
    expect(x.mira(aplicarConsecuencia(x.e, x.id, x.pendiente.falla)).baja).toBe(x.pierde);
    expect(x.mira(aplicarConsecuencia(x.e, x.id, x.pendiente.supera)).baja).toBe(0);
  });
  it('Wraith de 2024, sin salvación; Psychic Drain solo cura; y el soberano gana PV temporales', () => {
    const w = morder('Wraith', '2024', 'Life Drain');
    expect(w).toMatchObject({ baja: w.pierde, recupera: 0 });
    expect(morder('Aboleth', '2014', 'Psychic Drain')).toMatchObject({ pierde: 9, baja: 0, recupera: 9 });
    const s = morder('Lizardfolk Sovereign', '2024', 'Bite');
    expect(s).toMatchObject({ baja: 0, recupera: 0, temp: s.pierde });
  });
});

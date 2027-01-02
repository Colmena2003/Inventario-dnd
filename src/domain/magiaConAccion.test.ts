// [Monster Manual 2025] La magia que una criatura lanza con una acción suya, con sus usos o su recarga.
import { describe, expect, it } from 'vitest';
import { queHaceLegendaria } from './accionLegendaria';
import { atrasoDe, cargarCompendioCriaturas, puestaAlDia } from './compendioCriaturas';
import { heroe } from './heroePrueba';
import { aplicarConjuroCriatura, conjurosCriatura, prepararConjuroCriatura } from './lanzadorCriatura';
import { SEGUNDO } from './magiaConAccion';
import { plantillaDe } from './plantilla';
import type { Criatura, Estado } from './tipos';

const todas = await cargarCompendioCriaturas();
const fichaDe = (n: string) => ({ ...structuredClone(todas.find((x) => x.ficha.nombre === n && x.edicion === '2024')!.ficha), id: 'c' }) as unknown as Criatura;
function mesa(ficha: Criatura) {
  const e = { ...heroe('clase:fighter', 10), bestiario: [ficha], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'F', pvActual: 90, pvMax: 90, condiciones: [], efectos: [], creada: 1 }] } as unknown as Estado;
  const c = plantillaDe(e, e.instancias![0])!;
  const de = (nombre: string) => c.habilidades.find((h) => h.nombre!.startsWith(nombre))!;
  const lanzar = (x: Estado, accion: string, conjuro: string, marca = '') => {
    const h = de(accion), q = queHaceLegendaria(c, h).find((y) => y.nombre === conjuro);
    if (q?.que !== 'conjuro') throw new Error(`${accion} no lanza ${conjuro}`);
    const r = prepararConjuroCriatura(x, { lanzadorId: 'i1', hechizo: q.conjuro, nivel: q.conjuro.conjuro!.aNivel ?? q.conjuro.conjuro!.nivel, objetivos: [x.personajes[0].id], criaturas: [] }, () => 1, h.id + marca);
    return r.ok ? aplicarConjuroCriatura(x, r.plan) : r.motivo;
  };
  return { e, c, de, lanzar };
}
const sueltos = (c: Criatura) => conjurosCriatura(c).filter((x) => !x.conjuro!.soloAccion).map((x) => x.nombre);

describe('la magia con su acción', () => {
  it.each([
    ['Pit Fiend', 'Hellfire Spellcasting', 'accion', ['Fireball', 'Hold Monster', 'Wall of Fire']], ['Drider', 'Magic of the Spider Queen', 'adicional', ['Darkness', 'Faerie Fire', 'Web']],
    ['Vampire', 'Charm', 'adicional', ['Charm Person']], ['Stone Golem', 'Slow', 'adicional', ['Slow']], ['Ice Devil', 'Ice Wall', 'accion', ['Wall of Ice']], ['Mage', 'Protective Magic', 'reaccion', ['Counterspell', 'Shield']],
    ['Priest', 'Divine Aid', 'adicional', ['Bless', 'Dispel Magic', 'Healing Word', 'Lesser Restoration']], ['Succubus', 'Charm', undefined, ['Dominate Person']],
  ])('%s: %s', (n, accion, gasto, conjuros) => {
    const { c, de } = mesa(fichaDe(n));
    if (gasto) expect(de(accion).gasto).toBe(gasto);
    expect(queHaceLegendaria(c, de(accion)).map((x) => x.nombre)).toEqual(conjuros);
    for (const x of conjuros) expect(sueltos(c)).not.toContain(x);
  });

  it('Divine Aid (3/Day): tres en total, no tres de cada conjuro', () => {
    const { e, lanzar } = mesa(fichaDe('Priest'));
    let x = e;
    for (const q of ['Bless', 'Healing Word', 'Bless']) x = lanzar(x, 'Divine Aid', q) as Estado;
    expect(lanzar(x, 'Divine Aid', 'Lesser Restoration')).toMatch(/sin usos/);
  });

  it('Hellfire Spellcasting: dos conjuros con una acción, y después se recarga', () => {
    const { e, lanzar, de } = mesa(fichaDe('Pit Fiend'));
    const uno = lanzar(e, 'Hellfire', 'Fireball') as Estado;
    expect(uno.instancias![0].recargando).toEqual([de('Hellfire').id]);
    expect(lanzar(uno, 'Hellfire', 'Fireball')).toMatch(/recargando/);
    expect(typeof lanzar(uno, 'Hellfire', 'Hold Monster', SEGUNDO)).toBe('object');
  });

  it('la guardada de antes, sin esos conjuros, los recibe con «Poner al día»', () => {
    const ya = fichaDe('Pit Fiend'), vieja = { ...ya, lanzador: { ...ya.lanzador!, conjuros: [] } };
    expect(mesa(vieja).de('Hellfire').tipo).toBe('rasgo');
    expect(atrasoDe(vieja, ya)).toEqual({ nuevas: ['Fireball', 'Hold Monster', 'Wall of Fire'], cambian: [] });
    const nueva = puestaAlDia(vieja, ya as never);
    expect(atrasoDe(nueva, ya)).toBeNull();
    expect(queHaceLegendaria(mesa(nueva).c, mesa(nueva).de('Hellfire'))).toHaveLength(3);
  });
});

// Las acciones de criaturas que dan vida: antes sus dados se leían como daño y herían a quien curaban.
import { describe, expect, it } from 'vitest';
import companeros from '../data/criaturas/companeros.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { actorDe } from './actor';
import { accionResoluble, aplicarAtaqueCriatura, datosAccionCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { ayudaDeCriatura } from './ayudaCriatura';
import { heroe } from './heroePrueba';
import { crearEntrada } from './registro';
import type { Criatura, Estado } from './tipos';

const todas = ([manual, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
const fichaDe = (n: string, ed: string) => todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha;
const ayuda = (n: string, ed: string, h: string) => ayudaDeCriatura(fichaDe(n, ed).habilidades.find((x) => x.nombre === h)!);

/** La usa sobre ella misma o sobre el personaje, los dos a 5 PV; los dados sacan 3. */
function usar(n: string, ed: string, h: string, a: 'pj' | 'propia' | 'nadie') {
  const ficha = fichaDe(n, ed), hab = ficha.habilidades.find((x) => x.nombre === h)!, e0 = heroe('clase:fighter', 10);
  const pj = e0.personajes[0].id;
  const e = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, pvActual: 5 })), bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'F', pvActual: 5, pvMax: 90, condiciones: [] }] } as unknown as Estado;
  const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId: hab.id, objetivos: a === 'nadie' ? [] : [a === 'pj' ? pj : 'i1'] }, () => 3);
  if (!r.ok) throw new Error(r.motivo);
  const tras = aplicarAtaqueCriatura(e, r.plan, crearEntrada({ id: 'x1', fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never));
  const de = (id: string) => ({ pv: actorDe(tras, id)!.pvActual, temp: actorDe(tras, id)!.pvTemporales });
  return { pj: de(pj), yo: de('i1'), danos: r.plan.danos, efectos: tras.personajes.find((p) => p.id === pj)!.efectos };
}

describe('leer a quién y cuánto', () => {
  it.each([
    ['Unicorn', '2014', 'Healing Touch', { que: 'cura', formula: '2d8+2', quien: 'uno' }], ['Unicorn', '2014', 'Heal Self', { que: 'cura', formula: '2d8+2', quien: 'propia' }],
    ['Aboleth', '2024', 'Psychic Drain', { que: 'cura', formula: '1d10', quien: 'propia' }], ['Unicorn', '2024', 'Shimmering Shield', { que: 'temporales', formula: '3d6', quien: 'uno', conmigo: true }],
    ['Frost Giant', '2024', 'War Cry', { que: 'temporales', formula: '2d10+5', quien: 'uno', conmigo: true }], ['Dolphin Delighter', '2014', 'Delightful Light', { que: 'temporales', formula: '2d10', quien: 'varios' }],
    ['Empyrean', '2024', 'Bolster', { que: 'temporales', fijo: 10, quien: 'varios' }],
    // Hace daño y cura con él, o cuelga de una salvación: no es una cura
    ['Aboleth', '2014', 'Psychic Drain', null], ['Nergaliid', '2014', 'Siphon Life', null],
  ] as const)('%s (%s), %s', (n, ed, h, x) => {
    const a = ayuda(n, ed, h);
    expect(a && { ...a, animo: undefined, soloElla: undefined }).toEqual(x);
  });
  it('las invocadas, con los números del lanzamiento ya puestos', () => {
    const texto = (descripcion: string) => ayudaDeCriatura({ tipo: 'accion', descripcion });
    expect(texto('The celestial touches another creature. The target magically regains hit points equal to 2d8 + 5.')).toEqual({ que: 'cura', formula: '2d8+5', quien: 'uno' });
    expect(texto('The magical mechanisms inside the defender restore 2d8 + 3 hit points to itself or to one construct or object within 5 feet of it.')).toEqual({ que: 'cura', formula: '2d8+3', quien: 'uno', conmigo: true });
    expect(texto('The defender, or one Construct or object it can see within 5 feet of itself, regains a number of Hit Points equal to 2d8 + 4.')).toEqual({ que: 'cura', formula: '2d8+4', quien: 'uno', conmigo: true });
    expect(texto('One creature within 5 feet of the steed regains a number of Hit Points equal to 2d8 + 4.')).toEqual({ que: 'cura', formula: '2d8+4', quien: 'uno' });
  });
});

describe('usarla', () => {
  it('Healing Touch cura a quien toca', () => {
    for (const n of ['Deva', 'Planetar', 'Solar', 'Unicorn']) expect([n, usar(n, '2014', 'Healing Touch', 'pj')]).toMatchObject([n, { danos: [], yo: { pv: 5 } }]);
    expect(usar('Unicorn', '2014', 'Healing Touch', 'pj').pj.pv).toBe(13);
  });
  it('Heal Self y Psychic Drain de 2024, a ella misma sin elegir a nadie', () => {
    expect(usar('Unicorn', '2014', 'Heal Self', 'nadie').yo.pv).toBe(13);
    expect(usar('Aboleth', '2024', 'Psychic Drain', 'nadie').yo.pv).toBe(8);
  });
  it('War Cry y Bolster dan PV temporales', () => {
    expect(usar('Frost Giant', '2024', 'War Cry', 'pj')).toMatchObject({ danos: [], pj: { pv: 5, temp: 11 } });
    expect(usar('Empyrean', '2024', 'Bolster', 'pj')).toMatchObject({ yo: { pv: 5, temp: 10 }, pj: { temp: 0 } });
  });
});

describe('animar a los suyos', () => {
  const texto = (n: string, ed: string, h: string) => { const a = ayuda(n, ed, h); return a && { quien: a.quien, tope: a.tope, duracion: a.animo?.duracion, a: a.animo?.modificadores.map((m) => (m.objetivo === 'ventaja' ? `ventaja ${m.aplicaA}` : `${m.objetivo} ${m.dado ?? m.texto}`)) }; };
  const INICIO = { tipo: 'turno', momento: 'inicio' }, FIN = { tipo: 'turno', momento: 'fin' };
  it.each([
    ['Orc War Chief', '2014', 'Battle Cry', { quien: 'varios', duracion: INICIO, a: ['ventaja ataque'] }], ['Pirate Admiral', '2024', 'Rally', { quien: 'varios', tope: 3, duracion: INICIO, a: ['ventaja ataque', 'ventaja salv:todas'] }],
    ['Empyrean', '2024', 'Bolster', { quien: 'varios', duracion: FIN, a: ['ventaja ataque', 'ventaja salv:todas', 'ventaja pruebas:todas'] }],
    ['Empyrean', '2014', 'Bolster', { quien: 'varios', duracion: FIN, a: ['ventaja salv:todas', 'ventaja pruebas:todas', 'inmuneCondicion hechizado', 'inmuneCondicion asustado'] }],
    ['Knight', '2014', 'Leadership', { quien: 'varios', duracion: { tipo: 'tiempo', segundos: 60 }, a: ['ataque 1d4', 'salv:todas 1d4'] }], ['Battleforce Angel', '2014', 'Battlefield Inspiration', { quien: 'varios', tope: 3, duracion: FIN, a: ['ataque 1d4', 'salv:todas 1d4'] }],
    ['Frost Giant', '2024', 'War Cry', { quien: 'uno', duracion: INICIO, a: ['ventaja ataque'] }], ['Scout Captain', '2024', 'Aim', { quien: 'propia', duracion: { ...FIN, enTurno: -1 }, a: ['ventaja ataque'] }],
    // Solo contra un enemigo concreto, o solo su propia CA
    ['Cyclops Sentry', '2024', 'Limited Foresight', null], ['Clay Golem', '2014', 'Haste', null],
  ] as const)('%s (%s), %s', (n, ed, h, x) => expect(texto(n, ed, h)).toEqual(x));
  it('el efecto llega a quien se elige', () => {
    const x = usar('Orc War Chief', '2014', 'Battle Cry', 'pj');
    expect(x.efectos).toMatchObject([{ nombre: 'Battle Cry', duracion: { tipo: 'turno', momento: 'inicio', de: 'i1' } }]);
    expect(x.danos).toEqual([]);
  });
});

describe('los dados que no son daño', () => {
  it('horas, criaturas que llegan, PV máximos y el d20 de Portent no se aplican como daño', () => {
    for (const [n, ed, h] of [['Flumph', '2014', 'Stench Spray'], ['Vampire', '2014', 'Children of the Night'], ['Night Hag', '2014', 'Nightmare Haunting'], ['Demilich', '2014', 'Energy Drain'], ['Cyclops Oracle', '2024', 'Portent'],
      ['Shrieker', '2014', 'Shriek'], ['Myconid Sovereign', '2014', 'Animating Spores'], ['Living Portent', '2014', 'Prophetic Blessing'], ['Nilbog', '2014', 'Reversal of Fortune']]) {
      const c = fichaDe(n, ed);
      expect([n, datosAccionCriatura(c, c.habilidades.find((x) => x.nombre === h)!).danos]).toEqual([n, []]);
    }
  });
  it('un daño escrito sin su tipo sigue siéndolo, también en una ficha homebrew en español', () => {
    const c = fichaDe('Unicorn', '2014'), d = (descripcion: string) => datosAccionCriatura(c, { id: 'x', tipo: 'accion', nombre: 'X', descripcion });
    expect(d('Golpea por 2d6+3 a quien tenga delante.').danos).toEqual([{ formula: '2d6+3' }]);
    expect(d('The target takes 10 (3d6) damage.').danos).toEqual([{ formula: '3d6' }]);
    expect(accionResoluble(d('Explota: 4d6.'))).toBe(true);
  });
});

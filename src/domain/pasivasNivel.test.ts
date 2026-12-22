// Los rasgos pasivos de nivel 7 a 20 y la Resistencia mágica, en las dos ediciones (pasivasNivel.ts, resistenciaMagica.ts).

import { describe, expect, it } from 'vitest';
import manual from '../data/criaturas/manual.json';
import { actorDe, ajustarDano } from './actor';
import { contraObjetivo } from './apuntar';
import { cdPorDano } from './automatizacion';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { concentracionFirme, maxSintonizados, noCaeCon, regeneraciones, represaliasDe } from './pasivasNivel';
import { contraMagia, ventajaContraConjuros } from './resistenciaMagica';
import { ajustarUsosPorNivel } from './rasgosAuto';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
const pj = (clase: string, nivel: number, sub?: string, cambios?: Partial<Personaje>) => { const e = heroe(`clase:${clase}`, nivel, sub && `subclase:${sub}`, cambios); return ajustarUsosPorNivel(e, yo(e).id); };
const dano = (e: Estado, tipo: string, conjuro = false) => ajustarDano(actorDe(e, yo(e).id)!, 20, tipo, false, undefined, conjuro).dano;

describe('defensas', () => {
  it('Resguardo de la naturaleza: 2014 es inmune al veneno; 2024, solo a quedar envenenado', () => {
    expect(dano(pj('druid', 10, 'druid-land'), 'veneno')).toBe(0);
    const b = pj('druid-2024', 10, 'druid-land-2024');
    expect(dano(b, 'veneno')).toBeGreaterThan(0);
    expect(hoja(b, yo(b)).inmuneCondiciones.map((x) => x.texto.toLowerCase())).toContain('envenenado');
  });
  it('Resistencia a conjuros del abjurador: solo el daño de los conjuros, y ventaja al salvar', () => {
    const e = pj('wizard', 14, 'wizard-abjuration');
    expect(dano(e, 'fuego', true)).toBe(10);
    expect(dano(e, 'fuego')).toBe(20);
    expect(ventajaContraConjuros(e, yo(e).id, 'des')).toBe('Spell Resistance');
    expect(ventajaContraConjuros(pj('wizard', 13, 'wizard-abjuration'), yo(e).id, 'des')).toBeUndefined();
  });
  it('Aura de resguardo de los Antiguos: el daño de los conjuros (2014) o necrótico, psíquico y radiante (2024)', () => {
    const a = pj('paladin', 7, 'paladin-ancients'), b = pj('paladin-2024', 7, 'paladin-ancients-2024');
    expect([dano(a, 'fuego', true), dano(a, 'psíquico')]).toEqual([10, 20]);
    expect([dano(b, 'fuego', true), dano(b, 'psíquico')]).toEqual([20, 10]);
  });
  it('Escurridizo: nadie le ataca con ventaja mientras no esté incapacitado', () => {
    for (const c of ['rogue', 'rogue-2024']) {
      const e = pj(c, 18);
      const contra = (x: Estado) => contraObjetivo(x, yo(x).id, { cac: true });
      expect(contra(con(pj(c, 17), { condiciones: ['Derribado'] })).vent.length).toBeGreaterThan(0);
      expect(contra(con(e, { condiciones: ['Derribado'] })).vent).toEqual([]);
      expect(contra(con(e, { condiciones: ['Aturdido'] })).vent.length).toBeGreaterThan(0);
    }
  });
});

describe('cambiar una regla', () => {
  it('Objetos sintonizados: el artífice de 10, 14 y 18, y el ladrón de 2024', () => {
    const n = (c: string, nivel: number, s?: string) => { const e = pj(c, nivel, s); return maxSintonizados(e, yo(e).id); };
    expect([n('artificer', 9), n('artificer', 10), n('artificer', 14), n('artificer', 18)]).toEqual([3, 4, 5, 6]);
    expect([n('rogue', 13, 'rogue-thief'), n('rogue-2024', 13, 'rogue-thief-2024')]).toEqual([3, 4]);
  });
  it('Cazador implacable (2024): el daño no le hace perder la Marca del cazador, pero sí otra concentración', () => {
    const e = pj('ranger-2024', 13);
    const concentrado = (nombre: string) => con(e, { efectos: [{ id: 'c', nombre, modificadores: [], duracion: { tipo: 'indefinida' }, concentracion: true, lanzadorId: yo(e).id }] });
    expect(concentracionFirme(yo(e), "Hunter's Mark")).toBeTruthy();
    expect(cdPorDano(concentrado("Hunter's Mark"), yo(e).id, 30)).toBeUndefined();
    expect(cdPorDano(concentrado('Entangle'), yo(e).id, 30)).toBe(15);
  });
  it('Superviviente del campeón: solo por debajo de la mitad y nunca a 0 PV', () => {
    for (const [c, s] of [['fighter', 'fighter-champion'], ['fighter-2024', 'fighter-champion-2024']]) {
      const e = pj(c, 18, s), max = hoja(e, yo(e)).pvMax.total;
      const l = (pvActual: number) => regeneraciones(e, { ...yo(e), pvActual }, max).map((x) => x.formula);
      expect([l(1), l(max), l(0)]).toEqual([['7'], [], []]);
    }
  });
});

describe('no caer a 0 PV y devolver el golpe', () => {
  it('Centinela imperecedero: 1 PV en 2014, y 3 veces su nivel más en 2024; una vez', () => {
    const a = pj('paladin', 15, 'paladin-ancients'), b = pj('paladin-2024', 15, 'paladin-ancients-2024');
    expect(noCaeCon(yo(a), 100)?.pv).toBe(1);
    expect(noCaeCon(yo(b), 100)?.pv).toBe(46);
    const gastado = con(a, { habilidades: yo(a).habilidades!.map((x) => (x.nombre === 'Undying Sentinel' ? { ...x, usosMax: 1, usos: 0 } : x)) });
    expect(noCaeCon(yo(gastado), 100)).toBeNull();
  });
  it('Reproche desdeñoso: su Carisma en psíquico; Escudo mental: lo mismo que recibe', () => {
    const a = pj('paladin', 15, 'paladin-conquest-xge');
    expect(represaliasDe(a, yo(a), { cac: true, partes: [{ tipo: 'fuego', dano: 8 }] })).toEqual([{ nombre: 'Scornful Rebuke', dano: 3, tipo: 'psíquico' }]);
    const b = pj('warlock', 10, 'warlock-great-old-one');
    expect(represaliasDe(b, yo(b), { cac: false, partes: [{ tipo: 'psíquico', dano: 8 }] })).toEqual([{ nombre: 'Thought Shield', dano: 8, tipo: 'psíquico' }]);
  });
});

describe('Resistencia mágica', () => {
  it('las criaturas del bestiario que la tienen salvan con ventaja contra conjuros; las demás, no', () => {
    const todas = (manual as unknown as { ficha: { nombre: string; habilidades: HabilidadPj[] } }[]).map((x) => x.ficha);
    const c = todas.filter((x) => x.habilidades?.some((y) => /^magic resistance/i.test(y.nombre)));
    expect(c.length).toBeGreaterThan(100);
    const e: Estado = { ...pj('wizard', 5), bestiario: [{ ...c[0], id: 'm' }, { ...todas.find((x) => !c.includes(x))!, id: 'n' }] as never, instancias: ['m', 'n'].map((id) => ({ id: `i${id}`, criaturaId: id, nombre: id, pvActual: 9, pvMax: 9, condiciones: [] }) as unknown as Instancia) };
    expect(ventajaContraConjuros(e, 'im', 'sab')).toBeTruthy();
    expect(ventajaContraConjuros(e, 'in', 'sab')).toBeUndefined();
  });
  it('lee las que solo valen con algunas características (los gnomos)', () => {
    expect(contraMagia('You have advantage on Intelligence, Wisdom, and Charisma saving throws against magic.')).toEqual(['int', 'sab', 'car']);
    expect(contraMagia('You have advantage on saving throws against spells and other magical effects.')).toBe('todas');
    expect(contraMagia('You have advantage on saving throws against poison.')).toBeNull();
  });
});

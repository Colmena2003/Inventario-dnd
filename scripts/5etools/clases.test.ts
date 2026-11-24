import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import { claseDe5e, claveRasgo, claveRasgoSub, competenciaDe, indexarRasgos } from './clases';

const con = (x: Record<string, unknown>) => ({ source: 'PHB', edicion: '2014', ...x }) as Con;

describe('clases de 5etools', () => {
  it('claves de rasgos con la fuente por defecto', () => {
    expect(claveRasgo('Rage|Barbarian||1')).toBe('rage|barbarian|phb|1|phb');
    expect(claveRasgo('Rage|Barbarian|XPHB|1')).toBe('rage|barbarian|xphb|1|xphb');
    expect(claveRasgoSub('Frenzy|Barbarian||Berserker||3')).toBe('frenzy|barbarian|phb|berserker|phb|3|phb');
  });

  it('bonificador por competencia', () => {
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(competenciaDe)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });

  it('rasgos con su texto (y los de dentro), nivel de subclase, tabla y subclases', () => {
    const ind = indexarRasgos(
      [con({ name: 'Rage', className: 'Barbarian', classSource: 'PHB', level: 1, entries: ['You rage.'] }),
        con({ name: 'Primal Path', className: 'Barbarian', classSource: 'PHB', level: 3, entries: ['Choose a path.'] }),
        con({ name: 'Ability Score Improvement', className: 'Barbarian', classSource: 'PHB', level: 4, entries: ['Increase.'] })],
      [con({ name: 'Path of the Berserker', className: 'Barbarian', classSource: 'PHB', subclassShortName: 'Berserker', subclassSource: 'PHB', level: 3, entries: [{ type: 'refSubclassFeature', subclassFeature: 'Frenzy|Barbarian||Berserker||3' }] }),
        con({ name: 'Frenzy', className: 'Barbarian', classSource: 'PHB', subclassShortName: 'Berserker', subclassSource: 'PHB', level: 3, entries: ['You frenzy.'] })],
    );
    const barbaro = con({
      name: 'Barbarian', hd: { faces: 12 }, proficiency: ['str', 'con'],
      startingProficiencies: { armor: ['light', 'medium', 'shield'], weapons: ['simple', 'martial'], skills: [{ choose: { from: ['athletics', 'perception'], count: 2 } }] },
      classTableGroups: [{ colLabels: ['Rages'], rows: Array.from({ length: 20 }, (_, i) => [String(2 + Math.floor(i / 4))]) }],
      classFeatures: ['Rage|Barbarian||1', { classFeature: 'Primal Path|Barbarian||3', gainSubclassFeature: true }, 'Ability Score Improvement|Barbarian||4'],
      subclassTitle: 'Primal Path',
    });
    const sub = con({ name: 'Path of the Berserker', shortName: 'Berserker', className: 'Barbarian', classSource: 'PHB', subclassFeatures: ['Path of the Berserker|Barbarian||Berserker||3'] });
    const c = claseDe5e(barbaro, { ind, subclases: [sub], nombreFuente: (s) => s });
    expect(c.nombre).toBe('Bárbaro');
    expect(c.nivelSubclase).toBe(3);
    expect(c.competencias?.habilidades).toEqual({ elige: 2, de: ['atletismo', 'percepcion'] });
    expect(c.columnas).toEqual(['Furias']);
    expect(c.tabla?.[3]).toEqual({ nivel: 4, competencia: 2, rasgos: ['Ability Score Improvement'], valores: ['2'] });
    expect(c.rasgos?.find((r) => r.mejora)?.nivel).toBe(4);
    // Los rasgos de dentro (refSubclassFeature) van aparte, cada uno con su nivel; el de entrada, vacío, se va
    expect(c.subclases?.[0].rasgos).toEqual([{ nombre: 'Frenzy', nivel: 3, descripcion: 'You frenzy.' }]);
  });
});

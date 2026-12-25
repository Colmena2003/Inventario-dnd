import { describe, expect, it } from 'vitest';
import { aTexto, cdsDe, condicionesDe, danosDe, limpiar } from './texto';

describe('limpiar etiquetas de 5etools', () => {
  it('deja el nombre o el texto a mostrar', () => {
    expect(limpiar('casts {@spell fireball}')).toBe('casts fireball');
    expect(limpiar('{@spell fireball|XPHB|the fire spell}')).toBe('the fire spell');
    expect(limpiar('{@condition Prone|XPHB}')).toBe('Prone');
    expect(limpiar('{@classFeature Rage|Barbarian||1}')).toBe('Rage');
    // La quinta parte es el libro del rasgo, no el texto: «{@classFeature Flash of Genius|Artificer|EFA|7|EFA}» salía «EFA»
    expect(limpiar('{@classFeature Flash of Genius|Artificer|EFA|7|EFA}')).toBe('Flash of Genius');
    expect(limpiar('{@classFeature Spellcasting|Druid|PHB|1|PHB|Ritual Casting}')).toBe('Ritual Casting');
    expect(limpiar('{@card Sage|Deck of Many Things|BMT}')).toBe('Sage');
    expect(limpiar('{@card Ruin|Deck of Many Things|XDMG|Ruin card}')).toBe('Ruin card');
    expect(limpiar('{@subclassFeature Frenzy|Barbarian||Berserker||3}')).toBe('Frenzy');
    expect(limpiar('{@subclassFeature Guardian|Artificer|EFA|Armorer|EFA|3|EFA}')).toBe('Guardian');
    expect(limpiar('{@subclassFeature Channel Divinity: Destructive Wrath|Cleric|PHB|Tempest|PHB|2|PHB|Destructive Wrath}')).toBe('Destructive Wrath');
  });

  it('da forma a dados, CD, ataques y porcentajes', () => {
    expect(limpiar('takes {@damage 8d6} fire damage')).toBe('takes 8d6 fire damage');
    expect(limpiar('a {@dc 15} save')).toBe('a DC 15 save');
    expect(limpiar('{@hit 5} to hit')).toBe('+5 to hit');
    expect(limpiar('{@hit -1}')).toBe('-1');
    expect(limpiar('{@chance 50}')).toBe('50 percent');
    expect(limpiar('increases by {@scaledamage 8d6|3-9|1d6}')).toBe('increases by 1d6');
    expect(limpiar('{@actSave dex} {@actSaveFail} x')).toBe('Dexterity Saving Throw: Failure: x');
  });

  it('resuelve etiquetas anidadas', () => {
    expect(limpiar('{@b {@spell fireball}}')).toBe('fireball');
  });
});

describe('bloques a texto', () => {
  it('párrafos, entradas con nombre y listas', () => {
    const t = aTexto([
      'Primero.',
      { type: 'entries', name: 'Rage', entries: ['You rage.', 'Second.'] },
      { type: 'list', items: ['uno', { type: 'item', name: 'Dos', entry: 'segundo' }] },
    ]);
    expect(t).toBe('Primero.\n\nRage. You rage.\n\nSecond.\n\n• uno\n• Dos. segundo');
  });

  it('tablas con cabecera y tiradas', () => {
    const t = aTexto({ type: 'table', caption: 'Wild', colLabels: ['d4', 'Effect'], rows: [[{ type: 'cell', roll: { min: 1, max: 2 } }, 'Boom'], ['3', '{@b Pow}']] });
    expect(t).toBe('Wild\nd4 | Effect\n1–2 | Boom\n3 | Pow');
  });

  it('CD y ataque de conjuros', () => {
    expect(aTexto({ type: 'abilityDc', name: 'Spell', attributes: ['int'] })).toBe('Spell save DC = 8 + your proficiency bonus + your Intelligence modifier');
  });

  it('las referencias a rasgos usan lo que diga quien resuelve, o su nombre', () => {
    const b = { type: 'refClassFeature', classFeature: 'Rage|Barbarian||1' };
    expect(aTexto(b)).toBe('Rage');
    expect(aTexto(b, () => 'Rage. You rage.')).toBe('Rage. You rage.');
  });
});

describe('datos para automatizar', () => {
  it('daños con su tipo, CD y condiciones', () => {
    const crudo = 'takes {@damage 8d6} fire damage, or {@damage 2d4 + 2} and is {@condition prone} or {@condition Prone|XPHB}. {@dc 13}';
    expect(danosDe(crudo)).toEqual([{ formula: '8d6', tipo: 'fuego' }, { formula: '2d4+2' }]);
    expect(cdsDe(crudo)).toEqual([13]);
    expect(condicionesDe(crudo)).toEqual(['prone']);
  });
});

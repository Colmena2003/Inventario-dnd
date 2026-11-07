import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import { conjurosDe, efectosDe, prerrequisitoDe, textoSinCubrir } from './dotes';

const dote = (x: Record<string, unknown>) => ({ name: 'X', source: 'XPHB', edicion: '2024', ...x }) as Con;

describe('dotes de 5etools', () => {
  it('prerrequisitos en español', () => {
    expect(prerrequisitoDe([{ level: 4, ability: [{ str: 13 }, { dex: 13 }] }])).toBe('Nivel 4, FUE 13 o DES 13');
    expect(prerrequisitoDe([{ proficiency: [{ armor: 'medium' }] }])).toBe('Competencia con armadura media');
    expect(prerrequisitoDe([{ race: [{ name: 'elf' }, { name: 'half-elf' }] }])).toBe('Elf o Half-elf');
    expect(prerrequisitoDe([{ level: { level: 1, class: { name: 'Wizard' } } }])).toBe('Nivel 1 de mago');
    expect(prerrequisitoDe(undefined)).toBeUndefined();
  });

  it('mejora fija o a elegir, con el tope de los dones épicos', () => {
    expect(efectosDe(dote({ ability: [{ con: 1 }] })).modificadores).toEqual([{ objetivo: 'car:con', valor: 1, hasta: 20 }]);
    expect(efectosDe(dote({ ability: [{ choose: { from: ['str', 'dex'] } }] })).eleccion).toEqual({ opciones: ['fue', 'des'], puntos: 1 });
    expect(efectosDe(dote({ ability: [{ choose: { from: ['int', 'wis', 'cha'] }, max: 30 }] })).eleccion).toEqual({ opciones: ['int', 'sab', 'car'], puntos: 1, hasta: 30 });
    const resiliente = efectosDe(dote({ ability: [{ choose: { from: ['str', 'con'] } }], savingThrowProficiencies: [{ choose: { from: ['str', 'con'] } }] }));
    expect(resiliente.eleccion?.competenciaSalv).toBe(true);
  });

  it('habilidades, resistencias y sentidos', () => {
    const e = efectosDe(dote({ skillProficiencies: [{ perception: true }, { any: 2 }], resist: ['fire'], senses: [{ darkvision: 60 }] }));
    expect(e.modificadores).toEqual([
      { objetivo: 'compHab', texto: 'percepcion' }, { objetivo: 'resistencia', texto: 'fuego' }, { objetivo: 'sentido:oscuridad', valor: 60, fijar: true },
    ]);
    expect(e.eligeHabilidades).toBe(2);
  });

  it('conjuros que da y texto que queda para la mesa', () => {
    expect(conjurosDe([{ innate: { _: { daily: { 1: ['misty step'] } } }, known: { _: [{ choose: 'level=1|school=E', count: 1 }] } }]))
      .toBe('Conjuros: Misty Step, 1 a elegir. Añádelos desde el compendio');
    expect(textoSinCubrir(['You gain the following benefits:', { type: 'list', items: ['Increase your Strength by 1, to a maximum of 20.'] }])).toEqual([]);
    expect(textoSinCubrir(['You have advantage on Deception checks.'])).toEqual(['You have advantage on Deception checks.']);
  });
});

import { describe, expect, it } from 'vitest';
import { bonoAtaque, formulaParte } from '../../src/domain/fichaCriatura';
import type { Criatura } from '../../src/domain/tipos';
import { ataquesMultiples, criaturaDe5e, defensasDe, leerNombre, tokenDe, type Crudo5e } from './criaturas';

// Bloques copiados de 5etools (texto de reglas en inglés, como en el compendio)
const lobo2014: Crudo5e = {
  name: 'Wolf', source: 'MM', size: ['M'], type: 'beast', alignment: ['U'], ac: [{ ac: 13, from: ['natural armor'] }],
  hp: { average: 11, formula: '2d8 + 2' }, speed: { walk: 40 }, str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6,
  skill: { perception: '+3', stealth: '+4' }, passive: 13, cr: '1/4', hasToken: true,
  trait: [{ name: 'Pack Tactics', entries: ['The wolf has advantage on an attack roll against a creature if at least one of the wolf\'s allies is within 5 feet of the creature and the ally isn\'t {@condition incapacitated}.'] }],
  action: [{ name: 'Bite', entries: ['{@atk mw} {@hit 4} to hit, reach 5 ft., one target. {@h}7 ({@damage 2d4 + 2}) piercing damage. If the target is a creature, it must succeed on a {@dc 11} Strength saving throw or be knocked {@condition prone}.'] }],
};
const lobo2024: Crudo5e = {
  name: 'Wolf', source: 'XMM', size: ['M'], type: 'beast', alignment: ['U'], ac: [12], hp: { average: 11, formula: '2d8 + 2' },
  speed: { walk: 40 }, str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6, skill: { perception: '+5', stealth: '+4' },
  senses: ['Darkvision 60 ft.'], passive: 15, cr: '1/4', hasToken: true,
  action: [{ name: 'Bite', entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Piercing damage. If the target is a Medium or smaller creature, it has the {@condition Prone|XPHB} condition.'] }],
};
const arana2014: Crudo5e = {
  name: 'Giant Spider', source: 'MM', size: ['L'], type: 'beast', alignment: ['U'], ac: [{ ac: 14, from: ['natural armor'] }],
  hp: { average: 26, formula: '4d10 + 4' }, speed: { walk: 30, climb: 30 }, str: 14, dex: 16, con: 12, int: 2, wis: 11, cha: 4,
  skill: { stealth: '+7' }, senses: ['blindsight 10 ft.', 'darkvision 60 ft.'], passive: 10, cr: '1',
  action: [
    { name: 'Bite', entries: ['{@atk mw} {@hit 5} to hit, reach 5 ft., one creature. {@h}7 ({@damage 1d8 + 3}) piercing damage, and the target must make a {@dc 11} Constitution saving throw, taking 9 ({@damage 2d8}) poison damage on a failed save, or half as much damage on a successful one. If the poison damage reduces the target to 0 hit points, the target is stable but {@condition poisoned} for 1 hour, even after regaining hit points, and is {@condition paralyzed} while {@condition poisoned} in this way.'] },
    { name: 'Web {@recharge 5}', entries: ['{@atk rw} {@hit 5} to hit, range 30/60 ft., one creature. {@h}The target is {@condition restrained} by webbing. As an action, the {@condition restrained} target can make a {@dc 12} Strength check, bursting the webbing on a success.'] },
  ],
};
const oso2024: Crudo5e = {
  name: 'Brown Bear', source: 'XMM', size: ['L'], type: 'beast', alignment: ['U'], ac: [11], hp: { average: 22, formula: '3d10 + 6' },
  speed: { walk: 40, climb: 30 }, str: 17, dex: 12, con: 15, int: 2, wis: 13, cha: 7, skill: { perception: '+3' }, cr: '1', passive: 13,
  action: [
    { name: 'Multiattack', entries: ['The bear makes one Bite attack and one Claw attack.'] },
    { name: 'Bite', entries: ['{@atkr m} {@hit 5}, reach 5 ft. {@h}7 ({@damage 1d8 + 3}) Piercing damage.'] },
    { name: 'Claw', entries: ['{@atkr m} {@hit 5}, reach 5 ft. {@h}5 ({@damage 1d4 + 3}) Slashing damage. If the target is a Large or smaller creature, it has the {@condition Prone|XPHB} condition.'] },
  ],
};
const jabali2024: Crudo5e = {
  name: 'Boar', source: 'XMM', size: ['M'], type: 'beast', ac: [11], hp: { average: 13, formula: '2d8 + 4' }, speed: { walk: 40 },
  str: 13, dex: 11, con: 14, int: 2, wis: 9, cha: 5, cr: '1/4',
  action: [{ name: 'Gore', entries: ['{@atkr m} {@hit 3}, reach 5 ft. {@h}4 ({@damage 1d6 + 1}) Piercing damage. If the target is a Medium or smaller creature and the boar moved 20+ feet straight toward it immediately before the hit, the target takes an extra 3 ({@damage 1d6}) Piercing damage and has the {@condition Prone|XPHB} condition.'] }],
};
const simio2024: Crudo5e = {
  name: 'Giant Ape', source: 'XMM', size: ['H'], type: 'beast', ac: [12], hp: { average: 168, formula: '16d12 + 64' }, speed: { walk: 40, climb: 40 },
  str: 23, dex: 14, con: 18, int: 7, wis: 12, cha: 7, cr: '7',
  action: [{ name: 'Boulder Toss {@recharge}', entries: ['The ape hurls a boulder at a point it can see within 90 feet. {@actSave dex} {@dc 17}, each creature in a 5-foot-radius {@variantrule Sphere [Area of Effect]|XPHB|Sphere} centered on that point. {@actSaveFail} 24 ({@damage 7d6}) Bludgeoning damage. If the target is a Large or smaller creature, it has the {@condition Prone|XPHB} condition. {@actSaveSuccess} Half damage only.'] }],
};
const elementalFuego: Crudo5e = {
  name: 'Fire Elemental', source: 'MM', size: ['L'], type: 'elemental', alignment: ['N'], ac: [13], hp: { average: 102, formula: '12d10 + 36' },
  speed: { walk: 50 }, str: 10, dex: 17, con: 16, int: 6, wis: 10, cha: 7, cr: '5',
  resist: [{ resist: ['bludgeoning', 'piercing', 'slashing'], note: 'from nonmagical attacks', cond: true }], immune: ['fire', 'poison'],
  conditionImmune: ['exhaustion', 'grappled', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'unconscious'],
  action: [{ name: 'Multiattack', entries: ['The elemental makes two touch attacks.'] }],
};

const comoCriatura = (f: ReturnType<typeof criaturaDe5e>['ficha']) => ({ ...f, id: 'x', creada: 0, actualizada: 0 }) as Criatura;
const accion = (f: ReturnType<typeof criaturaDe5e>['ficha'], nombre: string) => f.habilidades.find((h) => h.nombre === nombre)!;

describe('criaturas de 5etools', () => {
  it('un golpe que además elige un efecto: cada efecto lleva el golpe entero, y el aliento que solo elige, no', () => {
    const { ficha } = criaturaDe5e({ ...lobo2024, action: [
      { name: 'Bite', entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Piercing damage, and one of the following effects:', { type: 'list', items: [{ type: 'item', name: 'Sap', entries: ['It has Disadvantage.'] }, { type: 'item', name: 'Poison', entries: ['The target has the {@condition Poisoned|XPHB} condition.'] }] }] },
      { name: 'Howl', entries: ['The wolf uses one of the following howls:', { type: 'list', items: [{ type: 'item', name: 'Loud', entries: ['Loud.'] }, { type: 'item', name: 'Low', entries: ['Low.'] }] }] },
    ] }, '2024');
    expect(accion(ficha, 'Bite: Sap').descripcion).toBe('Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage. It has Disadvantage.');
    expect(accion(ficha, 'Bite: Sap').ataque?.danos).toHaveLength(1);
    expect(accion(ficha, 'Bite: Poison').ataque?.impacto?.[0].condicion).toBe('envenenado');
    expect(accion(ficha, 'Howl: Loud').descripcion).toBe('Loud.');
  });
  it('«(Yuan-ti Form Only)» no es de otra versión; «(Fiend Only)», sí', () => {
    const a = { entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Piercing damage.'] };
    const { ficha } = criaturaDe5e({ ...lobo2024, name: 'Wolf (Type 1)', action: [{ name: 'Ray (Yuan-ti Form Only)', ...a }, { name: 'Claw (Type 1 Only)', ...a }, { name: 'Kick (Fiend Only)', ...a }] }, '2024');
    expect(ficha.habilidades.map((h) => h.nombre)).toEqual(['Ray (Yuan-ti Form Only)', 'Claw']);
  });
  it('el lobo de 2014: cabecera en castellano, competencias y el mordisco con su salvación para derribar', () => {
    const { ficha } = criaturaDe5e(lobo2014, '2014');
    expect(ficha).toMatchObject({
      nombre: 'Wolf', tipo: 'Bestia', tamano: 'Mediano', alineamiento: 'sin alineamiento', ca: 13, caNota: 'armadura natural', pv: 11,
      pvDados: '2d8+2', velocidad: '40 pies', desafio: '1/4', px: 50, edicion: '2014', compendio: 'wolf|mm',
      habilidadesFicha: { percepcion: { nivel: 1 }, sigilo: { nivel: 1 } }, pericias: 'Percepción +3, Sigilo +4',
    });
    const b = accion(ficha, 'Bite');
    expect(b.gasto).toBe('accion');
    const c = comoCriatura(ficha);
    expect(bonoAtaque(c, b.ataque!)).toBe(4);
    expect(formulaParte(c, b.ataque!.danos[0])).toBe('2d4+2');
    expect(b.ataque!.danos[0].tipo).toBe('perforante');
    expect(b.ataque!.salvacion).toEqual({ car: 'fue', cd: 11, alSuperar: 'nada', soloSiImpacta: true, condicion: 'derribado' });
    expect(accion(ficha, 'Pack Tactics')).toMatchObject({ tipo: 'rasgo', automatizacion: 'texto' });
  });

  it('el lobo de 2024: derriba al impactar, sin salvación, si es Mediano o menor', () => {
    const { ficha } = criaturaDe5e(lobo2024, '2024');
    const b = accion(ficha, 'Bite');
    expect(b.ataque!.salvacion).toBeUndefined();
    expect(b.ataque!.impacto).toEqual([{ condicion: 'derribado', tamanoMax: 'mediano' }]);
    expect(ficha.sentidos).toBe('visión en la oscuridad 60 pies');
    expect(ficha.habilidadesFicha?.percepcion).toEqual({ nivel: 2 }); // +5: SAB +1 y pericia (2 × 2)
  });

  it('la araña de 2014: el veneno va en la salvación (no se suma al mordisco) y no paraliza siempre', () => {
    const { ficha } = criaturaDe5e(arana2014, '2014');
    const b = accion(ficha, 'Bite');
    expect(b.ataque!.danos).toHaveLength(1);
    expect(b.ataque!.salvacion).toMatchObject({ car: 'con', cd: 11, alSuperar: 'mitad', soloSiImpacta: true, danos: [{ cantidad: 2, caras: 8, tipo: 'veneno' }] });
    expect(b.ataque!.impacto).toBeUndefined();
    const w = accion(ficha, 'Web');
    expect(w).toMatchObject({ recarga: '5-6', coste: 'Recarga 5-6' });
    expect(w.ataque).toMatchObject({ tirada: { alcance: 'distancia' }, rango: { normal: 30, largo: 60 }, danos: [] });
    expect(w.ataque!.impacto).toEqual([{ condicion: 'apresado', nota: 'se libra con una prueba de Fuerza CD 12' }]);
    expect(ficha.sentidos).toBe('vista ciega 10 pies, visión en la oscuridad 60 pies');
    expect(ficha.velocidad).toBe('30 pies, trepar 30 pies');
  });

  it('el oso pardo de 2024: Ataque múltiple de dos y la zarpa que derriba', () => {
    const { ficha } = criaturaDe5e(oso2024, '2024');
    expect(ficha.ataquesPorAccion).toBe(2);
    expect(accion(ficha, 'Multiattack').tipo).toBe('rasgo');
    expect(accion(ficha, 'Claw').ataque!.impacto).toEqual([{ condicion: 'derribado', tamanoMax: 'grande' }]);
  });

  it('lo que depende de una carga no se automatiza: el jabalí solo hace su daño', () => {
    const { ficha } = criaturaDe5e(jabali2024, '2024');
    const g = accion(ficha, 'Gore').ataque!;
    expect(g.danos).toHaveLength(1);
    expect(g.impacto).toBeUndefined();
  });

  it('la roca del simio gigante (2024): salvación de DES en área, mitad de daño, recarga 6', () => {
    const { ficha } = criaturaDe5e(simio2024, '2024');
    const r = accion(ficha, 'Boulder Toss');
    expect(r.recarga).toBe('6');
    expect(r.ataque).toMatchObject({
      area: 'esfera de 5 pies', objetivos: 0, danos: [],
      salvacion: { car: 'des', cd: 17, alSuperar: 'mitad', condicion: 'derribado', danos: [{ cantidad: 7, caras: 6, tipo: 'contundente' }] },
    });
  });

  it('defensas: lo no mágico con su marca; inmunidades a condiciones', () => {
    const { ficha } = criaturaDe5e(elementalFuego, '2014');
    expect(ficha.resistencias).toBe('contundente de ataques no mágicos; perforante de ataques no mágicos; cortante de ataques no mágicos');
    expect(ficha.inmunidades).toBe('fuego; veneno');
    expect(ficha.inmuneCondiciones).toEqual(['agotamiento', 'agarrado', 'paralizado', 'petrificado', 'envenenado', 'derribado', 'apresado', 'inconsciente']);
    expect(ficha.ataquesPorAccion).toBe(2);
    expect(defensasDe([{ preNote: 'While in dim light or darkness,', resist: ['radiant'] }], 'resist')).toEqual({ condicional: ['While in dim light or darkness, radiante'] });
  });

  it('cuenta el Ataque múltiple en sus formas', () => {
    expect(ataquesMultiples('The bear makes two attacks: one with its bite and one with its claws.')?.n).toBe(2);
    expect(ataquesMultiples('The scorpion makes three attacks: two with its claws and one with its sting.')?.n).toBe(3);
    expect(ataquesMultiples('The deinonychus makes one Bite attack and two Claw attacks.')?.n).toBe(3);
    expect(ataquesMultiples('The snake makes one Bite attack and uses Constrict.')).toEqual({ n: 2, usa: ['constrict'] });
    expect(ataquesMultiples('The lion makes two Rend attacks. It can replace one attack with a use of Roar.')).toEqual({ n: 2, usa: ['roar'] });
    expect(ataquesMultiples('The dragon can use its Frightful Presence. It then makes three attacks: one with its bite and two with its claws.')).toEqual({ n: 4, usa: ['frightful presence'] });
  });

  it('el nombre con su coste', () => {
    expect(leerNombre('Ink Cloud (1/Day)')).toEqual({ nombre: 'Ink Cloud', usosMax: 1, coste: '1/día' });
    expect(leerNombre('Wing Attack (Costs 2 Actions)')).toEqual({ nombre: 'Wing Attack', gastoLegendario: 2 });
    expect(leerNombre('Fire Breath {@recharge 5}')).toEqual({ nombre: 'Fire Breath', recarga: '5-6' });
  });

  it('el token enlaza a 5etools', () => {
    expect(tokenDe({ name: 'Giant Ape', source: 'XMM', hasToken: true })).toBe('https://5e.tools/img/bestiary/tokens/XMM/Giant%20Ape.webp');
    expect(tokenDe({ name: 'X', source: 'MM' })).toBeUndefined();
  });
});

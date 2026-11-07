import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import { expandirVersiones, fusionarSubraza, razaDe5e } from './razas';

const con = (x: Record<string, unknown>) => ({ source: 'PHB', edicion: '2014', ...x }) as Con;

describe('razas de 5etools', () => {
  it('fusiona la subraza con su raza: suma la mejora, sustituye lo que dice overwrite y añade lo demás', () => {
    const elfo = con({ name: 'Elf', ability: [{ dex: 2 }], darkvision: 60, entries: [{ name: 'Trance', entries: ['a'] }, { name: 'Languages', entries: ['b'] }] });
    const drow = con({ name: 'Drow', raceName: 'Elf', raceSource: 'PHB', ability: [{ cha: 1 }], darkvision: 120, entries: [{ name: 'Sunlight Sensitivity', entries: ['c'] }, { name: 'Languages', entries: ['d'], data: { overwrite: 'Languages' } }] });
    const r = fusionarSubraza(elfo, drow);
    expect(r.name).toBe('Elf (Drow)');
    expect(r.ability).toEqual([{ dex: 2, cha: 1 }]);
    expect(r.darkvision).toBe(120);
    expect((r.entries as { name: string }[]).map((e) => e.name)).toEqual(['Trance', 'Languages', 'Sunlight Sensitivity']);
  });

  it('despliega las versiones con sus variables', () => {
    const base = con({
      name: 'Dragonborn', source: 'XPHB', edicion: '2024', entries: [{ name: 'Draconic Ancestry', entries: ['x'] }],
      _versions: [{ _abstract: { name: 'Dragonborn ({{color}})', source: 'XPHB', _mod: { entries: { mode: 'removeArr', names: 'Draconic Ancestry' } } }, _implementations: [{ _variables: { color: 'Red' }, resist: ['fire'] }] }],
    });
    const [rojo] = expandirVersiones(base);
    expect(rojo.name).toBe('Dragonborn (Red)');
    expect(rojo.resist).toEqual(['fire']);
    expect(rojo.entries).toEqual([]);
  });

  it('velocidades, tamaño a elegir y sentidos', () => {
    const r = razaDe5e(con({ name: 'Aarakocra', source: 'MPMM', size: ['S', 'M'], speed: { walk: 30, fly: true }, darkvision: 60 }), { nombreFuente: (s) => s });
    expect(r.velocidad).toBe(30);
    expect(r.tamano).toBe('mediano');
    expect(r.modificadores).toEqual(expect.arrayContaining([
      { objetivo: 'vel:volar', valor: 30, fijar: true }, { objetivo: 'nota', texto: 'Tamaño a elegir: pequeño o mediano' }, { objetivo: 'sentido:oscuridad', valor: 60, fijar: true },
    ]));
    expect(r.id).toBe('raza:aarakocra-mpmm');
  });
});

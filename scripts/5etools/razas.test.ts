import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import razas from '../../src/data/compendio/razas.json';
import { expandirVersiones, fusionarSubraza, razaDe5e, visionDelTexto } from './razas';

const con = (x: Record<string, unknown>) => ({ source: 'PHB', edicion: '2014', ...x }) as Con;

describe('la visión en la oscuridad, la que dice el texto', () => {
  it('si el texto da otro alcance, manda el texto; si no la menciona, no hay', () => {
    expect(visionDelTexto('Darkvision. You have Darkvision with a range of 60 feet.', 120)).toBe(60);
    expect(visionDelTexto('Brave. You have Advantage on saving throws.', 120)).toBeUndefined();
    expect(visionDelTexto('Superior Darkvision. Your darkvision has a radius of 120 feet.', 120)).toBe(120);
    expect(visionDelTexto('Darkvision. You can see in dim light within 60 feet of you as if it were bright light.', 60)).toBe(60);
    expect(visionDelTexto('Darkvision. You have Darkvision with a range of 60 feet.', undefined)).toBeUndefined();
  });

  it('ninguna especie ni variante del compendio tiene una visión distinta de la de su texto (tiefling abisal 2024, kithkin de Lorwyn)', () => {
    const mal = (razas as { id: string; descripcion: string; modificadores?: { objetivo: string; valor?: number }[] }[]).flatMap((r) =>
      (r.modificadores ?? []).filter((m) => m.objetivo === 'sentido:oscuridad' && visionDelTexto(r.descripcion, m.valor) !== m.valor).map((m) => `${r.id}: ${m.valor}`));
    expect(mal).toEqual([]);
  });
});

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
    const r = razaDe5e(con({ name: 'Aarakocra', source: 'MPMM', size: ['S', 'M'], speed: { walk: 30, fly: true }, darkvision: 60, entries: [{ name: 'Darkvision', entries: ['You can see in dim light within 60 feet of you.'] }] }), { nombreFuente: (s) => s });
    expect(r.velocidad).toBe(30);
    expect(r.tamano).toBe('mediano');
    expect(r.modificadores).toEqual(expect.arrayContaining([
      { objetivo: 'vel:volar', valor: 30, fijar: true }, { objetivo: 'nota', texto: 'Tamaño a elegir: pequeño o mediano' }, { objetivo: 'sentido:oscuridad', valor: 60, fijar: true },
    ]));
    expect(r.id).toBe('raza:aarakocra-mpmm');
  });
});

describe('fichas guardadas con la visión mal copiada', () => {
  it('el tiefling abisal de 2024 ve 60 pies y el kithkin de Lorwyn no tiene visión; el de Shadowmoor sigue con 120', async () => {
    const { estadoInicial } = await import('../../src/data/semilla');
    const { hoja } = await import('../../src/domain/hoja');
    const e0 = estadoInicial();
    const vision = (compendioId: string, valor: number) => {
      const p = { ...e0.personajes[0], edicion: '2024' as const, efectos: [], habilidades: [{ id: 'r', nombre: 'Raza', tipo: 'raza' as const, compendioId, modificadores: [{ objetivo: 'sentido:oscuridad' as const, valor, fijar: true }] }] };
      return hoja({ ...e0, personajes: [p] }, p).sentidos.find((s) => /oscuridad/i.test(s.nombre))?.pies;
    };
    expect(vision('raza:tiefling-abyssal-legacy-2024', 120)).toBe(60);
    expect(vision('raza:kithkin-lorwyn-2024-lfl', 120)).toBeUndefined();
    expect(vision('raza:kithkin-shadowmoor-2024-lfl', 120)).toBe(120);
  });
});

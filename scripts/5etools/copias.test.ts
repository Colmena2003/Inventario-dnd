import { describe, expect, it } from 'vitest';
import { resolverCopias, type Crudo } from './copias';

const clave = (x: Record<string, unknown>) => `${x.name}|${x.source}`;

describe('copias de 5etools', () => {
  const orig: Crudo = { name: 'Goblin', source: 'VGM', page: 119, speed: 30, entries: [{ name: 'Fury', entries: ['a'] }, { name: 'Nimble', entries: ['b'] }] };

  it('hereda del original, sin su página, y aplica los cambios', () => {
    const copia: Crudo = {
      name: 'Goblin', source: 'ERLW',
      _copy: { name: 'Goblin', source: 'VGM', _mod: { entries: [{ mode: 'replaceArr', replace: 'Fury', items: { name: 'Fury', entries: ['nuevo'] } }, { mode: 'appendArr', items: 'fin' }] } },
    };
    const [, c] = resolverCopias([orig, copia], clave);
    expect(c.speed).toBe(30);
    expect(c.page).toBeUndefined();
    expect(c.entries).toEqual([{ name: 'Fury', entries: ['nuevo'] }, { name: 'Nimble', entries: ['b'] }, 'fin']);
    expect(c._copy).toBeUndefined();
  });

  it('inserta en un índice y reemplaza texto en todo', () => {
    const copia: Crudo = { name: 'G2', source: 'X', _copy: { name: 'Goblin', source: 'VGM', _mod: { entries: { mode: 'insertArr', index: 1, items: 'medio' }, '*': { mode: 'replaceTxt', replace: 'goblin', with: 'boggart', flags: 'gi' } } } };
    const o2: Crudo = { ...orig, entries: ['a goblin', 'Goblin b'] };
    const [, c] = resolverCopias([o2, copia], clave);
    expect(c.entries).toEqual(['a boggart', 'medio', 'boggart b']);
  });

  it('un original que falta o un modo desconocido es un error', () => {
    expect(() => resolverCopias([{ name: 'A', source: 'X', _copy: { name: 'B', source: 'Y' } }], clave)).toThrow(/no encuentro/);
    expect(() => resolverCopias([orig, { name: 'A', source: 'X', _copy: { name: 'Goblin', source: 'VGM', _mod: { entries: { mode: 'raro' } } } }], clave)).toThrow(/sin soportar/);
  });
});

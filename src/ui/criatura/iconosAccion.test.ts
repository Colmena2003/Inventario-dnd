import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONO_DE_ACCION, iconoDeAccion } from './iconosAccion';

describe('iconos de las acciones de criatura', () => {
  it('cada archivo existe', () => {
    for (const [, archivo] of ICONO_DE_ACCION) expect(existsSync(`src/assets/bg3/${archivo}.webp`), archivo).toBe(true);
  });
  it('el mismo en inglés y en español', () => {
    for (const [en, es] of [['Claw', 'Garras'], ['Bites', 'Mordisco'], ['Tail', 'Coletazo'], ['Slam', 'Puñetazo'], ['Heavy Crossbow', 'Ballesta pesada'], ['Greataxe', 'Gran hacha'], ['Fire Breath', 'Aliento de fuego'], ['Sting', 'Aguijón']])
      expect(iconoDeAccion(es), es).toBe(iconoDeAccion(en));
    expect(iconoDeAccion('Heavy Crossbow')).toBe('heavy-crossbow-unfaded');
    expect(iconoDeAccion('Mind Blast')).toBeNull();
  });
});

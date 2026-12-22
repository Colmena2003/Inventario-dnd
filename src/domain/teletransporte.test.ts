import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import { teletransporteDe } from './teletransporte';

const conj = (n: string, v: string) => { const x = (hechizos as { nombre: string; version: string; descripcion: string }[]).find((h) => h.nombre === n && h.version === v)!; return teletransporteDe(x.nombre, x.descripcion); };
const rasgo = (n: string, v: string) => {
  const r = (clases as { version: string; subclases: { version: string; rasgos: { nombre: string; descripcion: string }[] }[] }[]).flatMap((c) => c.subclases).filter((s) => s.version === v).flatMap((s) => s.rasgos).find((x) => x.nombre === n)!;
  return teletransporteDe(r.nombre, r.descripcion);
};

describe('teletransportes', () => {
  it('los conjuros de las dos ediciones', () => {
    for (const v of ['2014', '2024']) {
      expect(conj('Misty Step', v)).toEqual({ pies: 30 });
      expect(conj('Dimension Door', v)).toEqual({ pies: 500 });
    }
    expect(conj('Far Step', '2014')).toEqual({ pies: 60 });
    expect(conj('Vortex Warp', '2014')).toEqual({ pies: 90, objetivo: true });
    // Hablan de teletransporte, pero no llevan a nadie
    expect(conj('Forcecage', '2024')).toBeNull();
    expect(conj('Arcane Gate', '2014')).toBeNull();
  });
  it('los rasgos: Shadow Step, Benign Transposition, Shadow Walk', () => {
    for (const v of ['2014', '2024']) {
      expect(rasgo('Shadow Step', v)).toEqual({ pies: 60 });
      expect(rasgo('Benign Transposition', v)).toEqual({ pies: 30 });
      expect(rasgo('Shadow Walk', v)).toEqual({ pies: 120 });
    }
    expect(rasgo('Moonlight Step', '2024')).toEqual({ pies: 30 });
    expect(rasgo('Weapon Bond', '2014')).toBeNull();
  });
});

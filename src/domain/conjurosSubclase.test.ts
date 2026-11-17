import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaClase, EntradaConjuro } from './compendio';
import { conjuroPorNombre, listaAmpliada, siemprePreparados, tablasDeConjuros } from './conjurosSubclase';

const lista = clases as unknown as EntradaClase[];
const conjuros14 = (hechizos as unknown as EntradaConjuro[]).filter((x) => x.version === '2014');
const sub = (clase: string, nombre: RegExp) => lista.find((c) => c.id === clase)!.subclases!.find((s) => nombre.test(s.nombre))!;
const nombres = (l: EntradaConjuro[]) => l.map((x) => x.nombre);

describe('tablas de conjuros de las subclases', () => {
  it('lee la tabla con su título, sus filas y las líneas que ocupa', () => {
    const t = tablasDeConjuros('Texto.\n\nFiend Expanded Spells\nSpell Level | Spells\n1st | burning hands, command\n2nd | blindness/deafness, scorching ray\n\nOtro párrafo.');
    expect(t).toEqual([{ titulo: 'Fiend Expanded Spells', ampliada: true, columna: 'Spell', filas: [{ nivel: 1, nombres: ['burning hands', 'command'] }, { nivel: 2, nombres: ['blindness/deafness', 'scorching ray'] }], desde: 2, hasta: 5 }]);
    expect(tablasDeConjuros('Life Domain Spells\nCleric Level | Spells\n1st | bless, cure wounds')[0].ampliada).toBe(false);
  });

  it('el Fiend de 2014 amplía la lista del brujo hasta el nivel de conjuro que alcanza', () => {
    const l = nombres(listaAmpliada(conjuros14, sub('clase:warlock', /Fiend/), 5, 3));
    expect(l).toEqual(expect.arrayContaining(['Burning Hands', 'Command', 'Blindness/Deafness', 'Scorching Ray', 'Fireball', 'Stinking Cloud']));
    expect(l).not.toContain('Fire Shield');
    expect(siemprePreparados(conjuros14, sub('clase:warlock', /Fiend/), 5)).toEqual([]);
  });

  it('el dominio de la Vida da sus conjuros siempre preparados según el nivel de clérigo', () => {
    const l = nombres(siemprePreparados(conjuros14, sub('clase:cleric', /Life/), 3));
    expect(l).toEqual(expect.arrayContaining(['Bless', 'Cure Wounds', 'Lesser Restoration', 'Spiritual Weapon']));
    expect(l).not.toContain('Revivify');
    expect(listaAmpliada(conjuros14, sub('clase:cleric', /Life/), 3, 2)).toEqual([]);
  });

  it('encuentra el conjuro sin importar mayúsculas ni barras', () => {
    expect(conjuroPorNombre(conjuros14, 'blindness/deafness')?.nombre).toBe('Blindness/Deafness');
  });
});

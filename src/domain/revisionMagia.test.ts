// Fallos encontrados en la revisión del 2026-12-05 (creador y magia)
import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { catalogoDeBorrador } from './creador';
import { rasgoDeEntrada, type EntradaCompendio, type EntradaConjuro } from './compendio';
import { cambiarEdicion, edicionConjurosPj, edicionPj } from './ediciones';
import { hoja } from './hoja';
import { bonosDeHoja } from './lanzamiento';
import { espaciosMax } from './conjuros';
import { clasesParaSubir } from './progresion';
import type { Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const ficha = (n: string, v = '2014') => fichas.find((x) => x.nombre === n && x.version === v)!;

function mesa(o: Partial<Personaje>): { e: Estado; p: Personaje } {
  const e0 = estadoInicial();
  const [a] = e0.personajes;
  const p: Personaje = { ...a, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, caracteristicaConjuros: undefined, caExtra: 0, espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [], condiciones: [], agotamiento: 0, edicion: '2014', ...o } as Personaje;
  return { e: { ...e0, personajes: [p], objetos: [] }, p };
}

describe('magia: característica de conjuros y edición al subir de nivel', () => {
  for (const [nombre, clase, subclase, subclaseId] of [
    ['Caballero sobrenatural', 'Guerrero', 'Eldritch Knight', 'subclase:fighter-eldritch-knight'],
    ['Embaucador arcano', 'Pícaro', 'Arcane Trickster', 'subclase:rogue-arcane-trickster-2024'],
  ] as const) {
    it(`${nombre} lanza con INT (competencia + INT)`, () => {
      const fb = rasgoDeEntrada(ficha('Fire Bolt'), 'fb');
      const { e, p } = mesa({ clases: [{ clase, nivel: 3, subclase, subclaseId }], int: 16, habilidades: [fb] });
      const h = hoja(e, p);
      expect(h.conjuros?.car).toBe('int');
      expect(bonosDeHoja(h, fb)).toMatchObject({ ataque: 2 + 3, cd: 8 + 2 + 3 });
    });
  }

  it('el Guerrero de las artes místicas (monje) lanza con SAB y tiene los espacios de un tercio', () => {
    const { e, p } = mesa({ clases: [{ clase: 'Monje', nivel: 7, subclase: 'Warrior of the Mystic Arts', subclaseId: 'subclase:monk-mystic-arts-2024-au' }], sab: 16 });
    const h = hoja(e, p);
    expect(h.conjuros?.car).toBe('sab');
    expect(espaciosMax(p)).toEqual([4, 2]);
  });

  it('un Guerrero sin subclase lanzadora sigue sin característica de conjuros', () => {
    const { e, p } = mesa({ clases: [{ clase: 'Guerrero', nivel: 3, subclase: 'Champion', subclaseId: 'subclase:fighter-champion' }] });
    expect(hoja(e, p).conjuros).toBeNull();
  });

  it('un mago de 2014 en una campaña de 2024 sube de nivel como mago de 2014', () => {
    const todo = [...(clases as unknown as EntradaCompendio[]), ...(hechizos as unknown as EntradaCompendio[])];
    const { e } = mesa({ clases: [{ clase: 'Mago', nivel: 1 }], edicion: '2014' });
    const e24 = cambiarEdicion(e, '2024');
    const pj = e24.personajes[0];
    const cat = catalogoDeBorrador(todo, { edicion: edicionPj(e24, pj), edicionConjuros: edicionConjurosPj(e24, pj) });
    expect(clasesParaSubir(cat, pj).find((x) => !x.nueva)!.clase.id).toBe('clase:wizard');
  });
});

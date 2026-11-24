import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase } from './compendio';
import { guardarPersonaje } from './personajes';
import { claseDelCompendio, conSubclase, rasgosQueFaltan } from './subclases';
import type { Personaje } from './tipos';

const clases = clasesJson as unknown as EntradaClase[];
let n = 0;
const ids = () => `h${n++}`;

const barbaro = (nivel: number): Personaje => ({ ...estadoInicial().personajes[0], clases: [{ clase: 'Bárbara', nivel }], habilidades: [] });

describe('subclases', () => {
  it('encuentra la clase del compendio de la edición de la party, escrita como sea', () => {
    expect(claseDelCompendio(clases, 'Bárbara', '2024')?.id).toBe('clase:barbarian-2024');
    expect(claseDelCompendio(clases, 'Wizard', '2014')?.id).toBe('clase:wizard');
    expect(claseDelCompendio(clases, 'Caballero del Dragón', '2014')).toBeUndefined();
  });

  it('elegir la subclase añade sus rasgos hasta el nivel; cambiarla quita los de la anterior', () => {
    const c = claseDelCompendio(clases, 'Bárbaro', '2024')!;
    const berserker = c.subclases!.find((s) => s.corto === 'Berserker')!;
    const p = conSubclase(barbaro(6), 0, berserker, ids);
    expect(p.clases[0]).toMatchObject({ subclase: 'Path of the Berserker', subclaseId: berserker.id });
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(['Path of the Berserker', 'Frenzy', 'Mindless Rage']);
    expect(p.habilidades!.every((h) => h.tipo === 'subclase')).toBe(true);

    const otra = c.subclases!.find((s) => s.corto !== 'Berserker')!;
    const q = conSubclase(p, 0, otra, ids);
    expect(q.habilidades!.some((h) => h.compendioId?.startsWith(berserker.id))).toBe(false);
    expect(q.habilidades!.length).toBeGreaterThan(0);

    const sin = conSubclase(q, 0, null, ids);
    expect(sin.clases[0].subclase).toBeUndefined();
  });

  it('al subir de nivel, volver a elegirla añade solo los rasgos nuevos', () => {
    const c = claseDelCompendio(clases, 'Bárbaro', '2024')!;
    const berserker = c.subclases!.find((s) => s.corto === 'Berserker')!;
    const a3 = conSubclase(barbaro(3), 0, berserker, ids);
    expect(a3.habilidades).toHaveLength(2);
    const a10 = { ...a3, clases: [{ ...a3.clases[0], nivel: 10 }] };
    expect(rasgosQueFaltan(a10, berserker, 10).map((r) => r.nombre)).toEqual(['Mindless Rage', 'Retaliation']);
    const otraVez = conSubclase(a10, 0, berserker, ids);
    expect(otraVez.habilidades).toHaveLength(4);
    expect(conSubclase(otraVez, 0, berserker, ids).habilidades).toHaveLength(4);
  });

  it('la subclase se guarda con el personaje', () => {
    const e = estadoInicial();
    const c = claseDelCompendio(clases, 'Bárbaro', '2014')!;
    const p = conSubclase({ ...e.personajes[0], clases: [{ clase: 'Bárbaro', nivel: 3 }] }, 0, c.subclases![0], ids);
    const g = guardarPersonaje(e, p, false).personajes.find((x) => x.id === p.id)!;
    expect(g.clases[0].subclaseId).toBe(c.subclases![0].id);
  });
});

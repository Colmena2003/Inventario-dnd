// Rasgos de subclase que solo estaban escritos y ahora llegan a la ficha: velocidades, resistencias, ventajas y
// competencias fijas (pasivasNivel.ts, competenciasEquipo.ts, decisiones.ts).

import { describe, expect, it } from 'vitest';
import manual from '../data/criaturas/manual.json';
import { contraObjetivo } from './apuntar';
import { competenciasEquipo } from './competenciasEquipo';
import type { EntradaCriatura } from './compendioCriaturas';
import { REGLAS_TEXTO } from './decisiones';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { BALUARTE_MORTAL } from './pasivasNivel';
import { recetaDe } from './rasgosAuto';
import { elegirResistencia } from './resistenciaVariable';
import type { Criatura, Estado, HabilidadPj, Modificador } from './tipos';

const de = (clase: string, nivel: number, sub: string) => { const e = heroe(`clase:${clase}`, nivel, `subclase:${sub}`); return { e, p: e.personajes[0], h: hoja(e, e.personajes[0]) }; };
const textos = (x: ReturnType<typeof de>, objetivo: string) => x.h.mods.filter((m) => m.objetivo === objetivo).map((m) => m.texto);

describe('velocidades', () => {
  it.each([
    ['warlock', 1, 'warlock-fathomless-tce', 'nadar'], ['druid-2024', 6, 'druid-sea-2024', 'nadar'], ['rogue', 3, 'rogue-thief', 'trepar'], ['rogue-2024', 3, 'rogue-thief-2024', 'trepar'],
  ] as const)('%s %i (%s) gana %s', (clase, nivel, sub, cual) => {
    const { h } = de(clase, nivel, sub);
    // «You gain a swimming speed of 40 feet» el del Insondable; los demás, la suya de caminar
    if (sub === 'warlock-fathomless-tce') expect(h.velocidad.nadar.base || h.velocidad.nadar.total).toBe(40);
    else expect(h.velocidad[cual].total).toBe(h.velocidad.caminar.total);
  });
});

describe('defensas y ventajas', () => {
  it('Psychic Defenses, en las dos ediciones: «advantage on saving throws against being charmed or frightened»', () => {
    for (const x of [de('sorcerer', 6, 'sorcerer-aberrant-mind-tce'), de('sorcerer-2024', 6, 'sorcerer-aberrant-2024')]) {
      expect(textos(x, 'ventaja')).toContain('salvaciones contra Hechizado y Asustado');
      expect(textos(x, 'resistencia').filter((t) => t === 'psíquico')).toHaveLength(1);
    }
  });
  it('Necromancy Spellbook [2024]: «You have Resistance to Necrotic damage»', () => {
    const e = heroe('clase:wizard-2024', 3, 'subclase:wizard-necromancer-2024-au');
    expect(hoja(e, e.personajes[0]).mods.some((m) => m.origen === 'Necromancy Spellbook' && m.objetivo === 'resistencia' && m.texto === 'necrótico')).toBe(true);
  });
  it('Mortal Bulwark [2014]: visión verdadera y ventaja solo contra seres de otros planos', () => {
    const { e, p } = de('paladin', 20, 'paladin-watchers-tce');
    const rasgo = p.habilidades!.find((x) => x.nombre === 'Mortal Bulwark') as HabilidadPj;
    const efecto = JSON.stringify(recetaDe(e, p, rasgo));
    expect(efecto).toContain('sentido:verdadera');
    const con = (nombre: string, puesto: boolean) => {
      const c = { ...(manual as unknown as EntradaCriatura[]).find((y) => y.ficha.nombre === nombre && y.edicion === '2014')!.ficha, id: 'c1', edicion: '2014', creada: 1, actualizada: 1 } as Criatura;
      const m = {
        ...e, personajes: [{ ...p, efectos: puesto ? [{ id: 'b', nombre: BALUARTE_MORTAL, duracion: { tipo: 'indefinida' }, modificadores: [] as Modificador[] }] : [] }],
        bestiario: [c], instancias: [{ id: 'otro', criaturaId: 'c1', nombre, numero: 1, pvActual: 50, pvMax: 50, condiciones: [], creada: 1 }],
      } as unknown as Estado;
      return contraObjetivo(m, 'otro', { cac: true, atacante: p.id }).vent;
    };
    expect(con('Efreeti', true)).toContain(BALUARTE_MORTAL);
    expect(con('Efreeti', false)).not.toContain(BALUARTE_MORTAL);
    expect(con('Ogre', true)).not.toContain(BALUARTE_MORTAL);
  });
});

describe('competencias fijas', () => {
  it("Assassin's Tools [2024]: «you have proficiency with them»", () => {
    expect(competenciasEquipo(de('rogue-2024', 3, 'rogue-assassin-2024').p).herramientas).toEqual(expect.arrayContaining(['útiles para disfrazarse', 'útiles de envenenador']));
  });
  it('Channeler [2024]: el juego de naipes que trae', () => {
    expect(competenciasEquipo(de('bard-2024', 3, 'bard-spirits-2024-rhw').p).herramientas).toContain('juego de naipes');
  });
  it('Arcane Archer Lore [2024]: «proficiency in the Arcana and Nature skills»', () => {
    const { h } = de('fighter-2024', 3, 'fighter-arcane-archer-2024-au');
    expect(h.mods.filter((m) => m.objetivo === 'compHab').map((m) => m.texto)).toEqual(expect.arrayContaining(['arcanos', 'naturaleza']));
  });
});

it('Bestial Soul [2014]: lo elegido tras cada descanso da su velocidad', () => {
  const { e, p, h } = de('barbarian', 6, 'barbarian-beast-tce');
  expect(h.velocidad.nadar.total).toBe(0);
  const elegido = (n: string) => { const q = { ...p, habilidades: p.habilidades!.map((x) => (x.nombre === 'Bestial Soul' ? elegirResistencia(x, n) : x)) }; return hoja({ ...e, personajes: [q] }, q).velocidad; };
  expect(elegido('nadar a tu velocidad').nadar.total).toBe(h.velocidad.caminar.total);
  expect(elegido('trepar a tu velocidad').trepar.total).toBe(h.velocidad.caminar.total);
});

it('Lunar Empowerment [2014]: sigue a la fase elegida en Lunar Embodiment', () => {
  const regla = (rasgo: string) => REGLAS_TEXTO.find((r) => r.rasgo === rasgo)!;
  expect(regla('Lunar Empowerment')).toMatchObject({ nivel: 14, sigue: { rasgo: 'Lunar Embodiment', nivel: 1 } });
  expect(regla('Lunar Empowerment').opciones).toEqual(regla('Lunar Embodiment').opciones);
});

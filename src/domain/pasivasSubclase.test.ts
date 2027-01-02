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
import { BALUARTE_MORTAL, vigilante } from './pasivasNivel';
import { puedeAtaqueOportunidad } from './reacciones';
import { FURIA } from './reglas';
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

describe('rasgos que salían solo como texto y ahora se usan', () => {
  const opciones = (e: Estado, nombre: string) => { const p = e.personajes[0]; return recetaDe(e, p, p.habilidades!.find((x) => x.nombre === nombre)!)!.opciones!; };
  const con = (e: Estado, cambios: object): Estado => ({ ...e, personajes: [{ ...e.personajes[0], ...cambios }, ...e.personajes.slice(1)] });

  it('Spellfire Burst [2024]: 1d4, y con Honed Spellfire 1d8 y el nivel a los PV temporales', () => {
    const a = opciones(heroe('clase:sorcerer-2024', 3, 'subclase:sorcerer-spellfire-2024-frhof'), 'Spellfire Burst');
    expect(a.map((x) => [x.texto, x.dados?.slice(0, 3), x.unaVez])).toEqual([['Fuego radiante', '1d4', 'turno'], ['Fuego ardiente', '1d4', 'turno'], ['Llamas que fortalecen', '1d4', 'turno']]);
    const e = heroe('clase:sorcerer-2024', 14, 'subclase:sorcerer-spellfire-2024-frhof'), b = opciones(e, 'Spellfire Burst');
    expect(b[0].dados).toBe('1d8');
    expect(b[2].dados).toBe(`1d4+${14 + hoja(e, e.personajes[0]).mod.car}`);
  });
  it('Travel Along the Tree [2024]: 60 o 150 pies, solo en Furia', () => {
    const e = heroe('clase:barbarian-2024', 14, 'subclase:barbarian-world-tree-2024');
    expect(opciones(e, 'Travel Along the Tree').every((x) => x.bloqueo === 'Solo en Furia')).toBe(true);
    const f = opciones(con(e, { efectos: [{ id: 'f', nombre: FURIA, duracion: { tipo: 'indefinida' }, modificadores: [] }] }), 'Travel Along the Tree');
    expect(f.map((x) => [x.mueve ?? x.teleporta, x.recurso, x.bloqueo])).toEqual([[60, 'adicional', undefined], [150, 'adicional', undefined], [170, undefined, undefined]]);
  });
  it('Ingenious Movement [2024]: él o un aliado, 30 pies y sin gastar nada', () => {
    const o = opciones(heroe('clase:artificer-2024', 9, 'subclase:artificer-cartographer-2024-efa'), 'Ingenious Movement');
    expect(o.map((x) => [x.mueve ?? x.teleporta, x.sinAccion])).toEqual([[30, true], [30, true]]);
  });
  it('Aura of Malevolence [2024]: el INT, del tipo que da su Dread Allegiance', () => {
    const e = heroe('clase:rogue-2024', 13, 'subclase:rogue-scion-of-the-three-2024-frhof');
    const r = recetaDe(con(e, { habilidades: e.personajes[0].habilidades!.map((h) => (h.nombre === 'Dread Allegiance' ? elegirResistencia(h, 'veneno') : h)) }), { ...e.personajes[0], habilidades: e.personajes[0].habilidades!.map((h) => (h.nombre === 'Dread Allegiance' ? elegirResistencia(h, 'veneno') : h)) }, e.personajes[0].habilidades!.find((h) => h.nombre === 'Aura of Malevolence')!);
    expect(JSON.stringify(r)).toContain('veneno');
  });
  it('Vigilant Defender [2014]: con la reacción gastada aún tiene un ataque de oportunidad en cada turno ajeno', () => {
    const e0 = heroe('clase:fighter', 18, 'subclase:fighter-cavalier-xge'), id = e0.personajes[0].id;
    const turno = (t: string) => ({ ...con(e0, { economia: { reaccion: true }, condiciones: [], pvActual: 50 }), encuentro: { activo: true, ronda: 2, turno: t, turnoDesde: 100, orden: [] } }) as unknown as Estado;
    expect(puedeAtaqueOportunidad(turno('otro'), id)).toBe(true);
    expect(vigilante(turno(id), id)).toBe(false);
    const tras = { ...turno('otro'), registro: [{ id: 'r', tipo: 'tirada', ataque: {}, quien: id, fecha: 120 }] } as unknown as Estado;
    expect(puedeAtaqueOportunidad(tras, id)).toBe(false);
    const sin = heroe('clase:fighter', 17, 'subclase:fighter-cavalier-xge');
    expect(puedeAtaqueOportunidad({ ...turno('otro'), personajes: [{ ...sin.personajes[0], economia: { reaccion: true }, condiciones: [], pvActual: 50 }] }, sin.personajes[0].id)).toBe(false);
  });
});

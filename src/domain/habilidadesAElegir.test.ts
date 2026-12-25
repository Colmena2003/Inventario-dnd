// Entre qué habilidades deja elegir cada raza, dote o trasfondo, leído de su texto, y las dotes que dan Experto.

import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { anadirEntrada, eleccionesDeNotas, habilidadesAElegir, herramientasAElegir, rasgoDeEntrada, type EntradaDote, type EntradaRaza } from './compendio';
import { conExpertoSiYa, conPericia, eleccionesTexto, habilidadRepetida, periciasDeDote } from './decisiones';
import { aplicarNivel, catalogoDe, gananciaDeNivel } from './progresion';
import { alAzar, idsPrueba as ids, subirHasta } from './subirPrueba';
import type { Personaje } from './tipos';

const todo = await cargarCompendio();
const eligen = todo.filter((x): x is EntradaRaza | EntradaDote => (x.categoria === 'raza' || x.categoria === 'dote') && !!x.eligeHabilidades);
const de = (nombre: string, ed: string) => eligen.find((x) => x.nombre === nombre && x.version === ed)!;

describe('entre qué habilidades se elige', () => {
  it('las que dice el manual', () => {
    // «Choose one of the following skills: Insight, Investigation, or Perception»
    expect(habilidadesAElegir(de('Observant', '2024'))).toEqual(['perspicacia', 'investigacion', 'percepcion']);
    expect(habilidadesAElegir(de('Squat Nimbleness', '2014'))).toEqual(['acrobacias', 'atletismo']);
    expect(habilidadesAElegir(de('Orc', '2014'))).toEqual(['tratoConAnimales', 'perspicacia', 'intimidacion', 'medicina', 'percepcion', 'supervivencia']);
    expect(habilidadesAElegir(de('Lorwyn Changeling', '2024'))).toEqual(['engano', 'interpretacion']);
    expect(habilidadesAElegir(de('Elf (Drow Lineage)', '2024')).sort()).toEqual(['percepcion', 'perspicacia', 'supervivencia']);
    expect(habilidadesAElegir(de('Half-Elf', '2014'))).toHaveLength(18);
    expect(habilidadesAElegir(de('Skilled', '2024'))).toHaveLength(18);
  });

  it('ninguna que nombre una lista se queda con las 18', () => {
    const mal = eligen.filter((x) => /following skills|proficien\w+ (in|with) the [A-Z][a-z]+(,| or) .{0,30}skill/.test(x.descripcion) && habilidadesAElegir(x).length === 18);
    expect(mal.map((x) => `${x.nombre} ${x.version}`)).toEqual([]);
    for (const x of eligen) expect(habilidadesAElegir(x).length, x.nombre).toBeGreaterThan(x.eligeHabilidades!);
  });
});

it('las herramientas que da una raza de 2014 son las de su texto', () => {
  const pide = (id: string) => { const n = eleccionesDeNotas(todo.find((x) => x.id === `raza:${id}`) as EntradaRaza); return { cuantas: n.herramientas, de: herramientasAElegir(n) }; };
  // «proficiency with the artisan's tools of your choice: smith's tools, brewer's supplies, or mason's tools»
  for (const id of ['gold-dwarf', 'shield-dwarf', 'dwarf-mark-of-warding-erlw']) expect(pide(id), id).toEqual({ cuantas: 1, de: ['herramientas de herrero', 'útiles de cervecero', 'herramientas de albañil'] });
  // «one type of artisan's tools of your choice» y «a musical instrument of your choice»
  expect(pide('human-mark-of-making-erlw').de).not.toContain('herramientas de ladrón');
  expect(pide('satyr-mpmm').de.every((h) => h.startsWith('instrumento'))).toBe(true);
});

describe('dotes que dan Experto', () => {
  const p = { ...estadoInicial().personajes[0], habilidades: [], competencias: { habilidades: ['percepcion', 'sigilo'], pericia: ['sigilo'] } } as unknown as Personaje;
  const observador = (h: 'percepcion' | 'investigacion') => conExpertoSiYa(rasgoDeEntrada(de('Observant', '2024'), 'o', { habilidades: [h], reparto: { sab: 1 } }), de('Observant', '2024'), p);

  it('Observant de 2024: competencia, o Experto si ya la tenía', () => {
    expect(conPericia({ ...p, habilidades: [observador('percepcion')] })).toContain('percepcion');
    expect(conPericia({ ...p, habilidades: [observador('investigacion')] })).toEqual(['sigilo']);
  });

  it('también al subir de nivel y desde el compendio', () => {
    const cat = catalogoDe(todo, '2024'), clase = cat.clases.find((c) => c.id === 'clase:fighter-2024')!, x = de('Keen Mind', '2024');
    const base = { ...p, edicion: '2024', clases: [], niveles: [], efectos: [], competencias: { habilidades: ['historia'] } } as unknown as Personaje;
    const q = subirHasta(cat, base, clase, clase.subclases![0].id, 3).p;
    expect(gananciaDeNivel(clase, 4, q).mejora).toBe(true);
    const r = aplicarNivel(q, cat, clase, 4, { ...alAzar(cat, clase, 4, q), mejora: { doteId: x.id, reparto: { int: 1 }, habilidades: ['historia'] } }, ids);
    expect(conPericia(r)).toEqual(['historia']);
    const e = { ...estadoInicial(), personajes: [base] };
    expect(conPericia(anadirEntrada(e, base.id, x, { id: 'k', reparto: { int: 1 }, habilidades: ['historia'] } as never).personajes[0])).toEqual(['historia']);
  });

  it('la pericia de Skill Expert, solo en las que tiene sin Experto o las que gana con ella', () => {
    expect(periciasDeDote(p, ['arcanos'])).toEqual(['percepcion', 'arcanos']);
  });
});

describe('las competencias que da una subclase', () => {
  it('el Colegio del saber no repite: ni las que tiene ni las de sus otros dos menús', () => {
    for (const ed of ['2014', '2024'] as const) {
      const sub = catalogoDe(todo, ed).clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === (ed === '2014' ? 'subclase:bard-lore' : 'subclase:bard-lore-2024'))!;
      const [una, dos] = eleccionesTexto(sub, 3), p = { ...estadoInicial().personajes[0], habilidades: [], competencias: { habilidades: ['sigilo'] } } as unknown as Personaje;
      const motivo = (nombre: string) => habilidadRepetida(dos, dos.opciones!.find((o) => o.nombre === nombre)!, p, { [una.nombre]: [{ nombre: 'Arcanos' }], [dos.nombre]: [{ nombre: 'Historia' }] });
      expect([motivo('Arcanos'), motivo('Sigilo'), motivo('Historia'), motivo('Medicina')], ed).toEqual(['La has elegido en este nivel', 'Ya eres competente', null, null]);
      const todas = { ...p, competencias: { habilidades: dos.opciones!.map((_, i) => ['acrobacias', 'arcanos', 'atletismo', 'engano', 'historia', 'interpretacion', 'intimidacion', 'investigacion', 'juegoDeManos', 'medicina', 'naturaleza', 'percepcion', 'perspicacia', 'persuasion', 'religion', 'sigilo', 'supervivencia', 'tratoConAnimales'][i]) } } as unknown as Personaje;
      expect(habilidadRepetida(dos, dos.opciones![0], todas, {}), ed).toBeNull();
    }
  });
});

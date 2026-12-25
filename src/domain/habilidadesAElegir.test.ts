// Entre qué habilidades deja elegir cada raza, dote o trasfondo, leído de su texto, y las dotes que dan Experto.

import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { anadirEntrada, eleccionesDeNotas, habilidadesAElegir, herramientasAElegir, rasgoDeEntrada, type EntradaDote, type EntradaRaza } from './compendio';
import { conExpertoSiYa, conPericia, eleccionesTexto, opcionDeMas, periciasDeDote, SIN_OTRA, subDeClase } from './decisiones';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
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
      const motivo = (nombre: string) => opcionDeMas(dos, dos.opciones!.find((o) => o.nombre === nombre)!, p, { elecciones: { [una.nombre]: [{ nombre: 'Arcanos' }], [dos.nombre]: [{ nombre: 'Historia' }] } });
      expect([motivo('Arcanos'), motivo('Sigilo'), motivo('Historia'), motivo('Medicina')], ed).toEqual(['La has elegido en este nivel', 'Ya eres competente', null, null]);
      const todas = { ...p, competencias: { habilidades: dos.opciones!.map((_, i) => ['acrobacias', 'arcanos', 'atletismo', 'engano', 'historia', 'interpretacion', 'intimidacion', 'investigacion', 'juegoDeManos', 'medicina', 'naturaleza', 'percepcion', 'perspicacia', 'persuasion', 'religion', 'sigilo', 'supervivencia', 'tratoConAnimales'][i]) } } as unknown as Personaje;
      expect(opcionDeMas(dos, dos.opciones![0], todas, {}), ed).toBeNull();
    }
  });

  const regla = (ed: '2014' | '2024', sub: string, titulo: string, nivel: number) => {
    const s = catalogoDe(todo, ed).clases.flatMap((c) => [subDeClase(c), ...(c.subclases ?? [])]).find((x) => x?.id === sub)!;
    return eleccionesTexto(s, nivel).find((e) => e.nombre === titulo)!;
  };
  const con = (habilidades: string[], mas: object[] = [], pericia: string[] = []) => ({ ...estadoInicial().personajes[0], habilidades: mas, competencias: { habilidades, pericia } }) as unknown as Personaje;
  const libres = (e: ReturnType<typeof regla>, p: Personaje, d = {}) => e.opciones!.filter((o) => !opcionDeMas(e, o, p, d)).map((o) => o.nombre);

  it('Blessings of Knowledge: «proficient in your choice of two of the following skills», dos distintas; la que ya tiene vale, por el Experto', () => {
    for (const [ed, sub, n] of [['2014', 'subclase:cleric-knowledge', 1], ['2024', 'subclase:cleric-knowledge-2024-frhof', 3]] as const) {
      const e = regla(ed, sub, 'Habilidad del conocimiento 2 de 2', n);
      expect(libres(e, con(['historia']), { elecciones: { 'Habilidad del conocimiento 1 de 2': [{ nombre: 'Arcanos' }] } }), ed).toEqual(['Historia', 'Naturaleza', 'Religión']);
      expect(libres(e, con(['historia'], [], ['historia'])), ed).toEqual(['Arcanos', 'Naturaleza', 'Religión']);
    }
  });

  it('Scholar y Deft Explorer: «skills in which you have proficiency», «with which you lack Expertise»', () => {
    const erudito = regla('2024', 'clase:wizard-2024', 'Erudito', 2), habil = regla('2024', 'clase:ranger-2024', 'Explorador hábil: Experto', 2);
    expect(libres(erudito, con(['arcanos', 'religion', 'sigilo']))).toEqual(['Arcanos', 'Religión']);
    expect(libres(habil, con(['sigilo', 'supervivencia'], [], ['sigilo']))).toEqual(['Supervivencia']);
    // La que elige en este mismo nivel, al coger la clase, también cuenta
    expect(libres(habil, con(['sigilo']), { habilidades: ['naturaleza'] }).sort()).toEqual(['Naturaleza', 'Sigilo']);
  });

  it('el segundo terreno y el segundo enemigo predilecto de 2014 no repiten el primero («one additional»)', () => {
    for (const [uno, dos] of [['Terreno predilecto', 'Segundo terreno predilecto'], ['Enemigo predilecto', 'Segundo enemigo predilecto']]) {
      const primera = regla('2014', 'clase:ranger', uno, 1).opciones![0], e = regla('2014', 'clase:ranger', dos, 6);
      expect(opcionDeMas(e, e.opciones!.find((o) => o.nombre === primera.nombre)!, con([], [{ id: 'x', nombre: uno, modificadores: primera.modificadores }]), {}), uno).toBe('Ya la tienes');
      expect(libres(e, con([])).length).toBe(e.opciones!.length);
    }
  });

  it('una repetida al volver atrás deja el nivel pendiente', () => {
    const cat = catalogoDe(todo, '2024'), mago = cat.clases.find((c) => c.id === 'clase:wizard-2024')!, p = { ...con(['arcanos', 'historia']), clases: [{ claseId: mago.id, clase: 'Mago', nivel: 1 }] } as unknown as Personaje;
    const falta = (nombre: string) => faltaEnNivel(cat, gananciaDeNivel(mago, 2, p), { elecciones: { Erudito: [{ nombre }] } }, p).filter((x) => x.startsWith('Erudito'));
    expect(falta('Historia')).toEqual([]);
    expect(falta('Medicina')).toEqual(['Erudito: Medicina, no eres competente en ella']);
  });

  it('Royal Envoy: otra habilidad, solo «if you are already proficient» en Persuasión', () => {
    const e = regla('2014', 'subclase:fighter-purple-dragon-knight-banneret-scag', 'Enviado real', 7);
    expect(libres(e, con(['atletismo']))).toEqual([SIN_OTRA]);
    expect(libres(e, con(['persuasion', 'intimidacion']))).toEqual(['Trato con animales', 'Perspicacia', 'Interpretación']);
  });

  it('Giant Power y Arcane Archer Lore: el truco elegido llega a la ficha listo para lanzarlo', () => {
    for (const [ed, clase, sub, truco, car] of [['2014', 'clase:barbarian', 'subclase:barbarian-giant-bgg', 'Druidcraft', 'sab'], ['2014', 'clase:fighter', 'subclase:fighter-arcane-archer-xge', 'Druidcraft', 'int'], ['2024', 'clase:fighter-2024', 'subclase:fighter-arcane-archer-2024-au', 'Druidcraft', 'int']] as const) {
      const cat = catalogoDe(todo, ed), c = cat.clases.find((x) => x.id === clase)!, { p } = subirHasta(cat, { ...con([]), clases: [], habilidades: [], niveles: [] } as unknown as Personaje, c, sub, 3);
      const h = p.habilidades!.find((x) => x.nombre === truco);
      expect([h?.conjuro?.nivel, h?.conjuro?.caracteristica], sub).toEqual([0, car]);
    }
  });
});

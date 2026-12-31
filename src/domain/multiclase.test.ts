import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { baseDeMetodo, borradorVacio, construirPersonaje, nivelTotalBorrador, pendientes, recorridoCompleto, type Borrador } from './creador';
import { HERRAMIENTAS_LADRON } from './decisiones';
import { equipoDe, objetosDeCategoria, type EleccionEquipo, type ItemEq } from './equipoInicial';
import { hoja } from './hoja';
import { espaciosMax, pacto } from './conjuros';
import { competenciasMulticlase, motivosMulticlase, principalesDe, requisitoDe, textoPrincipales } from './multiclase';
import { catalogoDe, faltaEnNivel, faltaMulticlase, gananciaDeNivel, nivelEnFicha } from './progresion';
import { competentesEn, opcionesExperto } from './decisiones';
import { alAzar } from './subirPrueba';
import { nivelTotal } from './reglas';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const e0 = estadoInicial();
let n = 0;
const ids = () => `m${n++}`;

function eleccionAuto(...idsClase: string[]): EleccionEquipo {
  const e: EleccionEquipo = { opciones: {}, categorias: {} };
  const pon = (items: ItemEq[], clave: string) => items.forEach((it, idx) => {
    if (it.tipo === 'cat') e.categorias[`${clave}:${idx}`] = Array.from({ length: it.n }, () => objetosDeCategoria(c14, it.categoria)[0].id);
  });
  for (const id of idsClase) {
    const d = equipoDe(id);
    if (!d) continue;
    pon(d.fijo, `${id}:fijo`);
    d.grupos.forEach((g, i) => { const op = g.opciones[0]; e.opciones[`${id}:${i}`] = op.clave; pon(op.items, `${id}:${i}:${op.clave}`); });
  }
  return e;
}

const rogue = c14.clases.find((c) => c.id === 'clase:rogue')!;
const ladron = rogue.subclases!.find((s) => /thief/i.test(s.nombre))!;
const campeon = c14.clases.find((c) => c.id === 'clase:fighter')!.subclases!.find((s) => /champion/i.test(s.nombre))!;
const asi = (reparto: Record<string, number>) => ({ mejora: { doteId: 'dote:ability-improvement', reparto } });

const picaro10Guerrero4 = (): Borrador => ({
  ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Doble filo',
  claseId: 'clase:rogue', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier', nivel: 10, inicial: eleccionAuto('clase:rogue', 'trasfondo:soldier'),
  niveles: [
    { habilidades: ['sigilo', 'juegoDeManos', 'percepcion', 'engano'], experto: ['sigilo', HERRAMIENTAS_LADRON] }, {}, { subclaseId: ladron.id }, asi({ des: 2 }),
    {}, { experto: ['percepcion', 'juegoDeManos'] }, {}, asi({ des: 2 }), {}, asi({ con: 2 }),
  ],
  extras: [{ claseId: 'clase:fighter', nivel: 4, niveles: [{ elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, {}, { subclaseId: campeon.id }, asi({ fue: 2 })] }],
});

describe('multiclase al crear', () => {
  it('Pícaro 10 / Guerrero 4: nivel total 14 y cada clase con su progresión', () => {
    const b = picaro10Guerrero4();
    expect(nivelTotalBorrador(b)).toBe(14);
    expect(Object.values(pendientes(e0, b, c14)).flat()).toEqual([]);
    const p = construirPersonaje(e0, b, c14, ids);
    expect(nivelTotal(p)).toBe(14);
    expect(p.clases.map((c) => [c.clase, c.nivel])).toEqual([['Pícaro', 10], ['Guerrero', 4]]);
    const nombres = (p.habilidades ?? []).map((h) => h.nombre);
    expect(nombres).toEqual(expect.arrayContaining(['Sneak Attack', 'Cunning Action', 'Uncanny Dodge', 'Second Wind', 'Action Surge']));
    // Extra Attack es del nivel 5 de guerrero: con 4 niveles de guerrero no lo tiene aunque el total sea 14
    expect(nombres).not.toContain('Extra Attack');
    expect(nombres.filter((x) => x.startsWith('Experto')).sort()).toEqual(['Experto (nivel 1)', 'Experto (nivel 6)']);
    const h = hoja(e0, p);
    expect(h.competencia.total).toBe(5);
    expect(h.habilidades.percepcion.pericia).toBe(true);
  });

  it('una clase adicional no concede las competencias iniciales: salvaciones de la primera y rasgo reducido', () => {
    const p = construirPersonaje(e0, picaro10Guerrero4(), c14, ids);
    expect(p.competencias?.salvaciones).toEqual(rogue.salvaciones);
    const multi = (p.habilidades ?? []).find((h) => h.nombre === 'Competencias de multiclase: Guerrero')!;
    expect(multi.descripcion).toBe(competenciasMulticlase({ ingles: 'Fighter' }, '2014').texto);
    expect((p.habilidades ?? []).filter((h) => h.nombre === 'Competencias de Pícaro').length).toBe(1);
  });

  it('PV: el dado de cada clase en sus niveles (el dado entero solo en el primero del personaje)', () => {
    const p = construirPersonaje(e0, picaro10Guerrero4(), c14, ids);
    const con = hoja(e0, p).mod.con;
    const esperado = (8 + con) + 9 * (5 + con) + 4 * (6 + con);
    expect(hoja(e0, p).pvMax.total).toBeGreaterThanOrEqual(esperado);
  });

  it('exige los requisitos de característica, salvo la regla de la casa', () => {
    const b = picaro10Guerrero4();
    const mago = { ...b, extras: [{ claseId: 'clase:sorcerer', nivel: 1, niveles: [] }] };
    // CAR 8 de la matriz + 1 de humano = 9: no llega a 13
    expect(pendientes(e0, mago, c14).clase.join()).toMatch(/Hechicero pide CAR 13/);
    expect(pendientes(e0, { ...mago, sinRequisitos: true }, c14).clase.join()).not.toMatch(/pide/);
    expect(requisitoDe({ ingles: 'Fighter' }, { fue: 8, des: 14, con: 10, int: 10, sab: 10, car: 10 }).cumple).toBe(true);
    expect(requisitoDe({ ingles: 'Monk' }, { fue: 10, des: 14, con: 10, int: 10, sab: 12, car: 10 }).cumple).toBe(false);
    expect(motivosMulticlase({ ingles: 'Paladin', nombre: 'Paladín' }, [{ ingles: 'Rogue', nombre: 'Pícaro' }], { fue: 14, des: 10, con: 10, int: 10, sab: 10, car: 10 })).toEqual(['Paladín pide FUE 13 y CAR 13', 'Pícaro pide DES 13']);
  });

  it('no deja pasar de nivel 20 en total ni repetir clase', () => {
    const b = picaro10Guerrero4();
    expect(pendientes(e0, { ...b, extras: [{ ...b.extras![0], nivel: 11 }] }, c14).clase.join()).toMatch(/nivel total va de 1 a 20/);
    expect(pendientes(e0, { ...b, extras: [{ claseId: 'clase:rogue', nivel: 1, niveles: [] }] }, c14).clase.join()).toMatch(/ya está entre las clases/);
  });

  it('el recorrido da una progresión independiente por clase', () => {
    const r = recorridoCompleto(e0, picaro10Guerrero4(), c14);
    expect(r.map((x) => [x.clase?.nombre, x.pasos.length])).toEqual([['Pícaro', 10], ['Guerrero', 4]]);
    expect(r[1].pasos[2].g.eligeSubclase).toBe(true);
    expect(r[1].pasos[3].g.mejora).toBe(true);
    expect(r[0].pasos[9].g.mejora).toBe(true);
  });
});

describe('espacios de conjuro en multiclase [5e]', () => {
  const pj = (...cl: [string, number, string?][]): Personaje => ({ ...e0.personajes[0], clases: cl.map(([clase, nivel, subclase]) => ({ clase, nivel, ...(subclase ? { subclase } : {}) })) });
  it('suma completos y mitades, y el pacto va aparte', () => {
    expect(espaciosMax(pj(['Mago', 3], ['Clérigo', 2]))).toEqual([4, 3, 2]);
    expect(espaciosMax(pj(['Mago', 3], ['Paladín', 4]))).toEqual([4, 3, 2]);
    const brujo = pj(['Brujo', 5], ['Mago', 3]);
    expect(espaciosMax(brujo)).toEqual([4, 2]);
    expect(pacto(brujo)).toEqual({ espacios: 2, nivel: 3 });
  });
  it('el caballero sobrenatural cuenta un tercio y, solo, usa su propia tabla', () => {
    expect(espaciosMax(pj(['Guerrero', 7, 'Eldritch Knight']))).toEqual([4, 2]);
    expect(espaciosMax(pj(['Guerrero', 3, 'Eldritch Knight']))).toEqual([2]);
    expect(espaciosMax(pj(['Guerrero', 7, 'Eldritch Knight'], ['Mago', 3]))).toEqual([4, 3, 2]);
    expect(espaciosMax(pj(['Guerrero', 7, 'Champion']))).toEqual([]);
  });

  it('un nivel a medio escribir en la ficha (1,5) cuenta como el entero, sin romperse', () => {
    expect(espaciosMax(pj(['Mago', 1.5]))).toEqual(espaciosMax(pj(['Mago', 1])));
    expect(espaciosMax(pj(['Guerrero', 7.5, 'Eldritch Knight']))).toEqual([4, 2]);
  });
});

describe('características principales de la clase [5e]', () => {
  const de = (cat: typeof c14, ingles: string) => cat.clases.find((c) => c.ingles === ingles)!;
  it('las del Manual, en las dos ediciones: el monje no es de Fuerza', () => {
    for (const cat of [c14, catalogoDe(clases as unknown as EntradaCompendio[], '2024')]) {
      expect(textoPrincipales(de(cat, 'Monk'))).toBe('DES y SAB');
      expect(textoPrincipales(de(cat, 'Fighter'))).toBe('FUE o DES');
      expect(textoPrincipales(de(cat, 'Wizard'))).toBe('INT');
    }
    // En 2014 el compendio trae el mismo dato como texto: «DES 13 y SAB 13»
    for (const c of c14.clases) expect(principalesDe(c).cars.map((k) => k.toUpperCase()), c.nombre).toEqual(c.multiclase!.match(/[A-Z]{3}/g));
  });
  it('la matriz estándar empieza con lo más alto en lo principal de la clase', () => {
    expect(baseDeMetodo('estandar', de(c14, 'Wizard'))).toEqual({ int: 15, con: 14, des: 13, sab: 12, car: 10, fue: 8 });
    expect(baseDeMetodo('estandar', de(c14, 'Monk'))).toMatchObject({ des: 15, sab: 14, con: 13 });
    expect(baseDeMetodo('estandar', de(c14, 'Fighter'))).toMatchObject({ fue: 15, con: 14, des: 13 });
    expect(baseDeMetodo('estandar')).toMatchObject({ fue: 15, des: 14 });
  });
});

describe('entrar como pícaro siendo de otra clase (auditoría 2026-12-31)', () => {
  // Guerrero 5 humano variante con Atletismo de la raza e Intimidación del trasfondo (Soldier)
  const guerrero = (edicion: '2014' | '2024'): Personaje => ({
    ...e0.personajes[0], edicion, clases: [{ clase: 'Guerrero', nivel: 5 }], fue: 16, des: 14, con: 14, int: 10, sab: 12, car: 8,
    competencias: { salvaciones: ['fue', 'con'], habilidades: ['acrobacias', 'supervivencia'] },
    habilidades: [{ id: 'r1', nombre: 'Human (Variant)', tipo: 'raza', mecanica: 'texto', descripcion: '', modificadores: [{ objetivo: 'compHab', texto: 'atletismo' }] }],
  });
  for (const edicion of ['2014', '2024'] as const) {
    const cat = edicion === '2014' ? c14 : catalogoDe(todo, '2024');
    const picaro = cat.clases.find((c) => c.ingles === 'Rogue')!;
    it(`${edicion}: la habilidad de multiclase no puede ser una que ya da la raza`, () => {
      const p = guerrero(edicion);
      expect(competentesEn(p)).toContain('atletismo');
      expect(faltaMulticlase(p, picaro, { habilidades: ['atletismo'] })).not.toEqual([]);
      expect(faltaMulticlase(p, picaro, { habilidades: ['sigilo'] })).toEqual([]);
    });
    it(`${edicion}: Expertise («two of your skill proficiencies») puede recaer en la habilidad que gana en ese mismo nivel`, () => {
      // 2014: «choose two of your skill proficiencies, or one of your skill proficiencies and your proficiency with thieves' tools»
      // 2024: «You gain Expertise in two of your skill proficiencies of your choice»
      expect(picaro.rasgos!.find((r) => r.nombre === 'Expertise')!.descripcion).toMatch(/two of your skill proficiencies/);
      const p = guerrero(edicion);
      const g = gananciaDeNivel(picaro, 1, p);
      expect(g.experto).toBeTruthy();
      expect(opcionesExperto(p, false, ['sigilo']).habilidades).toContain('sigilo');
      const d = { ...alAzar(cat, picaro, 1, p), habilidades: ['sigilo' as const], experto: ['sigilo', 'atletismo'] };
      expect(faltaEnNivel(cat, g, d, p).filter((m) => /Experto/.test(m))).toEqual([]);
      const tras = nivelEnFicha(p, cat, picaro, d, ids);
      const h = hoja(e0, tras);
      expect(h.habilidades.sigilo.pericia).toBe(true);
      expect(h.habilidades.atletismo.pericia).toBe(true);
    });
  }
});

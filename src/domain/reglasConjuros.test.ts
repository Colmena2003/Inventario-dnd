// Fallos de reglas de conjuros (revisión de 2026-12-25): rituales según la clase, Hechizo gemelo y acelerado por
// edición, Prayer of Healing de 2024 y los preparados del paladín de 2014 a nivel 1. Con el reglamento a la vista.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { lanzarConjuro, opcionesDe, preparadosMax } from './conjuros';
import type { Edicion } from './ediciones';
import { motivoNoLanzar, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { metamagiasPara } from './metamagia';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const ficha = (nombre: string, ed: Edicion) => fichas.find((x) => x.nombre === nombre && x.version === ed)!;
const conjuro = (nombre: string, ed: Edicion, mas: Partial<HabilidadPj> = {}): HabilidadPj => ({ ...rasgoDeEntrada(ficha(nombre, ed), `h-${nombre}`), ...mas });
const quien = { rol: { tipo: 'dm' }, actor: 'DM' };

/** Una party con un solo personaje de esa clase, nivel y edición, con esos rasgos. */
function con(clase: string, nivel: number, ed: Edicion, habilidades: HabilidadPj[], combate = false): Estado {
  const e0 = estadoInicial();
  const p = {
    ...e0.personajes[0], id: 'pj', edicion: ed, clases: [{ clase, nivel }], car: 18, sab: 16, int: 16, espaciosMax: undefined, espaciosUsados: [],
    habilidades, efectos: [], condiciones: [], pvActual: 30, pvMax: 30, pvTemporales: undefined, economia: undefined,
  } as unknown as Personaje;
  return {
    ...e0, personajes: [p, ...e0.personajes.slice(1).map((x) => ({ ...x, condiciones: [], efectos: [] }))],
    instancias: [{ id: 'orco', nombre: 'Orco', pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 }, { id: 'orco2', nombre: 'Orco', pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 }],
    ...(combate ? { encuentro: { activo: true, ronda: 1, turno: 'pj', turnoDesde: 7, orden: [{ id: 'pj', tipo: 'personaje' }, { id: 'orco', tipo: 'criatura' }, { id: 'orco2', tipo: 'criatura' }] } } : { encuentro: undefined }),
  } as unknown as Estado;
}
const yo = (e: Estado) => e.personajes.find((p) => p.id === 'pj')!;
const ritualEn = (e: Estado, h: HabilidadPj) => opcionesDe(yo(e), h, [], yo(e).edicion).some((o) => o.ritual);

describe('1. Lanzar como ritual (Ritual Casting)', () => {
  // [2014] Wizard: «cast a wizard spell as a ritual if that spell has the ritual tag and you have the spell in your spellbook. You don't need to have the spell prepared.»
  // [2014] Cleric/Druid: «…if that spell has the ritual tag and you have the spell prepared.» Bard: «…a bard spell you know as a ritual»
  // [2014] Sorcerer, paladin, ranger: sin Ritual Casting. Warlock: solo con Book of Ancient Secrets.
  it('2014: el mago desde su libro sin prepararlo; el bardo, los que conoce', () => {
    expect(ritualEn(con('Mago', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(true);
    expect(ritualEn(con('Bardo', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(true);
  });
  it('2014: clérigo y druida solo si lo tienen preparado', () => {
    expect(ritualEn(con('Clérigo', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(false);
    expect(ritualEn(con('Clérigo', 3, '2014', []), conjuro('Detect Magic', '2014', { preparado: true }))).toBe(true);
    expect(ritualEn(con('Druida', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(false);
  });
  it('2014: hechicero, paladín y explorador no hacen rituales; el brujo, solo con Book of Ancient Secrets', () => {
    expect(ritualEn(con('Hechicero', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(false);
    expect(ritualEn(con('Paladín', 3, '2014', []), conjuro('Detect Magic', '2014', { preparado: true }))).toBe(false);
    expect(ritualEn(con('Explorador', 3, '2014', []), conjuro('Detect Magic', '2014'))).toBe(false);
    expect(ritualEn(con('Brujo', 3, '2014', []), conjuro('Comprehend Languages', '2014'))).toBe(false);
    const libro: HabilidadPj = { id: 'bas', nombre: 'Book of Ancient Secrets', tipo: 'clase' };
    expect(ritualEn(con('Brujo', 3, '2014', [libro]), conjuro('Comprehend Languages', '2014'))).toBe(true);
  });
  it('2014: la dote Ritual Caster deja hacer los rituales de su libro', () => {
    expect(ritualEn(con('Guerrero', 3, '2014', []), conjuro('Detect Magic', '2014', { origen: 'dote:ritual-caster', preparado: true }))).toBe(true);
  });
  // [2024] «If you have a spell prepared that has the Ritual tag, you can cast it as a ritual.» Wizard, Ritual Adept: «…any spell
  // as a ritual if that spell has the Ritual tag and the spell is in your spellbook. You needn't have the spell prepared»
  it('2024: cualquiera si lo tiene preparado; el mago, desde su libro', () => {
    expect(ritualEn(con('Hechicero', 3, '2024', []), conjuro('Detect Magic', '2024'))).toBe(false);
    expect(ritualEn(con('Hechicero', 3, '2024', []), conjuro('Detect Magic', '2024', { preparado: true }))).toBe(true);
    expect(ritualEn(con('Paladín', 3, '2024', []), conjuro('Detect Magic', '2024', { preparado: true }))).toBe(true);
    expect(ritualEn(con('Mago', 3, '2024', []), conjuro('Detect Magic', '2024'))).toBe(true);
  });
  it('lanzarlo como ritual sin poder falla también al gastarlo', () => {
    const h = conjuro('Detect Magic', '2014');
    const e = con('Hechicero', 3, '2014', [h]);
    expect(() => lanzarConjuro(e, 'pj', h.id, { nivel: 1, ritual: true })).toThrow(/ritual/);
    expect(motivoNoLanzar(e, { lanzadorId: 'pj', hechizo: h, nivel: 1, ritual: true, objetivos: [] })).not.toBeNull();
  });
});

const puntos: HabilidadPj = { id: 'h-pts', nombre: 'Sorcery Points', tipo: 'clase', usosMax: 10 };
const meta = (nombre: string): HabilidadPj => ({ id: `h-${nombre}`, nombre, tipo: 'clase' });
const opciones = (e: Estado, h: HabilidadPj, nivel: number) => metamagiasPara(e, yo(e), h, nivel).map((o) => o.id);

describe('2. Hechizo gemelo', () => {
  // [2024] «When you cast a spell, such as Charm Person, that can be cast with a higher-level spell slot to target an additional creature»
  it('2024: vale si gana objetivos al subir (Hold Person, Bless); no en Fire Bolt, Ray of Frost ni Haste', () => {
    const sorc = (h: HabilidadPj) => con('Hechicero', 10, '2024', [puntos, meta('Twinned Spell'), h]);
    for (const n of ['Hold Person', 'Bless', 'Charm Person']) expect(opciones(sorc(conjuro(n, '2024')), conjuro(n, '2024'), ficha(n, '2024').conjuro!.nivel), n).toContain('gemelo');
    for (const n of ['Fire Bolt', 'Ray of Frost', 'Haste']) expect(opciones(sorc(conjuro(n, '2024')), conjuro(n, '2024'), ficha(n, '2024').conjuro!.nivel), n).not.toContain('gemelo');
  });
  it('2024: con Gemelo, Bless a nivel 1 admite 4 objetivos (el de un nivel más)', () => {
    const h = conjuro('Bless', '2024');
    const e = con('Hechicero', 10, '2024', [puntos, meta('Twinned Spell'), h]);
    const ids = e.personajes.map((p) => p.id).slice(0, 4);
    expect(ids.length).toBe(4);
    expect(motivoNoLanzar(e, { lanzadorId: 'pj', hechizo: h, nivel: 1, objetivos: ids, metamagia: ['gemelo'] })).toBeNull();
    expect(motivoNoLanzar(e, { lanzadorId: 'pj', hechizo: h, nivel: 1, objetivos: ids })).not.toBeNull();
  });
  // [2014] «To be eligible, a spell must be incapable of targeting more than one creature at the spell's current level»
  it('2014: Hold Person a nivel 2 sí; a nivel 3 ya apunta a dos y no; Fire Bolt y Haste sí; Bless no', () => {
    const sorc = (h: HabilidadPj) => con('Hechicero', 10, '2014', [puntos, meta('Twinned Spell'), h]);
    const hp = conjuro('Hold Person', '2014');
    expect(opciones(sorc(hp), hp, 2)).toContain('gemelo');
    expect(opciones(sorc(hp), hp, 3)).not.toContain('gemelo');
    for (const n of ['Fire Bolt', 'Haste']) expect(opciones(sorc(conjuro(n, '2014')), conjuro(n, '2014'), ficha(n, '2014').conjuro!.nivel), n).toContain('gemelo');
    expect(opciones(sorc(conjuro('Bless', '2014')), conjuro('Bless', '2014'), 1)).not.toContain('gemelo');
  });
});

describe('3. Prayer of Healing de 2024', () => {
  // [2024] «Up to five creatures of your choice … gain the benefits of a Short Rest and also regain 2d8 Hit Points.»
  it('hasta cinco criaturas y 2d8 sin el modificador', () => {
    const c = ficha('Prayer of Healing', '2024');
    expect(c.conjuro!.objetivos).toMatchObject({ tipo: 'aliado', base: 5 });
    expect(c.tiradas).toEqual([{ tipo: 'curacion', formula: '2d8' }]);
  });
  // [2014] «Up to six creatures … regains hit points equal to 2d8 + your spellcasting ability modifier»
  it('el de 2014 sigue con seis y el modificador', () => {
    const c = ficha('Prayer of Healing', '2014');
    expect(c.conjuro!.objetivos).toMatchObject({ base: 6 });
    expect(c.tiradas).toEqual([{ tipo: 'curacion', formula: '2d8', modConjuros: true }]);
  });
});

describe('4. Hechizo acelerado y conjuros en el mismo turno', () => {
  const lanzar = (e: Estado, h: HabilidadPj, el: Partial<EleccionLanzamiento>) => {
    const r = prepararLanzamiento(e, { lanzadorId: 'pj', hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    return aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: 'x', fecha: 1, quien } as never);
  };
  const motivo = (e: Estado, h: HabilidadPj, el: Partial<EleccionLanzamiento>) => {
    const r = prepararLanzamiento(e, { lanzadorId: 'pj', hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 3);
    return r.ok ? null : r.motivo;
  };
  // [2024] Quickened Spell: «You can't modify a spell in this way if you've already cast a level 1+ spell on the current turn, nor can
  // you cast a level 1+ spell on this turn after modifying a spell in this way.»
  it('2024: tras un conjuro de nivel 1+ no se puede acelerar otro, y tras acelerar no se lanza otro de nivel 1+', () => {
    const hp = conjuro('Hold Person', '2024'), bolt = conjuro('Fire Bolt', '2024'), bola = conjuro('Fireball', '2024');
    const e0 = con('Hechicero', 10, '2024', [puntos, meta('Quickened Spell'), hp, bolt, bola], true);
    expect(opciones(e0, hp, 2)).toContain('acelerado');
    const trasNivel = lanzar(e0, bola, { nivel: 3, criaturas: ['orco'] });
    expect(opciones(trasNivel, hp, 2)).not.toContain('acelerado');
    // Tras un truco, sí
    const trasTruco = lanzar(e0, bolt, { nivel: 0, criaturas: ['orco'] });
    expect(opciones(trasTruco, hp, 2)).toContain('acelerado');
    // Acelerado primero: luego, solo trucos
    const acelerado = lanzar(e0, hp, { nivel: 2, criaturas: ['orco'], metamagia: ['acelerado'] });
    expect(motivo(acelerado, bola, { nivel: 3, criaturas: ['orco2'] })).toMatch(/acelerado/i);
    expect(motivo(acelerado, bolt, { nivel: 0, criaturas: ['orco2'] })).toBeNull();
  });
  // [2014] PHB, Casting Time, Bonus Action: «You can't cast another spell during the same turn, except for a cantrip with a casting time of 1 action.»
  it('2014: con un conjuro de acción adicional, el otro del turno solo puede ser un truco de 1 acción', () => {
    const hp = conjuro('Hold Person', '2014'), bolt = conjuro('Fire Bolt', '2014'), bola = conjuro('Fireball', '2014'), palabra = conjuro('Healing Word', '2014');
    const e0 = con('Hechicero', 10, '2014', [puntos, meta('Quickened Spell'), hp, bolt, bola, palabra], true);
    const acelerado = lanzar(e0, hp, { nivel: 2, criaturas: ['orco'], metamagia: ['acelerado'] });
    expect(motivo(acelerado, bola, { nivel: 3, criaturas: ['orco2'] })).toMatch(/acción adicional/i);
    expect(motivo(acelerado, bolt, { nivel: 0, criaturas: ['orco2'] })).toBeNull();
    // Healing Word (acción adicional) tras una Bola de fuego: tampoco
    const trasBola = lanzar(e0, bola, { nivel: 3, criaturas: ['orco'] });
    expect(motivo(trasBola, palabra, { nivel: 1, objetivos: ['pj'] })).toMatch(/acción adicional/i);
    expect(opciones(trasBola, hp, 2)).not.toContain('acelerado');
    // Tras un truco de acción, Healing Word sí
    const trasTruco = lanzar(e0, bolt, { nivel: 0, criaturas: ['orco'] });
    expect(motivo(trasTruco, palabra, { nivel: 1, objetivos: ['pj'] })).toBeNull();
  });
  it('fuera de su turno no se lleva la cuenta', () => {
    const hp = conjuro('Hold Person', '2024'), bola = conjuro('Fireball', '2024');
    const e0 = con('Hechicero', 10, '2024', [puntos, meta('Quickened Spell'), hp, bola]);
    const trasNivel = lanzar(e0, bola, { nivel: 3, criaturas: ['orco'] });
    expect(opciones(trasNivel, hp, 2)).toContain('acelerado');
  });
});

describe('5. Preparados del paladín de 2014', () => {
  // [2014] Paladin, Spellcasting (nivel 2): «…equal to your Charisma modifier + half your paladin level, rounded down (minimum of one spell)»
  it('a nivel 1 aún no lanza: 0 preparados; a nivel 2, CAR + 1', () => {
    expect(preparadosMax({ clases: [{ clase: 'Paladín', nivel: 1 }] }, '2014', 3)).toBe(0);
    expect(preparadosMax({ clases: [{ clase: 'Paladín', nivel: 2 }] }, '2014', 3)).toBe(4);
    // El de 2024 lanza desde nivel 1 (tabla: 2)
    expect(preparadosMax({ clases: [{ clase: 'Paladín', nivel: 1 }] }, '2024', 3)).toBe(2);
  });
});

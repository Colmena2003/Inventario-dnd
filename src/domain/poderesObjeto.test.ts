// Los poderes que los objetos mágicos cuentan en su texto, con los JSON de verdad: salen como habilidades, con sus usos,
// y al usarlos hacen lo suyo (un espacio que vuelve, un efecto, una característica que sube). Y los que llevan un conjuro.

import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { accion as crear, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { anadirEntrada, esObjeto, type EntradaCompendio, type EntradaConjuro, type EntradaObjeto } from './compendio';
import { gastarEspacio } from './conjuros';
import { agotadoRecurso } from './economia';
import { textoRecarga } from './habilidades';
import { habilidadesDeObjetos, limpiarHabilidadObjeto, validarHabilidadObjeto } from './habilidadesObjeto';
import { hoja } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { alDiaConCompendio, basesDeMagico, conBase, conConjuro, conjurosParaObjeto } from './objetosMagicos';
import { textoPoder } from './poderesObjeto';
import { reaccionesDe, usarReaccion } from './reacciones';
import type { Estado } from './tipos';
import { descansoDeRecarga, usable } from './uso';

const DM: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
let reloj = 1000;
const accion = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, crear(c, DM, reloj++));

let todo: EntradaCompendio[] = [];
let magicos: EntradaObjeto[] = [];
beforeAll(async () => { todo = await cargarCompendio(); magicos = todo.filter(esObjeto).filter((x) => x.categoria === 'magico'); });
const de = (nombre: string, version = '2024') => magicos.find((x) => x.nombre === nombre && x.version === version)!;
const conjuro = (nombre: string, version = '2024') => todo.find((x): x is EntradaConjuro => x.categoria === 'conjuro' && x.nombre === nombre && x.version === version)!;

/** Un mago de nivel 9 con el objeto puesto y sintonizado. */
function con(x: EntradaObjeto, clase = 'Mago'): { e: Estado; id: string; pj: (e: Estado) => Estado['personajes'][number]; poder: (e: Estado, n?: string) => ReturnType<typeof habilidadesDeObjetos>[number] } {
  const e0 = estadoInicial();
  const id = e0.personajes[0].id;
  let e: Estado = { ...e0, objetos: [], personajes: e0.personajes.map((p) => (p.id === id ? { ...p, habilidades: [], efectos: [], condiciones: [], clases: [{ clase, nivel: 9 }], espaciosMax: undefined, espaciosUsados: [], pactoUsados: 0 } : p)) };
  e = anadirEntrada(e, id, x, { id: 'r', actor: 'DM' });
  e = { ...e, objetos: e.objetos.map((o) => ({ ...o, sintonizado: !!o.requiereSintonizacion, equipadoEn: o.ranuraEquipo ? { ranura: o.ranuraEquipo, indice: 0 } : null })) };
  return { e, id, pj: (s) => s.personajes.find((p) => p.id === id)!, poder: (s, n) => habilidadesDeObjetos(s, { id }).find((h) => !n || h.nombre === n)! };
}

describe('poderes sacados del texto', () => {
  it('cientos de objetos los tienen, todos válidos y con su coste, su texto y un id propio', () => {
    const l = magicos.flatMap((x) => (x.objeto.habilidades ?? []).filter((h) => !h.conjuro).map((h) => ({ x, h })));
    expect(new Set(l.map((y) => y.x.id)).size).toBeGreaterThan(700);
    for (const { x, h } of l) {
      expect(validarHabilidadObjeto(h), `${x.nombre}: ${h.nombre}`).toBeNull();
      expect(h.coste, `${x.nombre}: ${h.nombre}`).toBeTruthy();
      expect(h.descripcion!.length, `${x.nombre}: ${h.nombre}`).toBeGreaterThan(20);
      expect(limpiarHabilidadObjeto(h).alUsar).toEqual(h.alUsar);
    }
    for (const x of magicos) { const ids = (x.objeto.habilidades ?? []).map((h) => h.id); expect(new Set(ids).size, x.nombre).toBe(ids.length); }
  });

  it('lee el coste, los usos, los dados, la salvación y el área', () => {
    const h = (o: string, n: string, v?: string) => de(o, v).objeto.habilidades!.find((y) => y.nombre === n)!;
    expect(h('Acheron Blade', 'Dark Blessing', '2014')).toMatchObject({ coste: 'Acción', usosMax: 1, recarga: 'Al anochecer', tiradas: [{ tipo: 'otra', formula: '1d4+4', etiqueta: 'PV temporales' }] });
    expect(h('Spiked Shield', 'Spike Salvo')).toMatchObject({ coste: 'Acción', mecanica: 'salvacion', usosMax: 1, area: 'cono de 30 pies', salvacion: { car: 'des', cd: 13, exito: 'mitad de daño' }, tiradas: [{ formula: '3d6', etiqueta: 'perforante' }] });
    expect(h('Rod of Rulership', 'Rod of Rulership').salvacion).toMatchObject({ car: 'sab', cd: 15, alFallar: 'queda hechizado 8 horas' });
    expect(h("Fool's Blade", 'Misdirect', '2014')).toMatchObject({ coste: 'Reacción', usosMax: 1 });
    // El daño en llamas ya lo lleva el arma: no se repite en el poder, y la luz no es un área
    const llamas = h('Flame Tongue', 'Flame Tongue');
    expect(llamas.coste).toBe('Acción adicional');
    expect(llamas.tiradas).toBeUndefined();
    expect(llamas.area).toBeUndefined();
  });

  it('cada forma de volver se entiende: al amanecer con un descanso largo, y nunca sola las que tardan días', () => {
    const r = [...new Set(magicos.flatMap((x) => (x.objeto.habilidades ?? []).map((h) => h.recarga).filter(Boolean)))] as string[];
    for (const x of r) expect(descansoDeRecarga(x), x).toBe(/^Nunca/.test(x) ? null : /corto/.test(x) ? 'corto' : 'largo');
    expect(textoRecarga('Al amanecer')).toBe('vuelve al amanecer');
    expect(textoRecarga('Descanso largo')).toBe('vuelve con un descanso largo');
    expect(textoRecarga('Nunca sola (7 días)')).toBe('no vuelve solo (7 días)');
  });
});

describe('usar un poder', () => {
  it('Pearl of Power devuelve el espacio gastado más alto hasta nivel 3, una vez al día', () => {
    const { e: e0, id, pj, poder } = con(de('Pearl of Power'));
    const usar = (e: Estado) => accion(e, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(e).id, delta: -1 });
    expect(() => usar(e0)).toThrow(/no tienes gastado/);
    const e = [1, 3, 5].reduce((s, n) => gastarEspacio(s, id, n, 1), e0);
    expect(textoPoder(e, id, poder(e).id)).toBe('recuperas un espacio de nivel 3');
    const r = usar(e);
    expect(pj(r).espaciosUsados).toEqual([1, 0, 0, 0, 1]);
    expect(poder(r).usos).toBe(0);
    expect(() => usar(r)).toThrow(/sin usos/);
  });

  it('Rod of the Pact Keeper devuelve uno del pacto', () => {
    const { e: e0, id, pj, poder } = con(de('+1 Rod of the Pact Keeper'), 'Brujo');
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === id ? { ...p, pactoUsados: 2 } : p)) };
    const r = accion(e, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(e).id, delta: -1 });
    expect(pj(r).pactoUsados).toBe(1);
  });

  it('Winged Boots gastan una carga y dan vuelo una hora', () => {
    const { e, id, pj, poder } = con(de('Winged Boots'));
    const r = accion(e, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(e).id, delta: -1 });
    expect(r.objetos[0].cargas).toBe(3);
    expect(pj(r).efectos).toMatchObject([{ nombre: 'Winged Boots', duracion: { tipo: 'tiempo', segundos: 3600 } }]);
    expect(hoja(r, pj(r)).velocidad.volar.total).toBe(30);
  });

  it('un manual sube la característica para siempre, aunque el libro se vaya, y no se lee dos veces', () => {
    const { e, id, pj, poder } = con(de('Manual of Bodily Health'));
    const antes = hoja(e, pj(e)).car.con.total;
    const r = accion(e, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(e).id, delta: -1 });
    expect(hoja(r, pj(r)).car.con.total).toBe(antes + 2);
    expect(hoja({ ...r, objetos: [] }, pj(r)).car.con.total).toBe(antes + 2);
    expect(() => accion(r, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(r).id, delta: -1 })).toThrow();
  });

  it('Thunderous Greatclub pone la Fuerza a 20', () => {
    expect(de('Thunderous Greatclub').objeto.modificadores).toContainEqual({ objetivo: 'car:fue', valor: 20, fijar: true });
    expect(de('Axe of the Dwarvish Lords').objeto.modificadores).toContainEqual({ objetivo: 'car:con', valor: 2, hasta: 20 });
  });
});

describe('poner al día un objeto que ya se tenía', () => {
  it('le pone sus poderes sin perder lo gastado ni lo añadido a mano, y solo una vez', () => {
    const { e } = con(de('Winged Boots'));
    const mia = { id: 'ho-mia', nombre: 'Mía', tipo: 'otro' as const, mecanica: 'texto' as const };
    const viejo = { ...e.objetos[0], cargas: 1, habilidades: [mia] };
    const r = alDiaConCompendio(viejo, todo)!;
    expect(r.cargas).toBe(1);
    expect(r.habilidades!.map((h) => h.nombre)).toEqual(['Winged Boots', 'Mía']);
    expect(alDiaConCompendio(r, todo)).toBeNull();
    expect(alDiaConCompendio({ ...viejo, nombre: 'Botas de mi abuela' }, todo)).toBeNull();
  });

  it('vale para los hechos sobre un arma, y ninguno recién añadido lo pide', () => {
    const arma = de('Flame Tongue');
    const { e } = con(conBase(arma, basesDeMagico(arma, todo).find((b) => b.nombre === 'Longsword')!));
    expect(alDiaConCompendio(e.objetos[0], todo)).toBeNull();
    expect(alDiaConCompendio({ ...e.objetos[0], habilidades: undefined }, todo)?.habilidades).toHaveLength(1);
    for (const x of magicos.filter((y) => !y.bases && !y.eligeConjuro && y.objeto.pesoKg < 40).slice(0, 200)) expect(alDiaConCompendio(con(x).e.objetos[0], todo), x.nombre).toBeNull();
  });
});

describe('reacciones que da un objeto', () => {
  it('el Shield de un Staff of Defense se ofrece, gasta su carga y sube la CA', () => {
    const { e, id, pj } = con(de('Staff of Defense', '2014'), 'Guerrero');
    const r = reaccionesDe(e, id, 'te-atacan');
    expect(r.map((x) => x.def.id)).toEqual(['escudo']);
    const antes = e.objetos[0].cargas!;
    const s = usarReaccion(e, id, r[0].habilidad.id, { id: 'x', fecha: 1, autor: 'DM', tipo: 'mensaje', texto: 'Escudo' } as Parameters<typeof usarReaccion>[3], 'ef1');
    expect(s.objetos[0].cargas).toBeLessThan(antes);
    expect(hoja(s, pj(s)).ca.total).toBe(hoja(e, pj(e)).ca.total + 5);
    expect(pj(s).espaciosUsados ?? []).toEqual([]);
    expect(reaccionesDe({ ...e, objetos: e.objetos.map((o) => ({ ...o, cargas: 0 })) }, id, 'te-atacan')).toEqual([]);
  });

  it('el Counterspell de un objeto también, aunque salga a nivel 9', () => {
    for (const [n, v] of [["Queen Ehlissa's Marvelous Nightingale", '2024'], ['Teeth of Dahlver-Nar', '2014']]) {
      const { e, id } = con(de(n, v), 'Guerrero');
      expect(reaccionesDe(e, id, 'lanzan-conjuro').map((x) => x.def.id), n).toEqual(['contrahechizo']);
    }
  });
});

describe('objetos que llevan un conjuro a elegir', () => {
  it('cada uno tiene conjuros de su nivel y sus escuelas, y no se añade sin elegirlo', () => {
    const l = magicos.filter((x) => x.eligeConjuro);
    expect(l.length).toBe(53);
    for (const x of l) {
      const c = conjurosParaObjeto(x, todo);
      expect(c.length, x.nombre).toBeGreaterThan(2);
      expect(c.every((y) => y.conjuro.nivel === x.eligeConjuro!.nivel && y.version === x.version)).toBe(true);
      const b = basesDeMagico(x, todo)[0];
      const hecho = conConjuro(b ? conBase(x, b) : x, c[0]);
      expect(validarHabilidadObjeto(hecho.objeto.habilidades![0]), hecho.nombre).toBeNull();
      expect(hecho.eligeConjuro).toBeUndefined();
    }
    expect(() => con(de('Spell Scroll (Level 3)'))).toThrow(/Elige qué conjuro/);
    expect(new Set(conjurosParaObjeto(de('Enspelled Armor (Level 1)'), todo).map((c) => c.conjuro.escuela))).toEqual(new Set(['Abjuración', 'Ilusión']));
  });

  it('un pergamino de Fireball se lanza con su CD, sin espacios, y se gasta al leerlo', () => {
    const x = conConjuro(de('Spell Scroll (Level 3)'), conjuro('Fireball'));
    expect(x.nombre).toBe('Spell Scroll: Fireball');
    const { e, id, pj, poder } = con(x, 'Guerrero');
    const h = poder(e);
    expect(h).toMatchObject({ tipo: 'conjuro', usos: 1, usosMax: 1, salvacion: { cd: 15 } });
    expect(usable(e.objetos[0])).toBe(false);
    const otro = e.personajes.find((p) => p.id !== id)!.id;
    const prep = prepararLanzamiento(e, { lanzadorId: id, hechizo: h, nivel: 3, objetivos: [otro] });
    expect(prep.ok, prep.ok ? '' : prep.motivo).toBe(true);
    if (!prep.ok) return;
    const r = aplicarLanzamiento(e, prep.plan);
    expect(r.objetos).toHaveLength(0);
    expect(pj(r).espaciosUsados ?? []).toEqual([]);
  });

  it('con dos pergaminos iguales queda uno, y un arma encantada gasta cargas', () => {
    const { e: e0, id, poder } = con(conConjuro(de('Spell Scroll (Level 1)'), conjuro('Bless')));
    const e = { ...e0, objetos: e0.objetos.map((o) => ({ ...o, cantidad: 2 })) };
    expect(poder(e).usos).toBe(2);
    // En combate, leer el último gasta la acción aunque el pergamino ya no esté
    const lucha = { ...e0, encuentro: { activo: true, ronda: 1, turno: 0, orden: [{ id, tipo: 'personaje', iniciativa: 10, nombre: 'x' }] } } as unknown as Estado;
    const leido = accion(lucha, { tipo: 'gastar-conjuro', personajeId: id, habilidadId: poder(e0).id, con: { nivel: 1 } });
    expect(leido.objetos).toHaveLength(0);
    expect(agotadoRecurso(leido, id, 'accion')).toBe(true);
    const r = accion(e, { tipo: 'usar-habilidad', personajeId: id, habilidadId: poder(e).id, delta: -1 });
    expect(r.objetos[0].cantidad).toBe(1);
    const arma = de('Enspelled Weapon (Level 3)');
    const espada = conConjuro(conBase(arma, basesDeMagico(arma, todo).find((b) => b.nombre === 'Longsword')!), conjuro('Fireball'));
    const s = con(espada);
    expect(s.poder(s.e, 'Fireball')).toMatchObject({ usos: 6, usosMax: 6, salvacion: { cd: 15 } });
  });
});

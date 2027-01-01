import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { criaturaDePersonaje, pnjAMano, pnjDelCreador } from './pnj';
import { personajeVacio } from './personajes';
import { crearCriatura } from './bestiario';
import { estadoInicial } from '../data/semilla';
import { tamanoDeRaza, tamanosAElegir, type EntradaCompendio } from './compendio';
import { baseDeMetodo, borradorVacio, catalogoDeBorrador, conEdicion, construirPersonaje, crearPersonajeGuiado, pendientes, puntosGastados, recorrido, type Borrador } from './creador';
import { equipoDe, objetosDeCategoria, type EleccionEquipo, type ItemEq } from './equipoInicial';
import { hoja } from './hoja';
import { espaciosDe } from './conjuros';
import { aplicarNivel, catalogoDe, clasesAlSubir, faltaEnNivel, gananciaDeNivel, pactoQueFalta, subirNivel } from './progresion';
import type { Estado, Personaje } from './tipos';
import { migrar } from './objetos';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c24 = catalogoDe(todo, '2024');
const c14 = catalogoDe(todo, '2014');
let n = 0;
const ids = () => `h${n++}`;
const clase = (id: string) => [...c24.clases, ...c14.clases].find((c) => c.id === id)!;
const e0 = estadoInicial();
const nadie = (): Personaje => ({ ...e0.personajes[0], id: 'pj-x', nombre: 'X', clases: [], habilidades: [], con: 14, pvMax: 1, pvActual: 1 });

/** Las 3 maestrías con armas del guerrero 2024 a nivel 1. */
const MAESTRIAS = { 'Weapon Mastery': [{ nombre: 'Longsword (Sap)' }, { nombre: 'Greatsword (Graze)' }, { nombre: 'Longbow (Slow)' }] };

describe('progresión por niveles', () => {
  it('«Maga» es Mago al calcular sus espacios: no se suman dos magos (2014 y 2024)', () => {
    for (const id of ['clase:wizard', 'clase:wizard-2024']) {
      const p = { ...nadie(), clases: [{ clase: 'Maga', nivel: 5 }] };
      const suyas = clasesAlSubir(p, gananciaDeNivel(clase(id), 6, p));
      expect(suyas.map((c) => [c.clase, c.nivel])).toEqual([['Mago', 6]]);
      expect(espaciosDe({ ...p, clases: suyas }).niveles.map((x) => x.max)).toEqual([4, 3, 3]);
    }
  });

  it('guerrero 2024: nivel 1 con estilo de combate, nivel 3 subclase, nivel 4 mejora, 19 mejora con don épico', () => {
    const g = gananciaDeNivel(clase('clase:fighter-2024'), 1);
    expect(g.rasgos.map((r) => r.nombre)).toEqual(expect.arrayContaining(['Second Wind', 'Weapon Mastery']));
    expect(g.elecciones.map((x) => [x.eleccion.nombre, x.nuevas])).toEqual([['Weapon Mastery', 3], ['Fighting Style', 1]]);
    expect(g.pvFijo).toBe(10);
    const p2 = { ...nadie(), clases: [{ clase: 'Guerrero', nivel: 2 }] };
    expect(gananciaDeNivel(clase('clase:fighter-2024'), 3, p2).eligeSubclase).toBe(true);
    expect(gananciaDeNivel(clase('clase:fighter-2024'), 4, p2).mejora).toBe(true);
    // Una maestría más a nivel 4, 10 y 16 (columna «Maestrías» de la tabla)
    expect(gananciaDeNivel(clase('clase:fighter-2024'), 4, p2).elecciones.map((x) => [x.eleccion.nombre, x.nuevas])).toEqual([['Weapon Mastery', 1]]);
    const g19 = gananciaDeNivel(clase('clase:fighter-2024'), 19, p2);
    // [2024] Epic Boon: «You gain an Epic Boon feat or another feat of your choice for which you qualify»: la mejora de
    // siempre (Ability Score Improvement u otra dote), con los dones épicos entre las dotes; no un menú solo de dones
    expect(g19.mejora).toBe(true);
    expect(g19.donEpico).toBe(true);
    expect(g19.elecciones.map((x) => x.eleccion.nombre)).not.toContain('Epic Boon');
    // En 2014 el 19 es una mejora normal, sin don
    const g14 = gananciaDeNivel(clase('clase:fighter'), 19, { ...p2, edicion: '2014' });
    expect([g14.mejora, g14.donEpico]).toEqual([true, undefined]);
  });

  it('brujo 2014 aprende 2 invocaciones a nivel 2; maga 2024, 3 trucos y los 6 conjuros del libro a nivel 1', () => {
    const p = { ...nadie(), clases: [{ clase: 'Brujo', nivel: 1 }] };
    expect(gananciaDeNivel(clase('clase:warlock'), 2, p).elecciones.find((x) => x.eleccion.nombre === 'Eldritch Invocations')?.nuevas).toBe(2);
    expect(gananciaDeNivel(clase('clase:wizard-2024'), 1).conjuros).toEqual({ trucos: 3, conjuros: 6, nivelMax: 1, modo: 'libro' });
    expect(gananciaDeNivel(clase('clase:wizard'), 1).conjuros?.modo).toBe('libro');
  });

  it('aplica el nivel: PV, rasgos, estilo como dote y sin duplicar al repetir', () => {
    const g = clase('clase:fighter-2024');
    const d = { elecciones: { 'Fighting Style': [{ nombre: 'Defense' }], ...MAESTRIAS } };
    expect(faltaEnNivel(c24, gananciaDeNivel(g, 1), {})).toContain('Estilo de combate: elige 1');
    expect(faltaEnNivel(c24, gananciaDeNivel(g, 1), {})).toContain('Maestría con armas: elige 3');
    const p = aplicarNivel(nadie(), c24, g, 1, d, ids);
    expect(p.clases).toEqual([{ clase: 'Guerrero', nivel: 1 }]);
    expect(p.pvMax).toBe(12);
    expect(p.habilidades!.find((h) => h.nombre === 'Defense')?.tipo).toBe('dote');
    // Cada maestría, un rasgo de clase que dice de qué arma es
    expect(p.habilidades!.find((h) => h.nombre === 'Longsword (Sap)')).toMatchObject({ tipo: 'clase', compendioId: 'maestria:longsword' });
    expect(p.habilidades!.find((h) => h.nombre === 'Longsword (Sap)')?.descripcion).toMatch(/^Weapon Mastery: Longsword\. Sap\. If you hit a creature/);
    expect(() => aplicarNivel(p, c24, g, 1, d, ids)).toThrow(/siguiente nivel es el 2/);
    const q = aplicarNivel(p, c24, g, 2, {}, ids);
    expect(q.pvMax).toBe(12 + 6 + 2);
    expect(q.habilidades!.filter((h) => h.nombre === 'Second Wind')).toHaveLength(1);
  });

  it('la subclase añade sus rasgos y la mejora de CON sube los PV de todos los niveles', () => {
    const g = clase('clase:fighter-2024');
    let p = aplicarNivel(nadie(), c24, g, 1, { elecciones: { 'Fighting Style': [{ nombre: 'Defense' }], ...MAESTRIAS } }, ids);
    p = aplicarNivel(p, c24, g, 2, {}, ids);
    expect(() => aplicarNivel(p, c24, g, 3, {}, ids)).toThrow('Elige subclase');
    p = aplicarNivel(p, c24, g, 3, { subclaseId: 'subclase:fighter-champion-2024' }, ids);
    expect(p.clases[0].subclaseId).toBe('subclase:fighter-champion-2024');
    expect(p.habilidades!.some((h) => h.tipo === 'subclase')).toBe(true);
    const e = { ...e0, personajes: [p] };
    const antes = hoja(e, p).pvMax.total;
    const r = subirNivel(e, p.id, c24, g.id, { mejora: { doteId: 'dote:ability-score-improvement-2024', reparto: { con: 2 } }, elecciones: { 'Weapon Mastery': [{ nombre: 'Shortsword (Vex)' }] } }, ids);
    const q = r.personajes[0];
    expect(q.clases[0].nivel).toBe(4);
    // Nivel 4: 6 fijo + 2 de CON 14; la CON 16 da +1 más en cada uno de los 4 niveles
    expect(hoja(r, q).pvMax.total).toBe(antes + 6 + 2 + 4);
    // Los PV actuales suben lo mismo que el máximo
    expect(q.pvActual).toBe(p.pvActual + 6 + 2 + 4);
  });

  it('en lugar de la mejora o la dote, un rasgo personalizado (las cajas del DM) que va a la ficha con sus modificadores', () => {
    const g = clase('clase:fighter');
    let p = aplicarNivel(nadie(), c14, g, 1, { elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }, ids);
    p = aplicarNivel(p, c14, g, 2, {}, ids);
    p = aplicarNivel(p, c14, g, 3, { subclaseId: g.subclases!.find((s) => /champion/.test(s.id))!.id }, ids);
    const caja = { id: '', nombre: ' Caja de Blancanieves ', tipo: 'conjuro' as const, mecanica: 'texto' as const, descripcion: 'Manzana envenenada', usosMax: 1, recarga: 'Descanso largo', modificadores: [{ objetivo: 'ca' as const, valor: 1 }], compendioId: 'x', conjuro: { nivel: 1 } };
    const g4 = gananciaDeNivel(g, 4, p);
    // Sin nombre no vale; con él, cuenta como la elección de ese nivel aunque no haya mejora
    expect(faltaEnNivel(c14, g4, { rasgoPropio: { ...caja, nombre: '' } }, p)).toEqual(['Rasgo personalizado: ponle un nombre']);
    expect(faltaEnNivel(c14, g4, { rasgoPropio: caja }, p)).toEqual([]);
    const e = { ...e0, personajes: [p] };
    const ca = hoja(e, p).ca.total;
    const r = subirNivel(e, p.id, c14, g.id, { rasgoPropio: caja, mejora: { doteId: 'dote:alert' } }, ids);
    const q = r.personajes[0];
    const h = q.habilidades!.find((x) => x.nombre === 'Caja de Blancanieves')!;
    expect(h).toMatchObject({ tipo: 'homebrew', descripcion: 'Manzana envenenada', usos: 1, usosMax: 1, recarga: 'Descanso largo' });
    expect(h.id).not.toBe('');
    expect(h.conjuro).toBeUndefined();
    expect(h.compendioId).toBeUndefined();
    // La dote que quedó en `mejora` no se añade
    expect(q.habilidades!.filter((x) => x.tipo === 'dote')).toHaveLength(0);
    expect(hoja(r, q).ca.total).toBe(ca + 1);
  });
});

const estandar = (): Borrador => ({ ...borradorVacio(e0), metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true });

/** Elige la primera opción de cada grupo de equipo y el primer objeto de cada categoría. */
function eleccionAuto(cat: ReturnType<typeof catalogoDe>, ...ids: string[]): EleccionEquipo {
  const e: EleccionEquipo = { opciones: {}, categorias: {} };
  const pon = (items: ItemEq[], clave: string) => items.forEach((it, idx) => {
    if (it.tipo === 'cat') e.categorias[`${clave}:${idx}`] = Array.from({ length: it.n }, () => objetosDeCategoria(cat, it.categoria)[0].id);
  });
  for (const id of ids) {
    const d = equipoDe(id);
    if (!d) continue;
    pon(d.fijo, `${id}:fijo`);
    d.grupos.forEach((g, i) => { const op = g.opciones[0]; e.opciones[`${id}:${i}`] = op.clave; pon(op.items, `${id}:${i}:${op.clave}`); });
  }
  return e;
}

const guerrero14: Borrador = {
  ...estandar(), edicion: '2014', nombre: 'Brann', claseId: 'clase:fighter', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier',
  niveles: [{ habilidades: ['percepcion', 'supervivencia'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }],
  inicial: eleccionAuto(c14, 'clase:fighter', 'trasfondo:soldier'),
  equipo: [{ compendioId: c14.objetos.find((o) => o.nombre === 'Longsword')!.id, cantidad: 1 }], po: 100,
};

describe('PNJ del creador', () => {
  it('conserva las elecciones, los rasgos, el retrato y el equipo del creador sin añadir nada al grupo', () => {
    const antes = JSON.stringify(e0);
    const b = { ...guerrero14, imagenUrl: 'data:image/webp;base64,AQ==' };
    const f = pnjDelCreador(e0, b, c14, 'pnj');
    const copia: typeof f = JSON.parse(JSON.stringify(f));
    expect(copia.personaje).toMatchObject({ nombre: b.nombre, imagenUrl: b.imagenUrl, edicion: '2014' });
    expect(copia.personaje.habilidades?.length).toBeGreaterThan(0);
    expect(copia.equipo.some(o => o.equipadoEn)).toBe(true);
    expect(copia.equipo.every(o => o.propietario.tipo === 'personaje' && o.propietario.id === 'pnj')).toBe(true);
    expect({ ...copia.borrador, imagenUrl: copia.personaje.imagenUrl }).toEqual(b);
    expect(JSON.stringify(e0)).toBe(antes);
  });

  it('pasa al bestiario del Máster con la ficha calculada: CA, PV, ataques, rasgos y lo equipado como botín', () => {
    const { personaje, equipo } = pnjDelCreador(e0, guerrero14, c14, 'pnj');
    const c = criaturaDePersonaje(e0, personaje, equipo);
    // Los números son los de la hoja del personaje, como si fuera de la party
    const h = hoja({ ...e0, personajes: [personaje], objetos: equipo }, personaje);
    expect(c).toMatchObject({ nombre: 'Brann', tipo: 'Humanoide (Human)', ca: h.ca.total, pv: h.pvMax.total, libro: 'dm', acceso: 'ninguno', actitud: 'agresiva', edicion: '2014' });
    expect(c.ca).toBeGreaterThanOrEqual(16);
    expect(c.caracteristicas).toEqual(Object.fromEntries(Object.entries(c.caracteristicas!).filter(([, v]) => v >= 1 && v <= 30)));
    expect(c.salvaciones).toMatch(/FUE \+\d/);
    expect(c.habilidades.find((h) => h.tipo === 'accion' && h.nombre === 'Battleaxe')?.detalle).toMatch(/^\+\d+ al ataque, 1d8\+\d+ cortante$/);
    // Solo las armas equipadas son acciones; lo de la mochila va al botín
    expect(c.habilidades.some((h) => h.nombre === 'Longsword')).toBe(false);
    expect(c.habilidades.some((h) => h.tipo === 'rasgo' && h.nombre === 'Defense')).toBe(true);
    // La ropa también va puesta (sale del creador ya equipada en la capa)
    expect(c.botin.map((x) => x.nombre).sort()).toEqual(['Battleaxe', 'Chain Mail', 'Common Clothes', 'Light Crossbow', 'Shield']);
    expect(crearCriatura(e0, c, 'DM').ok).toBe(true);
  });

  it('a mano: con las reglas de una ficha, aunque se llame como uno de la party, y también pasa al bestiario', () => {
    const p = { ...personajeVacio(e0), nombre: `  ${e0.personajes[0].nombre} `, raza: 'Semiorco', fue: 18 };
    const r = pnjAMano(e0, p, 'pnj-mano');
    expect('ficha' in r && r.ficha).toMatchObject({ via: 'mano', nombre: e0.personajes[0].nombre, equipo: [], personaje: { id: 'pnj-mano' } });
    expect(pnjAMano(e0, { ...p, nombre: ' ' }, 'x')).toEqual({ motivo: 'Ponle un nombre' });
    expect(pnjAMano(e0, { ...p, fue: 40 }, 'x')).toEqual({ motivo: 'Las características van de 1 a 30' });
    const c = criaturaDePersonaje(e0, (r as { ficha: { personaje: Personaje } }).ficha.personaje, []);
    expect(c).toMatchObject({ tipo: 'Humanoide (Semiorco)', caracteristicas: { fue: 18 }, botin: [] });
  });

  it('al pasar al bestiario se lleva su retrato y su token de la Mesa (bug de Discord: el token se perdía)', () => {
    const p = { ...personajeVacio(e0), nombre: 'Brann', imagenUrl: 'retrato.png', tokenUrl: 'token.png' };
    expect(criaturaDePersonaje(e0, p, [])).toMatchObject({ imagenUrl: 'retrato.png', tokenUrl: 'token.png' });
    const { personaje } = pnjDelCreador(e0, { ...guerrero14, imagenUrl: 'r.png', tokenUrl: 't.png' }, c14, 'pnj-token');
    expect(criaturaDePersonaje(e0, personaje, []).tokenUrl).toBe('t.png');
  });
});

describe('creador guiado', () => {
  it('con muy poca Fuerza también se crea: lo que no puede cargar se queda en el alijo, entero y sin perder nada', () => {
    const flojo: Borrador = { ...guerrero14, metodo: 'manual', base: { ...guerrero14.base, fue: 4 } };
    const suyos = (b: Borrador) => {
      const r = crearPersonajeGuiado(e0, b, c14, { id: 'pj-nuevo', ids, actor: 'DM' });
      const de = (tipo: string) => r.objetos.filter((o) => o.propietario.tipo === tipo && !e0.objetos.some((x) => x.id === o.id) && (tipo === 'alijo' || (o.propietario as { id?: string }).id === 'pj-nuevo'));
      return { h: hoja(r, r.personajes.find((x) => x.id === 'pj-nuevo')!), suyo: de('personaje'), alijo: de('alijo') };
    };
    const a = suyos(guerrero14), b = suyos(flojo);
    expect(a.alijo).toEqual([]);
    expect(b.alijo.length).toBeGreaterThan(0);
    expect(b.h.carga).toBeLessThanOrEqual(b.h.cargaMax);
    expect([...b.suyo, ...b.alijo].map((o) => o.nombre).sort()).toEqual(a.suyo.map((o) => o.nombre).sort());
    // Lo de dentro de una mochila va con ella
    for (const o of b.alijo) if (o.dentroDe) expect(b.alijo.some((x) => x.id === o.dentroDe)).toBe(true);
  });

  it('guerrero humano 2014: sin pendientes, con su equipo, salvaciones y PV llenos', () => {
    expect(Object.values(pendientes(e0, guerrero14, c14)).flat()).toEqual([]);
    const r = crearPersonajeGuiado(e0, guerrero14, c14, { id: 'pj-nuevo', ids, actor: 'DM' });
    const p = r.personajes.find((x) => x.id === 'pj-nuevo')!;
    expect(p.raza).toBe('Human');
    expect(p.trasfondo).toBe('Soldier');
    // 100 PO acordadas con el DM y los 10 PO de la bolsa del Soldier, menos los 15 PO de la espada larga comprada
    expect(p.monedas.po).toBe(95);
    // Equipo inicial de clase y trasfondo (la cota de mallas) y lo comprado: todo en el inventario del personaje
    expect(r.objetos.some((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'pj-nuevo' && o.nombre === 'Chain Mail')).toBe(true);
    // ... y la armadura y el escudo quedan puestos en sus ranuras: cota de mallas (16), escudo (+2) y el estilo Defensa (+1)
    expect(r.objetos.find((o) => o.nombre === 'Chain Mail')?.equipadoEn?.ranura).toBe('armadura');
    expect(r.objetos.find((o) => o.nombre === 'Shield')?.equipadoEn).toBeTruthy();
    expect(hoja(r, p).ca.total).toBe(19);
    expect(p.competencias?.salvaciones).toEqual(['fue', 'con']);
    const h = hoja(r, p);
    // Matriz estándar: CON 13 + 1 humano = 14 → 10 + 2
    expect(h.pvMax.total).toBe(12);
    expect(p.pvActual).toBe(12);
    expect(h.habilidades.atletismo.competente).toBe(true);
    expect(r.objetos.some((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'pj-nuevo' && o.nombre === 'Longsword')).toBe(true);
  });

  it('el arma va en la mano del arma aunque el escudo llegue antes (kit del clérigo o el paladín de 2024; auditoría 2026-12-31)', () => {
    // Cleric 2024: «(A) Chain Shirt, Shield, Mace, Holy Symbol…»; Paladin 2024: «(A) Chain Mail, Shield, Longsword…»: el escudo va delante
    const obj = (nombre: string) => c24.objetos.find((o) => o.nombre === nombre && o.version === '2024')!.id;
    const b: Borrador = {
      ...estandar(), edicion: '2024', nombre: 'Tiana', claseId: 'clase:fighter-2024', razaId: 'raza:human-2024', raza: { habilidades: ['perspicacia'] }, doteRaza: { doteId: 'dote:alert-2024' },
      trasfondoId: 'trasfondo:soldier-2024', trasfondo: { reparto: { fue: 2, con: 1 } },
      inicial: { opciones: { 'clase:fighter-2024:0': 'C', 'trasfondo:soldier-2024:0': 'B' }, categorias: {} },
      niveles: [{ habilidades: ['percepcion', 'supervivencia'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }], ...MAESTRIAS } }],
      equipo: [{ compendioId: obj('Shield'), cantidad: 1 }, { compendioId: obj('Mace'), cantidad: 1 }], po: 100,
    };
    expect(Object.values(pendientes(e0, b, c24)).flat()).toEqual([]);
    const r = crearPersonajeGuiado(e0, b, c24, { id: 'pj-nuevo', ids, actor: 'DM' });
    const de = (nombre: string) => r.objetos.find((o) => o.nombre === nombre && o.propietario.tipo === 'personaje' && o.propietario.id === 'pj-nuevo');
    expect(de('Mace')?.equipadoEn).toEqual({ ranura: 'cuerpoACuerpo', indice: 0 });
    expect(de('Shield')?.equipadoEn).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
    const h = hoja(r, r.personajes.find((x) => x.id === 'pj-nuevo')!);
    expect(h.ataques.find((a) => a.indice === 0)?.objeto.nombre).toBe('Mace');
    // Sin armadura, Defense no suma: 10 + DES + escudo
    expect(h.ca.total).toBe(10 + h.mod.des + 2);
  });

  it('las fichas ya creadas con el escudo en la mano del arma se corrigen al cargar; con una antorcha, no (decisión 2027-01-01)', () => {
    const pj = e0.personajes[0].id, otra = e0.personajes[1].id;
    const objeto = (id: string, nombre: string, tipo: 'arma' | 'escudo' | 'equipable', dueno: string, indice: number) => ({
      id, nombre, tipo, icono: 'shield', categoria: 'Armas', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1,
      propietario: { tipo: 'personaje' as const, id: dueno }, ranuraEquipo: 'cuerpoACuerpo' as const, equipadoEn: { ranura: 'cuerpoACuerpo' as const, indice },
    });
    const guardado = { ...e0, objetos: [...e0.objetos.filter((o) => o.equipadoEn?.ranura !== 'cuerpoACuerpo'),
      objeto('esc-1', 'Shield', 'escudo', pj, 0), objeto('maza-1', 'Mace', 'arma', pj, 1),
      objeto('esc-2', 'Shield', 'escudo', otra, 0), objeto('ant-2', 'Torch', 'equipable', otra, 1)] } as Estado;
    const e = migrar(guardado);
    const en = (id: string) => e.objetos.find((o) => o.id === id)?.equipadoEn?.indice;
    expect([en('maza-1'), en('esc-1')]).toEqual([0, 1]);
    // Escudo y antorcha: no se toca lo puesto a propósito
    expect([en('esc-2'), en('ant-2')]).toEqual([0, 1]);
    // Ya corregida, se queda igual
    expect(migrar(e).objetos).toEqual(e.objetos);
  });

  it('la mano del arma lleva el arma elegida del kit y no la daga fija (pícaro y bardo de 2014; auditoría 2027-01)', () => {
    // Rogue 2014: «(a) a rapier or (b) a shortsword… Leather armor, two daggers, and thieves' tools»: las dagas van en el fijo, antes
    const picaro: Borrador = {
      ...estandar(), edicion: '2014', nombre: 'Rapunzel', claseId: 'clase:rogue', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier',
      niveles: [{ habilidades: ['perspicacia', 'persuasion', 'investigacion', 'percepcion'], experto: ['persuasion', 'percepcion'], elecciones: {} }],
      inicial: eleccionAuto(c14, 'clase:rogue', 'trasfondo:soldier'), equipo: [], po: 0,
    };
    const r = crearPersonajeGuiado(e0, picaro, c14, { id: 'pj-r', ids, actor: 'DM' });
    const suyos = r.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'pj-r');
    expect(suyos.find((o) => o.nombre === 'Rapier')?.equipadoEn).toEqual({ ranura: 'cuerpoACuerpo', indice: 0 });
    expect(suyos.filter((o) => o.nombre === 'Dagger' && o.equipadoEn?.indice === 1)).toHaveLength(1);
    expect(hoja(r, r.personajes.find((x) => x.id === 'pj-r')!).ataques.find((a) => a.indice === 0)?.objeto.nombre).toBe('Rapier');
    // El clérigo y el paladín de 2024 (maza o espada con escudo) siguen igual: lo comprueba la prueba de arriba
  });

  it('avisa por pestaña: habilidad repetida con el trasfondo, nombre y compra por puntos', () => {
    const b: Borrador = { ...guerrero14, nombre: '', niveles: [{ ...guerrero14.niveles[0], habilidades: ['atletismo', 'percepcion'] }] };
    const f = pendientes(e0, b, c14);
    expect(f.clase.join()).toMatch(/Atletismo/);
    expect(f.origen).toEqual(['Ponle un nombre']);
    expect(() => construirPersonaje(e0, b, c14, ids)).toThrow();
    const puntos: Borrador = { ...guerrero14, metodo: 'puntos', base: { fue: 15, des: 15, con: 15, int: 8, sab: 8, car: 8 } };
    expect(puntosGastados(puntos.base)).toBe(27);
    expect(pendientes(e0, puntos, c14).caracteristicas).toEqual([]);
  });

    const magoN = (nivel: number, desde: number, hasta: number) => c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === nivel).slice(desde, hasta).map((x) => x.id);
  it('el tamaño a elegir de la raza (aasimar 2024): pequeño si lo elige, el de la raza si no', () => {
    const aasimar = c24.razas.find((x) => x.id === 'raza:aasimar-2024')!;
    expect(tamanosAElegir(aasimar)).toEqual(['pequeño', 'mediano']);
    expect(tamanoDeRaza(aasimar, { tamano: 'pequeño' })).toBe('pequeño');
    expect(tamanoDeRaza(aasimar, { tamano: 'grande' })).toBe(aasimar.tamano);
    expect(tamanosAElegir(c24.razas.find((x) => x.id === 'raza:elf-high-elf-lineage-2024')!)).toEqual([]);
    const trucos = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 0).slice(0, 3).map((x) => x.id);
    const n1 = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 1 && !magoN(1, 6, 7).includes(x.id)).slice(0, 6).map((x) => x.id);
    const b = (tamano?: 'pequeño'): Borrador => ({
      ...estandar(), edicion: '2024', nombre: 'Aurora', claseId: 'clase:wizard-2024', razaId: 'raza:aasimar-2024', raza: tamano ? { tamano } : undefined,
      trasfondoId: 'trasfondo:sage-2024', trasfondo: { reparto: { int: 2, con: 1 } }, doteOrigen: { conjuros: { car: 'int', elegidos: { 0: magoN(0, 6, 8), 1: magoN(1, 6, 7) } } },
      base: { fue: 8, des: 14, con: 13, int: 15, sab: 12, car: 10 },
      niveles: [{ habilidades: ['investigacion', 'medicina'], conjuros: [...trucos, ...n1] }], inicial: eleccionAuto(c24, 'clase:wizard-2024', 'trasfondo:sage-2024'),
    });
    expect(Object.values(pendientes(e0, b(), c24)).flat()).toEqual([]);
    expect(construirPersonaje(e0, b(), c24, ids).tamano).toBe('mediano');
    expect(construirPersonaje(e0, b('pequeño'), c24, ids).tamano).toBe('pequeño');
  });

  it('maga elfa sabia 2024: reparto del trasfondo y conjuros preparados', () => {
    const trucos = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 0).slice(0, 3).map((x) => x.id);
    const n1 = c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 1 && !magoN(1, 6, 7).includes(x.id)).slice(0, 6).map((x) => x.id);
    const b: Borrador = {
      ...estandar(), edicion: '2024', nombre: 'Ilyra', claseId: 'clase:wizard-2024', razaId: 'raza:elf-high-elf-lineage-2024', raza: { habilidades: ['percepcion'], conjuros: { car: 'int', elegidos: { 0: [c24.conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 0)[5].id] } } },
      trasfondoId: 'trasfondo:sage-2024', trasfondo: { reparto: { int: 2, con: 1 } }, doteOrigen: { conjuros: { car: 'int', elegidos: { 0: magoN(0, 6, 8), 1: magoN(1, 6, 7) } } },
      base: { fue: 8, des: 14, con: 13, int: 15, sab: 12, car: 10 },
      niveles: [{ habilidades: ['investigacion', 'medicina'], conjuros: [...trucos, ...n1] }], inicial: eleccionAuto(c24, 'clase:wizard-2024', 'trasfondo:sage-2024'),
    };
    expect(Object.values(pendientes(e0, b, c24)).flat()).toEqual([]);
    const p = { ...construirPersonaje(e0, b, c24, ids), id: 'pj-ilyra' };
    const e = { ...e0, personajes: [...e0.personajes, p] };
    expect(hoja(e, p).car.int.total).toBe(17);
    expect(p.habilidades!.filter((h) => h.conjuro?.nivel === 1 && !h.origen).filter((h) => h.preparado)).toHaveLength(4);
    // El truco de elfo alto y el Iniciado en la magia del sabio: en la ficha, con su característica y sus usos
    const iniciado = p.habilidades!.filter((h) => h.origen === 'dote:magic-initiate-2024');
    expect(iniciado.map((h) => h.conjuro?.nivel)).toEqual([0, 0, 1]);
    expect(iniciado.every((h) => h.conjuro?.caracteristica === 'int')).toBe(true);
    expect(iniciado[2]).toMatchObject({ usosMax: 1, usosGratis: true, recarga: 'Descanso largo', conjuro: { nivel: 1 } });
    expect(p.habilidades!.filter((h) => h.origen === 'raza:elf-high-elf-lineage-2024').map((h) => h.conjuro?.nivel)).toEqual([0]);
    expect(pendientes(e0, { ...b, niveles: [{ ...b.niveles[0], conjuros: trucos }] }, c24).conjuros).toEqual(['Elige 6 conjuros']);
  });
});

describe('crear a nivel superior', () => {
  const lvl: Borrador = {
    ...estandar(), edicion: '2024', nombre: 'Veteran', claseId: 'clase:fighter-2024', razaId: 'raza:human-2024', raza: { habilidades: ['perspicacia'] }, doteRaza: { doteId: 'dote:alert-2024' }, trasfondoId: 'trasfondo:soldier-2024',
    trasfondo: { reparto: { fue: 2, con: 1 } }, nivel: 5, inicial: eleccionAuto(c24, 'clase:fighter-2024', 'trasfondo:soldier-2024'),
    niveles: [{ habilidades: ['percepcion', 'supervivencia'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }], ...MAESTRIAS } }],
  };

  it('pide cada decisión en su nivel: subclase en el 3, mejora o dote en el 4', () => {
    const f = pendientes(e0, lvl, c24);
    expect(f.clase.some((t) => t.startsWith('Nivel 3:') && /subclase/i.test(t))).toBe(true);
    expect(f.clase.some((t) => t.startsWith('Nivel 4:'))).toBe(true);
    expect(f.clase.some((t) => t.startsWith('Nivel 1:') || t.startsWith('Nivel 2:'))).toBe(false);
    const pasos = recorrido(e0, lvl, c24);
    expect(pasos).toHaveLength(5);
    expect(pasos[2].g.eligeSubclase).toBe(true);
    expect(pasos[3].g.mejora).toBe(true);
    expect(pasos[0].g.eligeSubclase).toBe(false);
  });

  it('con todo decidido sale un guerrero de nivel 5 con subclase, mejora y PV de cada nivel', () => {
    const b: Borrador = {
      ...lvl, niveles: [
        lvl.niveles[0], {}, { subclaseId: 'subclase:fighter-champion-2024' },
        { mejora: { doteId: 'dote:ability-score-improvement-2024', reparto: { fue: 2 } }, elecciones: { 'Weapon Mastery': [{ nombre: 'Shortsword (Vex)' }] } }, {},
      ],
    };
    expect(Object.values(pendientes(e0, b, c24)).flat()).toEqual([]);
    const p = construirPersonaje(e0, b, c24, ids);
    expect(p.clases).toEqual([{ clase: 'Guerrero', nivel: 5, subclase: expect.any(String), subclaseId: 'subclase:fighter-champion-2024' }]);
    expect(p.edicion).toBe('2024');
    expect(p.habilidades!.some((h) => h.tipo === 'subclase')).toBe(true);
    // 10 + 4 niveles de 6, más el modificador de CON base (13 → +1) en cada uno de los 5
    expect(p.pvMax).toBe(10 + 1 + 4 * (6 + 1));
    const e = { ...e0, personajes: [{ ...p, id: 'pj-v' }] };
    // La hoja suma el +1 del trasfondo a la CON (14 → +2) en los 5 niveles
    expect(hoja(e, e.personajes[0]).pvMax.total).toBe(39 + 5);
    expect(hoja(e, e.personajes[0]).car.fue.total).toBe(15 + 2 + 2);
  });

  it('la edición de los conjuros es independiente: maga de 2014 con conjuros de 2024', () => {
    const lista = todo;
    const trucos = catalogoDe(lista, '2024').conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 0).slice(0, 3).map((x) => x.id);
    const n1 = catalogoDe(lista, '2024').conjuros.filter((x) => x.clases.includes('Mago') && x.conjuro.nivel === 1).slice(0, 6).map((x) => x.id);
    const b: Borrador = {
      ...estandar(), edicion: '2014', edicionConjuros: '2024', nombre: 'Mixta', claseId: 'clase:wizard', razaId: 'raza:human', trasfondoId: 'trasfondo:sage',
      niveles: [{ habilidades: ['investigacion', 'medicina'], conjuros: [...trucos, ...n1] }], inicial: eleccionAuto(c14, 'clase:wizard', 'trasfondo:sage'),
    };
    const cat = catalogoDeBorrador(lista, b);
    expect(cat.edicion).toBe('2014');
    expect(cat.clases[0].version).toBe('2014');
    expect(cat.conjuros.every((x) => x.version === '2024')).toBe(true);
    // Con el catálogo de 2014 esos conjuros no existen: la independencia solo funciona con el catálogo mixto
    expect(pendientes(e0, b, c14).conjuros.length).toBeGreaterThan(0);
    expect(Object.values(pendientes(e0, b, cat)).flat()).toEqual([]);
    const p = construirPersonaje(e0, b, cat, ids);
    expect(p.edicion).toBe('2014');
    expect(p.edicionConjuros).toBe('2024');
    expect(p.habilidades!.filter((h) => h.conjuro).length).toBe(9);
  });

  it('cambiar la edición de las reglas vacía clase y origen pero conserva la identidad y las tiradas', () => {
    const b = conEdicion({ ...lvl, descripcion: 'Alto', tiradas: [{ dados: [1, 2, 3, 4], descartado: 0, total: 9 }] }, '2014');
    expect(b.edicion).toBe('2014');
    expect(b.claseId).toBeUndefined();
    expect(b.niveles).toEqual([]);
    expect(b.nombre).toBe('Veteran');
    expect(b.descripcion).toBe('Alto');
    expect(b.tiradas).toHaveLength(1);
  });
});

describe('pactoQueFalta', () => {
  const tomo = { prerrequisito: 'Nivel 5 de brujo, Pact of the Tome' };
  it('bloquea una invocación de pacto si aún no tiene ese don', () => {
    expect(pactoQueFalta(tomo, { habilidades: [] } as unknown as Personaje)).toBe('Pide Pact of the Tome');
    expect(pactoQueFalta({ prerrequisito: 'Pact of the Chain' }, { habilidades: [{ nombre: 'Pact of the Tome' }] } as unknown as Personaje)).toBe('Pide Pact of the Chain');
  });
  it('la deja si ya tiene el don o lo elige en ese mismo nivel', () => {
    expect(pactoQueFalta(tomo, { habilidades: [{ nombre: 'Pact of the Tome' }] } as unknown as Personaje)).toBeUndefined();
    expect(pactoQueFalta(tomo, undefined, { elecciones: { 'Eldritch Invocations': [{ nombre: 'Pact of the Tome' }] } })).toBeUndefined();
    expect(pactoQueFalta({ prerrequisito: 'Nivel 9 de brujo' })).toBeUndefined();
  });
});

describe('opciones elegidas en niveles aún incompletos', () => {
  it('el don del pacto del nivel 3 cuenta en el 5 aunque falten los conjuros', () => {
    const base: Borrador = {
      ...estandar(), edicion: '2014', nombre: 'Brujo', claseId: 'clase:warlock', razaId: 'raza:human', trasfondoId: 'trasfondo:sage', nivel: 5,
      inicial: eleccionAuto(c14, 'clase:warlock', 'trasfondo:sage'), niveles: [],
    };
    const conPacto = (pacto: string): Borrador => ({ ...base, niveles: [{}, {}, { elecciones: { 'Pact Boon': [{ nombre: pacto }] } }, {}, { elecciones: { 'Eldritch Invocations': [{ nombre: 'Eldritch Smite' }] } }] });
    const pide = (b: Borrador) => pendientes(e0, b, c14).clase.some((t) => /Pide Pact of the Blade|pide Pact of the Blade/.test(t));
    expect(pide(conPacto('Pact of the Blade'))).toBe(false);
    expect(pide(conPacto('Pact of the Tome'))).toBe(true);
  });
});

describe('vista previa con los conjuros aún sin elegir', () => {
  it('un brujo de nivel 3 sale de nivel 3 aunque falten sus conjuros', async () => {
    const { vistaPrevia } = await import('./creador');
    const b: Borrador = {
      ...estandar(), edicion: '2014', nombre: 'Brujo', claseId: 'clase:warlock', razaId: 'raza:human', trasfondoId: 'trasfondo:sage', nivel: 3,
      inicial: eleccionAuto(c14, 'clase:warlock', 'trasfondo:sage'),
      niveles: [
        { habilidades: ['arcanos', 'engano'], subclaseId: c14.clases.find((c) => c.id === 'clase:warlock')!.subclases![0].id },
        { elecciones: { 'Eldritch Invocations': [{ nombre: 'Armor of Shadows' }, { nombre: "Devil's Sight" }] } },
        { elecciones: { 'Pact Boon': [{ nombre: 'Pact of the Chain' }] } },
      ],
    };
    const p = vistaPrevia(e0, b, c14);
    expect(p.clases[0].nivel).toBe(3);
    expect(p.habilidades!.some((h) => h.nombre === 'Pact of the Chain')).toBe(true);
    // Ningún conjuro de clase todavía; los que dan las invocaciones y el don del pacto sí llegan (Mage Armor a voluntad)
    expect(p.habilidades!.some((h) => h.conjuro && !h.origen)).toBe(false);
    expect(p.habilidades!.find((h) => h.nombre === 'Mage Armor')).toMatchObject({ origen: 'opcion:armor-of-shadows', conjuro: { innato: true } });
  });
});

describe('habilidades repetidas al entrar en otra clase', () => {
  it('la habilidad de multiclase no puede repetir una de la clase inicial', () => {
    const b: Borrador = {
      ...estandar(), edicion: '2014', nombre: 'Mixto', claseId: 'clase:warlock', razaId: 'raza:human', trasfondoId: 'trasfondo:sage', nivel: 1, sinRequisitos: true,
      inicial: eleccionAuto(c14, 'clase:warlock', 'trasfondo:sage'), niveles: [{ habilidades: ['engano', 'intimidacion'] }],
      extras: [{ claseId: 'clase:rogue', nivel: 1, niveles: [{ habilidades: ['engano'] }] }],
    };
    expect(pendientes(e0, b, c14).clase.some((t) => /ya tiene Engaño/.test(t))).toBe(true);
    const bien = { ...b, extras: [{ ...b.extras![0], niveles: [{ habilidades: ['sigilo' as const] }] }] };
    expect(pendientes(e0, bien, c14).clase.some((t) => /ya tiene/.test(t))).toBe(false);
  });
});

// Mecánicas de los rasgos de subclase con los datos reales del compendio: rasgos separados, armas que salen en la
// hoja y pasivas que cambian las tiradas de los conjuros sin que el jugador haga nada.

import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import opcionesJson from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaClase, type EntradaConjuro } from './compendio';
import { rasgoDeOpcionTexto, reglasDe } from './decisiones';
import { hoja } from './hoja';
import { crearObjeto } from './objetos';
import { moverObjeto } from './reglas';
import { gananciaDeNivel } from './progresion';
import { prepararLanzamiento, vistaLanzamiento } from './lanzamiento';
import { armasDeRasgos, pasivasCuracion } from './mecanicasRasgo';
import { claseDelCompendio, conSubclase, conSubclasesAlDia, idRasgoSubclase } from './subclases';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

const clases = clasesJson as unknown as EntradaClase[];
const fichas = hechizos as unknown as EntradaConjuro[];
const conjuro = (nombre: string, version: '2014' | '2024' = '2014') => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === version)!, `h-${nombre}`);
let n = 0;
const ids = () => `m${n++}`;
const fijo = (v: number) => () => v;

const sub = (clase: string, edicion: '2014' | '2024', corto: string) => claseDelCompendio(clases, clase, edicion)!.subclases!.find((s) => s.corto === corto)!;

function mesa(clase: string, nivel: number, extra: Partial<Personaje> = {}): { e: Estado; p: Personaje; otro: Personaje } {
  const e0 = estadoInicial();
  const [a, b, ...resto] = e0.personajes;
  const p: Personaje = {
    ...a, clases: [{ clase, nivel }], fue: 16, des: 12, sab: 16, car: 16, int: 16, caExtra: 0, espaciosMax: undefined, espaciosUsados: [],
    pvMax: 40, pvActual: 20, pvTemporales: undefined, efectos: [], habilidades: [], condiciones: [], agotamiento: 0, ...extra,
  };
  const otro: Personaje = { ...b, pvMax: 40, pvActual: 10, pvTemporales: undefined, efectos: [], condiciones: [] };
  return { e: { ...e0, personajes: [p, otro, ...resto], objetos: [] }, p, otro };
}

const conFicha = (e: Estado, p: Personaje): Estado => ({ ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) });

function lanzar(e: Estado, p: Personaje, h: HabilidadPj, nivel: number, objetivos: string[], dado = 3) {
  const con = { ...p, habilidades: [...(p.habilidades ?? []), h] };
  const r = prepararLanzamiento(conFicha(e, con), { lanzadorId: p.id, hechizo: h, nivel, objetivos }, fijo(dado));
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}

describe('rasgos de subclase separados', () => {
  it('la Senda de la Bestia trae Form of the Beast como rasgo propio, no pegado a la introducción', () => {
    const bestia = sub('Bárbaro', '2014', 'Beast');
    expect(bestia.rasgos.filter((r) => r.nivel === 3).map((r) => r.nombre)).toEqual(['Path of the Beast', 'Form of the Beast']);
    expect(bestia.rasgos[0].descripcion).not.toMatch(/Claws/);
    const p = conSubclase(mesa('Bárbaro', 3).p, 0, bestia, ids);
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(['Path of the Beast', 'Form of the Beast']);
  });

  it('el Dominio de la Vida (2014 y 2024) separa Disciple of Life y le pone su disparador', () => {
    for (const [ed, nivel] of [['2014', 1], ['2024', 3]] as const) {
      const vida = sub('Clérigo', ed, 'Life');
      const p = conSubclase(mesa('Clérigo', nivel).p, 0, vida, ids);
      const discipulo = p.habilidades!.find((h) => h.nombre === 'Disciple of Life')!;
      expect(discipulo.mecanicas).toEqual([expect.objectContaining({ tipo: 'disparador', evento: 'curacion-conjuro', efecto: 'sumar' })]);
      expect(p.habilidades!.find((h) => h.nombre === 'Life Domain')!.descripcion).not.toMatch(/Disciple of Life/);
    }
  });

  it('una ficha antigua con el bloque entero se recorta y recibe los rasgos que ahora van aparte', () => {
    const bestia = sub('Bárbaro', '2014', 'Beast');
    const intro = bestia.rasgos[0];
    const antigua: Personaje = {
      ...mesa('Bárbaro', 3).p, clases: [{ clase: 'Bárbaro', nivel: 3, subclase: bestia.nombre, subclaseId: bestia.id }],
      habilidades: [{ id: 'viejo', nombre: intro.nombre, tipo: 'subclase', mecanica: 'texto', compendioId: idRasgoSubclase(bestia, intro.nombre), descripcion: `${intro.descripcion}\n\nForm of the Beast. When you enter your rage…` }],
    };
    const nueva = conSubclasesAlDia(clases, '2014', antigua, ids);
    expect(nueva.habilidades!.find((h) => h.id === 'viejo')!.descripcion).toBe(intro.descripcion);
    expect(armasDeRasgos(nueva).map((x) => x.arma.nombre)).toEqual(['Mordisco', 'Garras', 'Cola']);
    // Ya al día, no cambia nada
    expect(conSubclasesAlDia(clases, '2014', nueva, ids)).toBe(nueva);
  });
});

describe('armas de los rasgos', () => {
  it('las garras, el mordisco y la cola salen en la hoja con FUE y competencia', () => {
    const { e, p: p0 } = mesa('Bárbaro', 3);
    const p = conSubclase(p0, 0, sub('Bárbaro', '2014', 'Beast'), ids);
    const h = hoja(conFicha(e, p), p);
    expect(h.naturales.map((a) => a.objeto.nombre)).toEqual(['Mordisco', 'Garras', 'Cola']);
    const garras = h.naturales.find((a) => a.objeto.nombre === 'Garras')!;
    expect(garras.car).toBe('fue');
    expect(garras.bono.total).toBe(3 + 2);
    expect(garras.dano).toBe('1d6+3');
    expect(garras.tipo).toBe('cortante');
    expect(h.naturales.find((a) => a.objeto.nombre === 'Cola')!.notas).toContain('Alcance 10 pies');
  });

  it('la Cuchilla psíquica usa la mejor de FUE y DES', () => {
    const { e, p: p0 } = mesa('Pícaro', 3, { fue: 8, des: 18 });
    const p = conSubclase(p0, 0, sub('Pícaro', '2024', 'Soulknife'), ids);
    const h = hoja(conFicha(e, p), p);
    const [cuchilla, segunda] = h.naturales;
    expect(cuchilla).toMatchObject({ car: 'des', dano: '1d6+4', tipo: 'psíquico' });
    expect(segunda.dano).toBe('1d4+4');
  });
});

describe('pasivas al lanzar conjuros', () => {
  it('Discípulo de la vida suma 2 + nivel del espacio a Cure Wounds y lo dice la tarjeta', () => {
    const { e, p: p0, otro } = mesa('Clérigo', 3);
    const p = conSubclase(p0, 0, sub('Clérigo', '2014', 'Life'), ids);
    // 1d8 (sale 3) + SAB 3, y a nivel 2: + 2 + 2
    const plan = lanzar(e, p, conjuro('Cure Wounds'), 2, [otro.id]);
    expect(plan.curas).toEqual([{ personajeId: otro.id, n: 3 + 3 + 3 + 4 }]);
    expect(plan.tarjeta!.pasivas).toEqual(['Disciple of Life: +4 a la curación']);
  });

  it('sin la subclase, la misma curación no suma nada', () => {
    const { e, p, otro } = mesa('Clérigo', 1);
    const plan = lanzar(e, p, conjuro('Cure Wounds'), 1, [otro.id]);
    expect(plan.curas).toEqual([{ personajeId: otro.id, n: 6 }]);
    expect(plan.tarjeta!.pasivas).toBeUndefined();
  });

  it('a nivel 17: Curación suprema da el máximo de los dados y Sanador bendito cura a quien lo lanza', () => {
    const { e, p: p0, otro } = mesa('Clérigo', 17);
    const p = conSubclase(p0, 0, sub('Clérigo', '2024', 'Life'), ids);
    const plan = lanzar(e, p, conjuro('Cure Wounds', '2024'), 1, [otro.id], 1);
    const dados = plan.dados[0];
    expect(dados.dados.every((d) => d.valor === 8)).toBe(true);
    const curaOtro = plan.curas.find((c) => c.personajeId === otro.id)!.n;
    expect(curaOtro).toBe(dados.dados.length * 8 + 3 + 3);
    expect(plan.curas.find((c) => c.personajeId === p.id)).toEqual({ personajeId: p.id, n: 3 });
    expect(plan.tarjeta!.pasivas).toEqual(expect.arrayContaining(['Supreme Healing: los dados de curación dan su máximo', 'Blessed Healer: recuperas 3 PV']));
  });

  it('Círculo de mortalidad (tumba, 2014 y 2024): el máximo de los dados solo a quien estaba a 0 PV', () => {
    for (const ed of ['2014', '2024'] as const) {
      const { e: e0, p: p0, otro: o0 } = mesa('Clérigo', 5);
      const tercero = e0.personajes[2];
      const caido = { ...o0, pvActual: 0 };
      const enPie = { ...tercero, pvMax: 40, pvActual: 5, efectos: [], condiciones: [] };
      const e = { ...e0, personajes: e0.personajes.map((x) => (x.id === caido.id ? caido : x.id === enPie.id ? enPie : x)) };
      const p = conSubclase(p0, 0, sub('Clérigo', ed, 'Grave'), ids);
      // Palabra curativa en masa: 1d4 en 2014 y 2d4 en 2024 (cada dado sale 1) + SAB 3; al caído, los dados a 4
      const dados = ed === '2014' ? 1 : 2;
      const plan = lanzar(e, p, conjuro('Mass Healing Word', ed), 3, [caido.id, enPie.id], 1);
      expect(plan.curas.find((c) => c.personajeId === enPie.id)!.n, ed).toBe(dados + 3);
      expect(plan.curas.find((c) => c.personajeId === caido.id)!.n, ed).toBe(dados * 4 + 3);
      expect(plan.tarjeta!.pasivas, ed).toEqual(['Circle of Mortality: a quien estaba a 0 PV, los dados de curación le dan su máximo']);
    }
  });

  it('Sanador bendito no salta si solo se cura a sí mismo', () => {
    const vida = sub('Clérigo', '2014', 'Life');
    const p = conSubclase(mesa('Clérigo', 6).p, 0, vida, ids);
    expect(pasivasCuracion(p, { lanzadorId: p.id, nivelConjuro: 1, nivelEspacio: 1, objetivos: [p.id], mod: {} }).curaLanzador).toBe(0);
  });

  it('Evocación potenciada suma INT al daño de Fireball; Lanzamiento potente, SAB a un truco', () => {
    const { e, p: p0 } = mesa('Mago', 10);
    const mago = conSubclase(p0, 0, sub('Mago', '2014', 'Evocation'), ids);
    const bola = lanzar(e, mago, conjuro('Fireball'), 3, []);
    expect(bola.tarjeta!.danoPendiente!.partes[0].formula).toBe('8d6+3');
    expect(bola.tarjeta!.pasivas).toEqual(['Empowered Evocation: +3 al daño fuego']);

    const { e: e2, p: c0 } = mesa('Clérigo', 8);
    const clerigo = conSubclase(c0, 0, sub('Clérigo', '2014', 'Light'), ids);
    const llama = lanzar(e2, clerigo, conjuro('Sacred Flame'), 0, []);
    expect(llama.tarjeta!.danoPendiente!.partes[0].formula).toMatch(/^2d8\+3$/);
  });

  it('la Afinidad elemental viene con la opción elegida: suma CAR solo al daño de su tipo', () => {
    const drac = sub('Hechicero', '2024', 'Draconic');
    const regla = reglasDe(drac).find((r) => r.titulo === 'Afinidad elemental')!;
    const fuego = rasgoDeOpcionTexto(drac, regla, 'Fuego', 'af')!;
    expect(fuego.modificadores).toEqual([{ objetivo: 'resistencia', texto: 'fuego' }]);
    const { e, p: p0 } = mesa('Hechicero', 6);
    const p = { ...p0, habilidades: [fuego] };
    expect(lanzar(e, p, conjuro('Fireball', '2024'), 3, []).tarjeta!.danoPendiente!.partes[0].formula).toBe('8d6+3');
    expect(lanzar(e, p, conjuro('Ray of Frost', '2024'), 0, []).tarjeta?.pasivas).toBeUndefined();
  });
});

describe('Armorer y yo astral', () => {
  const armorer = (ed: '2014' | '2024') => sub('Artífice', ed, 'Armorer');
  const conModelo = (ed: '2014' | '2024', nivel: number, modelo: string) => {
    const s = armorer(ed);
    const regla = reglasDe(s).find((r) => r.titulo === 'Modelo de armadura')!;
    const p0 = conSubclase(mesa('Artífice', nivel, { fue: 8, des: 14, int: 18 }).p, 0, s, ids);
    return { s, p: { ...p0, habilidades: [...p0.habilidades!, rasgoDeOpcionTexto(s, regla, modelo, `op-${modelo}`)!] } };
  };

  it('el modelo de armadura es un menú en las dos ediciones, con el texto de cada modelo', () => {
    for (const [ed, modelos] of [['2014', ['Guardian', 'Infiltrator']], ['2024', ['Dreadnaught', 'Guardian', 'Infiltrator']]] as const) {
      const c = claseDelCompendio(clases, 'Artífice', ed)!;
      const g = gananciaDeNivel(c, 3, mesa('Artífice', 2).p, armorer(ed).id);
      const menu = g.elecciones.find((x) => x.eleccion.nombre === 'Modelo de armadura')!;
      expect(menu.eleccion.opciones!.map((o) => o.nombre)).toEqual(modelos);
      expect(menu.eleccion.opciones!.every((o) => o.descripcion.length > 50)).toBe(true);
      // Los modelos de 2024 no entran todos a la ficha como rasgos: solo el elegido
      expect(g.rasgosSubclase.map((r) => r.nombre)).not.toContain('Dreadnaught');
    }
  });

  it('el Infiltrador (2014) da el lanzador con INT, su descarga extra y +5 pies de velocidad', () => {
    const { p } = conModelo('2014', 3, 'Infiltrator');
    const h = hoja(conFicha(mesa('Artífice', 3).e, p), p);
    expect(h.naturales).toHaveLength(1);
    expect(h.naturales[0]).toMatchObject({ car: 'int', dano: '1d6+4', tipo: 'relámpago', ranura: 'distancia' });
    expect(h.naturales[0].efectos?.[0]).toMatchObject({ disparo: 'impacto', formula: '1d6' });
    expect(h.velocidad.caminar.fuentes.some((f) => f.valor === 5)).toBe(true);
  });

  it('el Demoledor (2024) tiene alcance y sube a 2d6 en el nivel 15', () => {
    const e = mesa('Artífice', 3).e;
    const a3 = conModelo('2024', 3, 'Dreadnaught').p;
    expect(hoja(conFicha(e, a3), a3).naturales[0]).toMatchObject({ dano: '1d10+4', tipo: 'fuerza' });
    const a15 = conModelo('2024', 15, 'Dreadnaught').p;
    const demoledor = hoja(conFicha(e, a15), a15).naturales[0];
    expect(demoledor.dado).toBe('2d6');
    expect(demoledor.notas).toContain('Alcance 10 pies');
    // Improved Armorer: «a +1 bonus to attack and damage rolls made with the special weapon of your Arcane Armor model»
    expect(demoledor.dano).toBe('2d6+5');
    expect(demoledor.bono.fuentes.some((f) => f.origen === 'Improved Armorer' && f.valor === 1)).toBe(true);
    expect(hoja(conFicha(e, a3), a3).naturales[0].bono.fuentes.some((f) => f.origen === 'Improved Armorer')).toBe(false);
  });

  it('los brazos astrales usan el dado de Artes marciales y la SAB', () => {
    const { e, p: p0 } = mesa('Monje', 5, { fue: 10, des: 14, sab: 18 });
    const p = conSubclase(p0, 0, sub('Monje', '2014', 'Astral Self'), ids);
    const h = hoja(conFicha(e, p), p);
    const brazos = h.naturales.find((a) => a.objeto.nombre === 'Brazos astrales')!;
    expect(brazos).toMatchObject({ car: 'sab', dado: '1d6', dano: '1d6+4', tipo: 'fuerza' });
    expect(brazos.notas).toContain('Alcance 10 pies');
    // El golpe desarmado normal no se hace pasar por los brazos
    expect(h.desarmado.tipo).not.toBe('fuerza');
  });
});

describe('CA sin armadura y golpe desarmado de subclase', () => {
  it('el Bardo de la Danza (2024): CA 10 + DES + CAR sin escudo, y su golpe con el dado de Inspiración', () => {
    const { e, p: p0 } = mesa('Bardo', 5, { des: 16, car: 18 });
    const p = conSubclase(p0, 0, sub('Bardo', '2024', 'Dance'), ids);
    const h = hoja(conFicha(e, p), p);
    expect(h.ca.total).toBe(10 + 3 + 4);
    const golpe = h.naturales.find((a) => a.objeto.nombre === 'Golpe de la danza')!;
    expect(golpe).toMatchObject({ car: 'des', dado: '1d8', dano: '1d8+3', tipo: 'contundente' });
  });

  it('con escudo, la defensa de la Danza no cuenta', () => {
    const { e, p: p0 } = mesa('Bardo', 3, { des: 16, car: 18 });
    const p = conSubclase(p0, 0, sub('Bardo', '2024', 'Dance'), ids);
    const base: Objeto = { id: '', nombre: 'Escudo', icono: 'shield', categoria: 'Armaduras', rareza: 'común', cantidad: 1, pesoKg: 3, valorPo: 10, propietario: { tipo: 'personaje', id: p.id }, equipadoEn: null, tipo: 'escudo', bonoCa: 2, ranuraEquipo: 'cuerpoACuerpo' };
    const e1 = crearObjeto(conFicha(e, p), base, 'Test');
    const nuevo = e1.objetos[e1.objetos.length - 1];
    const e2 = moverObjeto(e1, nuevo.id, { propietario: { tipo: 'personaje', id: p.id }, equipar: { ranura: 'cuerpoACuerpo', indice: 1 } }, 'Test');
    const h = hoja(e2, p);
    expect(h.ca.total).toBe(10 + 3 + 2);
  });

  it('la Resiliencia dracónica: 13 + DES en 2014, 10 + DES + CAR en 2024, y +1 PV por nivel de hechicero', () => {
    for (const [ed, nivel, ca] of [['2014', 4, 13 + 1], ['2024', 4, 10 + 1 + 4]] as const) {
      const { e, p: p0 } = mesa('Hechicero', nivel, { des: 12, car: 18, pvMax: 20 });
      const multi = { ...p0, clases: [...p0.clases, { clase: 'Guerrero', nivel: 2 }] };
      const p = conSubclase(multi, 0, sub('Hechicero', ed, 'Draconic'), ids);
      const h = hoja(conFicha(e, p), p);
      expect(h.ca.total).toBe(ca);
      // Por nivel de hechicero (4), no por el total (6)
      expect(h.pvMax.fuentes.find((f) => f.origen.startsWith('Draconic Resilience'))?.valor).toBe(4);
    }
  });
});

describe('Explosión agonizante (invocación): CAR al daño de Eldritch Blast', () => {
  const opciones = opcionesJson as unknown as { id: string }[];
  const inv = (id: string) => rasgoDeEntrada(opciones.find((x) => x.id === id) as never, 'inv');

  for (const [ed, id] of [['2014', 'opcion:agonizing-blast'], ['2024', 'opcion:agonizing-blast-2024']] as const) {
    it(`${ed}: cada rayo suma CAR (+3) y Fire Bolt no`, () => {
      const { e, p: p0 } = mesa('Brujo', 5);
      const eb = conjuro('Eldritch Blast', ed);
      const p = { ...p0, habilidades: [inv(id), eb, conjuro('Fire Bolt', ed)] };
      const e1 = conFicha(e, p);
      const v = vistaLanzamiento(e1, p, eb, 0);
      expect(v.lineas.some((l) => /^Daño 1d10\+3/.test(l)), v.lineas.join(' | ')).toBe(true);
      expect(v.pasivas).toEqual(['Agonizing Blast: +3 al daño fuerza']);
      expect(vistaLanzamiento(e1, p, conjuro('Fire Bolt', ed), 0).pasivas).toBeUndefined();
    });
  }

  it('2024: con otro truco elegido suma en ese y no en Eldritch Blast', () => {
    const { e, p: p0 } = mesa('Brujo', 5);
    const eb = conjuro('Eldritch Blast', '2024'), toque = conjuro('Chill Touch', '2024');
    const p = { ...p0, habilidades: [{ ...inv('opcion:agonizing-blast-2024'), opcionElegida: 'Chill Touch' }, eb, toque] };
    const e1 = conFicha(e, p);
    expect(vistaLanzamiento(e1, p, toque, 0).pasivas).toEqual(['Agonizing Blast: +3 al daño necrótico']);
    expect(vistaLanzamiento(e1, p, eb, 0).pasivas).toBeUndefined();
  });

  it('un personaje que ya tenía la invocación sin mecánicas (de antes) también la aplica', () => {
    const { e, p: p0 } = mesa('Brujo', 5);
    const eb = conjuro('Eldritch Blast');
    const viejo: HabilidadPj = { id: 'v', nombre: 'Agonizing Blast', tipo: 'clase', compendioId: 'opcion:agonizing-blast' };
    const p = { ...p0, habilidades: [viejo, eb] };
    expect(vistaLanzamiento(conFicha(e, p), p, eb, 0).pasivas).toEqual(['Agonizing Blast: +3 al daño fuerza']);
  });
});

describe('Invocaciones que ponen un efecto en cada rayo de Eldritch Blast', () => {
  const opciones = opcionesJson as unknown as { id: string }[];
  const inv = (id: string) => rasgoDeEntrada(opciones.find((x) => x.id === id) as never, id);

  it('Explosión repulsiva: cada ataque lleva «empuja 10 pies» (2024, solo Grande o menor)', () => {
    const { e, p: p0 } = mesa('Brujo', 5);
    const p = { ...p0, habilidades: [inv('opcion:repelling-blast')] };
    const plan = lanzar(e, p, conjuro('Eldritch Blast'), 0, []);
    expect(plan.ataques).toHaveLength(2);
    for (const a of plan.ataques) expect(a.efectos?.map((x) => x.empuje)).toEqual([{ pies: 10 }]);
    const p24 = { ...p0, habilidades: [inv('opcion:repelling-blast-2024')] };
    expect(lanzar(e, p24, conjuro('Eldritch Blast', '2024'), 0, []).ataques[0].efectos?.[0].empuje).toEqual({ pies: 10, tamanoMax: 'grande' });
  });

  it('Garra de Hadar atrae; Fire Bolt no lleva ninguno', () => {
    const { e, p: p0 } = mesa('Brujo', 5);
    const p = { ...p0, habilidades: [inv('opcion:grasp-of-hadar-xge'), inv('opcion:repelling-blast')] };
    const eb = lanzar(e, p, conjuro('Eldritch Blast'), 0, []);
    expect(eb.ataques[0].efectos?.map((x) => x.id)).toEqual(['grasp-of-hadar', 'repelling-blast']);
    expect(lanzar(e, p, conjuro('Fire Bolt'), 0, []).ataques[0].efectos).toBeUndefined();
  });
});

describe('Conjuros que empujan o atraen', () => {
  it('Onda atronadora: la tarjeta lleva el empuje de 10 pies para quien falla (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const { e, p } = mesa('Mago', 5);
      expect(lanzar(e, p, conjuro('Thunderwave', ed), 1, []).tarjeta?.empujeAlFallar, ed).toEqual({ pies: 10 });
    }
  });

  it('Látigo de espinas: cada ataque lleva «acerca 10 pies» (Grande o menor)', () => {
    const { e, p } = mesa('Druida', 5);
    const plan = lanzar(e, p, conjuro('Thorn Whip'), 0, []);
    expect(plan.ataques[0].efectos?.[0]).toMatchObject({ id: 'thorn-whip', empuje: { pies: 10, atraer: true, tamanoMax: 'grande' } });
  });
});

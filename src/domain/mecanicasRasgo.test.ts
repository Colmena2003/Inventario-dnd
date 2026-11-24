// Mecánicas de los rasgos de subclase con los datos reales del compendio: rasgos separados, armas que salen en la
// hoja y pasivas que cambian las tiradas de los conjuros sin que el jugador haga nada.

import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaClase, type EntradaConjuro } from './compendio';
import { rasgoDeOpcionTexto, reglasDe } from './decisiones';
import { hoja } from './hoja';
import { prepararLanzamiento } from './lanzamiento';
import { armasDeRasgos, pasivasCuracion } from './mecanicasRasgo';
import { claseDelCompendio, conSubclase, conSubclasesAlDia, idRasgoSubclase } from './subclases';
import type { Estado, HabilidadPj, Personaje } from './tipos';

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
    expect(lanzar(e, p, conjuro('Ray of Frost', '2024'), 0, []).tarjeta!.pasivas).toBeUndefined();
  });
});

// Elecciones de CLASE de 2024 que se hacen una vez (A2.12): orden divina y primigenia, golpes benditos y furia
// elemental (con su mejora, que sigue a lo elegido), y el ataque múltiple del cazador de 2014. Con los JSON reales.
import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import dotes from '../data/compendio/dotes.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import type { Personaje } from './tipos';

const todo = [clases, hechizos, opciones, dotes].flatMap((x) => x as unknown as EntradaCompendio[]);
const c24 = catalogoDe(todo, '2024');
const c14 = catalogoDe(todo, '2014');
const clase = (id: string) => [...c24.clases, ...c14.clases].find((c) => c.id === id)!;
let n = 0;
const ids = () => `h${n++}`;
const nadie = (): Personaje => ({ ...estadoInicial().personajes[0], id: 'pj-x', nombre: 'X', clases: [], habilidades: [], con: 14, pvMax: 1, pvActual: 1 });
const conClase = (nombre: string, nivel: number, subclaseId?: string): Personaje => ({ ...nadie(), clases: [{ clase: nombre, nivel, ...(subclaseId ? { subclase: 'x', subclaseId } : {}) }] });

describe('elecciones de clase de una vez (2024)', () => {
  it('Orden divina: el clérigo la elige a nivel 1 y a la ficha va solo la elegida', () => {
    const cl = clase('clase:cleric-2024');
    const g = gananciaDeNivel(cl, 1);
    const orden = g.elecciones.find((x) => x.eleccion.nombre === 'Orden divina');
    expect(orden?.eleccion.opciones?.map((o) => o.nombre)).toEqual(['Protector', 'Thaumaturge']);
    expect(faltaEnNivel(c24, g, {})).toContain('Orden divina: elige 1');
    const p = aplicarNivel(nadie(), c24, cl, 1, { elecciones: { 'Orden divina': [{ nombre: 'Thaumaturge' }] } }, ids, undefined, true);
    const elegida = p.habilidades!.find((h) => h.nombre === 'Orden divina: Thaumaturge');
    expect(elegida).toMatchObject({ tipo: 'clase' });
    expect(elegida!.descripcion).toMatch(/one extra cantrip/);
    // El rasgo general se queda con la introducción, sin el párrafo de Protector
    const general = p.habilidades!.find((h) => h.nombre === 'Divine Order')!;
    expect(general.descripcion).not.toMatch(/Protector\./);
  });

  it('Orden primigenia del druida, igual', () => {
    const g = gananciaDeNivel(clase('clase:druid-2024'), 1);
    expect(g.elecciones.find((x) => x.eleccion.nombre === 'Orden primigenia')?.eleccion.opciones?.map((o) => o.nombre)).toEqual(['Magician', 'Warden']);
  });

  it('Furia elemental: Lanzamiento potente suma SAB a los trucos, y a nivel 15 su mejora sigue sola', () => {
    const cl = clase('clase:druid-2024');
    const sub = cl.subclases![0].id;
    const p6 = conClase('Druida', 6, sub);
    expect(gananciaDeNivel(cl, 7, p6, sub).elecciones.map((x) => x.eleccion.nombre)).toContain('Furia elemental');
    const p7 = aplicarNivel(p6, c24, cl, 7, { elecciones: { 'Furia elemental': [{ nombre: 'Potent Spellcasting' }] } }, ids, undefined, true);
    const furia = p7.habilidades!.find((h) => h.nombre === 'Furia elemental: Potent Spellcasting')!;
    expect(furia.mecanicas).toEqual([{ tipo: 'disparador', evento: 'dano-conjuro', si: { soloTrucos: true }, efecto: 'sumar', cantidad: { mod: 'sab' } }]);
    // Sube hasta 15 sin elegir nada más de esto: la mejora llega con la misma opción
    const p14 = { ...p7, clases: [{ ...p7.clases[0], nivel: 14 }] };
    const p15 = aplicarNivel(p14, c24, cl, 15, {}, ids, undefined, true);
    expect(p15.habilidades!.some((h) => h.nombre === 'Furia elemental mejorada: Potent Spellcasting')).toBe(true);
    expect(p15.habilidades!.some((h) => h.nombre.startsWith('Furia elemental mejorada: Primal'))).toBe(false);
  });

  it('Golpes benditos del clérigo: Golpe divino queda en texto (se elige el daño al impactar)', () => {
    const cl = clase('clase:cleric-2024');
    const sub = cl.subclases![0].id;
    const p = aplicarNivel(conClase('Clérigo', 6, sub), c24, cl, 7, { elecciones: { 'Golpes benditos': [{ nombre: 'Divine Strike' }] } }, ids, undefined, true);
    const g = p.habilidades!.find((h) => h.nombre === 'Golpes benditos: Divine Strike')!;
    expect(g.descripcion).toMatch(/1d8 Necrotic or Radiant/);
    expect(g.mecanicas).toBeUndefined();
  });

  it('Ataque múltiple del cazador (2014): Volea o Ataque en torbellino', () => {
    const cl = clase('clase:ranger');
    const sub = 'subclase:ranger-hunter';
    const g = gananciaDeNivel(cl, 11, conClase('Explorador', 10, sub), sub);
    expect(g.elecciones.find((x) => x.eleccion.nombre === 'Ataque múltiple')?.eleccion.opciones?.map((o) => o.nombre)).toEqual(['Volley', 'Whirlwind Attack']);
  });
});

// P3, primera tanda (atajosTirada.ts): cuándo sale cada atajo, qué ajusta y qué gasta, y por la acción, todo junto.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { atajosPara, gastarAtajo } from './atajosTirada';
import { ajustarTirada } from './ajustesTirada';
import { total, type Tirada } from './dados';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { EfectoTemporal, Estado, HabilidadPj } from './tipos';

const tirada = (dados: Tirada['dados'], modificador: number, extra: Partial<Tirada> = {}): Tirada =>
  ({ id: 't1', fecha: 1, quien: 'dm', nombre: 'DM', estilo: {} as Tirada['estilo'], dados, modificador, ...extra });
const ataque = tirada([{ tipo: 'd20', valor: 12 }], 5);

const base0: Estado = migrar(estadoInicial());
const pj = base0.personajes[0];
const otro = base0.personajes[1];
const bardica: HabilidadPj = { id: 'h-bi', nombre: 'Bardic Inspiration', tipo: 'clase' };
const cortantes: HabilidadPj = { id: 'h-cw', nombre: 'Cutting Words', tipo: 'subclase' };
const suerte: HabilidadPj = { id: 'h-lk', nombre: 'Lucky', tipo: 'dote' };
const marca: EfectoTemporal = { id: 'ef-bi', nombre: 'Inspiración bárdica', modificadores: [{ objetivo: 'nota', texto: 'Suma 1d8 a una prueba, ataque o salvación' }] } as EfectoTemporal;

function con(cambios: Partial<typeof pj>, ed: '2014' | '2024' = '2014'): Estado {
  return { ...base0, personajes: base0.personajes.map((p) => (p.id === pj.id ? { ...p, edicion: ed, pvActual: 10, efectos: [], ...cambios } : p)) };
}
const bardo = (ed: '2014' | '2024' = '2014') => con({ clases: [{ clase: 'Bard', nivel: 5 }], habilidades: [bardica, cortantes] } as Partial<typeof pj>, ed);

describe('cuándo sale cada atajo', () => {
  it('Inspiración: solo en una tirada propia con d20 y con la marca puesta', () => {
    const e = con({ efectos: [marca] });
    const [a] = atajosPara(e, pj.id, { t: ataque, de: pj.id });
    expect(a.id).toBe('inspiracion');
    expect(a.seleccion).toEqual({ d8: 1 });
    expect(atajosPara(e, pj.id, { t: ataque, de: 'dm' })).toEqual([]);
    expect(atajosPara(e, pj.id, { t: tirada([{ tipo: 'd6', valor: 3 }], 0), de: pj.id })).toEqual([]);
  });

  it('Palabras cortantes: en la tirada de otro, con el dado del nivel, y no sin usos', () => {
    const e = bardo();
    const [a] = atajosPara(e, pj.id, { t: ataque, de: 'dm' });
    expect(a.id).toBe('cortantes');
    expect(a.seleccion).toEqual({ d8: 1 });
    expect(total(ajustarTirada(ataque, a.ajuste(5)))).toBe(12);
    expect(atajosPara(e, pj.id, { t: ataque, de: pj.id })).toEqual([]);
    const sin = { ...e, personajes: e.personajes.map((p) => (p.id === pj.id ? { ...p, habilidades: [{ ...bardica, usos: 0, usosMax: 3 }, cortantes] } : p)) };
    expect(atajosPara(sin, pj.id, { t: ataque, de: 'dm' })).toEqual([]);
  });

  it('Suerte 2014: el mejor en lo tuyo, el peor en el ataque contra ti que espera; no en el de otro', () => {
    const e = con({ habilidades: [suerte] });
    const [mia] = atajosPara(e, pj.id, { t: ataque, de: pj.id });
    expect(mia.ajuste(3)).toEqual({ tipo: 'repetir', valor: 3, quedar: 'mayor' });
    const [contra] = atajosPara(e, pj.id, { t: ataque, de: 'dm', contra: [pj.id] });
    expect(contra.ajuste(3)).toEqual({ tipo: 'repetir', valor: 3, quedar: 'menor' });
    expect(atajosPara(e, pj.id, { t: ataque, de: 'dm', contra: [otro.id] })).toEqual([]);
  });

  it('Suerte 2024: ventaja o desventaja, y no si ya la tiene', () => {
    const e = con({ habilidades: [suerte] }, '2024');
    const [mia] = atajosPara(e, pj.id, { t: ataque, de: pj.id });
    expect(mia.ajuste(3)).toEqual({ tipo: 'modo', modo: 'ventaja', valor: 3 });
    const conVentaja = tirada([{ tipo: 'd20', valor: 12 }, { tipo: 'd20', valor: 4 }], 5, { modo: 'ventaja' });
    expect(atajosPara(e, pj.id, { t: conVentaja, de: pj.id })).toEqual([]);
  });

  it('nadie a 0 PV usa atajos', () => {
    const e = con({ habilidades: [suerte], pvActual: 0 });
    expect(atajosPara(e, pj.id, { t: ataque, de: pj.id })).toEqual([]);
  });
});

describe('gastar', () => {
  it('la marca se va; los usos bajan y no pasan de cero', () => {
    const e1 = gastarAtajo(con({ efectos: [marca] }), { personajeId: pj.id, gastos: [{ tipo: 'efecto', efectoId: marca.id }] });
    expect(e1.personajes.find((p) => p.id === pj.id)!.efectos).toEqual([]);
    let e = con({ habilidades: [suerte] });
    for (let i = 0; i < 3; i++) e = gastarAtajo(e, { personajeId: pj.id, gastos: [{ tipo: 'usos', habilidadId: suerte.id, max: 3 }] });
    expect(e.personajes.find((p) => p.id === pj.id)!.habilidades!.find((h) => h.id === suerte.id)!.usos).toBe(0);
    expect(() => gastarAtajo(e, { personajeId: pj.id, gastos: [{ tipo: 'usos', habilidadId: suerte.id, max: 3 }] })).toThrow('No te quedan');
  });

  it('por la acción: ajusta y gasta a la vez; solo tus recursos', () => {
    const e0 = con({ habilidades: [suerte] });
    const x = crearEntrada({ autor: 'Pj', quien: pj.id, tipo: 'tirada', tirada: ataque } as Parameters<typeof crearEntrada>[0]);
    const e = { ...e0, registro: [x] };
    const yo: Quien = { rol: { tipo: 'jugador', personajeId: pj.id }, actor: pj.nombre };
    const cuerpo = { tipo: 'ajustar-tirada' as const, entradaId: x.id, ajuste: { tipo: 'repetir' as const, valor: 18, quedar: 'mayor' as const }, origen: 'Suerte', autor: 'Yo', atajo: { personajeId: pj.id, gastos: [{ tipo: 'usos' as const, habilidadId: suerte.id, max: 3 }] } };
    const r = aplicarAccion(e, accion(cuerpo, yo));
    const y = r.registro!.find((z) => z.id === x.id)!;
    expect(y.tipo === 'tirada' && total(y.tirada)).toBe(23);
    expect(r.personajes.find((p) => p.id === pj.id)!.habilidades!.find((h) => h.id === suerte.id)!.usos).toBe(2);
    const ajeno: Quien = { rol: { tipo: 'jugador', personajeId: otro.id }, actor: otro.nombre };
    expect(motivoAccion(e, accion(cuerpo, ajeno))).toBe('Solo gastas los recursos de tu personaje');
  });
});

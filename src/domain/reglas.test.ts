import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { ataqueDeObjeto, hoja } from './hoja';
import {
  alternarSintonia, apilables, cargaMaxDe, cargaMaxKg, sintonizadosDe, equipadoEn, estadoSaciedad, modificador, moverObjeto, objetosDe, pesoMonedasKg,
  pesoPersonajeKg, totalEnPo, tramoCarga, validarMovimiento,
} from './reglas';
import { migrar, normalizar } from './objetos';
import type { Estado } from './tipos';

const e0 = estadoInicial();
const pj = (id: string) => e0.personajes.find((p) => p.id === id)!;
const objeto = (nombre: string, e = e0) => e.objetos.find((o) => o.nombre === nombre)!;

describe('reglas 5e', () => {
  it('modificador', () => {
    expect(modificador(18)).toBe(4);
    expect(modificador(8)).toBe(-1);
    expect(modificador(11)).toBe(0);
  });
  it('carga máxima en kg', () => {
    expect(cargaMaxKg(18)).toBe(122);
    expect(cargaMaxKg(8)).toBe(54);
    expect(cargaMaxKg(10)).toBe(68);
  });
  it('tramos de carga', () => {
    expect(tramoCarga(30, 120).id).toBe('normal');
    expect(tramoCarga(50, 120).id).toBe('cargado');
    expect(tramoCarga(90, 120).id).toBe('sobrecargado');
  });
  it('monedas', () => {
    expect(pesoMonedasKg({ ppt: 0, po: 50, pe: 0, pp: 0, pc: 0 })).toBeCloseTo(0.45);
    expect(totalEnPo({ ppt: 1, po: 1, pe: 2, pp: 10, pc: 100 })).toBe(14);
  });
  it('saciedad de 0 a 7 con efectos acumulados', () => {
    expect(estadoSaciedad(7).texto).toBe('Lleno');
    expect(estadoSaciedad(4).efectos).toEqual([]);
    expect(estadoSaciedad(3).efectos).toEqual(['Desventaja en pruebas de característica']);
    expect(estadoSaciedad(1).efectos).toHaveLength(3);
    expect(estadoSaciedad(0).pvMitad).toBe(true);
  });
  it('ataque con espada mágica +1 de un paladín 5 con FUE 18 (con escudo, sin versátil)', () => {
    const a = ataqueDeObjeto(e0, pj('aldric'), objeto('Hoja del Alba Cenicienta'))!;
    expect([a.bono.total, a.dano, a.tipo]).toEqual([8, '1d8+5', 'cortante']);
  });
  it('arma sutil usa la mejor de FUE y DES', () => {
    expect(ataqueDeObjeto(e0, pj('ysolde'), objeto('Estoque de Rivenhold'))?.bono.total).toBe(4 + 3 + 1);
  });
});

describe('mover objetos', () => {
  it('rechaza el sobrepeso con el motivo', () => {
    const ysolde = { propietario: { tipo: 'personaje' as const, id: 'ysolde' } };
    const e1 = moverObjeto(e0, objeto('Saco de dormir').id, ysolde, 'Test');
    const v = validarMovimiento(e1, objeto('Cota de escamas', e1).id, ysolde);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.motivo).toMatch(/^Sobrepeso: \d+,\d kg supera su máximo de 68 kg$/);
  });
  it('rechaza una ranura incompatible', () => {
    const v = validarMovimiento(e0, objeto('Escudo').id, { propietario: { tipo: 'personaje', id: 'brom' }, equipar: { ranura: 'cabeza', indice: 0 } });
    expect(v.ok).toBe(false);
  });
  it('divide la pila y la junta con la del destino', () => {
    const pociones = e0.objetos.find((o) => o.nombre === 'Poción de curación' && o.propietario.tipo === 'alijo')!;
    const e1 = moverObjeto(e0, pociones.id, { propietario: { tipo: 'personaje', id: 'nerys' } }, 'Test', 3);
    const deNerys = objetosDe(e1, { tipo: 'personaje', id: 'nerys' }).filter((o) => o.nombre === 'Poción de curación');
    expect(deNerys).toHaveLength(1);
    expect(deNerys[0].cantidad).toBe(5);
    expect(e1.objetos.find((o) => o.id === pociones.id)!.cantidad).toBe(3);
    expect(e1.movimientos[0]).toMatchObject({ actor: 'Test', cantidad: 3, objetoNombre: 'Poción de curación' });
    const nerys = e1.personajes.find((p) => p.id === 'nerys')!;
    expect(pesoPersonajeKg(e1, nerys) - pesoPersonajeKg(e0, nerys)).toBeCloseTo(1.5);
  });
  it('equipar en una ranura ocupada devuelve el anterior al inventario', () => {
    const corona = objeto('Corona del Rey Ahogado');
    const yelmo = objeto('Yelmo del centinela');
    const e1 = moverObjeto(e0, corona.id, { propietario: { tipo: 'personaje', id: 'aldric' }, equipar: { ranura: 'cabeza', indice: 0 } }, 'Test');
    expect(equipadoEn(e1, 'aldric', 'cabeza', 0)?.id).toBe(corona.id);
    expect(e1.objetos.find((o) => o.id === yelmo.id)!.equipadoEn).toBeNull();
  });
  it('cambiar de dueño quita la sintonización', () => {
    const medallon = objeto('Medallón del Juramento');
    const e1 = moverObjeto(e0, medallon.id, { propietario: { tipo: 'alijo' } }, 'Test');
    expect(e1.objetos.find((o) => o.id === medallon.id)!.sintonizado).toBe(false);
  });
});

describe('sintonización', () => {
  it('pide elegir al intentar el 4.º objeto y luego sustituye', () => {
    // Aldric tiene 3: Hoja del Alba, Medallón y Anillo de protección
    const e1 = moverObjeto(e0, objeto('Corona del Rey Ahogado').id, { propietario: { tipo: 'personaje', id: 'aldric' } }, 'Test');
    const corona = objeto('Corona del Rey Ahogado', e1);
    const r = alternarSintonia(e1, corona.id);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.lleno).toHaveLength(3);
    const anillo = objeto('Anillo de protección', e1);
    const r2 = alternarSintonia(e1, corona.id, anillo.id);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(sintonizadosDe(r2.estado, 'aldric').map((o) => o.nombre).sort()).toEqual(['Corona del Rey Ahogado', 'Hoja del Alba Cenicienta', 'Medallón del Juramento']);
  });
  it('desintoniza si ya lo estaba y rechaza objetos del alijo', () => {
    const r = alternarSintonia(e0, objeto('Medallón del Juramento').id);
    expect(r.ok && sintonizadosDe(r.estado, 'aldric')).toHaveLength(2);
    expect(alternarSintonia(e0, objeto('Tomo de los Siete Sellos').id).ok).toBe(false);
  });
});

describe('datos de ejemplo', () => {
  it('nadie empieza por encima de su máximo', () => {
    for (const p of e0.personajes) expect(pesoPersonajeKg(e0, p)).toBeLessThanOrEqual(cargaMaxDe(e0, p));
  });
});

describe('revisión: pilas, sintonía y bolsas', () => {
  const aldric = { tipo: 'personaje' as const, id: 'aldric' };
  const conVaritas = (cargas: [number, number]): Estado => {
    const base = { ...objeto('Medallón del Juramento'), equipadoEn: null, sintonizado: false, propietario: aldric, cargasMax: 7, posicion: undefined };
    return { ...e0, objetos: [...e0.objetos, { ...base, id: 'v1', nombre: 'Varita', cargas: cargas[0] }, { ...base, id: 'v2', nombre: 'Varita', cargas: cargas[1] }] };
  };
  it('no junta pilas con distintas cargas o maldición', () => {
    const v1 = objeto('Varita', conVaritas([1, 7]));
    expect(apilables(v1, { ...v1, id: 'otra', cargas: 7 })).toBe(false);
    expect(apilables(v1, { ...v1, id: 'otra', maldito: true })).toBe(false);
    expect(apilables(v1, { ...v1, id: 'otra' })).toBe(true);
  });
  it('reordenar dentro del mismo dueño no rompe la sintonía', () => {
    const medallon = objeto('Medallón del Juramento');
    const e1 = moverObjeto(e0, medallon.id, { propietario: aldric }, 'Test');
    expect(e1.objetos.find((o) => o.id === medallon.id)!.sintonizado).toBe(medallon.sintonizado);
  });
  it('una bolsa privada deja de serlo al cambiar de manos', () => {
    const bolsa = { ...objeto('Medallón del Juramento'), id: 'b1', nombre: 'Bolsa', equipadoEn: null, sintonizado: false, requiereSintonizacion: false, contenedor: {}, privadaPara: 'aldric', propietario: aldric };
    const e1 = moverObjeto({ ...e0, objetos: [...e0.objetos, bolsa] }, 'b1', { propietario: { tipo: 'alijo' } }, 'Test');
    expect(e1.objetos.find((o) => o.id === 'b1')!.privadaPara).toBeUndefined();
  });
  it('no mueve cantidades raras', () => {
    const o = e0.objetos.find((x) => x.cantidad > 1)!;
    expect(validarMovimiento(e0, o.id, { propietario: { tipo: 'alijo' } }, 1.5).ok).toBe(false);
    expect(validarMovimiento(e0, o.id, { propietario: { tipo: 'alijo' } }, NaN).ok).toBe(false);
  });
  it('normaliza datos guardados incompletos', () => {
    const roto = { ...e0, personajes: [{ ...e0.personajes[0], condiciones: undefined, monedas: undefined, saciedad: undefined }] } as unknown as Estado;
    const p = normalizar(roto).personajes[0];
    expect(p).toMatchObject({ condiciones: [], monedas: { po: 0 }, saciedad: 7 });
    expect(normalizar(e0)).toBe(e0);
  });
  it('un personaje, una criatura, una tienda o una nota con lo justo se abren sin romper la ficha', () => {
    const e = migrar({
      party: { id: 'p', nombre: 'X' }, objetos: [], personajes: [{ id: 'a', nombre: 'Ana' }], bestiario: [{ id: 'b', nombre: 'Ogro' }],
      instancias: [{ id: 'i', nombre: 'Ogro 1', pvActual: 9 }], tiendas: [{ id: 't', nombre: 'Forja' }], documentos: [{ id: 'd', titulo: 'Nota' }, { id: 'd2', titulo: 'Otra', compartido: ['a'] }],
    } as unknown as Estado);
    expect(() => hoja(e, e.personajes[0])).not.toThrow();
    expect(e.instancias![0]).toMatchObject({ pvActual: 9, pvMax: 9, condiciones: [] });
    expect(e.tiendas![0].articulos).toEqual([]);
    expect(e.documentos!.map((d) => d.compartido)).toEqual(['nadie', ['a']]);
  });
});

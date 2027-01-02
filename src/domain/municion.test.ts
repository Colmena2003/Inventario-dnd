// La munición cargada, con los datos reales del compendio en las dos ediciones.
import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import comunes from '../data/compendio/objetos.json';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { crearTirada } from './dados';
import type { EntradaObjeto } from './compendio';
import type { Edicion } from './ediciones';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { cargarMunicion, conMunicionDe, estaCargada, gastarMunicion, porRecoger, recogerMunicion, valeMunicion } from './municion';
import { conBase } from './objetosMagicos';
import type { EntradaRegistro, Estado, Objeto } from './tipos';

const COMUN = comunes as unknown as EntradaObjeto[], MAGIA = magicos as unknown as EntradaObjeto[];
const DE: Record<Edicion, string> = { 2014: 'objeto:arrows-20', 2024: 'objeto:arrows-20-2024' };
const flecha = (nombre: string, ed: Edicion) => conBase(MAGIA.find((x) => x.nombre === nombre && x.version === ed)!, COMUN.find((x) => x.id === DE[ed])!).objeto;
const ED = ['2014', '2024'] as const;

function mesa(ed: Edicion, municion: Partial<Objeto>, cantidad = 2) {
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), id = e0.personajes[0].id;
  const de = { propietario: { tipo: 'personaje', id } as const, edicion: ed };
  const arco = { ...COMUN.find((x) => x.nombre === 'Longbow' && x.version === ed)!.objeto, ...de, id: 'arco', cantidad: 1, equipadoEn: { ranura: 'distancia', indice: 0 } } as unknown as Objeto;
  const m = { ...municion, ...de, id: 'muni', cantidad, equipadoEn: null } as unknown as Objeto;
  return { ...e0, objetos: [arco, m] } as Estado;
}
const haz = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, { rol: { tipo: 'dm' }, nombre: 'DM' } as never));
const arco = (e: Estado) => hoja(e, e.personajes[0]).ataques.find((a) => a.objeto.id === 'arco')!;
const cargar = (e: Estado, si = true) => cargarMunicion(e, 'muni', si);

describe('Munición cargada', () => {
  it.each(ED)('+1 Ammunition (%s): «+1 bonus to attack and damage rolls», solo si está cargada', (ed) => {
    const e = mesa(ed, flecha('+1 Ammunition', ed)), sin = arco(e), con = arco(cargar(e));
    expect([con.bono.total - sin.bono.total, con.danoMod.total - sin.danoMod.total]).toEqual([1, 1]);
    expect(sin.municion).toBeUndefined();
    expect(arco(cargar(cargar(e), false)).bono.total).toBe(sin.bono.total);
  });

  it.each(ED)('cada disparo gasta una, y el daño de la última sigue sumando lo suyo (%s)', (ed) => {
    let e = cargar(mesa(ed, flecha('+1 Ammunition', ed), 1));
    const p = e.personajes[0], a = arco(e), ataque = { personajeId: p.id, objetoId: 'arco', ranura: 'distancia' as const, indice: 0, municion: a.municion };
    const t = crearTirada({ seleccion: { d20: 1 }, mod: a.bono.total, motivo: 'Arco', autor: 'DM', quien: p.id, azar: () => 10 } as never);
    const entrada = { id: 'r1', fecha: 1, autor: 'DM', quien: p.id, tipo: 'tirada', tirada: t, ataque } as EntradaRegistro;
    const c: CuerpoAccion = { tipo: 'anotar-tirada', entrada, tirada: t };
    e = haz(e, c);
    expect(e.objetos.some((o) => o.id === 'muni')).toBe(false);
    expect(arco(e).danoMod.total).toBe(a.danoMod.total - 1);
    expect(arco(conMunicionDe(e, ataque)).danoMod.total).toBe(a.danoMod.total);
  });

  it('un paquete de «Arrows (20)» se cuenta por unidades al cargarlo, sin cambiar lo que pesa ni lo que vale', () => {
    const e = cargar(mesa('2014', COMUN.find((x) => x.id === DE['2014'])!.objeto, 2)), o = e.objetos.find((x) => x.id === 'muni')!;
    expect([o.nombre, o.cantidad]).toEqual(['Arrows', 40]);
    expect(o.pesoKg * 40).toBeCloseTo(1);
    expect(o.valorPo * 40).toBeCloseTo(2);
  });

  it('cada arma, la suya: ni virotes en un arco ni flechas en una daga; lo casero sin nombre claro, vale', () => {
    const e = mesa('2014', {}), a = e.objetos[0];
    expect([['+1 Arrow', true], ['Flechas de plata', true], ['+1 Crossbow Bolt', false], ['Sling Bullets', false], ['Proyectil raro', true]].map(([n, x]) => valeMunicion(a, { nombre: n as string }) === x)).toEqual(Array(5).fill(true));
    expect(valeMunicion({ ...a, propiedades: ['arrojadiza'] }, { nombre: '+1 Arrow' })).toBe(false);
  });

  it('cargar otra de la misma clase descarga la primera; si la da, deja de contar', () => {
    const e0 = mesa('2014', flecha('+1 Ammunition', '2014')), otra = { ...e0.objetos[1], id: 'otra', nombre: '+2 Arrow', bonoMagico: 2 };
    const e = cargarMunicion(cargar({ ...e0, objetos: [...e0.objetos, otra] }), 'otra', true);
    expect(e.personajes[0].municion).toEqual(['otra']);
    const dada = { ...e, objetos: e.objetos.map((o) => (o.id === 'otra' ? { ...o, propietario: { tipo: 'party' } as never } : o)) };
    expect(arco(dada).municion).toBeUndefined();
  });

  it.each([['Walloping Ammunition', '2014', { condicion: 'Derribado' }], ['Walloping Ammunition', '2024', { condicion: 'Derribado' }], ['Arrow of Slaying', '2014', { formula: '6d10', etiqueta: 'perforante' }], ['Ammunition of Slaying', '2024', { formula: '6d10', etiqueta: 'fuerza' }], ['Goading Ammunition', '2024', { tipo: 'salvacion' }]] as const)('%s (%s) lleva su efecto al ataque', (n, ed, x) => {
    expect(arco(cargar(mesa(ed, flecha(n, ed)))).efectos).toContainEqual(expect.objectContaining(x));
  });
});

describe('recoger lo disparado: «you can recover half your expended ammunition»', () => {
  const flechas = (ed: Edicion, n: number, mas: Partial<Objeto> = {}) => cargar(mesa(ed, { ...COMUN.find((x) => x.id === DE[ed])!.objeto, nombre: 'Arrows', ...mas }, n));
  const dispara = (e0: Estado, n: number, activo = true) => {
    const id = e0.personajes[0].id, e = activo ? { ...e0, encuentro: { activo: true, orden: [] } } as unknown as Estado : e0;
    return Array.from({ length: n }).reduce<Estado>((x) => gastarMunicion(x, { personajeId: id, objetoId: 'arco', ranura: 'distancia', indice: 0, municion: { id: 'muni', nombre: 'Arrows' } }), e);
  };
  const acaba = (e: Estado): Estado => ({ ...e, encuentro: undefined });
  const quedan = (e: Estado) => e.objetos.find((o) => o.id === 'muni')?.cantidad ?? 0;
  it.each(ED)('la mitad hacia abajo, al acabar, y una sola vez (%s)', (ed) => {
    const e = dispara(flechas(ed, 20), 7), id = e.personajes[0].id;
    expect([quedan(e), porRecoger(e, id)]).toEqual([13, []]);
    const r = haz(acaba(e), { tipo: 'recoger-municion', personajeId: id });
    expect([quedan(r), r.personajes[0].disparada, quedan(recogerMunicion(r, id))]).toEqual([16, undefined, 16]);
    expect(quedan(haz(acaba(e), { tipo: 'recoger-municion', personajeId: id, dejar: true }))).toBe(13);
  });
  it('si las gastó todas, vuelven cargadas', () => {
    const e = acaba(dispara(flechas('2014', 4), 4)), r = recogerMunicion(e, e.personajes[0].id), o = r.objetos.find((x) => x.id === 'muni')!;
    expect([quedan(e), o.cantidad, estaCargada(r, o)]).toEqual([0, 2, true]);
  });
  it('ni las mágicas, ni lo disparado fuera de combate, ni una sola', () => {
    for (const e of [dispara(flechas('2024', 9, { bonoMagico: 1 }), 4), dispara(flechas('2024', 9), 4, false), dispara(flechas('2024', 9), 1)]) expect(porRecoger(acaba(e), e.personajes[0].id)).toEqual([]);
  });
  it('si le ha dado el montón a otro, no se le cuelan', () => {
    const e = acaba(dispara(flechas('2024', 9), 4)), dado = { ...e, objetos: e.objetos.map((o) => (o.id === 'muni' ? { ...o, propietario: { tipo: 'alijo' as const } } : o)) };
    const r = recogerMunicion(dado, e.personajes[0].id);
    expect([quedan(r), r.objetos.find((o) => o.id === 'muni-recogida')]).toMatchObject([5, { cantidad: 2, propietario: { tipo: 'personaje' } }]);
  });
});

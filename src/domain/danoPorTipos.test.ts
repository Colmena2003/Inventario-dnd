// El daño de varios tipos (1d8 perforante + 2d6 relámpago): cada componente con sus dados, su modificador y su tipo,
// desde el arma hasta la tirada y la aplicación (las resistencias solo tocan a su tipo).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { ajustarPartes, previa, validarPeticion, type Aplicacion } from './aplicar';
import { tiradaDano } from './ataques';
import { crearTirada, esTirada, partesDe, total, type Tirada } from './dados';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { hoja, type AtaqueArma } from './hoja';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const e0 = estadoInicial();
const aldric = e0.personajes.find((p) => p.id === 'aldric')!;
const espada = hoja(e0, aldric).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!;
const mod = (n: number) => ({ base: n, total: n, fuentes: [] });
/** La Morningstar de Carla: 1d8 perforante +5, y 2d6 de relámpago. */
const morningstar: AtaqueArma = {
  ...espada, objeto: { id: 'ms', nombre: 'Morningstar' }, dado: '1d8', danoMod: mod(5), tipo: 'perforante', critDano: undefined,
  extras: [{ dado: '2d6', tipo: 'relámpago', origen: 'Morningstar' }],
};
const estilo = { color: '#000000', tinta: '#ffffff', acabado: 'mate' as const };
/** Tira lo preparado con unos dados fijos, en el orden en que salen (los de cada tipo, juntos). */
function tirar(prep: NonNullable<ReturnType<typeof tiradaDano>>, valores: number[]): Tirada {
  let i = 0;
  return crearTirada({ quien: 'aldric', nombre: 'Aldric', estilo, ...prep }, () => valores[i++]);
}

describe('daño de varios tipos', () => {
  it('caso 1: un arma de un solo tipo tira como siempre, sin componentes', () => {
    const p = tiradaDano({ ...morningstar, extras: [] })!;
    expect(p).toEqual({ seleccion: { d8: 1 }, modificador: 5, minimo: 0, motivo: 'Morningstar · daño perforante' });
    const t = tirar(p, [6]);
    expect(partesDe(t)).toBeNull();
    expect(total(t)).toBe(11);
  });

  it('caso 2: físico y elemental, cada uno con lo suyo; el +5 solo al perforante', () => {
    const p = tiradaDano(morningstar)!;
    expect(p.seleccion).toEqual({ d8: 1, d6: 2 });
    expect(p.modificador).toBe(5);
    expect(p.partes).toEqual([
      { tipo: 'perforante', seleccion: { d8: 1 }, modificador: 5 },
      { tipo: 'relámpago', seleccion: { d6: 2 }, modificador: 0, origen: 'Morningstar' },
    ]);
    // Los d6 salen antes que el d8 (tirar los agrupa por tipo): cada componente coge los suyos
    const t = tirar(p, [3, 4, 6]);
    expect(t.dados.map((d) => d.tipo)).toEqual(['d6', 'd6', 'd8']);
    const partes = partesDe(t)!;
    expect(partes.map((x) => [x.tipo, x.dados.map((d) => d.valor), x.modificador, x.total])).toEqual([
      ['perforante', [6], 5, 11],
      ['relámpago', [3, 4], 0, 7],
    ]);
    expect(total(t)).toBe(18);
    expect(esTirada(t)).toBe(true);
  });

  it('caso 3: tres tipos, tres resultados y el total; los del mismo tipo se juntan', () => {
    const a = { ...morningstar, tipo: 'cortante', danoMod: mod(0), extras: [
      { dado: '2d6', tipo: 'fuego', origen: 'Lengua de fuego' }, { dado: '1d4', tipo: 'necrótico', origen: 'Maldición' }, { dado: '1d6', tipo: 'Fuego', origen: 'Otro' },
    ] };
    const p = tiradaDano(a)!;
    expect(p.partes!.map((x) => [x.tipo, x.seleccion])).toEqual([['cortante', { d8: 1 }], ['fuego', { d6: 3 }], ['necrótico', { d4: 1 }]]);
    const t = tirar(p, [2, 6, 1, 5, 8]); // d4, d6×3, d8 (por tipo)
    expect(partesDe(t)!.map((x) => x.total)).toEqual([8, 12, 2]);
    expect(total(t)).toBe(22);
  });

  it('caso 4: el crítico dobla los dados de cada tipo y no los modificadores', () => {
    const p = tiradaDano(morningstar, { critico: true })!;
    expect(p.partes).toEqual([
      { tipo: 'perforante', seleccion: { d8: 2 }, modificador: 5 },
      { tipo: 'relámpago', seleccion: { d6: 4 }, modificador: 0, origen: 'Morningstar' },
    ]);
    expect(p).toMatchObject({ seleccion: { d8: 2, d6: 4 }, modificador: 5, danoCritico: true, motivo: 'Morningstar · daño perforante (crítico)' });
    // El crítico propio del arma («dados propios») solo cambia los del arma, como antes
    const propio = tiradaDano({ ...morningstar, critDano: { modo: 'extra', formula: '1d8' } }, { critico: true })!;
    expect(propio.partes!.map((x) => x.seleccion)).toEqual([{ d8: 2 }, { d6: 2 }]);
  });

  it('caso 6: un arma hecha a mano con daños extra los conserva desde la ficha hasta la tirada', () => {
    const e: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.id === espada.objeto.id ? { ...o, danosExtra: [{ dado: '1d6', tipo: 'frío' }, { dado: '1d4', tipo: 'veneno', condicion: 'contra bestias' }] } : o)) };
    const a = hoja(e, e.personajes.find((p) => p.id === 'aldric')!).ataques.find((x) => x.objeto.id === espada.objeto.id)!;
    expect(tiradaDano(a)!.partes!.map((x) => x.tipo)).toEqual([a.tipo, 'frío']);
    // El condicional, solo si se pide, y con su tipo
    expect(tiradaDano(a, { condicionales: [0] })!.partes!.map((x) => x.tipo)).toEqual([a.tipo, 'frío', 'veneno']);
  });

  it('caso 7: los efectos al impactar van aparte, en su propia tirada: no se suman ni se repiten en el daño del arma', () => {
    const efecto = { id: 'ef1', nombre: 'Veneno de la hoja', cuando: 'impacto', tipo: 'dano', formula: '1d6', etiqueta: 'veneno' } as unknown as NonNullable<AtaqueArma['efectos']>[number];
    expect(tiradaDano({ ...morningstar, efectos: [efecto] })).toEqual(tiradaDano(morningstar));
  });

  it('una tirada que llega de otro jugador con componentes que no cuadran no vale', () => {
    const t = tirar(tiradaDano(morningstar)!, [3, 4, 6]);
    expect(esTirada({ ...t, partes: [t.partes![0]] })).toBe(false);
    expect(esTirada({ ...t, partes: [{ ...t.partes![0], modificador: 9 }, t.partes![1]] })).toBe(false);
    expect(esTirada({ ...t, partes: [{ ...t.partes![0], seleccion: { d8: 2 } }, t.partes![1]] })).toBe(false);
  });
});

describe('aplicar un daño de varios tipos', () => {
  // Resiste el fuego, vulnerable al contundente, inmune al veneno
  const esqueleto: Criatura = {
    id: 'c-esq', nombre: 'Esqueleto', actitud: 'agresiva', ca: 13, pv: 30, pvDados: '4d8+12', velocidad: '30 pies',
    vulnerabilidades: 'contundente', inmunidades: 'veneno', resistencias: 'relámpago', habilidades: [], botin: [], creada: 1, actualizada: 1,
  };
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const base = (): Estado => {
    const e: Estado = { ...migrar(estadoInicial()), bestiario: [esqueleto] };
    const r = prepararInstancias(e, esqueleto.id, 1, { idBase: 'e', ahora: 1 });
    if (!r.ok) throw new Error(r.motivo);
    return anadirInstancias(e, r.instancias);
  };

  it('caso 5: la resistencia al relámpago solo parte el relámpago (10 + 8 → 14)', () => {
    const e = base();
    const partes = [{ tipoDano: 'perforante', cantidad: 10 }, { tipoDano: 'relampago', cantidad: 8 }];
    expect(previa(e, 'e:0', 18, { partes })).toMatchObject({ hecho: 14, partes: [{ hecho: 10 }, { hecho: 4, defensa: 'resistente' }] });
    const r = aplicarAccion(e, accion({ tipo: 'aplicar-dano', entradaId: 'a1', peticion: { tiradaId: 't1', objetivos: [{ id: 'e:0', cantidad: 18, partes }] } }, dm));
    expect(r.instancias!.find((i) => i.id === 'e:0')!.pvActual).toBe(30 - 14);
    const ap = r.registro!.find((x) => x.id === 'a1') as Aplicacion;
    expect(ap.objetivos[0]).toMatchObject({ cantidad: 18, hecho: 14, partes: [{ tipoDano: 'perforante', cantidad: 10, hecho: 10 }, { tipoDano: 'relampago', cantidad: 8, hecho: 4, defensa: 'resistente' }] });
    // Y se deshace como cualquier otra
    const d = aplicarAccion(r, accion({ tipo: 'deshacer-aplicacion', entradaId: 'a1' }, dm));
    expect(d.instancias!.find((i) => i.id === 'e:0')!.pvActual).toBe(30);
  });

  it('inmunidad y vulnerabilidad, cada una a su tipo; una propuesta guarda los tipos para cuando el DM la confirme', () => {
    const e = base();
    expect(ajustarPartes(e, 'e:0', [{ tipoDano: 'veneno', cantidad: 6 }, { tipoDano: 'contundente', cantidad: 5 }])).toMatchObject({ hecho: 10, partes: [{ hecho: 0, defensa: 'inmune' }, { hecho: 10, defensa: 'vulnerable' }] });
    const jugador: Quien = { rol: { tipo: 'jugador', personajeId: e.personajes[0].id }, actor: 'Aldric' };
    const partes = [{ tipoDano: 'perforante', cantidad: 3 }, { tipoDano: 'relampago', cantidad: 4 }];
    let r = aplicarAccion(e, accion({ tipo: 'proponer-aplicacion', entradaId: 'p1', peticion: { objetivos: [{ id: 'e:0', cantidad: 7, partes }] } }, jugador));
    expect((r.registro!.find((x) => x.id === 'p1') as Aplicacion).objetivos[0].partes).toEqual(partes);
    r = aplicarAccion(r, accion({ tipo: 'aplicar-dano', entradaId: 'p1' }, dm));
    expect(r.instancias!.find((i) => i.id === 'e:0')!.pvActual).toBe(30 - 5);
  });

  it('rechaza tipos que no suman el total', () => {
    expect(validarPeticion({ objetivos: [{ id: 'x', cantidad: 10, partes: [{ cantidad: 3 }, { cantidad: 4 }] }] })).toMatch('no suma');
    expect(validarPeticion({ objetivos: [{ id: 'x', cantidad: 7, partes: [{ cantidad: 3 }, { cantidad: 4 }] }] })).toBeNull();
  });
});

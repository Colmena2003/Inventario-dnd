// Lo que suben y bajan los efectos los PV máximos de una criatura: Aid y Heroes' Feast (PHB y XPHB), un mordisco que drena y
// Harm; y Ray of Enfeeblement de 2014, «deals only half damage with weapon attacks that use Strength».
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { aplicarAccion, type Accion, type CuerpoAccion } from './acciones';
import { actorDe } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { aplicarDrenaje } from './drenaje';
import { conReglaConjuro, consecuenciaDe, dejaAlImpactar, reglaDeConjuro } from './efectosConjuro';
import { heroe } from './heroePrueba';
import { prepararLanzamiento } from './lanzamiento';
import { aplicarConsecuencia } from './salvacionesPendientes';
import { descansarEfectos } from './uso';
import type { EfectoTemporal, Estado } from './tipos';

type Ed = '2014' | '2024';
const hechizo = (nombre: string, ed: Ed) => {
  const h = rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, 'h');
  return conReglaConjuro(h, reglaDeConjuro(nombre, ed));
};
const ataque = (alcance: string) => ({ tirada: { clase: 'arma', alcance, bono: 6 }, danos: [{ cantidad: 2, caras: 6, bono: 4, tipo: 'perforante' }] });
const LOBO = { id: 'c1', nombre: 'Lobo', caracteristicas: { fue: 18, des: 12, con: 12, int: 3, sab: 12, car: 6 }, habilidades: [{ id: 'm', nombre: 'Mordisco', tipo: 'accion', ataque: ataque('cac') }], creada: 1, actualizada: 1 };
const mesa = (ed: Ed): Estado => {
  const e = heroe(ed === '2024' ? 'clase:cleric-2024' : 'clase:cleric', 17, undefined, { agotamiento: 0 }), p = e.personajes[0];
  return { ...e, party: { ...e.party, reglas: { ...e.party?.reglas, edicion: ed } }, objetos: [], registro: [], bestiario: [LOBO],
    personajes: [{ ...p, espaciosUsados: [], efectos: [], condiciones: [], habilidades: [hechizo('Aid', ed), { ...hechizo("Heroes' Feast", ed), id: 'f' }] }],
    instancias: [{ id: 'a', nombre: 'Lobo', criaturaId: 'c1', pvActual: 20, pvMax: 50, ca: 5, condiciones: [], creada: 0 }] } as unknown as Estado;
};
let n = 0;
const hace = (e: Estado, c: CuerpoAccion): Estado => aplicarAccion(e, { id: `a${++n}`, fecha: 100 + n, quien: { rol: { tipo: 'dm' }, actor: 'x' }, ...c } as Accion);
const pv = (e: Estado) => [e.instancias![0].pvActual, e.instancias![0].pvMax];
const lanza = (e: Estado, id: string, nivel: number) => {
  const p = e.personajes[0], r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: p.habilidades!.find((h) => h.id === id)!, nivel, objetivos: [], criaturas: ['a'] }, (c) => (c === 20 ? 15 : 4));
  if (!r.ok) throw new Error(r.motivo);
  return hace(e, { tipo: 'lanzar-hechizo', plan: r.plan, entrada: { id: `l${++n}`, fecha: 100, autor: 'x', tipo: 'nota', texto: 'x' } } as never);
};
const efecto = (valor: number, x: Partial<EfectoTemporal> = {}): EfectoTemporal => ({ id: 'ef', nombre: 'Bite', modificadores: [{ objetivo: 'pvMax', valor }], duracion: { tipo: 'indefinida' }, ...x });

describe.each(['2014', '2024'] as const)('en %s', (ed) => {
  it('Aid sube 5 los dos, 10 con un espacio de nivel 3; relanzarlo no suma, y al acabar vuelve a lo suyo', () => {
    const uno = lanza(mesa(ed), 'h', 2);
    expect(pv(uno)).toEqual([25, 55]);
    const dos = lanza(uno, 'h', 3);
    expect(pv(dos)).toEqual([30, 60]);
    expect(pv(lanza(dos, 'h', 3))).toEqual([30, 60]);
    const lleno = hace(dos, { tipo: 'cambiar-pv', personajeId: 'a', delta: 99 } as never);
    expect(pv(lleno)).toEqual([60, 60]);
    const fin = hace(lleno, { tipo: 'quitar-efecto', personajeId: 'a', efectoId: lleno.instancias![0].efectos![0].id });
    expect(pv(fin)).toEqual([50, 50]);
    expect(fin.instancias![0].pvMaxEfectos).toBeUndefined();
  });
  it("Heroes' Feast: 2d10 (aquí, dos cuatros)", () => {
    expect(pv(lanza(mesa(ed), 'f', 6))).toEqual([28, 58]);
  });
  it('un mordisco que drena le baja el máximo, otro se suma, y si llega a 0 muere', () => {
    const d = { baja: true as const, de: 'x', nombre: 'Bite', n: 12 };
    const e1 = hace(aplicarDrenaje(mesa(ed), 'a', d), { tipo: 'cambiar-pv', personajeId: 'a', delta: 99 } as never);
    expect(pv(e1)).toEqual([38, 38]);
    const e2 = hace(aplicarDrenaje(e1, 'a', d), { tipo: 'cambiar-pv', personajeId: 'a', delta: -1 } as never);
    expect(pv(e2)).toEqual([26, 26]);
    const e3 = hace(aplicarDrenaje(e2, 'a', { ...d, n: 30 }), { tipo: 'pv-temporales', personajeId: 'a', valor: 1 } as never);
    expect(pv(e3)).toEqual([0, 1]);
    // Con un descanso largo vuelve lo que le bajó, sin curarla
    const d2 = descansarEfectos(e2, [e2.personajes[0].id], 'largo').estado;
    expect(pv(hace(d2, { tipo: 'pv-temporales', personajeId: 'a', valor: 1 } as never))).toEqual([26, 50]);
  });
});

describe('lo que no cambia', () => {
  it('lo que el Máster le ponga a mano se queda, y quitarle una bajada no le cura', () => {
    const e = hace(mesa('2014'), { tipo: 'aplicar-efecto', ids: ['a'], efecto: efecto(-10) } as never);
    expect(pv(e)).toEqual([20, 40]);
    const mano = hace(e, { tipo: 'editar-instancia', instanciaId: 'a', campos: { pvMax: 70 } } as never);
    expect(pv(mano)).toEqual([20, 70]);
    expect(pv(hace(mano, { tipo: 'quitar-efecto', personajeId: 'a', efectoId: 'ef' }))).toEqual([20, 80]);
  });
  it('quien está a 0 no se levanta, y sin efectos la criatura es la misma', () => {
    const e0 = mesa('2024'), caido = { ...e0, instancias: e0.instancias!.map((i) => ({ ...i, pvActual: 0 })) };
    expect(pv(hace(caido, { tipo: 'aplicar-efecto', ids: ['a'], efecto: efecto(5) } as never))).toEqual([0, 55]);
    expect(hace(e0, { tipo: 'pv-temporales', personajeId: e0.personajes[0].id, valor: 3 } as never).instancias![0]).toBe(e0.instancias![0]);
  });
});

describe('Ray of Enfeeblement de 2014', () => {
  const muerde = (car: { fue: number; des: number }, debil: boolean) => {
    const e1 = mesa('2014'), [d] = dejaAlImpactar(reglaDeConjuro('Ray of Enfeeblement', '2014'), { nivel: 2, base: 2, objetivo: actorDe(e1, 'a')! });
    const de = consecuenciaDe(d, { nombre: 'Ray of Enfeeblement', lanzadorId: e1.personajes[0].id, origen: 'Aldric', lanzamientoId: 'lz', cd: 15, duracion: { tipo: 'tiempo', segundos: 60 }, concentracion: true }, 'ef-lz');
    const e0 = debil ? aplicarConsecuencia(e1, 'a', de) : e1;
    const e = { ...e0, bestiario: [{ ...LOBO, caracteristicas: { ...LOBO.caracteristicas, ...car } }] } as unknown as Estado;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: 'm', objetivos: [e.personajes[0].id] }, (c) => (c === 20 ? 10 : 3));
    if (!r.ok) throw new Error(r.motivo);
    return r.plan.detalle[0].impacto[0].base;
  };
  it('2d6+4 con Fuerza se queda en la mitad; con Destreza, entero', () => {
    expect([muerde({ fue: 18, des: 12 }, false), muerde({ fue: 18, des: 12 }, true), muerde({ fue: 8, des: 18 }, true)]).toEqual([10, 5, 10]);
  });
});

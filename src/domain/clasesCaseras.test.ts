import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { competenciasEquipo } from './competenciasEquipo';
import { espaciosMax, pacto, preparadosMax } from './conjuros';
import { adoptarCasera, claseCaseraVacia, conCaseras, copiaDeCasera, exportarCasera, faltaEnCasera, guardarCasera, importarCasera, motivoQuitarCasera, motivoRasgoCasero, quitarCasera } from './clasesCaseras';
import { dadosGolpeDe } from './descanso';
import type { Edicion } from './ediciones';
import { modsHabilidades } from './efectos';
import { evaluar, contextoDePrueba, deTramos, motivoFormula, tirable, tramosDe } from './formulaCasera';
import { claseDelEquipo, resolverEquipo } from './equipoInicial';
import { hoja } from './hoja';
import { aplicarAccion, fichaCambiada, type Accion } from './acciones';
import { reglasDesarmado } from './desarmado';
import { conPieza, PIEZAS_CASERAS } from './piezasCaseras';
import { guardarPersonaje } from './personajes';
import { catalogoDe, entradaDe, faltaEnNivel, gananciaDeNivel, nivelEnFicha, subirNivel, type Catalogo } from './progresion';
import { agotado, ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { bajarNivel, rehacerNivel } from './rehacerNivel';
import { resolverPendiente } from './salvacionesPendientes';
import { alAzar, idsPrueba, subirHasta } from './subirPrueba';
import type { EntradaRegistro, Estado, HabilidadPj, Personaje } from './tipos';
import type { ClaseCasera, GolpeCasero, RasgoCasero, SubclaseCasera } from './tiposCasero';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<Edicion, Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const e0 = estadoInicial();
let k = 0;
const id = () => `x${k++}`;

const rasgo = (r: Partial<RasgoCasero> & { id: string; nivel: number; nombre: string }): RasgoCasero => r;

/** Un «Mago de sangre»: se llama casi como el Mago a propósito. */
const sangre = (cambios: Partial<ClaseCasera> = {}): ClaseCasera => ({
  ...claseCaseraVacia(() => 'sangre'), nombre: 'Mago de sangre', dadoGolpe: 10, principal: 'con', salvaciones: ['con', 'car'], sinArmadura: 'con', iconoUrl: 'data:image/png;base64,AA',
  escalas: [{ id: 'e1', nombre: 'Dado de sangre', clave: 'sangre', valor: '1d6|5:1d8|11:1d10' }],
  recursos: [{ id: 'gotas', nombre: 'Gotas de sangre', max: 'nivel+1', recarga: 'Descanso corto' }],
  rasgos: [
    rasgo({ id: 'explosion', nivel: 1, nombre: 'Explosión carmesí', coste: 'Acción', recurso: { id: 'gotas', coste: 2 }, acciones: [{ id: 'a', objetivo: 'enemigo', dados: '2*@sangre+con', tipoDados: 'dano', etiqueta: 'necrótico', salvacion: { car: 'des', cd: '8+pb+con', mitad: true }, condicion: 'Envenenado', duracionCondicion: { tipo: 'tiempo', segundos: 60 }, repiteSalvacion: true, cuantos: '2' }] }),
    rasgo({ id: 'piel', nivel: 1, nombre: 'Piel endurecida', pasivas: [{ objetivo: 'pvNivel', valor: '1' }, { objetivo: 'resistencia', texto: 'necrótico' }, { objetivo: 'salv:con', valor: 'pb/2', desde: 2 }] }),
    rasgo({ id: 'garras', nivel: 2, nombre: 'Garras', ataques: [{ id: 'g', nombre: 'Garras de sangre', dado: '@sangre', tipoDano: 'cortante', cars: ['fue', 'con'] }] }),
    rasgo({ id: 'pacto', nivel: 2, nombre: 'Pacto vital', coste: 'Acción adicional', usos: { max: 'pb', recarga: 'Descanso largo' }, acciones: [
      { id: 'cura', nombre: 'Curar', objetivo: 'aliado', dados: '1d8+nivel', tipoDados: 'curacion' },
      { id: 'furia', nombre: 'Hervir', objetivo: 'yo', efecto: { modificadores: [{ objetivo: 'ca', valor: '2' }, { objetivo: 'danoExtra', valor: '@sangre', texto: 'necrótico' }], duracion: { tipo: 'tiempo', segundos: 60 } } },
    ] }),
    rasgo({ id: 'nota', nivel: 3, nombre: 'Olor a hierro', descripcion: 'Hueles la sangre.' }),
  ],
  ...cambios,
});

const nadie = (ed: Edicion, c?: ClaseCasera): Personaje => ({ ...e0.personajes[0], id: 'pj-x', nombre: 'X', edicion: ed, raza: 'Humano', clases: [], habilidades: [], niveles: undefined, efectos: [], condiciones: [], agotamiento: 0, fue: 14, des: 14, con: 16, int: 10, sab: 10, car: 12, pvMax: 1, pvActual: 1, caracteristicaConjuros: undefined, competencias: undefined, ...(c ? { clasesCaseras: [c] } : {}) });
const con = (p: Personaje): Estado => ({ ...e0, objetos: [], personajes: [p, ...e0.personajes.slice(1)] });
const subido = (ed: Edicion, c: ClaseCasera, n: number, sub?: string) => {
  const cat = conCaseras(CAT[ed], { clasesCaseras: [c] }), p = nadie(ed, c);
  const r = subirHasta(cat, p, cat.clases.find((x) => x.id === c.id)!, sub, n);
  if (r.parado) throw new Error(r.parado);
  return { cat, p: ajustarUsosPorNivel(con(r.p), r.p.id).personajes[0] };
};
const de = (p: Personaje, nombre: string) => p.habilidades!.find((h) => h.nombre === nombre)!;

describe('fórmulas', () => {
  const x = contextoDePrueba(7, { sangre: '1d6|5:1d8' });
  it.each([['1d8+nivel/2+car', '1d8+6'], ['(pb)d6', '3d6'], ['2*@sangre', '2d8'], ['max(1, sab-5)', '1'], ['1d6|5:2d6|11:3d6', '2d6'], ['arriba(nivel/2)', '4'], ['8+pb+con', '14'], ['1d10 + 1d6 − 1', '1d10+1d6-1'], ['d8', '1d8'], ['nivel d4', '7d4']])('%s', (f, r) => expect(tirable(f, x)).toBe(r));
  it('lo que no se entiende se dice y no tira nada', () => {
    for (const f of ['1d8+hola', '1d8*1d6', '(3', '', '@nada', '5/0', '1d6|0:2d6', '3-1d6']) { expect(motivoFormula(f), f).toBeTruthy(); expect(tirable(f, x) ?? '', f).toBe(''); }
    expect(motivoFormula('1d6', undefined, 'numero')).toMatch(/número/);
    expect(motivoFormula('@a', { a: '@b', b: '@a' })).toMatch(/sí misma/);
  });
  it('los tramos van y vuelven', () => expect(deTramos(tramosDe('1d6|5:2d6'))).toBe('1d6|5:2d6'));
  it('redondea hacia abajo, como el manual', () => expect(evaluar('nivel/2', contextoDePrueba(5)).n).toBe(2));
});

describe.each<Edicion>(['2014', '2024'])('una clase casera en %s', (ed) => {
  it('se sube del 1 al 20 y gana lo suyo a cada nivel', () => {
    const { p } = subido(ed, sangre(), 20);
    expect(p.clases).toEqual([{ clase: 'Mago de sangre', nivel: 20, casera: 'casera:sangre' }]);
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Explosión carmesí', 'Garras', 'Olor a hierro', 'Gotas de sangre']));
    expect(p.niveles).toHaveLength(20);
  });
  it('no hereda nada del Mago por el nombre: ni espacios, ni dado de golpe, ni salvaciones, ni competencias', () => {
    const { p, cat } = subido(ed, sangre(), 5);
    expect(espaciosMax(p, ed)).toEqual([]);
    expect(preparadosMax(p, ed, 3)).toBeNull();
    expect(dadosGolpeDe(p)[0]).toMatchObject({ caras: 10, total: 5 });
    const h = hoja(con(p), p);
    expect(h.salvaciones.con.competente && h.salvaciones.car.competente).toBe(true);
    expect(h.salvaciones.int.competente).toBe(false);
    expect(h.conjuros).toBeNull();
    expect(competenciasEquipo(p, ed).armas).toEqual([]);
    const mago = cat.clases.find((c) => c.ingles === 'Wizard')!;
    expect(entradaDe(p, mago)).toBeUndefined();
    expect(gananciaDeNivel(mago, 1, p).nivel).toBe(1);
  });
  it('las pasivas y los ataques cuentan solos y suben con el nivel', () => {
    const a = subido(ed, sangre(), 2).p, b = subido(ed, sangre(), 11).p;
    const ha = hoja(con(a), a), hb = hoja(con(b), b);
    expect(ha.pvMax.total).toBe(a.pvMax + 2);
    expect(ha.resistencias.map((r) => r.texto)).toContain('necrótico');
    expect(ha.salvaciones.con.total).toBe(3 + 2 + 1);
    expect(ha.ca.total).toBe(10 + 2 + 3);
    expect(ha.naturales[0]).toMatchObject({ dado: '1d6', car: 'con' });
    expect(hb.naturales[0].dado).toBe('1d10');
  });
  it('la acción con salvación gasta el recurso, hace daño y deja la condición', () => {
    const { p } = subido(ed, sangre(), 5), e = con(p), h = de(p, 'Explosión carmesí');
    const r = recetaDe(e, p, h)!;
    expect(r.opciones![0]).toMatchObject({ dados: '2d8+4', salvacion: { car: 'des', cd: 15 }, coste: 2, maxCriaturas: 2 });
    expect(r.paga).toMatchObject({ quedan: 6, max: 6 });
    const otro = e.personajes[1].id;
    const x = prepararRasgo({ ...e, party: { ...e.party } }, { personajeId: p.id, habilidadId: h.id, criaturas: [otro] }, {}, () => 1);
    if (!x.ok) throw new Error(x.motivo);
    const d = aplicarRasgo(e, x.plan);
    expect(d.personajes[0].habilidades!.find((y) => y.nombre === 'Gotas de sangre')!.usos).toBe(4);
    const sin = { ...p, habilidades: p.habilidades!.map((y) => (y.nombre === 'Gotas de sangre' ? { ...y, usos: 1 } : y)) };
    expect(agotado(h, recetaDe(con(sin), sin, h)!)).toBe(true);
  });
  it('una acción con varias opciones cura o pone su efecto, y gasta sus usos', () => {
    const { p } = subido(ed, sangre(), 5), herido = { ...p, pvActual: 1 }, e = con(herido), h = de(p, 'Pacto vital');
    expect(h).toMatchObject({ usosMax: 3, usos: 3, recarga: 'Descanso largo', coste: 'Acción adicional' });
    const cura = prepararRasgo(e, { personajeId: p.id, habilidadId: h.id, opcion: 'cura' }, {}, () => 4);
    if (!cura.ok) throw new Error(cura.motivo);
    const tras = aplicarRasgo(e, cura.plan).personajes[0];
    expect(tras.pvActual).toBe(1 + 4 + 5);
    expect(de(tras, 'Pacto vital').usos).toBe(2);
    const hierve = prepararRasgo(e, { personajeId: p.id, habilidadId: h.id, opcion: 'furia' });
    if (!hierve.ok) throw new Error(hierve.motivo);
    const f = aplicarRasgo(e, hierve.plan).personajes[0];
    expect(hoja(con(f), f).ca.total).toBe(hoja(e, herido).ca.total + 2);
    expect(f.efectos![0].modificadores).toContainEqual({ objetivo: 'danoExtra', texto: '1d8 necrótico' });
  });
  it('con cuentaComo, sus rasgos del manual saben a qué nivel van', () => {
    const c = sangre({ cuentaComo: 'Guerrero', rasgos: [rasgo({ id: 'oa', nivel: 2, nombre: 'Action Surge', descripcion: 'x' })] });
    const { p } = subido(ed, c, 17);
    expect(recetaDe(con(p), p, de(p, 'Action Surge'))!.usos!.max).toBe(2);
    expect(dadosGolpeDe(p)[0].caras).toBe(10);
  });
  it('lanza conjuros de las listas que diga, con espacios del manual o los suyos', () => {
    const magia = { car: 'con' as const, progresion: 'completo' as const, modo: 'preparados' as const, trucos: '2|4:3', conjuros: 'nivel+3', listas: ['Mago'] };
    const c = sangre({ magia }), { p, cat } = subido(ed, c, 5);
    expect(espaciosMax(p, ed)).toEqual([4, 3, 2]);
    expect(preparadosMax(p, ed, 3)).toBe(8);
    expect(hoja(con(p), p).conjuros).toMatchObject({ car: 'con', cd: { total: 8 + 3 + 4 } });
    expect(cat.conjuros.filter((x) => x.clases.includes('Mago de sangre')).length).toBe(CAT[ed].conjuros.filter((x) => x.clases.includes('Mago')).length);
    const propia = sangre({ magia: { ...magia, progresion: 'propia', espacios: Array.from({ length: 20 }, (_, i) => [i + 1, i >= 4 ? 1 : 0]) } });
    expect(espaciosMax(subido(ed, propia, 5).p, ed)).toEqual([5, 1]);
    expect(pacto(subido(ed, sangre({ magia: { ...magia, progresion: 'pacto' } }), 5).p)).toEqual({ espacios: 2, nivel: 3 });
  });
  it('elecciones propias y con la lista del manual; mejoras donde diga', () => {
    const c = sangre({ mejoras: [3], elecciones: [
      { id: 'el', nombre: 'Estigma', porNivel: { 1: 1, 3: 2 }, opciones: [rasgo({ id: 'o1', nivel: 1, nombre: 'Ojos rojos', pasivas: [{ objetivo: 'sentido:oscuridad', valor: '60' }] }), rasgo({ id: 'o2', nivel: 1, nombre: 'Sed' }), rasgo({ id: 'o3', nivel: 3, nombre: 'Alas', pasivas: [{ objetivo: 'vel:volar', valor: '30' }] })] },
      { id: 'mm', nombre: 'Metamagia prestada', porNivel: { 2: 1 }, opciones: [], oficial: { clase: 'Sorcerer', eleccion: 'Metamagic' } },
    ] });
    const cat = conCaseras(CAT[ed], { clasesCaseras: [c] }), clase = cat.clases.find((x) => x.id === c.id)!;
    expect(gananciaDeNivel(clase, 3, { ...nadie(ed, c), clases: [{ clase: c.nombre, nivel: 2, casera: c.id }] }).mejora).toBe(true);
    const { p } = subido(ed, c, 3);
    expect(hoja(con(p), p).sentidos.map((s) => s.pies)).toContain(60);
    expect(de(p, 'Ojos rojos').compendioId).toBe('casera:sangre:o1');
    expect(p.niveles![1].d.elecciones!['Metamagia prestada']).toHaveLength(1);
  });
  it('multiclase con una del manual: cada una a su nivel', () => {
    const { p, cat } = subido(ed, sangre(), 3), guerrero = cat.clases.find((x) => x.ingles === 'Fighter')!;
    const q = nivelEnFicha(p, cat, guerrero, alAzar(cat, guerrero, 1, p), idsPrueba);
    expect(q.clases).toMatchObject([{ casera: 'casera:sangre', nivel: 3 }, { clase: 'Guerrero', nivel: 1 }]);
    expect(dadosGolpeDe(q)).toEqual([{ caras: 10, total: 4, usados: 0 }]);
    expect(recetaDe(con(q), q, de(q, 'Explosión carmesí'))!.opciones![0].dados).toBe('2d6+3');
  });
  it('una subclase casera en una clase del manual', () => {
    const s: SubclaseCasera = { id: 'casera:sub', nombre: 'Senda del cuervo', deClase: 'Barbarian', recursos: [{ id: 'plumas', nombre: 'Plumas', max: 'pb', recarga: 'Descanso largo' }], rasgos: [rasgo({ id: 'r', nivel: 3, nombre: 'Graznido', coste: 'Acción adicional', recurso: { id: 'plumas', coste: 1 }, acciones: [{ id: 'a', objetivo: 'yo', ataques: '1' }] })] };
    const p0 = { ...nadie(ed), subclasesCaseras: [s] }, cat = conCaseras(CAT[ed], p0);
    const r = subirHasta(cat, p0, cat.clases.find((x) => x.ingles === 'Barbarian')!, s.id, 5);
    expect(r.parado).toBeUndefined();
    const p = ajustarUsosPorNivel(con(r.p), r.p.id).personajes[0];
    expect(p.clases[0]).toMatchObject({ clase: 'Bárbaro', subclaseId: 'casera:sub', subclase: 'Senda del cuervo' });
    expect(de(p, 'Plumas').usosMax).toBe(3);
    expect(recetaDe(con(p), p, de(p, 'Graznido'))!.opciones![0].ataques).toBe(1);
  });
  it('da conjuros con sus usos y se van con el rasgo', () => {
    const x = CAT[ed].conjuros.find((c) => c.nombre === 'Shield')!;
    const c = sangre({ rasgos: [rasgo({ id: 'c', nivel: 1, nombre: 'Escudo vital', conjuros: [{ id: x.id, nombre: x.nombre, modo: 'usos', usos: 'pb', recarga: 'Descanso largo' }] })] });
    const { p, cat } = subido(ed, c, 5);
    expect(de(p, 'Shield')).toMatchObject({ usosMax: 3, conjuro: { innato: true } });
    const sin = guardarCasera(cat, p, { ...c, rasgos: [] }, id);
    expect(sin.habilidades!.some((h) => h.nombre === 'Shield' || h.nombre === 'Escudo vital')).toBe(false);
  });
});

describe('el equipo inicial de una clase homebrew', () => {
  it.each(['2014', '2024'] as Edicion[])('recibe el de la clase del manual que diga, con sus opciones, o ninguno (%s)', (ed) => {
    const con = sangre({ equipoComo: 'Wizard' }), cat = conCaseras(CAT[ed], { clasesCaseras: [con] }), mago = CAT[ed].clases.find((x) => x.ingles === 'Wizard')!;
    expect(claseDelEquipo(cat, con.id)).toBe(mago.id);
    expect(resolverEquipo(cat, con.id, undefined)).toEqual(resolverEquipo(cat, mago.id, undefined));
    expect(resolverEquipo(cat, con.id, undefined).falta.length).toBeGreaterThan(0);
    const sin = sangre(), cat2 = conCaseras(CAT[ed], { clasesCaseras: [sin] });
    expect(resolverEquipo(cat2, sin.id, undefined)).toEqual({ objetos: [], textos: [], oroPc: 0, falta: [] });
    expect(claseDelEquipo(CAT[ed], mago.id)).toBe(mago.id);
    // Y viaja al copiarla para otro
    expect(importarCasera(exportarCasera(con), id)).toMatchObject({ equipoComo: 'Wizard' });
  });
});

describe('cambiar la clase cuando ya se juega', () => {
  it.each(['2014', '2024'] as Edicion[])('al cambiar el dado de golpe, los PV quedan como si siempre hubiera tenido ese dado (%s)', (ed) => {
    const con12 = subido(ed, sangre({ dadoGolpe: 12 }), 5), con6 = subido(ed, sangre({ dadoGolpe: 6 }), 5), p = { ...con12.p, pvActual: con12.p.pvMax - 7 };
    const q = guardarCasera(con12.cat, p, sangre({ dadoGolpe: 6 }), id);
    expect([con12.p.pvMax - con6.p.pvMax, q.pvMax, q.pvActual]).toEqual([6 + 4 * 3, con6.p.pvMax, con6.p.pvMax - 7]);
    // Y bajar de nivel quita lo que ese nivel da ahora
    expect(q.niveles!.map((n) => n.pv)).toEqual(con6.p.niveles!.map((n) => n.pv));
    expect(guardarCasera(con12.cat, q, sangre({ dadoGolpe: 12 }), id).pvMax).toBe(con12.p.pvMax);
  });
  it('el dado de golpe nuevo respeta lo que se tiró, lo retocado a mano y a quien está a 0', () => {
    const { p, cat } = subido('2024', sangre({ dadoGolpe: 12 }), 3);
    const tirado = { ...p, pvMax: p.pvMax + 10, pvActual: 0, niveles: p.niveles!.map((n) => (n.nivel === 1 ? n : { ...n, d: { ...n.d, pv: n.nivel === 2 ? 3 : 12 }, pv: (n.nivel === 2 ? 3 : 12) + 3 })) };
    const q = guardarCasera(cat, tirado, sangre({ dadoGolpe: 8 }), id);
    // Nivel 1: 12 a 8; nivel 2: su 3 se queda; nivel 3: el 12 baja a 8
    expect([q.pvMax - tirado.pvMax, q.pvActual, q.niveles!.map((n) => n.d.pv)]).toEqual([-8, 0, [undefined, 3, 8].map((x, i) => (i ? x : tirado.niveles[0].d.pv))]);
    // Sin niveles apuntados (una ficha escrita a mano), por la media
    expect(guardarCasera(cat, { ...p, niveles: undefined }, sangre({ dadoGolpe: 8 }), id).pvMax).toBe(p.pvMax - 4 - 2 * 2);
  });
  it('pone al día lo que cambió, añade lo nuevo de niveles pasados y respeta lo editado a mano', () => {
    const c = sangre(), { p: p0, cat } = subido('2024', c, 5);
    const p = { ...p0, habilidades: p0.habilidades!.map((h) => (h.nombre === 'Garras' ? { ...h, descripcion: 'La mía' } : h.nombre === 'Gotas de sangre' ? { ...h, usos: 2 } : h)) };
    const n: ClaseCasera = { ...c, nombre: 'Hemomante', rasgos: [
      ...c.rasgos.filter((r) => r.id !== 'nota').map((r) => (r.id === 'garras' ? { ...r, nombre: 'Zarpas', ataques: [{ ...r.ataques![0], dado: '2d6' }] } : r)),
      rasgo({ id: 'nuevo', nivel: 2, nombre: 'Nuevo', pasivas: [{ objetivo: 'ca', valor: '1' }] }), rasgo({ id: 'lejos', nivel: 9, nombre: 'Lejos' }),
    ] };
    const q = guardarCasera(cat, p, n, id), nombres = q.habilidades!.map((h) => h.nombre);
    expect(q.clases[0].clase).toBe('Hemomante');
    expect(nombres).toEqual(expect.arrayContaining(['Zarpas', 'Nuevo']));
    expect(nombres).not.toContain('Olor a hierro');
    expect(nombres).not.toContain('Lejos');
    expect(de(q, 'Zarpas').descripcion).toBe('La mía');
    expect(hoja(con(q), q).naturales[0].dado).toBe('2d6');
    expect(de(q, 'Gotas de sangre').usos).toBe(2);
    expect(q.pvMax).toBe(p.pvMax);
    // Al bajar de nivel, lo añadido se va con el suyo
    const cat2 = conCaseras(CAT['2024'], q);
    let e = con(q);
    for (let i = 0; i < 4; i++) e = bajarNivel(e, q.id, cat2);
    expect(e.personajes[0].habilidades!.map((h) => h.nombre)).not.toContain('Nuevo');
    expect(e.personajes[0].clases[0]).toMatchObject({ nivel: 1, casera: c.id });
    expect(de(e.personajes[0], 'Gotas de sangre').usosMax).toBe(2);
  });
  it('nivel a nivel: se escribe el nivel al llegar a él y se gana en el acto', () => {
    const c = sangre({ modo: 'poco', rasgos: [], recursos: [] }), { p } = subido('2024', c, 1);
    const n = { ...c, rasgos: [rasgo({ id: 'dos', nivel: 2, nombre: 'Del dos' })] };
    const q = guardarCasera(CAT['2024'], p, n, id), cat = conCaseras(CAT['2024'], q);
    expect(q.habilidades!.some((h) => h.nombre === 'Del dos')).toBe(false);
    const r = subirNivel(con(q), q.id, cat, c.id, {}, id);
    expect(r.personajes[0].habilidades!.map((h) => h.nombre)).toContain('Del dos');
    expect(r.personajes[0].niveles!.at(-1)!.nuevos).toContain(de(r.personajes[0], 'Del dos').id);
  });
  it('rehacer un nivel vuelve a dar lo suyo', () => {
    const { p, cat } = subido('2024', sangre(), 5);
    const r = rehacerNivel(con(p), p.id, cat, 1, { pv: 3 }, id).personajes[0];
    expect(r.habilidades!.map((h) => h.nombre).sort()).toEqual(p.habilidades!.map((h) => h.nombre).sort());
    expect(r.pvMax).toBe(p.pvMax - 3);
  });
  it('guardar la ficha a mano no pierde que es casera, y viaja en cambiar-ficha', () => {
    const { p } = subido('2014', sangre(), 2), e = guardarPersonaje(con(p), { ...p, nombre: 'Otra' }, false);
    expect(e.personajes[0].clases[0].casera).toBe('casera:sangre');
    expect(e.personajes[0].clasesCaseras).toHaveLength(1);
    expect(fichaCambiada(con(nadie('2014')), con(p), p.id).campos).toHaveProperty('clasesCaseras');
  });
  it('una clase escrita a mano pasa a ser casera sin perder su nivel ni sus rasgos', () => {
    const mano = { ...nadie('2014'), clases: [{ clase: 'Cazador', nivel: 4 }], pvMax: 30, habilidades: [{ id: 'v', nombre: 'El mío', tipo: 'clase' as const, mecanica: 'texto' as const }] };
    const q = adoptarCasera(CAT['2014'], mano, 0, sangre(), id);
    expect(q.clases).toEqual([{ clase: 'Mago de sangre', nivel: 4, casera: 'casera:sangre' }]);
    expect(q.habilidades!.map((h) => h.nombre)).toEqual(expect.arrayContaining(['El mío', 'Garras', 'Gotas de sangre']));
    expect(q.pvMax).toBe(30);
  });
  it('no se quita la que se está usando', () => {
    const { p } = subido('2014', sangre(), 1);
    expect(motivoQuitarCasera(p, 'casera:sangre')).toBeTruthy();
    expect(quitarCasera(nadie('2014', sangre()), 'casera:sangre').clasesCaseras).toBeUndefined();
  });
});

describe('rasgos caseros sueltos y copias', () => {
  it('un rasgo suelto cuenta el nivel del personaje, en cualquier clase', () => {
    const { p } = subido('2024', sangre(), 4);
    const h: HabilidadPj = { id: 's', nombre: 'Bendición', tipo: 'homebrew', mecanica: 'texto', casero: { pasivas: [{ objetivo: 'ca', valor: 'nivel/2' }], golpes: [{ id: 'g', cuando: 'impacto', dados: '1d4', tipoDano: 'fuego' }], respuestas: [{ tirada: 'salvacion', de: 'mia', pieza: 'sumar', cantidad: '1d4+pb', reaccion: true }] } };
    const q = { ...p, habilidades: [...p.habilidades!, h] }, r = ajustarUsosPorNivel(con(q), q.id).personajes[0];
    expect(hoja(con(r), r).ca.total).toBe(hoja(con(p), p).ca.total + 2);
    expect(de(r, 'Bendición').mecanicas).toEqual([expect.objectContaining({ tipo: 'respuesta', cantidad: '1d4+2' })]);
    expect(recetaDe(con(r), r, de(r, 'Bendición'))).toBeNull();
  });
  it('se exporta, se importa con ids nuevos y lo roto no entra', () => {
    const c = sangre({ subclases: [{ id: 'casera:s1', nombre: 'Coágulo', rasgos: [] }] }), x = importarCasera(exportarCasera(c), id) as ClaseCasera;
    expect(x).toMatchObject({ nombre: c.nombre, dadoGolpe: 10, sinArmadura: 'con', recursos: c.recursos });
    expect(x.id).not.toBe(c.id);
    expect(x.subclases![0].id).not.toBe('casera:s1');
    expect(faltaEnCasera(x)).toEqual([]);
    for (const t of ['', '{}', '[1]', '{"que":"cofre-homebrew"}']) expect(() => importarCasera(t, id)).toThrow();
    expect(() => importarCasera(JSON.stringify({ que: 'cofre-homebrew', clase: { nombre: 3, rasgos: [{ acciones: [{ dados: 5 }] }, 'x'], mejoras: 'no' } }), id)).toThrow(/rota/);
    expect(copiaDeCasera(c, id).id).not.toBe(c.id);
  });
  it('dice lo que falta', () => {
    expect(faltaEnCasera(sangre({ nombre: '' }))[0]).toMatch(/nombre/);
    expect(faltaEnCasera(sangre(), ['mago de SANGRE'])[0]).toMatch(/Ya hay otra/);
    expect(faltaEnCasera(sangre({ recursos: [] })).join()).toMatch(/recurso/);
    expect(faltaEnCasera(sangre({ elecciones: [{ id: 'a', nombre: 'E', porNivel: { 1: 2 }, opciones: [] }] })).join()).toMatch(/solo tiene 0/);
    const cat = conCaseras(CAT['2014'], { clasesCaseras: [sangre()] });
    expect(faltaEnNivel(cat, gananciaDeNivel(cat.clases.find((c) => c.id === 'casera:sangre')!, 1), {})).toEqual([]);
  });
  it('un ataque sin nombre lleva el del rasgo, y llamarse «Colmillos» no cambia el puñetazo', () => {
    const colmillos = rasgo({ id: 'c', nivel: 1, nombre: 'Colmillos', ataques: [{ id: 'a', nombre: '', dado: '1d8', tipoDano: 'necrótico', cars: ['fue'] }] });
    const { p } = subido('2014', sangre({ rasgos: [colmillos], recursos: [] }), 1);
    expect(de(p, 'Colmillos').mecanicas).toMatchObject([{ tipo: 'arma', nombre: 'Colmillos', dado: '1d8' }]);
    const eq = { conArmadura: false, conEscudo: false, manosLibres: true };
    expect(reglasDesarmado(p, '2014', eq)).toEqual(reglasDesarmado({ ...p, habilidades: [] }, '2014', eq));
  });
  it.each(['2014', '2024'] as Edicion[])('gastar los puntos que quieras va contra quien se elija, un dado por punto (%s)', (ed) => {
    const r = conPieza(rasgo({ id: 'p', nivel: 1, nombre: 'P', usos: { max: '5', recarga: 'largo' } }), PIEZAS_CASERAS.find((x) => x.id === 'puntos')!, 'a');
    const { p } = subido(ed, sangre({ rasgos: [r], recursos: [] }), 1), e = con(p), h = de(p, 'P'), otro = e.personajes[1];
    expect(recetaDe(e, p, h)!.opciones![0]).toMatchObject({ marca: true, libre: true, lema: '1d6 radiante por cada punto' });
    const x = prepararRasgo(e, { personajeId: p.id, habilidadId: h.id, criaturas: [otro.id], puntos: 3 }, {}, () => 4);
    expect(x.ok && x.plan.tirada?.dados.map((d) => d.valor)).toEqual([4, 4, 4]);
    const d = x.ok ? aplicarRasgo(e, x.plan) : e;
    expect([de(d.personajes[0], 'P').usos, d.personajes[1].pvActual]).toEqual([2, otro.pvActual - 12]);
    expect(prepararRasgo(e, { personajeId: p.id, habilidadId: h.id, puntos: 3 }, {}, () => 4).ok).toBe(false);
  });
  it('lo que hace al impactar va también con sus ataques propios, no solo con armas', () => {
    const pon = (id: string) => conPieza(rasgo({ id, nivel: 1, nombre: id }), PIEZAS_CASERAS.find((x) => x.id === id)!, id);
    const { p } = subido('2024', sangre({ rasgos: [pon('ataque'), pon('golpe')], recursos: [] }), 1);
    expect(hoja(con(p), p).naturales[0].efectos).toMatchObject([{ nombre: 'golpe', disparo: 'impacto', salvacion: { car: 'fue', alFallar: 'derribado' } }]);
  });
  it.each(['2014', '2024'] as Edicion[])('si da, pide sola su salvación y deja la condición a quien la falla; sin salvación, la deja ya (%s)', (ed) => {
    const golpea = (g: GolpeCasero, valor = 11, da = true) => {
      const { p } = subido(ed, sangre({ rasgos: [conPieza(rasgo({ id: 'ataque', nivel: 1, nombre: 'Garras' }), PIEZAS_CASERAS.find((x) => x.id === 'ataque')!, 'a'), rasgo({ id: 'g', nivel: 1, nombre: 'Derribo', golpes: [g] })], recursos: [] }), 1);
      const e = con(p), otro = e.personajes[1], a = hoja(e, p).naturales[0], quien = { rol: { tipo: 'dm' as const }, actor: 'DM' };
      const tirada = { id: 't', fecha: 1, quien: p.id, nombre: p.nombre, estilo: {}, dados: [{ tipo: 'd20', valor }], modificador: 5, motivo: 'Garras · ataque' };
      const entrada = { id: 'atq', fecha: 1, autor: p.nombre, quien: p.id, tipo: 'tirada', tirada, objetivos: [otro.id], ataque: { personajeId: p.id, objetoId: a.objeto.id, ranura: a.ranura, indice: a.indice }, efectos: a.efectos };
      const r = aplicarAccion(e, { tipo: 'anotar-tirada', entrada, tirada, id: 'a1', fecha: 1, quien } as unknown as Accion);
      const f = valor === 20 ? r : aplicarAccion(r, { tipo: 'confirmar-impacto', entrada: { id: 'imp', fecha: 2, autor: 'DM', tipo: 'impacto', respondeA: 'atq', impacta: da }, id: 'a2', fecha: 2, quien } as unknown as Accion);
      const x = f.registro!.find((y) => y.id === 'atq') as Extract<EntradaRegistro, { tipo: 'tirada' }>, y = f.registro!.find((z) => z.id === 'atq-impacto') as Extract<EntradaRegistro, { tipo: 'lanzamiento' }> | undefined;
      return { f, otro, efectos: x.efectos ?? [], pendiente: y?.lanzamiento.objetivos[0].pendiente, condiciones: f.personajes[1].condiciones ?? [] };
    };
    const salva: GolpeCasero = { id: 'x', cuando: 'impacto', salvacion: { car: 'fue', cd: '14' }, condicion: 'derribado' };
    const r = golpea(salva);
    expect(r.pendiente).toMatchObject({ tipo: 'salvacion', car: 'fue', cd: 14 });
    expect([r.efectos, r.condiciones.includes('Derribado')]).toEqual([[], false]);
    const falla = resolverPendiente(r.f, 'atq-impacto', r.otro.id, { salvacion: { total: 3, supera: false } } as unknown as Parameters<typeof resolverPendiente>[3]);
    expect(falla.personajes[1].condiciones).toContain('Derribado');
    expect(golpea(salva, 11, false).pendiente).toBeUndefined();
    // Sin salvación, ya; con daño, sus dados siguen en la tarjeta del ataque
    expect(golpea({ ...salva, salvacion: undefined }).condiciones).toContain('Derribado');
    expect(golpea({ ...salva, dados: '1d6', tipoDano: 'veneno' }).efectos).toMatchObject([{ tipo: 'dano', formula: '1d6', descripcion: 'Si supera la salvación, no le afecta.' }]);
    // Lo de un crítico, solo con un crítico
    expect(golpea({ ...salva, cuando: 'critico' }).pendiente).toBeUndefined();
    expect(golpea({ ...salva, cuando: 'critico' }, 20).pendiente).toBeDefined();
  });
  it.each(PIEZAS_CASERAS.map((x) => [x.nombre, x] as const))('la pieza «%s» vale tal cual', (_n, x) => {
    const r = conPieza(rasgo({ id: 'p', nivel: 1, nombre: 'P' }), x, 'a');
    expect(motivoRasgoCasero(r)).toBeNull();
    const { p } = subido('2024', sangre({ rasgos: [r], recursos: [] }), 1);
    const h = de(p, 'P'), receta = recetaDe(con(p), p, h);
    // La respuesta a una tirada salta sola y además tiene su botón, por si se usa a mano
    expect(!!receta).toBe(x.grupo === 'usar' || x.id === 'respuesta');
    if (receta) expect(receta.opciones![0].lema).toBeTruthy();
    if (x.grupo === 'solo') expect(modsHabilidades(p).some((m) => m.origen === 'P')).toBe(true);
  });
});

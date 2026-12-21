import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import bestias from '../data/criaturas/bestias.json';
import manual from '../data/criaturas/manual.json';
import hechizos from '../data/compendio/hechizos.json';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe, danarActor, instancia, plantillaDe } from './actor';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { fichaParaBestiario, type EntradaCriatura } from './compendioCriaturas';
import { cambiarAutomatismo } from './automatismos';
import { ataquesPorAccion } from './economia';
import { prepararInstancias } from './encuentro';
import { hoja } from './hoja';
import { motivoNoLanzar, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { modosDe, conModo } from './modosConjuro';
import { migrar } from './objetos';
import { formaConjuroDe, formasDeConjuro, transformadosPor, type Transformacion } from './polimorfar';
import { crearEntrada } from './registro';
import { conTransformacion, transformacionDe } from './transformaciones';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { concentracionDe, quitarEfecto } from './uso';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const TODAS = [...bestias, ...manual] as unknown as EntradaCriatura[];
const de = (clave: string) => TODAS.find((x) => x.clave === clave)!;
const conjuro = (id: string): HabilidadPj => ({ ...rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.id === `conjuro:${id}`)!, 'cj'), id: 'cj' });
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

const base0 = migrar(estadoInicial());
const [MAGO, AMIGO] = base0.personajes.map((p) => p.id);

/** Una maga con el conjuro, un guerrero de nivel 8 y un ogro (o la criatura que se diga) en la mesa. */
function mesa(id: string, criatura = 'ogre|mm'): { e: Estado; h: HabilidadPj; ogro: string } {
  const h = conjuro(id);
  const pj = (p: Personaje, x: Partial<Personaje>): Personaje => ({ ...p, condiciones: [], agotamiento: 0, efectos: [], fue: 10, des: 10, con: 14, int: 10, sab: 10, car: 10, pvMax: 40, pvActual: 40, pvTemporales: 0, ...x });
  let e: Estado = {
    ...base0, objetos: [], encuentro: undefined,
    personajes: [
      pj(base0.personajes[0], { clases: [{ clase: 'Mago', nivel: 17 }], int: 20, espaciosMax: [4, 3, 3, 3, 3, 1, 1, 1, 1], espaciosUsados: [], habilidades: [h] }),
      pj(base0.personajes[1], { clases: [{ clase: 'Guerrero', nivel: 8 }], fue: 18, competencias: { salvaciones: ['fue', 'con'], habilidades: ['atletismo'] }, habilidades: [{ id: 'ea', nombre: 'Extra Attack' }], pvActual: 30 }),
      ...base0.personajes.slice(2),
    ],
  } as Estado;
  e = hacer(e, { tipo: 'crear-criatura', datos: fichaParaBestiario(de(criatura)) } as CuerpoAccion);
  const r = prepararInstancias(e, e.bestiario!.at(-1)!.id, 1, { idBase: 'i' });
  if (!r.ok) throw new Error(r.motivo);
  e = hacer(e, { tipo: 'crear-instancias', instancias: r.instancias });
  return { e, h, ogro: r.instancias[0].id };
}
const forma = (h: HabilidadPj, clave: string, modo?: string) => formaConjuroDe(de(clave), transformacionDe(conModo(h, modo))!);
function lanzar(e: Estado, h: HabilidadPj, el: Partial<EleccionLanzamiento>, cara = 1): Estado {
  const r = prepararLanzamiento(e, { lanzadorId: MAGO, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => cara);
  if (!r.ok) throw new Error(r.motivo);
  return hacer(e, { tipo: 'lanzar-hechizo', plan: r.plan, ...(r.plan.tarjeta ? { entrada: crearEntrada({ autor: 'x', quien: MAGO, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }) } : {}) });
}
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const sinPedir = (e: Estado) => cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false);
const dano = (e: Estado, id: string, n: number) => hacer(e, { tipo: 'cambiar-pv', personajeId: id, delta: -n } as CuerpoAccion);

describe('los conjuros que transforman', () => {
  it('están los nueve del compendio, sin la nota de «para la mesa»', () => {
    const suyos = (hechizos as unknown as EntradaConjuro[]).filter((x) => /^(mass polymorph|true polymorph|polymorph|animal shapes|shapechange)$/i.test(x.nombre));
    expect(suyos).toHaveLength(9);
    for (const x of suyos) {
      const h = conTransformacion(rasgoDeEntrada(x, 'x'));
      expect(!!transformacionDe(h) || modosDe(h).length === 3, x.id).toBe(true);
      expect(h.conjuro?.pendiente, x.id).toBeUndefined();
      expect(conTransformacion(h)).toEqual(h);
    }
    const otro = conjuro('fireball');
    expect(conTransformacion(otro)).toBe(otro);
  });

  it('ofrecen lo que toca: bestias hasta su desafío, Grande y 4 en Formas animales, sin constructos en Cambio de forma', () => {
    const t = (id: string): Transformacion => transformacionDe(conTransformacion(conjuro(id)))!;
    const poli = formasDeConjuro(TODAS, t('polymorph'), 8);
    expect(poli.map((x) => x.clave)).toContain('tyrannosaurus rex|mm');
    expect(poli.every((x) => x.ficha.tipo === 'Bestia')).toBe(true);
    expect(formasDeConjuro(TODAS, t('polymorph'), 7).map((x) => x.clave)).not.toContain('tyrannosaurus rex|mm');
    const anim = formasDeConjuro(TODAS, t('animal-shapes'), 4);
    expect(anim.length).toBeGreaterThan(50);
    expect(anim.some((x) => /Enorme|Gargantuesco/.test(x.ficha.tamano ?? ''))).toBe(false);
    const cambio = formasDeConjuro(TODAS, t('shapechange'), 17);
    expect(cambio.some((x) => x.ficha.tipo === 'Dragón')).toBe(true);
    expect(cambio.some((x) => /Constructo|Muerto viviente/.test(x.ficha.tipo ?? ''))).toBe(false);
  });
});

describe('Polimorfar sobre un personaje', () => {
  it('2014: PV y características de la bestia, sin sus rasgos; el daño que sobra le llega y el conjuro se acaba', () => {
    const { e, h } = mesa('polymorph');
    let x = lanzar(e, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'giant ape|mm') } });
    const p = pj(x, AMIGO), hj = hoja(x, p);
    expect(p.pvActual).toBe(157);
    expect(hj.pvMax.total).toBe(157);
    expect([hj.car.fue.total, hj.car.int.total, hj.car.sab.total]).toEqual([23, 7, 12]);
    expect(hj.competencia.total).toBe(3);
    expect(hj.salvaciones.fue.total).toBe(6);
    expect(ataquesPorAccion(x, AMIGO)).toBe(2);
    expect(hj.naturales.length).toBeGreaterThan(0);
    expect(motivoNoLanzar(x, { lanzadorId: AMIGO, hechizo: h, nivel: 4, objetivos: [] })).toMatch(/Convertido en/);
    expect(concentracionDe(x, MAGO)).toBe('Polymorph');
    x = dano(x, AMIGO, 167);
    expect(pj(x, AMIGO).forma).toBeUndefined();
    expect(pj(x, AMIGO).pvActual).toBe(20);
    expect(concentracionDe(x, MAGO)).toBeNull();
  });

  it('al perder la concentración vuelve con los PV que tenía', () => {
    const { e, h } = mesa('polymorph');
    let x = lanzar(e, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'giant ape|mm') } });
    x = dano(x, AMIGO, 50);
    x = hacer(x, { tipo: 'terminar-concentracion', personajeId: MAGO } as CuerpoAccion);
    expect(pj(x, AMIGO).forma).toBeUndefined();
    expect(pj(x, AMIGO).pvActual).toBe(30);
    expect(hoja(x, pj(x, AMIGO)).pvMax.total).toBe(hoja(e, pj(e, AMIGO)).pvMax.total);
  });

  it('2024: conserva sus PV y gana temporales; al quedarse sin ellos vuelve, y lo que sobra va a sus PV', () => {
    const { e, h } = mesa('polymorph-2024');
    const x = lanzar(e, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'giant ape|xmm') } });
    expect([pj(x, AMIGO).pvActual, pj(x, AMIGO).pvTemporales]).toEqual([30, 168]);
    expect(hoja(x, pj(x, AMIGO)).pvMax.total).toBe(hoja(e, pj(e, AMIGO)).pvMax.total);
    const caido = dano(x, AMIGO, 173);
    expect(pj(caido, AMIGO).forma).toBeUndefined();
    expect(pj(caido, AMIGO).pvActual).toBe(25);
    // Si acaba antes, los temporales que queden se van
    const ef = pj(x, AMIGO).efectos!.find((y) => y.forma)!;
    const fin = hacer(x, { tipo: 'quitar-efecto', personajeId: AMIGO, efectoId: ef.id } as CuerpoAccion);
    expect(pj(fin, AMIGO).pvTemporales ?? 0).toBe(0);
    expect(concentracionDe(fin, MAGO)).toBeNull();
  });

  it('lanzarlo otra vez sobre el mismo lo cambia de forma sin perder sus PV', () => {
    const { e, h } = mesa('polymorph');
    let x = lanzar(e, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'giant ape|mm') } });
    x = lanzar(x, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'wolf|mm') } });
    expect(pj(x, AMIGO).forma?.ficha.nombre).toBe('Wolf');
    expect(pj(x, AMIGO).forma?.pvPropio).toBe(30);
  });
});

describe('Polimorfar sobre una criatura', () => {
  it('si falla, pasa a ser la bestia con su ficha y sus PV; al volver, los suyos menos lo que sobra', () => {
    const { e: e0, h, ogro } = mesa('polymorph');
    const e = sinPedir(e0);
    const pv = instancia(e, ogro)!.pvActual;
    const listo = { ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos: [{ id: 'b', nombre: 'Bendición', modificadores: [{ objetivo: 'salv:todas' as const, valor: 5 }], duracion: { tipo: 'indefinida' as const } }] })) };
    const el = { criaturas: [ogro], formas: { [ogro]: forma(h, 'rat|mm') } };
    expect(instancia(lanzar(listo, h, el, 20), ogro)!.forma).toBeUndefined();
    const x = lanzar(e, h, el);
    const a = actorDe(x, ogro)!;
    expect([a.pvActual, a.pvMax, a.ca, a.tamano]).toEqual([1, 1, 10, 'diminuto']);
    expect(plantillaDe(x, instancia(x, ogro)!)?.nombre).toBe('Rat');
    const y = danarActor(x, ogro, 6).estado;
    expect(instancia(y, ogro)!.forma).toBeUndefined();
    expect([instancia(y, ogro)!.pvActual, instancia(y, ogro)!.pvMax]).toEqual([pv - 5, pv]);
    const z = hacer(x, { tipo: 'terminar-concentracion', personajeId: MAGO } as CuerpoAccion);
    expect([instancia(z, ogro)!.pvActual, instancia(z, ogro)!.pvMax]).toEqual([pv, pv]);
  });

  it('con «cada uno tira su salvación», se transforma al fallarla', () => {
    const { e, h, ogro } = mesa('polymorph-2024');
    const x = lanzar(e, h, { criaturas: [ogro], formas: { [ogro]: forma(h, 'rat|xmm') } });
    expect(instancia(x, ogro)!.forma).toBeUndefined();
    const entradaId = x.registro!.find((y) => y.tipo === 'lanzamiento')!.id;
    const y = hacer(x, { tipo: 'salvar-pendiente', entradaId, actorId: ogro, salvacion: { car: 'sab', cd: 19, total: 3, supera: false, dados: [3], mod: 0 } } as never);
    expect(instancia(y, ogro)!.forma?.ficha.nombre).toBe('Rat');
    expect(instancia(y, ogro)!.pvTemporales).toBe(1);
  });

  it('no pasa de su desafío, y en 2014 no afecta a un cambiaformas', () => {
    const { e, h, ogro } = mesa('polymorph');
    expect(motivoNoLanzar(e, { lanzadorId: MAGO, hechizo: h, nivel: 4, objetivos: [], criaturas: [ogro] })).toMatch(/Elige en qué/);
    expect(motivoNoLanzar(e, { lanzadorId: MAGO, hechizo: h, nivel: 4, objetivos: [], criaturas: [ogro], formas: { [ogro]: forma(h, 'giant ape|mm') } })).toMatch(/desafío 2/);
    const w = mesa('polymorph', 'werewolf|mm');
    expect(motivoNoLanzar(w.e, { lanzadorId: MAGO, hechizo: w.h, nivel: 4, objetivos: [], criaturas: [w.ogro], formas: { [w.ogro]: forma(w.h, 'rat|mm') } })).toMatch(/cambiaformas/);
  });
});

describe('los demás', () => {
  it('Cambio de forma: conserva la mente, los rasgos y los conjuros, y deja cambiar de forma', () => {
    const { e, h } = mesa('shapechange');
    let x = lanzar(e, h, { formas: { [MAGO]: forma(h, 'young red dragon|mm') } });
    const hj = hoja(x, pj(x, MAGO));
    expect([hj.car.int.total, hj.car.fue.total, hj.competencia.total]).toEqual([20, 23, 6]);
    expect(motivoNoLanzar(x, { lanzadorId: MAGO, hechizo: conjuro('fireball'), nivel: 3, objetivos: [] }) ?? '').not.toMatch(/no se pueden lanzar/);
    x = hacer(x, { tipo: 'cambiar-forma', lanzadorId: MAGO, formas: { [MAGO]: forma(h, 'wolf|mm') } });
    expect(pj(x, MAGO).forma?.ficha.nombre).toBe('Wolf');
    expect(hoja(x, pj(x, MAGO)).pvMax.total).toBe(11);
    expect(transformadosPor(x, MAGO, { id: 'cambio' })).toHaveLength(1);
    x = hacer(x, { tipo: 'terminar-concentracion', personajeId: MAGO } as CuerpoAccion);
    expect(pj(x, MAGO).pvActual).toBe(40);
  });

  it('Formas animales: a varios, cada uno la suya; uno vuelve sin acabar con los demás', () => {
    const { e, h } = mesa('animal-shapes');
    let x = lanzar(e, h, { objetivos: [MAGO, AMIGO], formas: { [MAGO]: forma(h, 'wolf|mm'), [AMIGO]: forma(h, 'brown bear|mm') } });
    expect([pj(x, MAGO).forma?.ficha.nombre, pj(x, AMIGO).forma?.ficha.nombre]).toEqual(['Wolf', 'Brown Bear']);
    expect(hoja(x, pj(x, MAGO)).car.int.total).toBe(20);
    x = dano(x, AMIGO, 500 - 460);
    expect(pj(x, AMIGO).forma).toBeUndefined();
    expect(pj(x, MAGO).forma?.ficha.nombre).toBe('Wolf');
  });

  it('Polimorfar verdadero: en otra criatura se transforma; con un objeto lo lleva la mesa', () => {
    const { e, h, ogro } = mesa('true-polymorph');
    expect(modosDe(h).map((m) => m.nombre)).toEqual(['Criatura en criatura', 'Criatura en objeto', 'Objeto en criatura']);
    const x = lanzar(sinPedir(e), h, { modo: 'Criatura en criatura', criaturas: [ogro], formas: { [ogro]: forma(h, 'rat|mm', 'Criatura en criatura') } });
    expect(instancia(x, ogro)!.forma?.conjuro?.id).toBe('verdadero');
    const y = lanzar(sinPedir(e), h, { modo: 'Criatura en objeto', criaturas: [ogro] });
    expect(instancia(y, ogro)!.forma).toBeUndefined();
  });

  it('quitar el efecto y sincronizar es estable: repetir una acción no transforma dos veces', () => {
    const { e, h } = mesa('polymorph');
    const x = lanzar(e, h, { criaturas: [AMIGO], voluntarios: [AMIGO], formas: { [AMIGO]: forma(h, 'giant ape|mm') } });
    const y = hacer(x, { tipo: 'pasar-tiempo', segundos: 600 } as never);
    expect(pj(y, AMIGO).forma?.pvPropio).toBe(30);
    expect(pj(hacer(x, { tipo: 'pasar-tiempo', segundos: 3600 } as never), AMIGO).forma).toBeUndefined();
    expect(quitarEfecto(x, MAGO, pj(x, MAGO).efectos![0].id).personajes.find((p) => p.id === AMIGO)!.efectos).toEqual([]);
  });
});

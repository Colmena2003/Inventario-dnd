import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import bestias from '../data/criaturas/bestias.json';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import type { EntradaCriatura } from './compendioCriaturas';
import { ataquesPorAccion, economiaDe } from './economia';
import { ataqueFormaMagico, EFECTO_FORMA, habilidadesDeForma, usosForma } from './formaSalvaje';
import { crearTirada } from './dados';
import { FORMAS_RECOMENDADAS, formaDeEntrada, formasDisponibles, limiteDruida, motivoConocidas, pagaConForma, siguienteLimite, usosFormaDe } from './formasDruida';
import { hoja } from './hoja';
import { motivoNoLanzar } from './lanzamiento';
import { migrar } from './objetos';
import { recetaDe } from './rasgosAuto';
import { prepararDescanso } from './descanso';
import { esAccionDeBarra } from './barraMano';
import type { Edicion } from './ediciones';
import type { Estado, HabilidadPj, Personaje, PuestoIniciativa } from './tipos';

const BESTIAS = bestias as unknown as EntradaCriatura[];
const bestia = (clave: string) => BESTIAS.find((x) => x.clave === clave)!;

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Mérida' };
const otro: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Rapunzel' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = jug) => aplicarAccion(e, accion(c, q));

const WS: HabilidadPj = { id: 'ws', nombre: 'Wild Shape', descripcion: 'Forma salvaje' };

/** Mérida, druida de ese nivel y esa edición (20 PV, SAB 16, FUE 8), con Forma salvaje en su ficha. */
function druida(ed: Edicion, nivel: number, extra: Partial<Personaje> = {}): Estado {
  return {
    ...e0,
    personajes: e0.personajes.map((p) => (p.id !== pj1.id ? p : {
      ...p, nombre: 'Mérida', edicion: ed, clases: [{ clase: 'Druida', nivel }], pvActual: 20, pvMax: 20, pvTemporales: undefined,
      fue: 8, des: 12, con: 12, int: 10, sab: 16, car: 10, tamano: 'mediano' as const, velocidad: 30, espacio: undefined, efectos: [], condiciones: [], agotamiento: 0, saciedad: 7,
      habilidades: [WS], ...extra,
    })),
    objetos: e0.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === pj1.id)),
  };
}
const yo = (e: Estado) => e.personajes.find((p) => p.id === pj1.id)!;
const transformarse = (e: Estado, clave: string, q: Quien = jug) =>
  hacer(e, { tipo: 'forma-salvaje', personajeId: pj1.id, habilidadId: 'ws', forma: formaDeEntrada(bestia(clave), yo(e).edicion!, 'ws') }, q);
const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const enCombate = (e: Estado) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }, dm), { tipo: 'empezar-combate' }, dm);

describe('Forma salvaje: usos y barra', () => {
  it('usos por edición y nivel', () => {
    expect(usosForma(2, '2014')).toBe(2);
    expect(usosForma(20, '2014')).toBe(99);
    expect([2, 6, 17].map((n) => usosForma(n, '2024'))).toEqual([2, 3, 4]);
  });

  it('la receta le pone sus usos y su recarga, y va en la barra aunque la ficha no traiga contador', () => {
    const e = druida('2024', 6);
    expect(recetaDe(e, yo(e), WS)?.usos).toEqual({ max: 3, recarga: 'Descanso corto (recupera 1)' });
    expect(recetaDe(druida('2014', 4), yo(druida('2014', 4)), WS)?.usos).toEqual({ max: 2, recarga: 'Descanso corto' });
    expect(esAccionDeBarra(WS)).toBe(true);
    expect(esAccionDeBarra({ id: 'x', nombre: 'Wild Shape Improvement' })).toBe(false);
  });
});

describe('Forma salvaje 2014', () => {
  it('lobo: sus FUE, DES y CON, su CA, su velocidad, sus PV y su mordisco con derribo', () => {
    const e = transformarse(druida('2014', 2), 'wolf|mm');
    const p = yo(e);
    expect(p.forma?.clave).toBe('wolf|mm');
    expect(p.forma?.pvPropio).toBe(20);
    expect(p.pvActual).toBe(11);
    expect(p.habilidades![0].usos).toBe(1);
    const h = hoja(e, p);
    expect([h.car.fue.total, h.car.des.total, h.car.con.total, h.car.sab.total]).toEqual([12, 15, 12, 16]);
    expect(h.ca.total).toBe(13);
    expect(h.pvMax.total).toBe(11);
    expect(h.velocidad.caminar.total).toBe(40);
    // Sin sus armas; el mordisco: +4 (DES 15 y la competencia del lobo), 2d4+2, y derriba con salvación de FUE CD 11
    expect(h.ataques).toEqual([]);
    expect(h.naturales).toHaveLength(1);
    const mordisco = h.naturales[0];
    expect([mordisco.bono.total, mordisco.dano, mordisco.tipo]).toEqual([4, '2d4+2', 'perforante']);
    expect(mordisco.efectos?.[0]).toMatchObject({ disparo: 'impacto', tipo: 'salvacion', condicion: 'derribado', salvacion: { car: 'fue', cd: 11 } });
    // Percepción: la del lobo (+3) es mejor que la suya con SAB 16 sin competencia (+3): se queda igual; Sigilo +4 del lobo
    expect(h.habilidades.sigilo.total).toBe(4);
    // El token del tablero es el del lobo
    expect(actorDe(e, pj1.id)?.tokenUrl).toBe(bestia('wolf|mm').ficha.tokenUrl);
    expect(p.efectos?.find((x) => x.nombre === EFECTO_FORMA)?.duracion).toEqual({ tipo: 'tiempo', segundos: 3600 });
  });

  it('a nivel 2 no puede tomar bestias que nadan o vuelan, ni de VD mayor de 1/4', () => {
    const e = druida('2014', 2);
    const claves = formasDisponibles(BESTIAS, yo(e), '2014', '2014').map((x) => x.clave);
    expect(claves).toContain('wolf|mm');
    expect(claves).not.toContain('brown bear|mm');
    expect(claves).not.toContain('giant eagle|mm');
    expect(claves.every((c) => BESTIAS.find((x) => x.clave === c)!.edicion === '2014')).toBe(true);
    expect(() => transformarse(e, 'brown bear|mm')).toThrow(/no es una forma/);
  });

  it('el daño que sobra al llegar a 0 pasa a su forma normal, sin caer inconsciente', () => {
    let e = transformarse(druida('2014', 2), 'wolf|mm');
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -15 }, dm);
    const p = yo(e);
    expect(p.forma).toBeUndefined();
    expect(p.pvActual).toBe(16);
    expect(p.condiciones).not.toContain('Inconsciente');
    expect((p.efectos ?? []).some((x) => x.nombre === EFECTO_FORMA)).toBe(false);
  });

  it('si el daño que sobra le deja a 0, cae como siempre', () => {
    let e = transformarse(druida('2014', 2), 'wolf|mm');
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -31 }, dm);
    expect(yo(e).pvActual).toBe(0);
    expect(yo(e).forma).toBeUndefined();
  });

  it('el daño que no lo tumba se queda en la bestia; al volver con su adicional recupera sus PV', () => {
    let e = enCombate(transformarse(druida('2014', 2), 'wolf|mm'));
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -5 }, dm);
    expect(yo(e).pvActual).toBe(6);
    e = hacer(e, { tipo: 'forma-salvaje', personajeId: pj1.id, habilidadId: 'ws', forma: null });
    expect(yo(e).pvActual).toBe(20);
    expect(economiaDe(e, pj1.id).adicional).toBe(true);
  });

  it('transformarse en combate gasta su acción (Círculo de la Luna: su adicional)', () => {
    expect(economiaDe(transformarse(enCombate(druida('2014', 2)), 'wolf|mm'), pj1.id).accion).toBe(true);
    const luna = druida('2014', 2, { clases: [{ clase: 'Druida', nivel: 2, subclase: 'Circle of the Moon' }] });
    const e = transformarse(enCombate(luna), 'brown bear|mm');
    expect(economiaDe(e, pj1.id)).toMatchObject({ adicional: true });
    expect(economiaDe(e, pj1.id).accion).toBeUndefined();
    // El oso: su Ataque múltiple da dos ataques con la acción de Atacar
    expect(ataquesPorAccion(e, pj1.id)).toBe(2);
  });

  it('el elemental de la Luna (nivel 10) gasta dos usos', () => {
    const e = transformarse(druida('2014', 10, { clases: [{ clase: 'Druida', nivel: 10, subclase: 'Circle of the Moon' }] }), 'air elemental|mm');
    expect(yo(e).habilidades![0].usos).toBe(0);
    expect(hoja(e, yo(e)).velocidad.volar.total).toBe(90);
  });

  it('se acaba sola al pasar sus horas (vuelve con sus PV)', () => {
    let e = transformarse(druida('2014', 2), 'wolf|mm');
    e = hacer(e, { tipo: 'pasar-tiempo', segundos: 3600 }, dm);
    expect(yo(e).forma).toBeUndefined();
    expect(yo(e).pvActual).toBe(20);
  });

  it('un descanso largo transformado le devuelve a su forma con toda su vida', () => {
    let e = transformarse(druida('2014', 2, { pvActual: 9 }), 'wolf|mm');
    e = hacer(e, { tipo: 'descansar', plan: prepararDescanso(e, [pj1.id], 'largo') }, dm);
    expect(yo(e).forma).toBeUndefined();
    expect(yo(e).pvActual).toBe(20);
    expect(yo(e).habilidades![0].usos).toBe(2);
  });

  it('no puede lanzar conjuros transformado', () => {
    const conjuro: HabilidadPj = { id: 'c1', nombre: 'Curar heridas', conjuro: { nivel: 1, escuela: 'evocación' } as HabilidadPj['conjuro'] };
    const e = transformarse(druida('2014', 2, { habilidades: [WS, conjuro] }), 'wolf|mm');
    expect(motivoNoLanzar(e, { lanzadorId: pj1.id, hechizo: conjuro, nivel: 1, objetivos: [pj1.id] } as Parameters<typeof motivoNoLanzar>[1])).toMatch(/forma salvaje/);
  });

  it('sin usos no se transforma; quedar inconsciente le devuelve a su forma', () => {
    const sinUsos = druida('2014', 2, { habilidades: [{ ...WS, usos: 0, usosMax: 2 }] });
    expect(() => transformarse(sinUsos, 'wolf|mm')).toThrow(/usos/);
    let e = transformarse(druida('2014', 2), 'wolf|mm');
    e = hacer(e, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['Inconsciente'] }, dm);
    expect(yo(e).forma).toBeUndefined();
  });

  it('solo su jugador (o el Máster) lo transforma', () => {
    const e = druida('2014', 2);
    const c: CuerpoAccion = { tipo: 'forma-salvaje', personajeId: pj1.id, habilidadId: 'ws', forma: formaDeEntrada(bestia('wolf|mm'), '2014', 'ws') };
    expect(motivoAccion(e, { ...c, quien: otro })).not.toBeNull();
    expect(motivoAccion(e, { ...c, quien: dm })).toBeNull();
  });
});

describe('Forma salvaje 2024', () => {
  const conocidas = ['wolf|xmm', 'rat|xmm'];

  it('solo sus formas conocidas; conserva sus PV y gana PV temporales igual a su nivel', () => {
    const e0 = druida('2024', 3, { formasConocidas: conocidas });
    expect(formasDisponibles(BESTIAS, yo(e0), '2024').map((x) => x.clave).sort()).toEqual([...conocidas].sort());
    expect(() => transformarse(e0, 'cat|xmm')).toThrow(/formas conocidas/);
    const e = transformarse(e0, 'wolf|xmm');
    const p = yo(e);
    expect([p.pvActual, p.pvTemporales]).toEqual([20, 3]);
    const h = hoja(e, p);
    expect(h.pvMax.total).toBe(20);
    expect(h.ca.total).toBe(12);
    // Mordisco del lobo de 2024: FUE 14, +4, 1d6+2; derriba al impactar (sin salvación) si es Mediano o menor
    expect([h.naturales[0].bono.total, h.naturales[0].dano]).toEqual([4, '1d6+2']);
    expect(h.naturales[0].efectos?.[0]).toMatchObject({ tipo: 'condicion', condicion: 'derribado' });
  });

  it('sus PV máximos no cambian con la CON de la bestia (oso pardo)', () => {
    // Wild Shape 2024: «you retain your creature type; Hit Points; Hit Point Dice…»
    // Su trasfondo le da +1 a CON como modificador del rasgo (así lo guarda el creador): no se suma a la CON del oso
    const trasfondo: HabilidadPj = { id: 'hermit', nombre: 'Hermit', tipo: 'origen', modificadores: [{ objetivo: 'car:con', valor: 1 }] };
    const e0 = druida('2024', 4, { con: 14, habilidades: [WS, trasfondo], formasConocidas: ['brown bear|xmm'], clases: [{ clase: 'Druida', nivel: 4, subclase: 'Circle of the Moon' }] });
    const antes = hoja(e0, yo(e0));
    expect(antes.car.con.total).toBe(15);
    const e = transformarse(e0, 'brown bear|xmm');
    const h = hoja(e, yo(e));
    expect(h.car.con.total).toBe(15); // la del Brown Bear de 2024, sin el +1
    expect(h.pvMax.total).toBe(antes.pvMax.total);
  });

  it('sin elegir formas, tiene las recomendadas del manual', () => {
    const e = druida('2024', 2);
    expect(formasDisponibles(BESTIAS, yo(e), '2024').map((x) => x.clave).sort()).toEqual([...FORMAS_RECOMENDADAS].sort());
    expect(yo(transformarse(e, 'wolf|xmm')).forma?.clave).toBe('wolf|xmm');
  });

  it('Círculo de la Luna: triple de PV temporales y CA 13 + SAB si es mayor', () => {
    const e = transformarse(druida('2024', 3, { formasConocidas: conocidas, clases: [{ clase: 'Druida', nivel: 3, subclase: 'Circle of the Moon' }] }), 'wolf|xmm');
    expect(yo(e).pvTemporales).toBe(9);
    expect(hoja(e, yo(e)).ca.total).toBe(16);
  });

  it('a 0 PV vuelve a su forma y cae', () => {
    let e = transformarse(druida('2024', 3, { formasConocidas: conocidas }), 'wolf|xmm');
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -23 }, dm);
    expect(yo(e).forma).toBeUndefined();
    expect(yo(e).pvActual).toBe(0);
  });

  it('formas conocidas: huecos libres cuando quiera; cambiar una solo tras un descanso largo', () => {
    const p = yo(druida('2024', 2, { formasConocidas: ['wolf|xmm'] }));
    expect(motivoConocidas(p, ['wolf|xmm', 'rat|xmm'], null)).toBeNull();
    expect(motivoConocidas(p, ['rat|xmm'], null)).toMatch(/descanso largo/);
    expect(motivoConocidas({ ...p, formaCambiable: true }, ['rat|xmm'], null)).toBeNull();
    expect(motivoConocidas(p, ['a', 'b', 'c', 'd', 'e'], null)).toMatch(/4 formas/);
    let e = hacer(druida('2024', 2, { formasConocidas: ['wolf|xmm'], formaCambiable: true }), { tipo: 'formas-conocidas', personajeId: pj1.id, claves: ['rat|xmm'] });
    expect(yo(e).formasConocidas).toEqual(['rat|xmm']);
    expect(yo(e).formaCambiable).toBeUndefined();
    expect(() => hacer(e, { tipo: 'formas-conocidas', personajeId: pj1.id, claves: ['wolf|xmm'] })).toThrow(/descanso largo/);
    e = hacer(e, { tipo: 'formas-conocidas', personajeId: pj1.id, claves: ['rat|xmm', 'wolf|xmm'] });
    expect(yo(e).formasConocidas).toEqual(['rat|xmm', 'wolf|xmm']);
  });
});

describe('Forma salvaje: Círculo de la Luna y niveles altos', () => {
  const luna = (ed: Edicion, nivel: number, extra: Partial<Personaje> = {}) =>
    druida(ed, nivel, { clases: [{ clase: 'Druida', nivel, subclase: 'Circle of the Moon' }], ...extra });
  const curacion = (n: number, valor: number) => ({ ...crearTirada({ quien: pj1.id, nombre: 'Mérida', estilo: { color: '#fff' } as never, seleccion: { d8: n }, modificador: 0 }), dados: Array.from({ length: n }, () => ({ tipo: 'd8' as const, valor })) });

  it('[2014] se cura con un espacio transformado: 1d8 por nivel, gasta el espacio y su adicional', () => {
    let e = enCombate(transformarse(luna('2014', 4), 'brown bear|mm'));
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -20 }, dm);
    expect(yo(e).pvActual).toBe(14);
    e = hacer(e, { tipo: 'forma-curar', personajeId: pj1.id, nivel: 2, tirada: curacion(2, 5) });
    expect(yo(e).pvActual).toBe(24);
    expect(yo(e).espaciosUsados?.[1]).toBe(1);
    expect(economiaDe(e, pj1.id).adicional).toBe(true);
    // Una tirada que no es la del espacio, o un druida que no es de la Luna, no vale
    expect(() => hacer(e, { tipo: 'forma-curar', personajeId: pj1.id, nivel: 1, tirada: curacion(2, 8) })).toThrow(/tirada/);
    expect(() => hacer(transformarse(druida('2014', 4), 'wolf|mm'), { tipo: 'forma-curar', personajeId: pj1.id, nivel: 1, tirada: curacion(1, 8) })).toThrow(/Luna/);
  });

  it('[2014] Primal Strike: desde el nivel 6 sus ataques de bestia son mágicos', () => {
    const p6 = yo(transformarse(luna('2014', 6), 'brown bear|mm'));
    const p4 = yo(transformarse(luna('2014', 4), 'brown bear|mm'));
    const id = hoja(e0, p6).naturales[0]?.objeto.id ?? '';
    expect(ataqueFormaMagico(p6, hoja(transformarse(luna('2014', 6), 'brown bear|mm'), p6).naturales[0].objeto.id)).toBe(true);
    expect(ataqueFormaMagico(p4, hoja(transformarse(luna('2014', 4), 'brown bear|mm'), p4).naturales[0].objeto.id)).toBe(false);
    expect(ataqueFormaMagico(p6, 'espada')).toBe(false);
    expect(id).toMatch(/^natural:forma:/);
  });

  it('[2024] Luna 6: cada ataque también radiante y +SAB a las salvaciones de CON; Luna 14: 2d10 radiante una vez por turno', () => {
    const conocidas = { formasConocidas: ['black bear|xmm'] };
    const e6 = transformarse(luna('2024', 6, conocidas), 'black bear|xmm');
    const h6 = hoja(e6, yo(e6));
    const nombres = h6.naturales.map((a) => a.objeto.nombre);
    expect(nombres).toEqual(['Rend', 'Rend (radiante)']);
    expect(h6.naturales.find((a) => a.objeto.nombre === 'Rend (radiante)')?.tipo).toBe('radiante');
    const sinLuna = transformarse(druida('2024', 6, conocidas), 'black bear|xmm');
    expect(h6.salvaciones.con.total - hoja(sinLuna, yo(sinLuna)).salvaciones.con.total).toBe(3);
    const e14 = transformarse(luna('2024', 14, conocidas), 'black bear|xmm');
    expect(hoja(e14, yo(e14)).naturales[0].extras).toEqual(expect.arrayContaining([expect.objectContaining({ dado: '2d10', tipo: 'radiante', condicion: 'una vez por turno' })]));
    expect(hoja(e6, yo(e6)).naturales[0].extras.some((x) => x.origen === 'Forma lunar')).toBe(false);
  });

  it('Beast Spells (nivel 18): transformado sí puede lanzar conjuros', () => {
    const conjuro: HabilidadPj = { id: 'c1', nombre: 'Curar heridas', conjuro: { nivel: 1, escuela: 'evocación' } as HabilidadPj['conjuro'] };
    const e = transformarse(druida('2014', 18, { habilidades: [WS, conjuro] }), 'wolf|mm');
    expect(motivoNoLanzar(e, { lanzadorId: pj1.id, hechizo: conjuro, nivel: 1, objetivos: [pj1.id] } as Parameters<typeof motivoNoLanzar>[1]) ?? '').not.toMatch(/forma salvaje/);
  });

  it('las acciones de la bestia sin tirada de ataque van a su barra con su salvación y su daño', () => {
    const hs = habilidadesDeForma(bestia('air elemental|mm').ficha);
    const remolino = hs.find((h) => h.nombre === 'Whirlwind')!;
    expect(remolino).toMatchObject({ id: expect.stringMatching(/^forma:/), mecanica: 'salvacion', coste: '1 acción', salvacion: { car: 'fue', cd: 13, exito: 'mitad de daño' } });
    expect(remolino.tiradas?.[0]).toMatchObject({ tipo: 'dano', formula: '3d8+2', etiqueta: 'contundente' });
    expect(esAccionDeBarra(remolino)).toBe(true);
    // Ni el Ataque múltiple ni los ataques con tirada (esos van junto al retrato)
    expect(hs.some((h) => /multiattack|slam/i.test(h.nombre))).toBe(false);
  });
});

describe('Forma salvaje: lo que se paga con sus usos', () => {
  const ESTELAR: HabilidadPj = { id: 'est', nombre: 'Starry Form', descripcion: 'Forma estelar' };
  const COMPANERO: HabilidadPj = { id: 'comp', nombre: 'Compañero salvaje', descripcion: 'Encontrar familiar' };
  const usos = (e: Estado) => usosFormaDe(e, yo(e));

  it('Forma estelar y Compañero salvaje gastan un uso de Forma salvaje (y se puede devolver)', () => {
    expect(pagaConForma(ESTELAR)).toBe(true);
    expect(pagaConForma(COMPANERO)).toBe(true);
    // Con su propio contador en la ficha, manda el suyo; Forma salvaje y los conjuros no cuentan
    expect(pagaConForma({ ...ESTELAR, usosMax: 3 })).toBe(false);
    expect(pagaConForma(WS)).toBe(false);
    let e = druida('2014', 2, { habilidades: [WS, ESTELAR, COMPANERO] });
    expect(usos(e)).toBe(2);
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'est', delta: -1 });
    expect(usos(e)).toBe(1);
    expect(yo(e).habilidades!.find((h) => h.id === 'est')!.usos).toBeUndefined();
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'comp', delta: -1 });
    expect(usos(e)).toBe(0);
    expect(() => hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'est', delta: -1 })).toThrow(/No quedan usos/);
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'est', delta: 1 });
    expect(usos(e)).toBe(1);
    // Vuelven con el descanso, como los de transformarse
    e = hacer(e, { tipo: 'descansar', plan: prepararDescanso(e, [pj1.id], 'corto') }, dm);
    expect(usos(e)).toBe(2);
  });

  it('[2024] Resurgimiento salvaje: sin usos, un espacio da uno; un uso da un espacio de nivel 1, una vez por descanso largo', () => {
    let e = druida('2024', 5, { habilidades: [WS, ESTELAR] });
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'est', delta: -1 });
    expect(() => hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'uso', nivel: 1 } })).toThrow(/no te quedan usos/);
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'ws', delta: -1 });
    expect(usos(e)).toBe(0);
    // Sin usos, la ventana se puede abrir igual (para recuperar uno)
    expect(recetaDe(e, yo(e), WS)?.sinUso).toBe(true);
    e = hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'uso', nivel: 3 } });
    expect(usos(e)).toBe(1);
    expect(yo(e).espaciosUsados?.[2]).toBe(1);
    // Un uso por un espacio de nivel 1: como no tiene ninguno gastado, se crea uno de más
    e = hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'espacio' } });
    expect(usos(e)).toBe(0);
    expect(yo(e).espaciosCreados?.[0]).toBe(1);
    e = hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'uso', nivel: 1 } });
    expect(() => hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'espacio' } })).toThrow(/descanso largo/);
    e = hacer(e, { tipo: 'descansar', plan: prepararDescanso(e, [pj1.id], 'largo') }, dm);
    expect(yo(e).formaCanjes).toBeUndefined();
    expect(() => hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'espacio' } })).not.toThrow();
    // Es de 2024 y del nivel 5
    expect(() => hacer(druida('2014', 5), { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'espacio' } })).toThrow(/2024/);
    expect(() => hacer(druida('2024', 4), { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'espacio' } })).toThrow(/nivel 5/);
  });

  it('[2024] Archidruida, Mago de la naturaleza: varios usos por un espacio de 2 niveles cada uno; solo su jugador', () => {
    let e = druida('2024', 20);
    expect(usos(e)).toBe(4);
    expect(() => hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'mago', usos: 2 } }, otro)).toThrow();
    e = hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'mago', usos: 2 } });
    expect(usos(e)).toBe(2);
    expect(yo(e).espaciosCreados?.[3]).toBe(1);
    expect(() => hacer(e, { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'mago', usos: 1 } })).toThrow(/descanso largo/);
    expect(() => hacer(druida('2024', 19), { tipo: 'forma-canje', personajeId: pj1.id, canje: { tipo: 'mago', usos: 1 } })).toThrow(/nivel 20/);
  });
});

describe('Forma salvaje: su lista de bestias', () => {
  const luna = [{ clase: 'Druida', nivel: 6, subclase: 'Circle of the Moon' }];

  it('el límite sube con el nivel y con el Círculo de la Luna, y avisa de la próxima mejora', () => {
    const cr = (ed: Edicion, nivel: number, subclase?: string) => limiteDruida({ clases: [{ clase: 'Druida', nivel, subclase }] }, ed)?.cr;
    expect([2, 4, 8, 20].map((n) => cr('2014', n))).toEqual([0.25, 0.5, 1, 1]);
    expect([2, 6, 9, 18].map((n) => cr('2014', n, 'Circle of the Moon'))).toEqual([1, 2, 3, 6]);
    expect([3, 6, 12].map((n) => cr('2024', n, 'Circle of the Moon'))).toEqual([1, 2, 4]);
    expect(cr('2014', 1)).toBeUndefined();
    expect(siguienteLimite({ clases: [{ clase: 'Druida', nivel: 2 }] }, '2014')).toMatchObject({ nivel: 4, limite: { cr: 0.5 } });
    expect(siguienteLimite({ clases: luna }, '2014')).toMatchObject({ nivel: 8 });
  });

  it('[2014] quitar una bestia la esconde y añadir una de más nivel deja transformarse en ella', () => {
    const e = hacer(druida('2014', 2), { tipo: 'formas-conocidas', personajeId: pj1.id, claves: [], ocultas: ['wolf|mm'], extra: ['brown bear|mm'], libre: true });
    const claves = formasDisponibles(BESTIAS, yo(e), '2014', '2014').map((x) => x.clave);
    expect(claves).not.toContain('wolf|mm');
    expect(claves).toContain('brown bear|mm');
    expect(yo(transformarse(e, 'brown bear|mm')).forma?.clave).toBe('brown bear|mm');
  });

  it('se pueden usar las bestias del otro manual, con el límite de su edición', () => {
    const e = druida('2014', 2);
    const del24 = formasDisponibles(BESTIAS, yo(e), '2014', '2024').map((x) => x.clave);
    expect(del24).toContain('wolf|xmm');
    expect(del24).not.toContain('brown bear|xmm');
    expect(yo(transformarse(e, 'wolf|xmm')).forma?.clave).toBe('wolf|xmm');
  });
});

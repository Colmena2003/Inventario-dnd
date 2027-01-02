// Los compañeros de clase con los rasgos y las fichas reales del compendio: qué trae cada rasgo, con qué números, lo que
// cuesta mandarle y su vida en el mapa. Entre corchetes, el libro y la edición de cada regla.

import { beforeAll, describe, expect, it } from 'vitest';
import { accionesActivas } from './accionesActivas';
import { secuelasDe, aplicarAccion, type Accion } from './acciones';
import { apuntarArma } from './apuntar';
import { atajosPara, gastarAtajo } from './atajosTirada';
import { FICHAS_DE_RASGO, rasgosDeInvocador, traeCompanero } from './companeros';
import { cargarCompendioCriaturas, type EntradaCriatura } from './compendioCriaturas';
import { costesHabilidad } from './costesBarra';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { crearTirada, ESTILO_DM } from './dados';
import { agotadoRecurso, economiaDe, gastar } from './economia';
import { edicionPj } from './ediciones';
import { fichaDeActor, fichasDe } from './fichas';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { empezarCombate } from './iniciativa';
import { FICHAS_DE_CONJURO, invocaDe, opcionesInvocacion, paraCambiar, tareasInvocacion } from './invocaciones';
import { prepararLanzamiento } from './lanzamiento';
import { aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Instancia, InvocaDe, Personaje } from './tipos';

let lista: EntradaCriatura[] = [];
beforeAll(async () => { lista = [...FICHAS_DE_RASGO, ...FICHAS_DE_CONJURO, ...await cargarCompendioCriaturas()]; });

const DM = { rol: { tipo: 'dm' as const }, actor: 'x' };

/** En el mapa, a mitad de un combate y con un enemigo en (10, 5). */
function mesa(clase: string, nivel: number, sub?: string, cambios: Partial<Personaje> = {}): Estado {
  const e = heroe(clase, nivel, sub, cambios), id = e.personajes[0].id;
  return {
    ...e, objetos: [], registro: [], bestiario: [], personajes: [e.personajes[0]], mesa: { activa: 's' }, escenas: ['s', 't'].map((x) => ({ id: x, nombre: x, ancho: 40, alto: 40 })) as unknown as Estado['escenas'],
    instancias: [{ id: 'orco', criaturaId: 'c', nombre: 'Orco', pvActual: 40, pvMax: 40, ca: 5, condiciones: [], creada: 1 } as unknown as Instancia],
    fichas: [{ id: 'f', escenaId: 's', actorId: id, x: 5, y: 5, creada: 1, actualizada: 1 }, { id: 'fo', escenaId: 's', actorId: 'orco', x: 10, y: 5, creada: 1, actualizada: 1 }],
    encuentro: { activo: true, ronda: 1, turno: id, turnoDesde: 100, orden: [{ id, tipo: 'personaje', iniciativa: 15, desempate: 2 }, { id: 'orco', tipo: 'criatura', iniciativa: 10, desempate: 0 }] } as unknown as Estado['encuentro'],
  };
}
const yo = (e: Estado) => e.personajes[0];
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre === nombre)!;
/** La ficha elegida, con sus números. */
function monta(e: Estado, nombre: string, clave: string, o: { opcion?: string; elegido?: string } = {}): InvocaDe {
  const ops = recetaDe(e, yo(e), rasgo(e, nombre))!.opciones!;
  const t = traeCompanero((ops.find((x) => x.id === o.opcion) ?? ops[0]).trae!, yo(e), edicionPj(e, yo(e)), hoja(e, yo(e)));
  const x = lista.find((y) => y.clave === clave && t.opciones[0].vale(y));
  if (!x) throw new Error(`${nombre} no trae ${clave}`);
  return t.montar(x, o.elegido);
}
/** Usa el rasgo como desde su ventana, con lo que gasta. */
function trae(e: Estado, nombre: string, clave: string, o: { opcion?: string; elegido?: string } = {}): Estado {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion: o.opcion, invoca: monta(e, nombre, clave, o) }, {}, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return hacer(e, { tipo: 'usar-rasgo', plan: r.plan });
}
let n = 0;
const hacer = (e: Estado, a: object, fecha = 1000 + n): Estado => aplicarAccion(e, { entrada: { id: `en${n}`, tipo: 'mensaje', texto: '', fecha, autor: 'x', quien: 'x' }, ...a, id: `a${n++}`, fecha, quien: DM } as unknown as Accion);
/** Lo que haría la ventana del Máster, hasta que no le quede nada. */
function vigia(e: Estado): Estado {
  for (let k = 0; k < 6; k++) {
    const [t] = tareasInvocacion(e);
    if (!t) return e;
    e = hacer(e, t.que === 'traer' ? { tipo: 'traer-invocadas', ...t } : t.que === 'quitar' ? { tipo: 'quitar-invocadas', ids: t.ids } : t.que === 'descansar' ? { ...t, tipo: 'descansar-invocadas' } : { tipo: 'mover-fichas', movs: [{ fichaId: t.fichaId, x: t.x, y: t.y }] });
  }
  throw new Error('no acaba');
}
const suyas = (e: Estado) => (e.instancias ?? []).filter((i) => i.invocada);
const boton = (e: Estado, re: RegExp): HabilidadPj => { const h = accionesActivas(yo(e)).find((x) => re.test(x.nombre)); if (!h) throw new Error(`${re}: ${accionesActivas(yo(e)).map((x) => x.nombre)}`); return h; };
/** Pulsa ese botón contra alguien, con el dado que salga. */
function lanza(e: Estado, re: RegExp, a: string[] = ['orco'], dado = 10) {
  const h = boton(e, re), pj = (id: string) => id === yo(e).id;
  const r = prepararLanzamiento(e, { lanzadorId: yo(e).id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: a.filter(pj), criaturas: a.filter((x) => !pj(x)) }, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}
const manda = (e: Estado, re: RegExp, a?: string[], dado?: number): Estado => hacer(e, { tipo: 'lanzar-hechizo', plan: lanza(e, re, a, dado) });
const gasta = (e: Estado) => { const { accion = 0, adicional = 0, ataques = 0, sueltos = 0 } = economiaDe(e, yo(e).id); return { accion: Number(accion), adicional: Number(adicional), ataques, sueltos }; };
const costes = (e: Estado, re: RegExp) => costesHabilidad(e, yo(e).id, boton(e, re)).map((c) => `${c.tipo}${c.falta ? ' falta' : ''}`);

describe('sus números', () => {
  const numeros = (clase: string, nivel: number, sub: string, nombre: string, clave: string, o = {}) => { const f = monta(mesa(clase, nivel, sub), nombre, clave, o).ficha; return [f.ca, f.pv, f.ataquesPorAccion ?? 1]; };
  it('Steel Defender [TCE 2014, EFA 2024]: 2 + INT + 5 × nivel; en 2014, +2 a la CA al 15', () => {
    expect(numeros('clase:artificer', 3, 'subclase:artificer-battle-smith-tce', 'Steel Defender', 'steel defender|tce')).toEqual([15, 20, 1]);
    expect(numeros('clase:artificer', 15, 'subclase:artificer-battle-smith-tce', 'Steel Defender', 'steel defender|tce')).toEqual([17, 80, 1]);
  });
  it("Ranger's Companion [PHB 2014]: competencia a la CA y al ataque, y los PV, el mayor entre los suyos y 4 × nivel", () => {
    const f = monta(mesa('clase:ranger', 5, 'subclase:ranger-beast-master'), "Ranger's Companion", 'wolf|mm');
    expect([f.ficha.ca, f.ficha.pv, f.ficha.competencia]).toEqual([16, 20, 5]);
    // Mordisco del lobo: +4 y 2d4 + 2; con competencia +3, +7 y 2d4 + 5
    const e = trae(mesa('clase:ranger', 5, 'subclase:ranger-beast-master'), "Ranger's Companion", 'wolf|mm');
    expect(boton(e, /Bite/).tiradas!.map((t) => t.formula)).toEqual(['1d20+7', '2d4+5']);
  });
  it('Fury of the Beast [PHB 2014] y Bestial Fury [XPHB 2024]: dos ataques al 11', () => {
    expect(numeros('clase:ranger', 11, 'subclase:ranger-beast-master', "Ranger's Companion", 'wolf|mm')[2]).toBe(2);
    expect(numeros('clase:ranger-2024', 10, 'subclase:ranger-beast-master-2024', 'Primal Companion', 'beast of the land|xphb')[2]).toBe(1);
    expect(numeros('clase:ranger-2024', 11, 'subclase:ranger-beast-master-2024', 'Primal Companion', 'beast of the land|xphb')[2]).toBe(2);
  });
  it('Eldritch Cannon [TCE 2014]: CA 18, 5 PV por nivel; Explosive Cannon le da un d8 más al 9', () => {
    const e3 = trae(mesa('clase:artificer', 3, 'subclase:artificer-artillerist-tce'), 'Eldritch Cannon', 'eldritch cannon (force ballista)|tce');
    expect([yo(e3).efectos![0].invoca!.ficha.ca, yo(e3).efectos![0].invoca!.ficha.pv]).toEqual([18, 15]);
    expect(boton(e3, /Ballista/).tiradas![1].formula).toBe('2d8');
    const e9 = trae(mesa('clase:artificer', 9, 'subclase:artificer-artillerist-tce'), 'Eldritch Cannon', 'eldritch cannon (flamethrower)|tce');
    expect(boton(e9, /Flamethrower/).tiradas![0].formula).toBe('3d8');
    expect(boton(e9, /Flamethrower/).salvacion).toMatchObject({ car: 'des', cd: 15, exito: 'mitad de daño' });
    expect(boton(e9, /Flamethrower/).conjuro!.alcancePies!.area).toMatchObject({ forma: 'cono', pies: 15 });
  });
  it('Eldritch Cannon [EFA 2024]: las tres activaciones en el mismo cañón, y el d8 también al Protector', () => {
    const e = trae(mesa('clase:artificer-2024', 9, 'subclase:artificer-artillerist-2024-efa'), 'Eldritch Cannon', 'eldritch cannon|efa');
    expect(accionesActivas(yo(e)).map((x) => x.nombre.replace(/.*: /, '')).sort()).toEqual(['Flamethrower', 'Force Ballista', 'Protector']);
    expect(boton(e, /Protector/).conjuro!.efecto!.pvTemporales!.formula).toBe('2d8+3');
  });
  it('Drake Companion [FTD 2014]: su esencia, y al 7 vuela y muerde con 1d6 más; al 15, 2d6', () => {
    const e = trae(mesa('clase:ranger', 7, 'subclase:ranger-drakewarden-ftd'), 'Drake Companion', 'drake companion|ftd', { elegido: 'frío' });
    const x = yo(e).efectos![0];
    expect([x.invoca!.ficha.inmunidades, x.invoca!.ficha.tamano]).toEqual(['frío', 'Mediano']);
    expect(boton(e, /Bite/).tiradas!.at(-1)).toMatchObject({ formula: '1d6', etiqueta: 'frío' });
    expect(hoja(e, yo(e)).resistencias?.map?.((r: { texto?: string } | string) => (typeof r === 'string' ? r : r.texto))).toContain('frío');
    expect(boton(trae(mesa('clase:ranger', 15, 'subclase:ranger-drakewarden-ftd'), 'Drake Companion', 'drake companion|ftd'), /Bite/).tiradas!.at(-1)!.formula).toBe('2d6');
  });
  it('Tentacle of the Deeps [TCE 2014]: 1d8, y 2d8 al 10; Echo Knight [EGW 2014]: CA 14 + competencia y 1 PV', () => {
    expect(boton(trae(mesa('clase:warlock', 9, 'subclase:warlock-fathomless-tce'), 'Tentacle of the Deeps', 'tentacle of the deeps|tce'), /Tent/).tiradas!.map((t) => t.formula)).toEqual(['1d20+7', '1d8']);
    expect(boton(trae(mesa('clase:warlock', 10, 'subclase:warlock-fathomless-tce'), 'Tentacle of the Deeps', 'tentacle of the deeps|tce'), /Tent/).tiradas![1].formula).toBe('2d8');
    expect(numeros('clase:fighter', 5, 'subclase:fighter-echo-knight-egw', 'Manifest Echo', 'echo|egw')).toEqual([17, 1, 1]);
  });
  it('Vestige Companion y Semblance of Life [AU 2024]: conserva sus PV y gana como temporales los del espíritu', () => {
    const e = trae(mesa('clase:warlock-2024', 14, 'subclase:warlock-vestige-2024-au'), 'Vestige Companion', 'vestige companion (undead)|au');
    expect(yo(e).efectos![0].invoca!.ficha.pv).toBe(60);
    const forma = lista.find((x) => x.invocacion?.conjuro === 'Summon Undead' && x.edicion === '2024')!;
    const s = vigia(trae(vigia(e), 'Semblance of Life', forma.clave));
    expect(suyas(s)).toHaveLength(1);
    expect(suyas(s)[0]).toMatchObject({ pvActual: 60, pvMax: 60 });
    // [XPHB] Undead Spirit de nivel 7 (la mitad de 14)
    expect(suyas(s)[0].pvTemporales).toBeGreaterThan(40);
    expect(boton(s, /Cursed/).conjuro!.repite!.efectoId).toBe(yo(s).efectos!.find((x) => x.invoca)!.id);
  });
  it('sin elegir a cuál, no se usa', () => {
    const e = mesa('clase:ranger-2024', 3, 'subclase:ranger-beast-master-2024');
    expect(prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, 'Primal Companion').id })).toMatchObject({ ok: false, motivo: 'Elige qué compañero traes' });
  });
});

describe('lo que cuesta mandarles', () => {
  const primigenia = (nivel = 5) => { const e = vigia(trae(mesa('clase:ranger-2024', nivel, 'subclase:ranger-beast-master-2024'), 'Primal Companion', 'beast of the land|xphb')); return { ...e, fichas: e.fichas!.map((f) => (f.actorId === 'orco' ? { ...f, x: 7, y: 6 } : f)) }; };
  it('Primal Companion [2024]: la adicional; gastada, uno de sus ataques', () => {
    const e = primigenia();
    expect(gasta(e)).toEqual({ accion: 0, adicional: 0, ataques: 0, sueltos: 0 });
    expect(costes(e, /Strike/)).toEqual(['adicional']);
    const a = manda(e, /Strike/);
    expect(gasta(a)).toEqual({ accion: 0, adicional: 1, ataques: 0, sueltos: 0 });
    expect(costes(a, /Strike/)).toEqual(['accion']);
    expect(gasta(manda(a, /Strike/))).toEqual({ accion: 1, adicional: 1, ataques: 1, sueltos: 0 });
  });
  it("Ranger's Companion [2014]: la acción y, con Ataque extra, uno de sus propios ataques gratis", () => {
    const e = vigia(trae(mesa('clase:ranger', 5, 'subclase:ranger-beast-master'), "Ranger's Companion", 'wolf|mm'));
    expect(costes(e, /Bite/)).toEqual(['accion']);
    expect(gasta(manda(e, /Bite/))).toMatchObject({ accion: 1, adicional: 0, sueltos: 1 });
    expect(gasta(manda(vigia(trae(mesa('clase:ranger', 3, 'subclase:ranger-beast-master'), "Ranger's Companion", 'wolf|mm')), /Bite/)).sueltos).toBe(0);
  });
  it('Tentacle of the Deeps [2014]: el primer ataque va con la adicional que lo crea', () => {
    const e = vigia(trae(mesa('clase:warlock', 5, 'subclase:warlock-fathomless-tce'), 'Tentacle of the Deeps', 'tentacle of the deeps|tce'));
    expect(gasta(e).adicional).toBe(1);
    expect(costes(e, /Tent/)).toEqual([]);
    const a = manda(e, /Tent/);
    expect(gasta(a).adicional).toBe(1);
    expect(costes(a, /Tent/)).toEqual(['adicional falta']);
    // Si da, −10 pies de velocidad
    expect(JSON.stringify(lanza(e, /Tent/).ataques[0].alImpactar)).toContain('"objetivo":"velocidad","valor":-10');
  });
  it('dos cañones [2014, nivel 15]: el segundo, en la misma acción, y una sola orden para los dos', () => {
    const e1 = trae(mesa('clase:artificer', 15, 'subclase:artificer-artillerist-tce'), 'Eldritch Cannon', 'eldritch cannon (force ballista)|tce');
    const e = vigia(trae(e1, 'Eldritch Cannon', 'eldritch cannon (protector)|tce', { opcion: 'espacio' }));
    expect(gasta(e).accion).toBe(1);
    expect(suyas(e)).toHaveLength(2);
    const a = manda(e, /Ballista/);
    expect(gasta(a).adicional).toBe(1);
    expect(costes(a, /Protector/)).toEqual([]);
    const b = manda(a, /Protector/, [yo(a).id]);
    expect(gasta(b).adicional).toBe(1);
    expect(yo(b).pvTemporales).toBeGreaterThan(0);
    expect(recetaDe(b, yo(b), rasgo(b, 'Eldritch Cannon'))!.bloqueo).toBe('Ya tienes dos cañones');
  });
  it('Explosive Cannon [TCE 2014]: estalla y el cañón se va', () => {
    const e = vigia(trae(mesa('clase:artificer', 9, 'subclase:artificer-artillerist-tce'), 'Eldritch Cannon', 'eldritch cannon (protector)|tce'));
    const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, 'Explosive Cannon').id, criaturas: ['orco'] }, {}, () => 4);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.formula).toBe('3d8 fuerza');
    expect(suyas(vigia(aplicarRasgo(e, r.plan)))).toHaveLength(0);
  });
  it('fuera de combate no gasta nada', () => {
    const e = { ...primigenia(), encuentro: undefined };
    expect(gasta(manda(e, /Strike/))).toEqual({ accion: 0, adicional: 0, ataques: 0, sueltos: 0 });
  });
});

describe('en el mapa', () => {
  const defensor = () => vigia(trae(mesa('clase:artificer-2024', 5, 'subclase:artificer-battle-smith-2024-efa'), 'Steel Defender', 'steel defender|efa'));
  it('aparece junto a su dueño y actúa justo detrás', () => {
    const e = defensor();
    expect(suyas(e)).toHaveLength(1);
    expect(e.encuentro!.orden.map((x) => x.id)).toEqual([yo(e).id, suyas(e)[0].id, 'orco']);
    expect(fichaDeActor(e, 's', suyas(e)[0].id)).toBeTruthy();
  });
  // «Imposes disadvantage on the attack roll of one creature it can see that is within 5 feet of it, provided the attack roll is
  // against a creature other than the defender»: [2014] y [2024], lo mismo
  it.each([['clase:artificer', 'subclase:artificer-battle-smith-tce', 'steel defender|tce'], ['clase:artificer-2024', 'subclase:artificer-battle-smith-2024-efa', 'steel defender|efa']])('%s: Deflect Attack, con la reacción del defensor', (clase, sub, clave) => {
    const e0 = vigia(trae(mesa(clase, 5, sub), 'Steel Defender', clave)), id = suyas(e0)[0].id, suya = fichaDeActor(e0, 's', id)!;
    const con = (e: Estado, dx: number): Estado => ({ ...e, fichas: e.fichas!.map((f) => (f.actorId === 'orco' ? { ...f, x: suya.x + dx, y: suya.y } : f)) });
    const t = (m = {}) => crearTirada({ quien: 'dm', nombre: 'Orco', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 5, motivo: 'Ataque', ...m }, () => 15);
    const boton1 = (e: Estado, tirada = t(), contra = yo(e).id) => atajosPara(e, yo(e).id, { t: tirada, de: 'dm', contra: [contra], atacanteId: 'orco' }).find((x) => x.id === 'defensor');
    const a = boton1(con(e0, 1))!;
    expect(a.ajuste(4)).toEqual({ tipo: 'modo', modo: 'desventaja', valor: 4 });
    expect(a.uso.reaccion).toBeUndefined();
    const usado = gastarAtajo(con(e0, 1), a.uso);
    expect(agotadoRecurso(usado, yo(usado).id, 'reaccion')).toBe(false);
    expect(boton1(usado)).toBeUndefined();
    expect(boton1(con(e0, 4))).toBeUndefined();
    expect(boton1(con(e0, 1), t(), id)).toBeUndefined();
    expect(boton1({ ...con(e0, 1), instancias: e0.instancias!.map((i) => (i.id === id ? { ...i, pvActual: 0 } : i)) })).toBeUndefined();
    expect(boton1(gastar(con(e0, 1), id, 'reaccion'))).toBeUndefined();
  });
  it('al empezar un combate, los que ya estaban entran detrás de su dueño', () => {
    const e = defensor();
    const x = { ...e, encuentro: { ...e.encuentro!, activo: false, turno: null, orden: e.encuentro!.orden.filter((o) => o.id !== suyas(e)[0].id) } } as Estado;
    const r = empezarCombate(x, 5);
    expect(r.ok && r.estado.encuentro!.orden.map((o) => o.id)).toEqual([yo(e).id, suyas(e)[0].id, 'orco']);
  });
  it('Wild Companion [XPHB 2024]: el familiar, feérico y sin ataques', () => {
    const e = trae(mesa('clase:druid-2024', 5), 'Wild Companion', 'owl|xmm');
    expect(yo(e).efectos![0].invoca!.ficha.tipo).toBe('Feérico');
    expect(accionesActivas(yo(e))).toEqual([]);
  });
  it('si cae, se va con su efecto y se puede devolver con un espacio', () => {
    const e = defensor();
    const caido = vigia({ ...e, instancias: e.instancias!.map((i) => (i.invocada ? { ...i, pvActual: 0 } : i)) });
    expect(suyas(caido)).toHaveLength(0);
    expect(yo(caido).efectos).toEqual([]);
    const r = trae(caido, 'Steel Defender', 'steel defender|efa', { opcion: 'revivir' });
    expect(yo(r).espaciosUsados?.[0]).toBe(1);
    expect(gasta(r).accion).toBe(1);
  });
  it('va con su dueño a la escena que se juega', () => {
    const e = defensor(), id = suyas(e)[0].id;
    const otra = vigia({ ...e, mesa: { activa: 't' }, fichas: [...e.fichas!, { id: 'f2', escenaId: 't', actorId: yo(e).id, x: 20, y: 20, creada: 1, actualizada: 1 }] });
    expect(fichasDe(otra).filter((f) => f.actorId === id).map((f) => f.escenaId)).toEqual(['t']);
  });
  it('Repair: tres al día, y el descanso largo se los devuelve con sus PV', () => {
    const e = defensor(), id = suyas(e)[0].id;
    let x: Estado = { ...e, encuentro: undefined, instancias: e.instancias!.map((i) => (i.id === id ? { ...i, pvActual: 1 } : i)) };
    for (let k = 0; k < 3; k++) x = manda(x, /Repair/, [id], 1);
    expect(boton(x, /Repair/).usos).toBe(0);
    expect(suyas(x)[0].pvActual).toBe(1 + 3 * 5);
    expect(() => manda(x, /Repair/, [id])).toThrow();
    const d = vigia(aplicarDescanso(x, prepararDescanso(x, [yo(x).id], 'largo')));
    expect(boton(d, /Repair/).usos).toBe(3);
    expect(suyas(d)[0].pvActual).toBe(suyas(d)[0].pvMax);
  });
  it('Reanimated Companion [RHW 2024]: solo hasta el descanso largo', () => {
    const e = vigia(trae(mesa('clase:artificer-2024', 5, 'subclase:artificer-reanimator-2024-rhw'), 'Reanimated Companion', 'reanimated companion|rhw'));
    expect(suyas(vigia(aplicarDescanso(e, prepararDescanso({ ...e, encuentro: undefined }, [yo(e).id], 'largo'))))).toHaveLength(0);
  });
  it('Hound of Ill Omen [XGE 2014]: 3 puntos y la mitad del nivel en PV temporales', () => {
    const e = vigia(trae(mesa('clase:sorcerer', 7, 'subclase:sorcerer-shadow-xge'), 'Hound of Ill Omen', 'hound of ill omen|xge'));
    expect(suyas(e)[0].pvTemporales).toBe(3);
    expect(yo(e).habilidades!.find((h) => /font of magic/i.test(h.nombre))!.usos).toBe(4);
  });
  it('Accursed Specter [XGE 2014]: medio nivel en PV temporales y su Carisma al ataque', () => {
    const e0 = mesa('clase:warlock', 8, 'subclase:warlock-hexblade-xge', { car: 18 }), e = vigia(trae(e0, 'Accursed Specter', 'specter|mm'));
    expect(suyas(e)[0]).toMatchObject({ pvTemporales: 4 });
    expect(monta(e0, 'Accursed Specter', 'specter|mm').ficha.habilidades.find((h) => h.nombre === 'Life Drain')!.ataque!.tirada!.bono).toBe(4);
    expect(yo(e).economia?.accion).toBeFalsy();
  });
  it('Summon Wildfire Spirit [TCE 2014]: su ficha sale con el fuego', () => {
    const e = vigia(trae(mesa('clase:druid', 6, 'subclase:druid-wildfire-tce'), 'Summon Wildfire Spirit', 'wildfire spirit|tce'));
    expect(suyas(e)[0]).toMatchObject({ pvMax: 35 });
    expect(costes(e, /Flame Seed/)).toEqual(['adicional']);
  });
});

describe('el eco [EGW 2014]', () => {
  const eco = (nivel = 5) => { const e = vigia(trae(mesa('clase:fighter', nivel, 'subclase:fighter-echo-knight-egw'), 'Manifest Echo', 'echo|egw')); const id = suyas(e)[0].id; return { ...e, fichas: e.fichas!.map((f) => (f.actorId === id ? { ...f, x: 9, y: 5 } : f)) }; };
  it('sus ataques pueden salir del eco si él no llega', () => {
    const e = eco(), id = yo(e).id;
    expect(apuntarArma(e, 's', id, 'orco', { cuerpo: 5 })).toMatchObject({ desde: 'tu eco', pies: 5 });
    expect(apuntarArma(e, 's', id, 'orco', { cuerpo: 5 })!.motivoNo).toBeUndefined();
    const lejos = { ...e, fichas: e.fichas!.map((f) => (f.actorId === suyas(e)[0].id ? { ...f, x: 20 } : f)) };
    expect(apuntarArma(lejos, 's', id, 'orco', { cuerpo: 5 })!.motivoNo).toMatch(/25 pies/);
  });
  it('se cambian de sitio: adicional y 15 pies', () => {
    const e = eco(), id = suyas(e)[0].id, h = boton(e, /Cambiar/);
    expect(paraCambiar(e, yo(e).id, h)).toHaveLength(1);
    const x = vigia({ ...hacer(e, { tipo: 'cambiar-con-invocada', personajeId: yo(e).id, habilidadId: h.id, actorId: id }, 9e9) });
    expect([fichaDeActor(x, 's', yo(x).id), fichaDeActor(x, 's', id)].map((f) => [f!.x, f!.y])).toEqual([[9, 5], [5, 5]]);
    expect(economiaDe(x, yo(x).id)).toMatchObject({ pies: 15 });
  });
  it('un jugador: su ficha va detrás, con la única acción con la que el servidor le deja moverla', () => {
    const e = eco(), id = suyas(e)[0].id, mio = yo(e).id;
    const quien = { rol: { tipo: 'jugador', personajeId: mio }, actor: 'x' } as Accion['quien'];
    const a = { tipo: 'cambiar-con-invocada', personajeId: mio, habilidadId: boton(e, /Cambiar/).id, actorId: id, id: 'c1', fecha: 9e9, quien } as unknown as Accion;
    const sola = aplicarAccion(e, a), detras = secuelasDe(e, a);
    expect(sola.fichas).toEqual(e.fichas);
    expect(detras.map((x) => x.tipo)).toEqual(['mover-fichas']);
    const x = vigia(aplicarAccion(sola, { ...detras[0], id: 'c2', fecha: 9e9, quien } as Accion));
    expect([fichaDeActor(x, 's', mio), fichaDeActor(x, 's', id)].map((f) => [f!.x, f!.y])).toEqual([[9, 5], [5, 5]]);
  });
  it('con el turno recién empezado gasta la adicional; al 18 hay dos', () => {
    const e0 = eco(), e = { ...e0, personajes: [{ ...yo(e0), economia: undefined }] } as Estado;
    const x = hacer(e, { tipo: 'cambiar-con-invocada', personajeId: yo(e).id, habilidadId: boton(e, /Cambiar/).id, actorId: suyas(e)[0].id });
    expect(gasta(x).adicional).toBe(1);
    expect(suyas(eco(18))).toHaveLength(2);
  });
});

describe('los rasgos que cambian lo que trae un conjuro', () => {
  const con = (e: Estado, ...nombres: string[]) => ({ ...e, personajes: [{ ...yo(e), habilidades: [...yo(e).habilidades!, ...nombres.map((nombre, i) => ({ id: `z${i}`, nombre, tipo: 'clase', descripcion: '' }) as unknown as HabilidadPj)] }] });
  const invoca = (e: Estado, conjuro: string, criatura: string) => {
    const ed = edicionPj(e, yo(e)), r = rasgosDeInvocador(yo(e), ed, conjuro, hoja(e, yo(e)));
    const op = r.opciones(opcionesInvocacion(conjuro, ed, 3, lista)!)[0];
    const x = lista.find((y) => op.vale(y) && y.ficha.nombre === criatura && y.edicion === ed);
    return x && r.ajusta(invocaDe(x, op, { nivel: 3, ataque: 7, cd: 15, competencia: 3, mod: 4 }, conjuro));
  };
  it('Pact of the Chain: sus formas, y el familiar ataca en vez de uno de tus ataques; los demás no atacan', () => {
    for (const [clase, forma] of [['clase:warlock', 'Sprite'], ['clase:warlock-2024', 'Slaad Tadpole']] as const) {
      const e = mesa(clase, 5);
      expect(invoca(e, 'Find Familiar', forma)).toBeUndefined();
      expect(invoca(e, 'Find Familiar', 'Owl')).toMatchObject({ sinAtaques: true });
      expect(invoca(con(e, 'Pact of the Chain'), 'Find Familiar', forma)).toMatchObject({ orden: { que: 'ataque' } });
      expect(invoca(con(e, 'Pact of the Chain', 'Investment of the Chain Master'), 'Find Familiar', forma)).toMatchObject({ orden: { que: 'adicional' } });
    }
  });
  it('Familiar Friend [AU 2024]: los PV del familiar suben el doble del nivel del personaje', () => {
    const e = mesa('clase:warlock-2024', 5), pv = (x: Estado) => invoca(x, 'Find Familiar', 'Owl')!.ficha.pv!;
    expect(pv(con(e, 'Familiar Friend')) - pv(e)).toBe(10);
  });

  it('Elemental Familiar y Otherworldly Familiar [AU 2024]: el familiar resiste el tipo elegido; el segundo atraviesa objetos', () => {
    const e = mesa('clase:warlock-2024', 5), ficha = (x: Estado) => invoca(x, 'Find Familiar', 'Owl')!.ficha;
    const elige = (x: Estado, n: string): Estado => ({ ...x, personajes: x.personajes.map((p, i) => (i ? p : { ...p, habilidades: p.habilidades!.map((h) => (/Familiar$/.test(h.nombre) ? { ...h, tipo: 'dote', opcionElegida: n } : h)) })) });
    expect(ficha(e).resistencias ?? '').toBe('');
    expect(ficha(elige(con(e, 'Elemental Familiar'), 'Fuego')).resistencias).toBe('fuego');
    const otro = ficha(elige(con(e, 'Otherworldly Familiar'), 'Radiante'));
    expect(otro.resistencias).toBe('radiante');
    expect(otro.habilidades.map((h) => h.nombre)).toContain('Phase Walk');
  });
  it('Undead Thralls [PHB 2014]: uno más, + nivel de mago a los PV y + competencia al daño', () => {
    const e = con(mesa('clase:wizard', 6), 'Undead Thralls');
    const x = invoca(e, 'Animate Dead', 'Skeleton')!;
    expect([x.cuantas, x.ficha.pv]).toEqual([2, 13 + 6]);
    expect(invoca(mesa('clase:wizard', 6), 'Animate Dead', 'Skeleton')).toMatchObject({ cuantas: 1, ficha: { pv: 13 } });
  });
});

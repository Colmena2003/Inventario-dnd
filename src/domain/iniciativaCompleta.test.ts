// La iniciativa completa (encargo 2026-12-11): rasgos por edición, desglose que cuadra, tiradas con opciones, permisos
// por rol y por regla de la mesa, turnos sin saltos al cambiar números y privacidad de las criaturas ocultas.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import type { Edicion } from './ediciones';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { hoja } from './hoja';
import { ordenar, prepararIniciativa, puestoConDados, puestoFijo, secuenciaRonda, siguienteTurno } from './iniciativa';
import { ajustar, intercambiar, quitarAjuste, repetir, textoDetalle, totalDetalle, validarDetalle } from './iniciativaDetalle';
import { rasgosIniciativa } from './iniciativaRasgos';
import { migrar } from './objetos';
import type { Criatura, Estado, HabilidadPj, Personaje, PuestoIniciativa } from './tipos';

const goblin: Criatura = {
  id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 7, pvDados: '2d6', velocidad: '30 pies',
  caracteristicas: { fue: 8, des: 14, con: 10, int: 10, sab: 8, car: 8 }, habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const conEdicion = (e: Estado, edicion: Edicion): Estado => ({ ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } } });
const base0: Estado = { ...migrar(estadoInicial()), bestiario: [goblin] };
const [pj1, pj2] = base0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const j1: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
let reloj = 5000;
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q, (reloj += 10)));
const motivo = (e: Estado, c: CuerpoAccion, q: Quien) => motivoAccion(e, { ...c, quien: q } as never);
const puesto = (id: string, iniciativa: number, extra: Partial<PuestoIniciativa> = {}): PuestoIniciativa =>
  ({ id, tipo: id.startsWith('g:') ? 'criatura' : 'personaje', iniciativa, desempate: 0, ...extra });
const secuencia = (...n: number[]) => () => n.shift() ?? 10;

/** Un personaje limpio (sin agotamiento ni condiciones) con esos rasgos. */
function conRasgos(e: Estado, id: string, habilidades: HabilidadPj[], extra: Partial<Personaje> = {}): Estado {
  return { ...e, personajes: e.personajes.map((p): Personaje => (p.id === id ? { ...p, condiciones: [], agotamiento: 0, ...extra, habilidades } : p)) };
}
const rasgo = (nombre: string, compendioId?: string, extra: Partial<HabilidadPj> = {}): HabilidadPj =>
  ({ id: `h-${nombre}`, nombre, tipo: 'clase', mecanica: 'texto', descripcion: '', ...(compendioId ? { compendioId } : {}), ...extra });
const ctx = (edicion: Edicion, o: Partial<Parameters<typeof rasgosIniciativa>[1]> = {}) =>
  ({ edicion, mod: { fue: 0, des: 2, con: 0, int: 3, sab: 2, car: 4 }, prof: 3, activos: [], ...o });

function conGoblins(n = 2, o: { oculta?: boolean; edicion?: Edicion } = {}): Estado {
  const b = conEdicion(base0, o.edicion ?? '2014');
  const r = prepararInstancias(b, goblin.id, n, { idBase: 'g', ahora: 10, oculta: o.oculta });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(b, r.instancias);
}

describe('rasgos de iniciativa por edición', () => {
  it('Alerta: +5 en 2014 (del compendio, sin repetir) y la competencia en 2024, con el intercambio', () => {
    const a14 = rasgosIniciativa({ habilidades: [rasgo('Alert', 'dote:alert', { modificadores: [{ objetivo: 'iniciativa', valor: 5 }] })], raza: '' }, ctx('2014'));
    // El +5 ya viene en el rasgo (se suma por sus modificadores): aquí solo «no puede ser sorprendido»
    expect(a14.map((r) => r.id)).toEqual(['alerta-sorpresa']);
    const a24 = rasgosIniciativa({ habilidades: [rasgo('Alert', 'dote:alert-2024')], raza: '' }, ctx('2014'));
    expect(a24.map((r) => [r.id, r.valor])).toEqual([['alerta-2024', 3], ['alerta-intercambio', undefined]]);
  });

  it('una regla de la casa en el rasgo manda: Alerta +10 escrita a mano no suma otra vez', () => {
    const casa = rasgo('Alert', 'dote:alert-2024', { modificadores: [{ objetivo: 'iniciativa', valor: 10 }] });
    expect(rasgosIniciativa({ habilidades: [casa], raza: '' }, ctx('2024')).some((r) => r.efecto === 'suma')).toBe(false);
  });

  it('Cronurgia, Acechador de la penumbra y Espadachín suman su característica y son opcionales', () => {
    const l = rasgosIniciativa({ habilidades: [
      rasgo('Temporal Awareness', 'subclase:wizard-chronurgy-egw:temporal-awareness'),
      rasgo('Dread Ambusher', 'subclase:ranger-gloom-stalker-2024:dread-ambusher'),
      rasgo('Audacia temeraria'),
    ], raza: '' }, ctx('2014'));
    expect(l.map((r) => [r.id, r.valor, r.opcional])).toEqual([['cronurgia', 3, true], ['acechador', 2, true], ['audacia', 4, true]]);
  });

  it('Aprendiz de mucho y Atleta excepcional: mitad de competencia en 2014, nada o ventaja en 2024; no con la competencia entera', () => {
    const jack14 = rasgosIniciativa({ habilidades: [rasgo('Jack of All Trades', 'clase:bard:jack-of-all-trades')], raza: '' }, ctx('2014'));
    expect(jack14.map((r) => [r.id, r.valor])).toEqual([['polifacetico', 1]]);
    expect(rasgosIniciativa({ habilidades: [rasgo('Jack of All Trades', 'clase:bard-2024:jack-of-all-trades')], raza: '' }, ctx('2024'))).toEqual([]);
    const atleta = rasgosIniciativa({ habilidades: [rasgo('Jack of All Trades', 'clase:bard:jack-of-all-trades'), rasgo('Remarkable Athlete', 'subclase:fighter-champion:remarkable-athlete')], raza: '' }, ctx('2014'));
    expect(atleta.map((r) => [r.id, r.valor])).toEqual([['atleta', 2]]); // solo la mejor mitad (hacia arriba)
    expect(rasgosIniciativa({ habilidades: [rasgo('Remarkable Athlete', 'subclase:fighter-champion-2024:remarkable-athlete')], raza: '' }, ctx('2024'))[0].efecto).toBe('ventaja');
    const conAlerta = rasgosIniciativa({ habilidades: [rasgo('Alert', 'dote:alert-2024'), rasgo('Jack of All Trades', 'clase:bard:jack-of-all-trades')], raza: '' }, ctx('2014'));
    expect(conAlerta.some((r) => r.id === 'polifacetico')).toBe(false);
  });

  it('lo que pide elegir o repetir se ofrece, no se aplica solo; lo de «al tirar iniciativa» se recuerda', () => {
    const l = rasgosIniciativa({ habilidades: [rasgo('Ambush'), rasgo('Lucky', 'dote:lucky'), rasgo('Persistent Rage', 'clase:barbarian-2024:persistent-rage')], raza: '' }, ctx('2014', { nivelGuerrero: 10 }));
    expect(l.map((r) => [r.id, r.efecto, r.dado])).toEqual([['emboscada', 'eleccion', '1d10'], ['afortunado', 'repetir', undefined], ['al-persistent-rage', 'aviso', undefined]]);
  });

  it('en la hoja: Instinto salvaje da ventaja y Cronurgia suma su INT con su nombre', () => {
    const e = conRasgos(base0, pj2.id, [rasgo('Feral Instinct', 'clase:barbarian:feral-instinct'), rasgo('Temporal Awareness', 'subclase:wizard-chronurgy-egw:temporal-awareness')]);
    const h = hoja(e, e.personajes.find((p) => p.id === pj2.id)!);
    expect(h.iniciativa.vent).toContain('Instinto salvaje');
    expect(h.iniciativa.fuentes.map((f) => f.origen)).toContain('Temporal Awareness (Cronurgia)');
    expect(h.iniciativa.total).toBe(h.mod.des + h.mod.int);
  });
});

describe('el desglose siempre cuadra', () => {
  it('la tirada guarda d20, modificador con su origen y causas; el reductor rechaza un desglose falso', () => {
    const e = conRasgos(conEdicion(base0, '2014'), pj2.id, [rasgo('Feral Instinct', 'clase:barbarian:feral-instinct')]);
    const plan = prepararIniciativa(e, [pj2.id], { generar: secuencia(4, 15), por: 'jugador' });
    const p = plan.puestos[0];
    expect(p.detalle).toMatchObject({ como: 'app', d20: [4, 15], modo: 'ventaja', causas: { vent: ['Instinto salvaje'] }, por: 'jugador' });
    expect(totalDetalle(p.detalle!)).toBe(p.iniciativa);
    expect(validarDetalle(p.detalle!, p.iniciativa)).toBeNull();
    expect(() => hacer(e, { tipo: 'iniciativa', puestos: [{ ...p, iniciativa: p.iniciativa + 5 }] })).toThrow(/no cuadra/);
    expect(textoDetalle(p.detalle!)).toMatch(/d20 \(4, 15 → 15, ventaja\)/);
  });

  it('ventaja, desventaja o normal a elección; con una de cada se anulan', () => {
    const e = conRasgos(conEdicion(base0, '2014'), pj2.id, [rasgo('Feral Instinct', 'clase:barbarian:feral-instinct')]);
    expect(prepararIniciativa(e, [pj2.id], { opciones: { [pj2.id]: { modo: 'desventaja' } } }).tiradas[0].modo).toBeUndefined();
    expect(prepararIniciativa(e, [pj2.id], { opciones: { [pj2.id]: { modo: 'normal' } } }).puestos[0].detalle?.usos?.[0]).toMatch(/Sin ventaja ni desventaja/);
    expect(prepararIniciativa(e, [pj1.id], { opciones: { [pj1.id]: { modo: 'ventaja' } } }).tiradas[0].modo).toBeUndefined(); // Aldric: agotamiento
  });

  it('un opcional se puede quitar, una elección añade su dado y lo circunstancial va como ajuste', () => {
    const e = conRasgos(conEdicion(base0, '2014'), pj2.id, [rasgo('Temporal Awareness', 'subclase:wizard-chronurgy-egw:temporal-awareness'), rasgo('Ambush')]);
    const conTodo = prepararIniciativa(e, [pj2.id], { generar: () => 5, opciones: { [pj2.id]: { elegidos: ['emboscada'], ajustes: [{ valor: -2, motivo: 'Niebla' }] } } }).puestos[0];
    expect(conTodo.detalle?.dados?.[0]).toMatchObject({ valor: 5, origen: 'Emboscada (maniobra)' });
    expect(conTodo.detalle?.ajustes).toEqual([{ valor: -2, motivo: 'Niebla' }]);
    expect(conTodo.detalle?.usos).toContain('Emboscada (maniobra)');
    const sin = prepararIniciativa(e, [pj2.id], { generar: () => 5, opciones: { [pj2.id]: { sin: ['cronurgia'] } } }).puestos[0];
    expect(sin.detalle?.fuentes?.some((f) => /Cronurgia/.test(f.origen))).toBe(false);
    expect(validarDetalle(conTodo.detalle!, conTodo.iniciativa)).toBeNull();
  });

  it('ajustar, quitar el ajuste, repetir e intercambiar conservan la tirada', () => {
    const e = conGoblins(1);
    const [a] = prepararIniciativa(e, [pj2.id], { generar: () => 10 }).puestos;
    const conAj = ajustar(a, 3, 'Aviso del explorador');
    expect(conAj.iniciativa).toBe(a.iniciativa + 3);
    expect(quitarAjuste(conAj, 0)).toEqual(a);
    const rep = repetir(a, [17], 'Afortunado', 'jugador');
    expect(rep.detalle).toMatchObject({ d20: [17], antes: [10], repetida: 'Afortunado' });
    expect(rep.iniciativa).toBe(a.iniciativa + 7);
    const b = puesto('g:0', 20, { detalle: { como: 'total', base: 20, por: 'dm' } });
    const [na, nb] = intercambiar(a, b, 'Intercambio (Alerta)', { a: 'Nerys', b: 'Goblin' });
    expect([na.iniciativa, nb.iniciativa]).toEqual([20, a.iniciativa]);
    expect(na.detalle?.d20).toEqual([10]);
    expect(validarDetalle(na.detalle!, na.iniciativa)).toBeNull();
  });

  it('a mano: con los d20 de verdad o solo el total; los ajustes del Máster se quedan', () => {
    const e = conGoblins(1);
    const p = puestoConDados(e, pj2.id, [12])!;
    expect(p.detalle).toMatchObject({ como: 'mano', d20: [12] });
    expect(p.iniciativa).toBe(12 + hoja(e, e.personajes.find((x) => x.id === pj2.id)!).iniciativa.total);
    expect(puestoConDados(e, pj2.id, [12, 3])).toBeNull(); // dos d20 sin ventaja ni desventaja
    const conEnc = hacer(e, { tipo: 'iniciativa', puestos: [ajustar(p, 2, 'Bendición del Máster')] });
    const fijo = puestoFijo(conEnc, pj2.id, 9)!;
    expect(fijo).toMatchObject({ iniciativa: 9, detalle: { como: 'total', base: 7, ajustes: [{ valor: 2, motivo: 'Bendición del Máster' }] } });
  });
});

describe('quién puede qué', () => {
  const j2: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: pj2.nombre };
  it('el jugador tira y cambia la suya antes del combate, no la de otro ni la de una criatura', () => {
    let e = conGoblins(1);
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 12)] }, j1);
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 14)] }, j1); // corrige antes de empezar
    expect(e.encuentro!.orden[0].iniciativa).toBe(14);
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 3)] }, j1)).toBeTruthy();
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puesto('g:0', 3)] }, j1)).toMatch(/criaturas/);
    // Una criatura disfrazada de personaje tampoco
    expect(motivo(e, { tipo: 'iniciativa', puestos: [{ ...puesto('g:0', 3), tipo: 'personaje' }] }, j1)).toBeTruthy();
    expect(motivo(e, { tipo: 'quitar-de-iniciativa', ids: [pj1.id] }, j1)).toBeTruthy();
  });

  it('el Máster tira, corrige y saca a cualquiera', () => {
    let e = conGoblins(1);
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 12), puesto('g:0', 8), puesto(pj2.id, 5)] });
    e = hacer(e, { tipo: 'empezar-combate' });
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 15)] });
    expect(motivo(e, { tipo: 'quitar-de-iniciativa', ids: ['g:0'] }, dm)).toBeNull();
  });

  it('regla de la mesa: «siempre» deja corregir en combate; «nunca», ni antes', () => {
    let e = conGoblins(1);
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 12), puesto(pj2.id, 5)] });
    const nunca = hacer(e, { tipo: 'reglas-mesa', reglas: { iniciativaJugadores: 'nunca' } });
    expect(motivo(nunca, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 9)] }, j2)).toMatch(/solo la cambia el Máster/);
    let x = hacer(e, { tipo: 'empezar-combate' });
    expect(motivo(x, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 9)] }, j2)).toMatch(/combate empezado/);
    x = hacer(x, { tipo: 'reglas-mesa', reglas: { iniciativaJugadores: 'siempre' } });
    expect(x.encuentro?.permisoJugadores).toBe('siempre');
    expect(motivo(x, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 9)] }, j2)).toBeNull();
  });

  it('el jugador no quita los ajustes que puso el Máster', () => {
    let e = conGoblins(1);
    const p = puestoConDados(e, pj1.id, [10])!;
    e = hacer(e, { tipo: 'iniciativa', puestos: [ajustar(p, -2, 'Cegado por el sol')] });
    expect(motivo(e, { tipo: 'iniciativa', puestos: [puestoConDados(e, pj1.id, [15])!] }, j1)).toMatch(/ajustes/);
  });

  it('la primera tirada no se duplica: con `siFalta`, si ya la tiene, no se vuelve a tirar', () => {
    const e = hacer(conGoblins(1), { tipo: 'iniciativa', puestos: [puesto(pj1.id, 12)] }, j1);
    expect(() => hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 3)], siFalta: true }, j1)).toThrow(/Ya tenía iniciativa/);
    expect(() => hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj2.id, 3), puesto(pj2.id, 4)] })).toThrow(/repetido/);
  });
});

describe('orden y turnos sin saltos', () => {
  /** pj1 18, g:0 15, pj2 12, g:1 8; empezado; le toca a pj1. */
  const combate = () => {
    const e = hacer(conGoblins(2), { tipo: 'iniciativa', puestos: [puesto(pj1.id, 18), puesto('g:0', 15), puesto(pj2.id, 12), puesto('g:1', 8)] });
    return hacer(e, { tipo: 'empezar-combate' });
  };
  const pasa = (e: Estado) => hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });

  it('subir a quien ya actuó no le hace repetir turno en la ronda; cuenta desde la siguiente', () => {
    let e = pasa(combate()); // turno de g:0; pj1 ya actuó
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 10)] }); // pj1 bajaría detrás de pj2
    expect(e.encuentro!.turno).toBe('g:0');
    expect(e.encuentro!.rondaFija).toEqual({ ronda: 1, ids: [pj1.id, 'g:0', pj2.id, 'g:1'] });
    const vistos: string[] = [];
    for (let i = 0; i < 5; i++) { e = pasa(e); vistos.push(`${e.encuentro!.ronda}:${e.encuentro!.turno}`); }
    // Ronda 1 sin repetir a pj1; la 2 con el orden nuevo (g:0 15, pj2 12, pj1 10, g:1 8)
    expect(vistos).toEqual([`1:${pj2.id}`, '1:g:1', '2:g:0', `2:${pj2.id}`, `2:${pj1.id}`]);
  });

  it('bajar a quien aún no actuó no le hace perder el turno', () => {
    let e = combate(); // turno de pj1; nadie más ha actuado
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto('g:1', 30)] }); // g:1 subiría al principio
    const vistos: string[] = [];
    for (let i = 0; i < 4; i++) { e = pasa(e); vistos.push(`${e.encuentro!.ronda}:${e.encuentro!.turno}`); }
    expect(vistos).toEqual(['1:g:0', `1:${pj2.id}`, '1:g:1', '2:g:1']);
  });

  it('un refuerzo entra en la ronda si su número aún no ha pasado, y volver atrás respeta el orden de la ronda', () => {
    let e = pasa(combate()); // turno de g:0 (15)
    e = hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 1)] }); // fija la ronda
    const r = prepararInstancias(e, goblin.id, 1, { idBase: 'r', ahora: 20 });
    if (!r.ok) throw new Error(r.motivo);
    e = anadirInstancias(e, r.instancias);
    e = hacer(e, { tipo: 'iniciativa', puestos: [{ ...puesto('r:0', 10), tipo: 'criatura' }] });
    expect(secuenciaRonda(e.encuentro!).map((p) => p.id)).toEqual([pj1.id, 'g:0', pj2.id, 'r:0', 'g:1']);
    expect(siguienteTurno(e, e.encuentro!, -1)).toEqual({ turno: pj1.id, ronda: 1 });
  });

  it('empates según la regla de la mesa, igual en todos los navegadores', () => {
    const l = [puesto('g:0', 15, { desempate: 3 }), puesto(pj1.id, 15, { desempate: 1 })];
    expect(ordenar(l, 'des').map((p) => p.id)).toEqual(['g:0', pj1.id]);
    expect(ordenar(l, 'personajes').map((p) => p.id)).toEqual([pj1.id, 'g:0']);
    // Cambiar la regla con combate reordena sin cambiar a quién le toca
    let e = hacer(conGoblins(1), { tipo: 'iniciativa', puestos: l });
    e = hacer(e, { tipo: 'empezar-combate' });
    e = hacer(e, { tipo: 'reglas-mesa', reglas: { empateIniciativa: 'personajes' } });
    expect(e.encuentro!.orden.map((p) => p.id)).toEqual([pj1.id, 'g:0']);
    expect(e.encuentro!.turno).toBe('g:0');
  });

  it('Alerta (2014): no puede ser sorprendido si está consciente', () => {
    const e = conRasgos(conGoblins(1, { edicion: '2024' }), pj2.id, [rasgo('Alert', 'dote:alert', { modificadores: [{ objetivo: 'iniciativa', valor: 5 }] })]);
    const plan = prepararIniciativa(e, [pj2.id], { sorprendidos: [pj2.id] });
    expect(plan.puestos[0].sorprendido).toBeUndefined();
    expect(plan.tiradas[0].modo).toBeUndefined();
    expect(plan.puestos[0].detalle?.usos).toContain('No sorprendido: Alerta (2014)');
    expect(plan.puestos[0].detalle?.fuentes?.some((f) => f.origen === 'Alert' && f.valor === 5)).toBe(true);
  });
});

describe('privacidad de las criaturas ocultas', () => {
  it('su tirada es privada y su puesto no lleva desglose (el orden lo reciben todos)', () => {
    const e = conGoblins(1, { oculta: true });
    const plan = prepararIniciativa(e, ['g:0']);
    expect(plan.tiradas[0].privada).toBe(true);
    expect(plan.puestos[0].detalle).toBeUndefined();
    expect(puestoFijo(e, 'g:0', 12)!.detalle).toBeUndefined();
  });

  it('agrupadas: la oculta comparte número, pero no el desglose', () => {
    const b = conEdicion(base0, '2014');
    const r = prepararInstancias(b, goblin.id, 2, { idBase: 'g', ahora: 10 });
    if (!r.ok) throw new Error(r.motivo);
    const e = anadirInstancias(b, r.instancias.map((i, k) => (k === 1 ? { ...i, oculta: true } : i)));
    const plan = prepararIniciativa(e, ['g:0', 'g:1'], { agrupar: true, generar: () => 11 });
    expect(plan.puestos.map((p) => [p.iniciativa, !!p.detalle])).toEqual([[13, true], [13, false]]);
  });
});

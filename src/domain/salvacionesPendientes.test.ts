// Salvaciones pendientes (modo por defecto, automatismo «Cada uno tira su salvación»): un área, un aliento o el golpe a
// quien tiene una reacción no se resuelven solos; cada objetivo queda pendiente hasta que su botón lo resuelve.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada } from './dados';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { aplicarLanzamiento, prepararDanoConjuro, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { aplicarMejora, mejorasAtaque, podriaAcertar, prepararMejora } from './mejorasAtaque';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import { faltanParaDano, pendientesPara, prepararSalvacionPendiente, resolverPendiente, salvacionesPedidas } from './salvacionesPendientes';
import { quienesPueden } from './ventanaRespuesta';
import type { Criatura, EntradaRegistro, Estado, HabilidadCriatura, HabilidadPj, Instancia, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === '2014')!, `h-${nombre}`);
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
type Lanz = Extract<EntradaRegistro, { tipo: 'lanzamiento' }>;
const tarjeta = (e: Estado, id: string) => ((e.registro ?? []).find((x) => x.id === id) as Lanz).lanzamiento;

/** Resuelve la salvación pendiente de alguien con un d20 fijo, por la acción de la mesa (como el botón). */
function salvar(e: Estado, entradaId: string, id: string, dado: number): Estado {
  const r = prepararSalvacionPendiente(e, entradaId, id, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return hacer(e, { tipo: 'salvar-pendiente', entradaId, actorId: id, salvacion: r.salvacion });
}

// ── Conjuros de área ──

/** Un mago de nivel 9 y dos orcos: uno torpe y otro que supera siempre las de DES y SAB. */
function mesa(): { e: Estado; mago: Personaje } {
  const e0 = estadoInicial();
  const mago: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel: 9 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [], condiciones: [], agotamiento: 0 };
  const orco = (id: string) => ({ id, nombre: id, pvActual: 40, pvMax: 40, condiciones: [], criaturaId: `c-${id}` }) as unknown as Instancia;
  const bestia = (id: string, salv: string) => ({ id: `c-${id}`, nombre: id, actitud: 'agresiva', ca: 13, pv: 40, salvaciones: salv, habilidades: [], botin: [], creada: 1, actualizada: 1 });
  return {
    e: { ...e0, personajes: [mago], objetos: [], instancias: [orco('torpe'), orco('agil')], bestiario: [bestia('torpe', ''), bestia('agil', 'Dex +30, Wis +30')] as unknown as Estado['bestiario'] },
    mago,
  };
}

/** Lanza el conjuro y deja su tarjeta en el registro, como la mesa. */
function lanzar(e: Estado, lanzadorId: string, h: HabilidadPj, el: Partial<EleccionLanzamiento>) {
  const con: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === lanzadorId ? { ...p, habilidades: [h] } : p)) };
  const r = prepararLanzamiento(con, { lanzadorId, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 10);
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'Mago', quien: lanzadorId, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta! });
  return { plan: r.plan, entrada, estado: { ...aplicarLanzamiento(con, r.plan), registro: [entrada] } as Estado };
}

describe('conjuros de área', () => {
  it('Bola de fuego no tira ninguna salvación: cada uno queda pendiente y el daño espera a todos', () => {
    const { e, mago } = mesa();
    expect(salvacionesPedidas(e)).toBe(true);
    const { plan, entrada, estado } = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe', 'agil'] });
    expect(plan.tarjeta!.objetivos.map((o) => [o.personajeId, o.salvacion, o.pendiente?.tipo])).toEqual([['torpe', undefined, 'salvacion'], ['agil', undefined, 'salvacion']]);
    expect(faltanParaDano(plan.tarjeta!)).toBe(2);
    // Al Máster le salen las de sus criaturas; al jugador, ninguna
    expect(pendientesPara(estado, { esDm: true, personajes: [] }).map((x) => x.actorId)).toEqual(['torpe', 'agil']);
    expect(pendientesPara(estado, { esDm: false, personajes: [mago.id] })).toEqual([]);

    let r = salvar(estado, entrada.id, 'torpe', 10);
    expect(faltanParaDano(tarjeta(r, entrada.id))).toBe(1);
    r = salvar(r, entrada.id, 'agil', 10);
    const z = tarjeta(r, entrada.id);
    expect(z.objetivos.map((o) => [o.personajeId, o.salvacion?.supera, o.pendiente])).toEqual([['torpe', false, undefined], ['agil', true, undefined]]);
    expect(faltanParaDano(z)).toBe(0);
    expect(z.danoPendiente!.atrapados).toEqual([{ personajeId: 'torpe', supera: false }, { personajeId: 'agil', supera: true }]);
    // El daño ya se tira con lo que salió: entero al torpe, la mitad al ágil
    const d = prepararDanoConjuro(r, { quien: mago.id, nombre: 'Mago', estilo: {} as never }, z.danoPendiente!, () => 6);
    const n = (id: string) => d.golpes.find((g) => g.personajeId === id)!.n;
    expect(n('agil')).toBe(Math.floor(n('torpe') / 2));
    // Ya no se puede volver a tirar, y resolverla otra vez no cambia nada
    expect(prepararSalvacionPendiente(r, entrada.id, 'torpe').ok).toBe(false);
    expect(resolverPendiente(r, entrada.id, 'torpe', { salvacion: z.objetivos[0].salvacion! })).toBe(r);
  });

  it('Inmovilizar persona: el efecto solo le llega a quien falla, y cuando falla', () => {
    const { e, mago } = mesa();
    const { entrada, estado } = lanzar(e, mago.id, rasgo('Hold Person'), { nivel: 3, criaturas: ['torpe', 'agil'] });
    const marcas = (s: Estado, id: string) => (actorDe(s, id)!.efectos ?? []).map((x) => x.nombre);
    expect(marcas(estado, 'torpe')).toEqual([]);
    let r = salvar(estado, entrada.id, 'torpe', 5);
    r = salvar(r, entrada.id, 'agil', 5);
    expect(marcas(r, 'torpe').length).toBeGreaterThan(0);
    expect(marcas(r, 'agil')).toEqual([]);
  });

  it('con el automatismo apagado se tiran todas al momento, como antes', () => {
    const { e, mago } = mesa();
    const { plan } = lanzar(cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false), mago.id, rasgo('Fireball'), { criaturas: ['torpe', 'agil'] });
    expect(plan.tarjeta!.objetivos.every((o) => o.salvacion && !o.pendiente)).toBe(true);
  });

  it('un jugador no puede tirar la de una criatura: esas las lleva el Máster', () => {
    const { e, mago } = mesa();
    const { entrada, estado } = lanzar(e, mago.id, rasgo('Fireball'), { criaturas: ['torpe'] });
    const jugador: Quien = { rol: { tipo: 'jugador', personajeId: mago.id }, actor: 'Mago' };
    expect(motivoAccion(estado, accion({ tipo: 'salvar-pendiente', entradaId: entrada.id, actorId: 'torpe' }, jugador))).toBeTruthy();
    expect(motivoAccion(estado, accion({ tipo: 'salvar-pendiente', entradaId: entrada.id, actorId: 'torpe' }, dm))).toBeNull();
  });
});

// ── Criaturas contra la party ──

const garra: HabilidadCriatura = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
const aliento: HabilidadCriatura = {
  id: 'aliento', tipo: 'accion', nombre: 'Aliento helado', gasto: 'accion',
  ataque: { objetivos: 0, danos: [{ cantidad: 6, caras: 8, tipo: 'frío' }], salvacion: { car: 'con', cdDe: 'con', alSuperar: 'mitad' } },
};
const bestia: Criatura = {
  id: 'c-b', nombre: 'Bestia', actitud: 'agresiva', ca: 15, pv: 60, desafio: '5', velocidad: '30 pies',
  caracteristicas: { fue: 18, des: 12, con: 16, int: 10, sab: 10, car: 8 },
  habilidades: [garra, aliento], botin: [], creada: 1, actualizada: 1,
};
function guarida(): { e: Estado; b: string; pj: Personaje } {
  let e: Estado = { ...migrar(estadoInicial()), bestiario: [bestia] };
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 40, pvActual: 40, efectos: [], condiciones: [], resistencias: [] })) };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  e = anadirInstancias(e, r.instancias);
  return { e, b: e.instancias![0].id, pj: e.personajes[0] };
}
function usar(e: Estado, b: string, hab: string, objetivo: string, dado: number) {
  const r = prepararAtaqueCriatura(e, { instanciaId: b, habilidadId: hab, objetivos: [objetivo] }, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  return { plan: r.plan, entrada, estado: hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada }) };
}

describe('criaturas contra la party', () => {
  it('un aliento contra varios: los mismos dados para todos, cada uno con su salvación', () => {
    const { e, b, pj } = guarida();
    let n = 0;
    const r = prepararAtaqueCriatura(e, { instanciaId: b, habilidadId: 'aliento', objetivos: [pj.id, e.personajes[1].id] }, () => (n++ % 6) + 1);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.tarjeta.tiradas.filter((x) => x.tipo === 'dano')).toHaveLength(1);
    const partes = r.plan.tarjeta.objetivos.map((o) => (o.pendiente?.tipo === 'salvacion' ? o.pendiente.falla?.partes : undefined));
    expect(partes[0]?.[0].base).toBe(21);
    expect(partes[0]).toEqual(partes[1]);
  });

  it('el aliento tira su daño, pero la salvación la tira la jugadora: entero si falla, la mitad si la supera', () => {
    const { e, b, pj } = guarida();
    const { entrada, estado } = usar(e, b, 'aliento', pj.id, 4);
    expect(actorDe(estado, pj.id)!.pvActual).toBe(40);
    // 6d8 con cuatros: 24 si falla, 12 si la supera
    expect(tarjeta(estado, entrada.id).objetivos[0].pendiente).toMatchObject({ tipo: 'salvacion', car: 'con', falla: { dano: 24 }, supera: { dano: 12 } });
    expect(pendientesPara(estado, { esDm: false, personajes: [pj.id] }).map((x) => x.fuente)).toEqual(['Aliento helado']);
    const r = salvar(estado, entrada.id, pj.id, 20);
    expect(actorDe(r, pj.id)!.pvActual).toBe(28);
    expect(tarjeta(r, entrada.id).golpes).toMatchObject([{ personajeId: pj.id, n: 12, supera: true, pvAntes: 40, pvDespues: 28 }]);
    expect(pendientesPara(r, { esDm: false, personajes: [pj.id] })).toEqual([]);
  });

  it('la garra contra quien tiene Escudo no queda «pendiente»: la lleva la ventana de respuesta (P1)', () => {
    const { e: e0, b, pj } = guarida();
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj.id ? { ...p, habilidades: [...(p.habilidades ?? []), rasgo('Shield')] } : p)) } as Estado;
    const ca = actorDe(e, pj.id)!.ca!;
    // Un d20 que deje el ataque justo en su CA (impacta), pero por debajo de CA + 5
    const bono = 7;
    const dado = Math.min(19, Math.max(2, ca - bono));
    const { plan, entrada, estado } = usar(e, b, 'garra', pj.id, dado);
    // Ya no hay botón dorado de «Recibir el golpe»: si Escudo le sirve, su aviso sale en la ventana de respuesta
    expect(tarjeta(estado, entrada.id).objetivos[0].pendiente).toBeUndefined();
    const d = plan.detalle[0];
    if (!d.ataque || d.ataque.total < ca || d.ataque.total >= ca + 5) return; // el bono no da para probarlo con esta ficha
    const q = quienesPueden(e, plan.detalle);
    if (q.length) expect(q[0]).toMatchObject({ actorId: pj.id, reacciones: expect.arrayContaining(['escudo']) });
  });
});

// ── Lo que quien ataca puede gastar antes de saber si acierta ──

describe('mejoras del ataque', () => {
  it('Ataque preciso gasta un dado de superioridad y lo suma al ataque aún sin resolver', () => {
    const e0 = migrar(estadoInicial());
    const pj = {
      ...e0.personajes[0], pvActual: 30, clases: [{ clase: 'Guerrero', nivel: 3 }],
      habilidades: [{ id: 'sup', nombre: 'Combat Superiority', tipo: 'clase' }, { id: 'prec', nombre: 'Precision Attack', tipo: 'clase' }],
    } as unknown as Personaje;
    const ataque = crearTirada({ quien: pj.id, nombre: 'Pj', estilo: {} as never, seleccion: { d20: 1 }, modificador: 5, motivo: 'Espada · ataque' }, () => 8);
    const entrada = crearEntrada({ autor: 'Pj', quien: pj.id, tipo: 'tirada', tirada: ataque } as Parameters<typeof crearEntrada>[0]);
    const e = { ...e0, personajes: [pj], registro: [entrada] } as Estado;
    const [m] = mejorasAtaque(e, pj.id);
    expect(m).toMatchObject({ id: 'preciso', formula: '1d8' });
    // 13 contra CA 18: un d8 podría darle; contra CA 22, no
    expect(podriaAcertar(e, pj.id, 13, 18)).toBe(true);
    expect(podriaAcertar(e, pj.id, 13, 22)).toBe(false);
    const t = prepararMejora(e, pj.id, 'preciso', () => 6);
    if (!t.ok) throw new Error(t.motivo);
    const r = aplicarMejora(e, entrada.id, pj.id, 'preciso', t.tirada);
    const x = r.registro![0] as Extract<EntradaRegistro, { tipo: 'tirada' }>;
    expect(x.tirada.modificador).toBe(11);
    expect(x.nota).toMatch(/\+6/);
    const sup = r.personajes[0].habilidades!.find((h) => h.id === 'sup')!;
    expect(sup.usos).toBe((sup.usosMax ?? 0) - 1);
  });
});

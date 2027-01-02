// Las reacciones de los objetos mágicos ante un golpe o una salvación, con los objetos reales de las dos ediciones: se ofrecen
// donde las de los rasgos, hacen lo que dice su texto y gastan los usos o las cargas del objeto.

import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { atajosPara, gastarAtajo, type ContextoTirada } from './atajosTirada';
import { objetoDeEntrada, type EntradaObjeto } from './compendio';
import { agotadoRecurso } from './economia';
import { QUIEN_DM, type Tirada } from './dados';
import type { Edicion } from './ediciones';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { misReacciones } from './misReacciones';
import { proteccionesDe, valorProteccion, vistaProteccion } from './proteger';
import { crearEntrada } from './registro';
import type { Estado, TarjetaLanzamiento } from './tipos';
import { atajosContraGolpe, ESPERA_MS, quienesPueden, recibe } from './ventanaRespuesta';

const TODO = magicos as unknown as (EntradaObjeto & { version: Edicion })[];
const yo = (e: Estado) => e.personajes[0], otro = (e: Estado) => e.personajes[1], obj = (e: Estado) => e.objetos[0];
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, { rol: { tipo: 'dm' }, actor: 'DM' }));
type Golpe = { tipo?: string; distancia?: true; conjuro?: true };

/** El héroe con ese objeto puesto, otro personaje a 5 pies y un orco que ataca a los dos. */
function mesa(nombre: string, ed: Edicion, g: Golpe = {}): Estado {
  const e = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
  const entrada = TODO.find((x) => x.nombre === nombre && x.version === ed)!;
  expect(entrada, `${nombre} ${ed}`).toBeTruthy();
  const o = { ...objetoDeEntrada(entrada, { tipo: 'personaje', id: yo(e).id }), id: 'o1', sintonizado: true, funcionaSinEquipar: true };
  const garra = { id: 'garra', tipo: 'accion', nombre: 'Golpe', gasto: 'accion', ataque: {
    tirada: { alcance: g.distancia ? 'distancia' : 'cac', clase: g.conjuro ? 'conjuro' : 'arma', car: 'fue', competente: true }, ...(g.distancia ? { rango: { normal: 80 } } : { alcancePies: 5 }),
    objetivos: 1, danos: [{ cantidad: 4, caras: 6, tipo: g.tipo ?? 'cortante' }] } };
  const f = (actorId: string, x: number) => ({ id: `f-${actorId}`, escenaId: 'esc', actorId, x, y: 10, creada: 1, actualizada: 1 });
  return {
    ...e, registro: [], objetos: [o], personajes: e.personajes.slice(0, 2).map((p, i) => ({ ...p, condiciones: [], efectos: [], resistencias: [], pvActual: 60, pvMax: 100, ...(i ? { habilidades: [] } : {}) })),
    bestiario: [{ id: 'c', nombre: 'Orco', actitud: 'agresiva', tamano: 'Mediano', ca: 15, pv: 90, desafio: '5', caracteristicas: { fue: 18, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [garra], botin: [], creada: 1, actualizada: 1 }],
    instancias: [{ id: 'orco', criaturaId: 'c', nombre: 'Orco', numero: 1, pvActual: 90, pvMax: 90, condiciones: [], creada: 1 }],
    escenas: [{ id: 'esc', nombre: 'Prado', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }], mesa: { activa: 'esc' },
    fichas: [f('orco', 11), f(yo(e).id, 10), f(otro(e).id, 9)],
  } as unknown as Estado;
}

/** El orco golpea con ese d20; cada dado de daño saca 4 (16 en total, 32 si es crítico). */
function ataca(e: Estado, aQuien = yo(e).id, d20 = 19) {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'orco', habilidadId: 'garra', objetivos: [aQuien] }, (c) => (c === 20 ? d20 : 4));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  const quienes = quienesPueden(e, r.plan.detalle);
  return { id: entrada.id, d: r.plan.detalle[0], quienes, e: hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada, ...(quienes.length ? { espera: { hasta: 1000 + ESPERA_MS, quienes } } : {}) }) };
}
type Ataque = ReturnType<typeof ataca>;
const protege = (x: Ataque) => proteccionesDe(x.e, yo(x.e).id, x.d);
/** Usa la primera protección y resuelve el golpe. */
function usa(x: Ataque, dados = 0) {
  const pr = protege(x)[0];
  const r = hacer(x.e, { tipo: 'responder-ventana', entradaId: x.id, actorId: yo(x.e).id, reaccion: 'protege', protege: { id: pr.id, sobre: pr.sobre }, valor: pr.hace === 'resta' ? valorProteccion(pr, dados) : 0, entrada: crearEntrada({ autor: 'x', quien: yo(x.e).id, tipo: 'mensaje', texto: 'usa' }) });
  const t = (r.registro!.find((y) => y.id === x.id) as { lanzamiento: TarjetaLanzamiento }).lanzamiento;
  return { pr, queda: recibe(t.espera!.detalle[0]), lineas: t.objetivos.flatMap((o) => o.cambios).join(' · '), e: hacer(r, { tipo: 'resolver-ventana', entradaId: x.id }) };
}

describe('Objetos que responden a un golpe', () => {
  it('Gloves of Missile Snaring: 1d10 + DES menos, solo contra un arma a distancia, en las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      const x = ataca(mesa('Gloves of Missile Snaring', ed, { distancia: true }));
      expect(x.quienes[0].protege).toEqual([{ id: 'proyectiles', sobre: yo(x.e).id }]);
      expect(vistaProteccion(x.e, x.d, protege(x)[0])).toBe('resta 1d10 + 2');
      const r = usa(x, 7);
      expect(r.queda).toBe(7);
      expect(yo(r.e).pvActual).toBe(53);
      expect(agotadoRecurso(x.e, yo(x.e).id, 'reaccion')).toBe(false);
      expect(ataca(mesa('Gloves of Missile Snaring', ed)).quienes).toEqual([]);
      expect(ataca(mesa('Gloves of Missile Snaring', ed, { distancia: true, conjuro: true })).quienes).toEqual([]);
    }
  });

  it('Orb of Shielding: cada uno, solo su tipo de daño', () => {
    const orbes = TODO.filter((x) => x.nombre.startsWith('Orb of Shielding'));
    expect(orbes).toHaveLength(8);
    const tipos = orbes.map((o) => {
      const con = ['fuego', 'radiante', 'veneno', 'ácido', 'relámpago', 'trueno', 'necrótico', 'frío', 'fuerza', 'psíquico'].filter((tipo) => ataca(mesa(o.nombre, '2014', { tipo })).quienes.length);
      return con.join(' y ');
    });
    expect(tipos.sort()).toEqual(['frío', 'fuego', 'fuerza', 'necrótico', 'psíquico', 'radiante', 'relámpago y trueno', 'veneno y ácido']);
    expect(usa(ataca(mesa('Orb of Shielding (Fernian Basalt)', '2014', { tipo: 'fuego' })), 3).queda).toBe(13);
  });

  it('Absorbing Tattoo: nada de ese daño y recupera la mitad; una vez hasta el amanecer', () => {
    const tatuajes = TODO.filter((x) => / Absorbing Tattoo$/.test(x.nombre));
    expect(tatuajes).toHaveLength(10);
    const x = ataca(mesa('Fire Absorbing Tattoo', '2014', { tipo: 'fuego' }));
    // Ya resiste el fuego: 16 son 8, y de esos recupera 4
    expect(recibe(x.d)).toBe(8);
    expect(vistaProteccion(x.e, x.d, protege(x)[0])).toBe('0 en vez de 8 y recuperas 4');
    const r = usa(x);
    expect(r.queda).toBe(0);
    expect(r.lineas).toContain('recupera 4 PV');
    expect(yo(r.e).pvActual).toBe(64);
    expect(obj(r.e).habilidades![0].usos).toBe(0);
    expect(ataca({ ...r.e, personajes: r.e.personajes.map((p) => ({ ...p, economia: undefined })) }).quienes).toEqual([]);
    expect(ataca(mesa('Fire Absorbing Tattoo', '2014', { tipo: 'frío' })).quienes).toEqual([]);
  });

  it('Guardian Emblem: el crítico, propio o de un aliado, pasa a golpe normal y gasta una carga', () => {
    const e = mesa('Guardian Emblem', '2014');
    expect(ataca(e).quienes).toEqual([]);
    for (const id of [yo(e).id, otro(e).id]) {
      const r = usa(ataca(e, id, 20));
      expect(r.queda).toBe(16);
      expect(obj(r.e).cargas).toBe(obj(e).cargas! - 1);
    }
  });

  it("Shadowfell Brand, Jester's Mask, Pariah's Shield y Ruidium Shield", () => {
    expect(usa(ataca(mesa('Shadowfell Brand Tattoo', '2014'))).queda).toBe(8);
    const m = usa(ataca(mesa("Jester's Mask", '2014')));
    expect([m.queda, yo(m.e).pvActual]).toEqual([0, 60]);
    const p = mesa("Pariah's Shield", '2014'), r = usa(ataca(p, otro(p).id));
    expect([yo(r.e).pvActual, otro(r.e).pvActual]).toEqual([44, 60]);
    expect(ataca(p).quienes).toEqual([]);
    const s = ataca(mesa('Ruidium Shield', '2014', { tipo: 'psíquico' }));
    expect(vistaProteccion(s.e, s.d, protege(s)[0])).toBe('0 en vez de 8; va a otro a 30 pies: aplícaselo');
    expect(ataca(mesa('Ruidium Shield', '2014')).quienes).toEqual([]);
  });

  it('Atlas of Endless Horizons hace fallar el golpe y gasta una carga', () => {
    const e = mesa('Atlas of Endless Horizons', '2014'), m = usa(ataca(e));
    expect([m.pr.id, m.queda, yo(m.e).pvActual]).toEqual(['atlas', 0, 60]);
    expect(obj(m.e).cargas).toBe(obj(e).cargas! - 1);
  });

  it('Chattering (a cualquiera) y Skyblinder Staff (a uno): desventaja al ataque', () => {
    for (const [nombre, ed, id, aOtro] of [['Chattering Staff of Skulls', '2024', 'calaveras', 1], ['Pulverizing Staff of Skulls', '2024', 'calaveras', 1], ['Skyblinder Staff', '2014', 'bengala', 0]] as const) {
      const e = mesa(nombre, ed);
      for (const [quien, n] of [[yo(e).id, 1], [otro(e).id, aOtro]] as const) {
        const x = ataca(e, quien, 12), l = atajosContraGolpe(x.e, yo(e).id, x.d).filter((y) => y.id === id);
        expect(l, `${nombre} ${quien}`).toHaveLength(n);
        if (l[0]) expect(l[0].ajuste(3)).toEqual({ tipo: 'modo', modo: 'desventaja', valor: 3 });
      }
    }
  });

  it('Medal of the Horizonback y Quarterstaff of the Acrobat: +5 a la CA; el medallón dura hasta su turno', () => {
    for (const [nombre, ed, id, dura] of [['Medal of the Horizonback', '2014', 'medalla', 5], ['Quarterstaff of the Acrobat', '2024', 'giro', 0]] as const) {
      const e = mesa(nombre, ed), ca = hoja(e, yo(e)).ca.total;
      // Con +4 de Fuerza y competencia +3 (desafío 5), saca justo su CA
      const x = ataca(e, yo(e).id, ca - 7), a = atajosContraGolpe(x.e, yo(e).id, x.d).filter((y) => y.id === id);
      expect(a, nombre).toHaveLength(1);
      const r = gastarAtajo(x.e, a[0].uso);
      expect(hoja(r, yo(r)).ca.total).toBe(ca + dura);
      expect(obj(r).habilidades!.find((h) => /Medal|Deflection/.test(h.nombre))!.usos).toBe(0);
      expect(() => gastarAtajo({ ...r, personajes: e.personajes }, a[0].uso)).toThrow();
    }
  });

  it('Salen en la lista de reacciones de quien lo lleva', () => {
    const e = mesa('Gloves of Missile Snaring', '2024');
    expect(misReacciones(e, yo(e)).find((x) => x.id === 'proyectiles')?.texto).toBe('Resta daño cuando te golpean');
  });
});

describe('Objetos que cambian una tirada', () => {
  const t: Tirada = { id: 't', fecha: 1, quien: 'x', nombre: 'x', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: 5 }], modificador: 2, motivo: 'Salvación' };
  const de = (e: Estado, c: Partial<ContextoTirada>) => atajosPara(e, yo(e).id, { t, de: yo(e).id, ...c }).filter((a) => a.id.includes('objh:'));

  it('Ring of Evasion: una salvación de DES fallada se supera con una carga, en las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = mesa('Ring of Evasion', ed), [a] = de(e, { salvacion: { cd: 15, car: 'des' } });
      expect(a.ajuste(0)).toEqual({ tipo: 'sumar', n: 8 });
      const r = gastarAtajo(e, a.uso);
      expect(obj(r).cargas).toBe(2);
      expect(agotadoRecurso(r, yo(r).id, 'reaccion')).toBe(true);
      expect(de(e, { salvacion: { cd: 15, car: 'con' } })).toEqual([]);
      expect(de(e, { salvacion: { cd: 7, car: 'des' } })).toEqual([]);
      expect(de({ ...e, objetos: e.objetos.map((o) => ({ ...o, cargas: 0 })) }, { salvacion: { cd: 15, car: 'des' } })).toEqual([]);
    }
  });

  it('Scarab of Protection y Staff of Charming', () => {
    for (const [nombre, ed] of [['Scarab of Protection', '2014'], ['Scarab of Protection', '2024'], ['Staff of Charming', '2024']] as const) {
      const [a] = de(mesa(nombre, ed), { salvacion: { cd: 15, car: 'sab' } });
      expect(a.ajuste(0), nombre).toEqual({ tipo: 'sumar', n: 8 });
      expect(!!a.uso.reaccion).toBe(nombre !== 'Staff of Charming');
    }
  });

  it('Jewel of Three Prayers: repite la de un aliado; Astromancy Archive y Wheel of Stars suman a un aliado y restan a un enemigo', () => {
    const j = mesa('Jewel of Three Prayers (Awakened)', '2014'), s = { salvacion: { cd: 15, car: 'sab' as const } };
    expect(de(j, { de: otro(j).id, ...s })).toHaveLength(1);
    expect(de(j, s)).toEqual([]);
    for (const [nombre, dado] of [['Astromancy Archive', '1d4'], ['Wheel of Stars', '1d10']]) {
      const e = mesa(nombre, '2014');
      expect(de(e, { de: otro(e).id, ...s })[0].ajuste(3), nombre).toEqual({ tipo: 'sumar', n: 3, dados: dado });
      expect(de(e, { de: QUIEN_DM, contra: [yo(e).id], atacanteId: 'orco' })[0].ajuste(3)).toEqual({ tipo: 'sumar', n: -3, dados: dado });
    }
  });
});

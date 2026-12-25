// Fichas de criatura: ataques estructurados, defensas, pasivas, recursos, legendarias y conjuros (fichaCriatura.ts,
// ataqueCriatura.ts, lanzadorCriatura.ts). Los casos de la prueba de la usuaria, de punta a punta por las acciones.

import { describe, expect, it, vi } from 'vitest';

// Estas pruebas son del modo «la app tira todas las salvaciones al momento» (automatismo «Cada uno tira su salvación»
// apagado). El modo por defecto, con cada salvación pendiente de su botón, está en salvacionesPendientes.test.ts.
vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { TIPOS_DANO } from './catalogo';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe, ajustarDano, listaDefensas } from './actor';
import { datosAccionCriatura, motivoNoPuede, prepararAtaqueCriatura } from './ataqueCriatura';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { maximoRecurso, recursoDe } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import {
  bonoAtaque, cdConjurosCriatura, claveDano, competenciaDe, type DefensaTipo, escribirDefensas, formulaParte, leerDefensas, recursosDe, salvacionesDeFicha,
} from './fichaCriatura';
import { conSombra, prepararConjuroCriatura } from './lanzadorCriatura';
import { hoja } from './hoja';
import { legendariasMax } from './monstruo';
import { migrar } from './objetos';
import { pendientesPorTurno } from './porTurno';
import { crearEntrada } from './registro';
import { datosParaParty } from './bestiario';
import { tirarSalvacion } from './salvaciones';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const conjuro = (nombre: string) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === '2014')!, `cj-${nombre}`);
const fijo = (n: number) => () => n;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

const garra: HabilidadCriatura = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
const aliento: HabilidadCriatura = {
  id: 'aliento', tipo: 'accion', nombre: 'Aliento helado', gasto: 'accion', recarga: '5-6',
  ataque: { objetivos: 0, danos: [{ cantidad: 6, caras: 8, tipo: 'frío' }], salvacion: { car: 'con', cdDe: 'con', alSuperar: 'mitad' } },
};
const cola: HabilidadCriatura = {
  id: 'cola', tipo: 'legendaria', nombre: 'Coletazo', gasto: 'legendaria', gastoLegendario: 2,
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 10, danos: [{ cantidad: 1, caras: 8, car: 'fue', tipo: 'contundente' }] },
};
const piel: HabilidadCriatura = {
  id: 'piel', tipo: 'rasgo', nombre: 'Piel ardiente', automatizacion: 'auto',
  modificadores: [{ objetivo: 'ventaja', texto: 'Salvaciones de SAB', aplicaA: ['salv:sab'] }, { objetivo: 'ca', valor: 1 }],
  disparos: [{ cuando: 'inicio-turno', formula: '1d6', cura: true }, { cuando: 'al-recibir-dano', formula: '1d10', tipo: 'fuego' }],
};
const furia: HabilidadCriatura = { id: 'furia', tipo: 'rasgo', nombre: 'Furia', automatizacion: 'manual', modificadores: [{ objetivo: 'dano', valor: 2 }] };

const bestia: Criatura = {
  id: 'c-b', nombre: 'Bestia', actitud: 'agresiva', ca: 15, pv: 60, desafio: '5', velocidad: '30 pies',
  caracteristicas: { fue: 18, des: 12, con: 16, int: 10, sab: 10, car: 8 },
  salvacionesFicha: { con: { comp: true } },
  resistencias: escribirDefensas([{ tipo: 'contundente', noMagico: true }, { tipo: 'cortante', noMagico: true }]),
  inmunidades: 'fuego', vulnerabilidades: 'frío', inmuneCondiciones: ['asustado'],
  recursos: { acciones: 2, legendarias: 3 },
  habilidades: [garra, aliento, cola, piel, furia],
  botin: [], creada: 1, actualizada: 1,
};
const maga: Criatura = {
  id: 'c-m', nombre: 'Maga', actitud: 'agresiva', ca: 12, pv: 40, desafio: '6',
  caracteristicas: { fue: 9, des: 14, con: 11, int: 17, sab: 12, car: 11 },
  lanzador: { car: 'int', nivel: 9, espacios: [4, 3, 3, 3, 1], conjuros: [conjuro('Fire Bolt'), conjuro('Magic Missile'), conjuro('Fireball')] },
  habilidades: [], botin: [], creada: 1, actualizada: 1,
};

function mesa(): Estado {
  let e: Estado = { ...migrar(estadoInicial()), bestiario: [bestia, maga] };
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 40, pvActual: 40, efectos: [], condiciones: [], resistencias: [] })) };
  for (const [c, id] of [[bestia, 'b'], [maga, 'm']] as const) {
    const r = prepararInstancias(e, c.id, c === bestia ? 2 : 1, { idBase: id, ahora: 1 });
    if (!r.ok) throw new Error(r.motivo);
    e = anadirInstancias(e, r.instancias);
  }
  return e;
}
const ids = (e: Estado) => (e.instancias ?? []).filter((i) => i.criaturaId === 'c-b').map((i) => i.id);
const idMaga = (e: Estado) => (e.instancias ?? []).find((i) => i.criaturaId === 'c-m')!.id;
const entradaDe = (plan: { tarjeta: import('./tipos').TarjetaLanzamiento }) => crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: plan.tarjeta });

describe('la ficha', () => {
  it('competencia por desafío, salvaciones con competencia y bono de ataque', () => {
    expect(competenciaDe(bestia)).toBe(3);
    expect(salvacionesDeFicha(bestia)?.con).toBe(6);
    expect(bonoAtaque(bestia, garra.ataque!)).toBe(7);
    expect(formulaParte(bestia, garra.ataque!.danos[0])).toBe('2d6+4');
    expect(cdConjurosCriatura(maga)).toBe(8 + 3 + 3);
  });
  it('recursos: dos acciones, legendarias apuntadas', () => {
    expect(recursosDe(bestia)).toMatchObject({ acciones: 2, adicionales: 1, reacciones: 1, legendarias: 3 });
  });
  it('defensas: selector ⇄ texto, con «de ataques no mágicos» por tipo', () => {
    const d = leerDefensas(bestia.resistencias);
    expect(d.tipos).toEqual([{ tipo: 'contundente', noMagico: true }, { tipo: 'cortante', noMagico: true }]);
    expect(leerDefensas('bludgeoning, piercing, and slashing from nonmagical attacks').tipos.map((x) => !!x.noMagico)).toEqual([true, true, true]);
    expect(listaDefensas('bludgeoning, piercing, and slashing from nonmagical attacks').length).toBe(3);
  });
  it('conserva la excepción de armas plateadas y separa los tres tipos del bloque inglés', () => {
    const texto = "bludgeoning, piercing, and slashing from nonmagical attacks that aren't silvered";
    const d = leerDefensas(texto);
    expect(d.tipos).toEqual([
      { tipo: 'contundente', noMagico: true, noPlateado: true },
      { tipo: 'perforante', noMagico: true, noPlateado: true },
      { tipo: 'cortante', noMagico: true, noPlateado: true },
    ]);
    expect(leerDefensas(escribirDefensas(d.tipos)).tipos).toEqual(d.tipos);
    const resistencias = listaDefensas(texto);
    expect(resistencias).toHaveLength(3);
    expect(ajustarDano({ resistencias, inmunidades: [], vulnerabilidades: [] }, 10, 'cortante').dano).toBe(5);
    expect(ajustarDano({ resistencias, inmunidades: [], vulnerabilidades: [] }, 10, 'cortante', true).dano).toBe(10);
    expect(ajustarDano({ resistencias, inmunidades: [], vulnerabilidades: [] }, 10, 'cortante', false, true).dano).toBe(10);
  });
  it('defensas: las palabras con tilde no se cortan por la «o» o la «y» final', () => {
    expect(leerDefensas('frío')).toEqual({ tipos: [{ tipo: 'frio' }], otras: [] });
    expect(leerDefensas('inmune al frío y al fuego').tipos).toEqual([{ tipo: 'frio' }, { tipo: 'fuego' }]);
    expect(leerDefensas('fuego o frío').tipos).toEqual([{ tipo: 'fuego' }, { tipo: 'frio' }]);
    expect(leerDefensas('ácido, necrótico y psíquico').tipos.map((x) => x.tipo)).toEqual(['acido', 'necrotico', 'psiquico']);
    expect(leerDefensas('frío y contundente de ataques no mágicos').tipos).toEqual([{ tipo: 'frio', noMagico: true }, { tipo: 'contundente', noMagico: true }]);
    // Lo que no es un tipo sigue en «otras», tal cual
    expect(leerDefensas('todo el daño')).toEqual({ tipos: [], otras: ['todo el daño'] });
  });
  it('defensas: escribirDefensas → leerDefensas devuelve lo mismo, con todos los tipos', () => {
    const tipos: DefensaTipo[] = [...TIPOS_DANO.map((t) => ({ tipo: claveDano(t) })), { tipo: 'frio', noMagico: true }, { tipo: 'contundente', noMagico: true }];
    const texto = escribirDefensas(tipos, ['daño de criaturas de la Infraoscuridad']);
    expect(texto).toContain('frío');
    expect(leerDefensas(texto)).toEqual({ tipos, otras: ['daño de criaturas de la Infraoscuridad'] });
  });
  it('defensas: el frío en español cuenta en el combate', () => {
    const a = { resistencias: listaDefensas('frío'), inmunidades: listaDefensas('inmune al fuego y al frío'), vulnerabilidades: [] };
    expect(ajustarDano({ ...a, inmunidades: [] }, 11, 'frío')).toEqual({ dano: 5, defensa: 'resistente' });
    expect(ajustarDano(a, 11, 'cold').defensa).toBe('inmune');
  });
});

describe('en combate', () => {
  it('su economía: dos acciones por turno', () => {
    const e = mesa();
    expect(maximoRecurso(e, ids(e)[0], 'accion')).toBe(2);
    expect(recursoDe(e, ids(e)[0], 'accion').quedan).toBe(2);
  });

  it('resistencias, inmunidades y vulnerabilidades: una vez cada una; CA de su pasiva; inmune a asustado', () => {
    const e = mesa();
    const a = actorDe(e, ids(e)[0])!;
    expect(ajustarDano(a, 10, 'cortante', false).dano).toBe(5);
    expect(ajustarDano(a, 10, 'cortante', true).dano).toBe(10);
    expect(ajustarDano(a, 10, 'fuego', true).dano).toBe(0);
    expect(ajustarDano(a, 10, 'frío', true).dano).toBe(20);
    expect(a.ca).toBe(16);
    expect(a.inmuneCondiciones).toContain('asustado');
  });

  it('pasiva automática: ventaja en salvaciones de SAB', () => {
    const e = mesa();
    expect(tirarSalvacion(e, ids(e)[0], 'sab', 10, 'prueba', fijo(10))!.tirada.modo).toBe('ventaja');
  });

  it('no se le puede poner una condición a la que es inmune', () => {
    const e = mesa();
    const b = ids(e)[0];
    const x = hacer(e, { tipo: 'condiciones', personajeId: b, anadir: ['asustado'] } as never);
    expect(x.instancias!.find((i) => i.id === b)!.condiciones).not.toContain('asustado');
  });

  it('ataque: tira contra la CA, aplica el daño, gasta una acción y deja la tarjeta', () => {
    let e = mesa();
    const [b1] = ids(e);
    const pj = e.personajes[0].id;
    const r = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'garra', objetivos: [pj] }, fijo(4));
    if (!r.ok) throw new Error(r.motivo);
    // 4 + 7 = 11 contra la CA del personaje; sus dados de daño valen 4: 4 + 4 + 4 = 12
    const entrada = entradaDe(r.plan);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada });
    expect((e.registro ?? []).some((x) => x.id === entrada.id)).toBe(true);
    const golpe = r.plan.tarjeta.golpes?.[0];
    expect(e.personajes[0].pvActual).toBe(40 - (golpe?.n ?? 0));
  });

  it('el aliento pide salvación, recarga, y la vulnerabilidad duplica', () => {
    let e = mesa();
    const [b1, b2] = ids(e);
    const antes = actorDe(e, b2)!.pvActual;
    const r = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'aliento', objetivos: [b2] }, fijo(1));
    if (!r.ok) throw new Error(r.motivo);
    // 6d8 con unos: 6; falla la salvación (1 + 6 < CD 14); vulnerable al frío: 12
    expect(r.plan.danos.find((x) => x.actorId === b2)!.n).toBe(12);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    expect(actorDe(e, b2)!.pvActual).toBe(antes - 12);
    expect(motivoNoPuede(e, e.instancias!.find((i) => i.id === b1)!, aliento)).toMatch(/recargando/);
  });

  it('el daño de un aliento se tira una vez para todos los que pilla', () => {
    const e = mesa(), [b1, b2] = ids(e);
    const r = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'aliento', objetivos: [b2, e.personajes[0].id] });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.tarjeta.tiradas.filter((x) => x.tipo === 'dano')).toHaveLength(1);
  });

  it('Evasión contra un aliento de Destreza: la pícara no recibe nada si salva y la mitad si falla', () => {
    const e0 = mesa();
    const [b1] = ids(e0);
    const pj = e0.personajes[0];
    const deDes = { ...aliento, id: 'aliento-des', ataque: { ...aliento.ataque!, salvacion: { ...aliento.ataque!.salvacion!, car: 'des' as const } } };
    const e = {
      ...e0,
      personajes: e0.personajes.map((p) => (p.id === pj.id ? { ...p, habilidades: [...(p.habilidades ?? []), { id: 'h-ev', nombre: 'Evasión', tipo: 'clase' } as never] } : p)),
      bestiario: e0.bestiario!.map((c) => ({ ...c, habilidades: [...c.habilidades, deDes] })),
    } as typeof e0;
    // Con un 1 falla (6 de daño entero → 3); con un 20 salva (mitad → 0)
    const falla = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'aliento-des', objetivos: [pj.id] }, fijo(1));
    if (!falla.ok) throw new Error(falla.motivo);
    expect(falla.plan.danos.find((x) => x.actorId === pj.id)?.n).toBe(3);
    expect(falla.plan.tarjeta.objetivos.find((o) => o.personajeId === pj.id)!.cambios).toContain('Evasión');
    const salva = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'aliento-des', objetivos: [pj.id] }, fijo(20));
    if (!salva.ok) throw new Error(salva.motivo);
    expect(salva.plan.danos.find((x) => x.actorId === pj.id)?.n ?? 0).toBe(0);
  });

  it('legendaria de coste 2: gasta del pozo y no deja pasarse', () => {
    let e = mesa();
    const [b1, b2] = ids(e);
    expect(legendariasMax(e, e.instancias!.find((i) => i.id === b1)!)).toBe(3);
    const r = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'cola', objetivos: [b2] }, fijo(10));
    if (!r.ok) throw new Error(r.motivo);
    e = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: entradaDe(r.plan) });
    expect(e.instancias!.find((i) => i.id === b1)!.legendarias?.usadas).toBe(2);
    expect(prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'cola', objetivos: [b2] }).ok).toBe(false);
  });

  it('su pasiva «al recibir daño» quema a quien la golpea cuerpo a cuerpo', () => {
    const e = mesa();
    const [b1, b2] = ids(e);
    const r = prepararAtaqueCriatura(e, { instanciaId: b1, habilidadId: 'garra', objetivos: [b2] }, fijo(15));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.tarjeta.objetivos.find((x) => x.personajeId === b1)?.cambios.join(' ')).toMatch(/Piel ardiente/);
  });

  it('pasiva manual: se enciende como efecto y suma al daño; se apaga', () => {
    let e = mesa();
    const [b1] = ids(e);
    e = hacer(e, { tipo: 'pasiva-criatura', instanciaId: b1, habilidadId: 'furia', encendida: true });
    expect(e.instancias!.find((i) => i.id === b1)!.efectos?.some((x) => x.nombre === 'Furia')).toBe(true);
    e = hacer(e, { tipo: 'pasiva-criatura', instanciaId: b1, habilidadId: 'furia', encendida: false });
    expect(e.instancias!.find((i) => i.id === b1)!.efectos ?? []).toHaveLength(0);
  });

  it('pasiva de regeneración estructurada al empezar su turno', () => {
    const e = mesa();
    expect(pendientesPorTurno(e, ids(e)[0]).some((x) => x.tipo === 'por-turno' && !!x.efecto.cura && x.efecto.formula === '1d6')).toBe(true);
  });
});

describe('conjuros de criatura (el sistema de siempre)', () => {
  it('la sombra tiene la CD y el ataque de la ficha', () => {
    const e = mesa();
    const s = conSombra(e, idMaga(e))!;
    const h = hoja(s.e, s.sombra);
    expect(h.conjuros?.cd.total).toBe(14);
    expect(h.conjuros?.ataque.total).toBe(6);
  });

  it('Bola de fuego gasta un espacio de nivel 3 de la instancia y daña a sus objetivos', () => {
    let e = mesa();
    const m = idMaga(e);
    const [b1] = ids(e);
    const r = prepararConjuroCriatura(e, { lanzadorId: m, hechizo: conjuro('Fireball'), nivel: 3, objetivos: [], criaturas: [b1] }, fijo(3));
    if (!r.ok) throw new Error(r.motivo);
    e = hacer(e, { tipo: 'conjuro-criatura', plan: r.plan });
    expect(e.instancias!.find((i) => i.id === m)!.espaciosGastados?.[2]).toBe(1);
    expect(e.personajes.some((p) => p.id === m)).toBe(false);
  });

  it('sin espacios no deja lanzar; reponer los devuelve', () => {
    let e = mesa();
    const m = idMaga(e);
    e = hacer(e, { tipo: 'espacios-criatura', instanciaId: m, nivel: 5, gastados: 1 });
    expect(prepararConjuroCriatura(e, { lanzadorId: m, hechizo: conjuro('Fireball'), nivel: 5, objetivos: [], criaturas: [] }).ok).toBe(false);
    e = hacer(e, { tipo: 'reponer-criatura', instanciaId: m });
    expect(e.instancias!.find((i) => i.id === m)!.espaciosGastados).toBeUndefined();
  });
});

describe('acciones de texto', () => {
  it('las de 5etools siguen funcionando', () => {
    const d = datosAccionCriatura(bestia, { id: 'x', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +6 to hit, reach 5 ft., one target. Hit: 9 (2d6 + 2) piercing damage.' });
    expect(d.ataque).toBe(6);
    expect(d.danos[0].formula).toBe('2d6+2');
  });
});

describe('lo que ven los jugadores', () => {
  it('resistencias e inmunidades a la vista según la regla; las vulnerabilidades nunca', () => {
    let e = hacer(mesa(), { tipo: 'reglas-mesa', reglas: { defensasMonstruos: 'visibles' } });
    const v = e.instancias!.find((i) => i.criaturaId === 'c-b')!.defensasVistas!;
    expect(v.resistencias?.length).toBe(2);
    expect(v.inmunidades).toEqual(['fuego']);
    expect(v.condiciones).toEqual(['asustado']);
    expect(JSON.stringify(v)).not.toMatch(/fr[ií]o/i);
    e = hacer(e, { tipo: 'reglas-mesa', reglas: { defensasMonstruos: 'ocultas' } });
    expect(e.instancias!.find((i) => i.criaturaId === 'c-b')!.defensasVistas).toBeUndefined();
  });
  it('pasar la criatura a la party no lleva las vulnerabilidades salvo que se elijan', () => {
    expect(datosParaParty(bestia, ['defensas']).vulnerabilidades).toBeUndefined();
    expect(datosParaParty(bestia, ['defensas', 'vulnerabilidades']).vulnerabilidades).toBe('frío');
  });
});

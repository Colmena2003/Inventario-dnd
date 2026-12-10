// P3, segunda tanda: repaso de las reacciones. Los atajos nuevos (Púas plateadas, Duelista defensivo, Indomable…), que
// la ventana del golpe se abra también por ellos (y por un aliado), Absorber elementos ante una salvación pendiente y
// lo que resta al daño (Aguante de piedra). De punta a punta por las acciones, como en la mesa.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { ajustarTirada } from './ajustesTirada';
import { atajosPara } from './atajosTirada';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { espaciosMax } from './conjuros';
import { total, type Tirada } from './dados';
import { agotadoRecurso } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura, HabilidadPj, TarjetaLanzamiento } from './tipos';
import { atajosContraGolpe, ESPERA_MS, puedeAbsorberSalvacion, quienesPueden, tiradaDeAtaque } from './ventanaRespuesta';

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

const puas: HabilidadPj = { id: 'h-puas', nombre: 'Silvery Barbs', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } };
const absorber: HabilidadPj = { id: 'h-abs', nombre: 'Absorb Elements', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } };
const duelista: HabilidadPj = { id: 'h-duel', nombre: 'Defensive Duelist', tipo: 'dote', coste: 'Reacción' };
const aguante: HabilidadPj = { id: 'h-agu', nombre: "Stone's Endurance", tipo: 'raza', coste: 'Reacción', usosMax: 1 };
const indomable: HabilidadPj = { id: 'h-ind', nombre: 'Indomitable', tipo: 'clase' };
const alma: HabilidadPj = { id: 'h-alma', nombre: 'Diamond Soul', tipo: 'clase' };
const ki: HabilidadPj = { id: 'h-ki', nombre: 'Ki', tipo: 'clase', usosMax: 14 };

const base0: Estado = migrar(estadoInicial());
const maga = base0.personajes.find((p) => espaciosMax(p).some((n) => n > 0))!;
const otro = base0.personajes.find((p) => p.id !== maga.id)!;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug = (id: string): Quien => ({ rol: { tipo: 'jugador', personajeId: id }, actor: id });
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));

function mesa(extra: Record<string, HabilidadPj[]> = {}): Estado {
  let e: Estado = { ...base0, bestiario: [bestia] };
  e = {
    ...e, personajes: e.personajes.map((p) => ({
      ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [],
      habilidades: [...(p.habilidades ?? []), ...(extra[p.id] ?? [])],
    })),
  };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const idBestia = (e: Estado) => e.instancias![0].id;
const dados = (d20: number) => (caras: number) => (caras === 20 ? d20 : 3);
const pv = (e: Estado, id: string) => actorDe(e, id)!.pvActual;
const tarjeta = (e: Estado, id: string): TarjetaLanzamiento => {
  const x = e.registro!.find((y) => y.id === id)!;
  if (x.tipo !== 'lanzamiento') throw new Error('no es una tarjeta');
  return x.lanzamiento;
};

/** La criatura ataca con un d20 que deja el golpe `sobra` por encima de la CA del objetivo. */
function atacar(e: Estado, objetivo: string, sobra: number) {
  const ca = actorDe(e, objetivo)!.ca!;
  const prueba = prepararAtaqueCriatura(e, { instanciaId: idBestia(e), habilidadId: 'garra', objetivos: [objetivo] }, dados(10));
  if (!prueba.ok) throw new Error(prueba.motivo);
  const bono = total(prueba.plan.tarjeta.tiradas.find((t) => t.tipo === 'ataque')!.tirada) - 10;
  const r = prepararAtaqueCriatura(e, { instanciaId: idBestia(e), habilidadId: 'garra', objetivos: [objetivo] }, dados(Math.min(19, Math.max(2, ca + sobra - bono))));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  const quienes = quienesPueden(e, r.plan.detalle);
  const despues = hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada, ...(quienes.length ? { espera: { hasta: 1000 + ESPERA_MS, quienes } } : {}) });
  return { plan: r.plan, entrada, quienes, e: despues };
}

/** Lanza el aliento contra uno: queda su salvación pendiente. */
function alientoContra(e0: Estado, id: string) {
  const r = prepararAtaqueCriatura(e0, { instanciaId: idBestia(e0), habilidadId: 'aliento', objetivos: [id] }, dados(10));
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  const e = hacer(e0, { tipo: 'ataque-criatura', plan: r.plan, entrada });
  const p = tarjeta(e, entrada.id).objetivos.find((o) => o.personajeId === id)!.pendiente!;
  if (p.tipo !== 'salvacion') throw new Error('no es una salvación');
  return { e, entrada, p };
}

describe('la ventana se abre también por un atajo, y de un aliado', () => {
  it('Púas plateadas de la maga sobre el golpe a otro: hace que espere y, si falla, no llega', () => {
    const e0 = mesa({ [maga.id]: [puas] });
    const { entrada, quienes, e } = atacar(e0, otro.id, 1);
    expect(quienes).toEqual([{ actorId: maga.id, reacciones: [] }]);
    const z = tarjeta(e, entrada.id);
    const t = tiradaDeAtaque(z, otro.id)!;
    const [a] = atajosContraGolpe(e, maga.id, z.espera!.detalle[0], t);
    expect(a.id).toBe('puas');
    const usado = hacer(e, { tipo: 'ajustar-tirada', entradaId: entrada.id, tiradaId: t.id, ajuste: a.ajuste(2), origen: a.nombre, autor: 'Maga', atajo: a.uso }, jug(maga.id));
    const z2 = tarjeta(usado, entrada.id);
    expect(z2.espera!.respuestas[maga.id]).toBe('atajo');
    expect(z2.espera!.detalle[0].impacta).toBe(false);
    // Gasta la reacción y el espacio; ya no puede volver a usarlo
    expect(agotadoRecurso(usado, maga.id, 'reaccion')).toBe(true);
    const usados = (x: Estado) => x.personajes.find((p) => p.id === maga.id)!.espaciosUsados?.[0] ?? 0;
    expect(usados(usado)).toBe(usados(e) + 1);
    expect(atajosPara(usado, maga.id, { t, de: 'dm' }).map((x) => x.id)).not.toContain('puas');
    const fin = hacer(usado, { tipo: 'resolver-ventana', entradaId: entrada.id });
    expect(pv(fin, otro.id)).toBe(60);
  });

  it('Duelista defensivo: solo si con su competencia el golpe falla', () => {
    const e0 = mesa({ [otro.id]: [duelista] });
    expect(atacar(e0, otro.id, 1).quienes).toEqual([{ actorId: otro.id, reacciones: [] }]);
    expect(atacar(e0, otro.id, 9).quienes).toEqual([]);
  });
});

describe('salvaciones: repetir al fallar', () => {
  const fallo: Tirada = { id: 's', fecha: 1, quien: 'x', nombre: 'X', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: 4 }], modificador: 2, sinCritico: true, motivo: 'Salvación de DES' };

  it('Indomable 2024 suma el nivel de guerrero a la nueva; si la supera, no sale', () => {
    const e = mesa({ [otro.id]: [indomable] });
    const e2 = { ...e, personajes: e.personajes.map((p) => (p.id === otro.id ? { ...p, edicion: '2024' as const, clases: [{ clase: 'Fighter', nivel: 9 }] } : p)) } as Estado;
    const [a] = atajosPara(e2, otro.id, { t: { ...fallo, quien: otro.id }, de: otro.id, salvacion: { cd: 15 } });
    expect(a.id).toBe('indomable');
    expect(total(ajustarTirada(fallo, a.ajuste(5)))).toBe(5 + 2 + 9);
    expect(atajosPara(e2, otro.id, { t: { ...fallo, quien: otro.id }, de: otro.id, salvacion: { cd: 5 } })).toEqual([]);
  });

  it('Alma de diamante gasta un punto de ki; el harengon suma 1d4 solo a la de DES', () => {
    const e = mesa({ [otro.id]: [alma, ki] });
    const e2 = { ...e, personajes: e.personajes.map((p) => (p.id === otro.id ? { ...p, clases: [{ clase: 'Monk', nivel: 14 }] } : p)) } as Estado;
    const ids = atajosPara(e2, otro.id, { t: { ...fallo, quien: otro.id }, de: otro.id, salvacion: { cd: 15, car: 'des' } });
    expect(ids.map((a) => a.id)).toEqual(['diamante']);
    expect(ids[0].uso.gastos).toEqual([{ tipo: 'usos', habilidadId: ki.id, max: 14, n: 1 }]);
    const e3 = mesa();
    const conejo = { ...e3, personajes: e3.personajes.map((p) => (p.id === otro.id ? { ...p, raza: 'Harengon' } : p)) } as Estado;
    expect(atajosPara(conejo, otro.id, { t: { ...fallo, quien: otro.id }, de: otro.id, salvacion: { cd: 15, car: 'des' } }).map((a) => a.id)).toEqual(['pies']);
    expect(atajosPara(conejo, otro.id, { t: { ...fallo, quien: otro.id }, de: otro.id, salvacion: { cd: 15, car: 'con' } })).toEqual([]);
  });

  it('por la acción: la salvación pendiente con Indomable gasta el uso y lo apunta', () => {
    const { e, entrada, p } = alientoContra(mesa({ [otro.id]: [indomable] }), otro.id);
    const uso = { personajeId: otro.id, gastos: [{ tipo: 'usos' as const, habilidadId: indomable.id, max: 1 }] };
    const fin = hacer(e, { tipo: 'salvar-pendiente', entradaId: entrada.id, actorId: otro.id, salvacion: { car: 'con', cd: p.cd, total: p.cd, supera: true, dados: [19], mod: 0 }, atajo: uso, nota: 'Indomable: 6 → 21' }, jug(otro.id));
    const o = tarjeta(fin, entrada.id).objetivos.find((y) => y.personajeId === otro.id)!;
    expect(o.cambios[0]).toBe('Indomable: 6 → 21');
    expect(fin.personajes.find((x) => x.id === otro.id)!.habilidades!.find((h) => h.id === indomable.id)!.usos).toBe(0);
    expect(pv(fin, otro.id)).toBe(60 - (p.supera?.dano ?? 0));
    // Los recursos de otro no los gasta nadie más
    expect(() => hacer(e, { tipo: 'salvar-pendiente', entradaId: entrada.id, actorId: otro.id, salvacion: { car: 'con', cd: p.cd, total: p.cd, supera: true, dados: [19], mod: 0 }, atajo: { ...uso, personajeId: maga.id } }, jug(otro.id))).toThrow('Solo gastas');
  });
});

describe('Absorber elementos ante un aliento (salvación pendiente)', () => {
  it('rebaja las dos ramas a la mitad, gasta espacio y reacción y deja la resistencia', () => {
    const { e, entrada, p } = alientoContra(mesa({ [maga.id]: [absorber] }), maga.id);
    expect(puedeAbsorberSalvacion(e, maga.id, p)).toBe(absorber.id);
    const linea = crearEntrada({ autor: 'Maga', quien: maga.id, tipo: 'mensaje', emote: true, texto: 'usa Absorber elementos' });
    const fin = hacer(e, {
      tipo: 'salvar-pendiente', entradaId: entrada.id, actorId: maga.id, salvacion: { car: 'con', cd: p.cd, total: 1, supera: false, dados: [1], mod: 0 },
      absorber: { entrada: linea, efectoId: 'ef-abs' },
    }, jug(maga.id));
    expect(pv(fin, maga.id)).toBe(60 - Math.floor(p.falla!.dano! / 2));
    expect(agotadoRecurso(fin, maga.id, 'reaccion')).toBe(true);
    expect(fin.personajes.find((x) => x.id === maga.id)!.efectos!.some((ef) => ef.nombre === 'Absorber elementos (frío)')).toBe(true);
  });
});

describe('lo que resta al daño en la ventana', () => {
  it('Aguante de piedra: se ofrece, resta lo tirado y gasta su uso', () => {
    const e0 = mesa({ [otro.id]: [aguante] });
    const { entrada, quienes, e } = atacar(e0, otro.id, 3);
    expect(quienes).toEqual([{ actorId: otro.id, reacciones: ['aguante'] }]);
    const golpe = tarjeta(e, entrada.id).espera!.detalle[0].impacto.reduce((s, x) => s + x.n, 0);
    const linea = crearEntrada({ autor: 'Otro', quien: otro.id, tipo: 'mensaje', emote: true, texto: 'usa Aguante' });
    let r = hacer(e, { tipo: 'responder-ventana', entradaId: entrada.id, actorId: otro.id, reaccion: 'aguante', valor: 4, entrada: linea, efectoId: 'ef-a' }, jug(otro.id));
    r = hacer(r, { tipo: 'resolver-ventana', entradaId: entrada.id });
    expect(pv(r, otro.id)).toBe(60 - Math.max(0, golpe - 4));
    expect(r.personajes.find((x) => x.id === otro.id)!.habilidades!.find((h) => h.id === aguante.id)!.usos).toBe(0);
  });
});

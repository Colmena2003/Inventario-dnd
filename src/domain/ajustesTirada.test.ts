// P2 (ajustesTirada.ts): ajustar a mano una tirada ya hecha. Cada pieza sobre una tirada suelta, y de punta a punta por
// las acciones: la nota, el impacto que cambia, lo ya aplicado, quién puede, y el ataque de una criatura que espera.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { ajustarTirada, indiceD20 } from './ajustesTirada';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { criticoDe, total, type Tirada } from './dados';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura, HabilidadPj } from './tipos';
import { ESPERA_MS, quienesPueden } from './ventanaRespuesta';

const tirada = (dados: Tirada['dados'], modificador: number, extra: Partial<Tirada> = {}): Tirada =>
  ({ id: 't1', fecha: 1, quien: 'dm', nombre: 'DM', estilo: {} as Tirada['estilo'], dados, modificador, ...extra });

describe('las piezas', () => {
  const ataque = tirada([{ tipo: 'd20', valor: 12 }], 5);

  it('sumar o restar: cambia el total (y en un daño de varios tipos, la primera parte)', () => {
    expect(total(ajustarTirada(ataque, { tipo: 'sumar', n: 4, dados: '1d6' }))).toBe(21);
    expect(total(ajustarTirada(ataque, { tipo: 'sumar', n: -3 }))).toBe(14);
    const dano = tirada([{ tipo: 'd8', valor: 5 }, { tipo: 'd6', valor: 2 }], 3, {
      partes: [{ tipo: 'cortante', seleccion: { d8: 1 }, modificador: 3 }, { tipo: 'fuego', seleccion: { d6: 1 }, modificador: 0 }],
    });
    expect(total(ajustarTirada(dano, { tipo: 'sumar', n: 2 }))).toBe(12);
    expect(() => ajustarTirada(ataque, { tipo: 'sumar', n: 0 })).toThrow('no cambia');
  });

  it('repetir el d20: el nuevo, el mayor o el menor', () => {
    expect(total(ajustarTirada(ataque, { tipo: 'repetir', valor: 3, quedar: 'nuevo' }))).toBe(8);
    expect(total(ajustarTirada(ataque, { tipo: 'repetir', valor: 3, quedar: 'mayor' }))).toBe(17);
    expect(total(ajustarTirada(ataque, { tipo: 'repetir', valor: 18, quedar: 'menor' }))).toBe(17);
    expect(() => ajustarTirada(tirada([{ tipo: 'd6', valor: 3 }], 0), { tipo: 'repetir', valor: 3, quedar: 'nuevo' })).toThrow('d20');
  });

  it('cambiar el d20 por un valor (Presagio), también a un 20 natural', () => {
    const t = ajustarTirada(ataque, { tipo: 'valor', valor: 20 });
    expect(total(t)).toBe(25);
    expect(criticoDe(t)).toBe('exito');
  });

  it('ventaja después de tirar; con desventaja ya puesta, se anulan', () => {
    const v = ajustarTirada(ataque, { tipo: 'modo', modo: 'ventaja', valor: 17 });
    expect(total(v)).toBe(22);
    expect(v.dados.filter((d) => d.tipo === 'd20')).toHaveLength(2);
    expect(() => ajustarTirada(v, { tipo: 'modo', modo: 'ventaja', valor: 3 })).toThrow('Ya tiene');
    const des = tirada([{ tipo: 'd20', valor: 15 }, { tipo: 'd20', valor: 4 }], 5, { modo: 'desventaja' });
    const anulada = ajustarTirada(des, { tipo: 'modo', modo: 'ventaja', valor: 19 });
    expect(anulada.modo).toBeUndefined();
    // Cuenta el primero que salió (15), no el peor: si no, anular la desventaja no serviría de nada
    expect(total(anulada)).toBe(20);
    // Repetir con ventaja repite el d20 que cuenta
    expect(indiceD20(v)).toBe(1);
  });
});

// ── De punta a punta ──

const garra: HabilidadCriatura = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
const bestia: Criatura = {
  id: 'c-b', nombre: 'Bestia', actitud: 'agresiva', ca: 15, pv: 60, desafio: '5', velocidad: '30 pies',
  caracteristicas: { fue: 18, des: 12, con: 16, int: 10, sab: 10, car: 8 }, habilidades: [garra], botin: [], creada: 1, actualizada: 1,
};
const esquiva: HabilidadPj = { id: 'h-esq', nombre: 'Esquiva asombrosa', tipo: 'clase', coste: 'Reacción' };
const base0: Estado = migrar(estadoInicial());
const pj = base0.personajes[0];
const otro = base0.personajes[1];
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: otro.id }, actor: otro.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));

function mesa(): Estado {
  let e: Estado = { ...base0, bestiario: [bestia] };
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [], habilidades: [...(p.habilidades ?? []), ...(p.id === pj.id ? [esquiva] : [])] })) };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const conTirada = (e: Estado, t: Tirada, mas: Record<string, unknown> = {}) => {
  const x = crearEntrada({ autor: 'Pj', quien: pj.id, tipo: 'tirada', tirada: t, ...mas } as Parameters<typeof crearEntrada>[0]);
  return { e: { ...e, registro: [...(e.registro ?? []), x] }, id: x.id };
};
const entrada = (e: Estado, id: string) => e.registro!.find((y) => y.id === id)!;

describe('ajustar por las acciones', () => {
  it('la nota dice quién, con qué y de cuánto a cuánto', () => {
    const { e, id } = conTirada(mesa(), tirada([{ tipo: 'd20', valor: 12 }], 5));
    const r = hacer(e, { tipo: 'ajustar-tirada', entradaId: id, ajuste: { tipo: 'sumar', n: 4, dados: '1d6' }, origen: 'Inspiración bárdica', autor: 'Bram' }, jug);
    const x = entrada(r, id);
    if (x.tipo !== 'tirada') throw new Error('no');
    expect(total(x.tirada)).toBe(21);
    expect(x.nota).toBe('Inspiración bárdica (Bram): +4 (1d6) · 17 → 21');
  });

  it('un ataque ya confirmado cambia de «falla» a «impacta» si el ajuste lo lleva a la CA', () => {
    const e0 = mesa();
    const ca = actorDe(e0, e0.instancias![0].id)!.ca!;
    const { e, id } = conTirada(e0, tirada([{ tipo: 'd20', valor: 10 }], ca - 12), { objetivos: [e0.instancias![0].id], ataque: { personajeId: pj.id, objetoId: 'x' } });
    const conf = crearEntrada({ autor: 'Pj', quien: pj.id, tipo: 'impacto', respondeA: id, impacta: false } as Parameters<typeof crearEntrada>[0]);
    const r = hacer({ ...e, registro: [...e.registro!, conf] }, { tipo: 'ajustar-tirada', entradaId: id, ajuste: { tipo: 'sumar', n: 3 }, origen: '', autor: 'DM' });
    const c = entrada(r, conf.id);
    expect(c.tipo === 'impacto' && c.impacta).toBe(true);
  });

  it('lo ya aplicado no se ajusta, y una tirada oculta no la ajusta un jugador', () => {
    const { e, id } = conTirada(mesa(), tirada([{ tipo: 'd6', valor: 4 }], 2));
    const x = entrada(e, id);
    const ap = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'aplicacion', estado: 'hecha', tiradaId: x.tipo === 'tirada' ? x.tirada.id : '', respondeA: id, objetivos: [] } as Parameters<typeof crearEntrada>[0]);
    expect(() => hacer({ ...e, registro: [...e.registro!, ap] }, { tipo: 'ajustar-tirada', entradaId: id, ajuste: { tipo: 'sumar', n: 1 }, origen: '', autor: 'DM' })).toThrow('ya se ha aplicado');
    const oculta = conTirada(mesa(), tirada([{ tipo: 'd20', valor: 12 }], 0, { privada: true }));
    expect(motivoAccion(oculta.e, accion({ tipo: 'ajustar-tirada', entradaId: oculta.id, ajuste: { tipo: 'sumar', n: 1 }, origen: '', autor: 'X' }, jug))).toBe('Esa tirada no la ves');
  });

  it('Palabras cortantes sobre el ataque de una criatura que espera: ahora falla y no llega el golpe', () => {
    const e0 = mesa();
    const b = e0.instancias![0].id;
    const ca = actorDe(e0, pj.id)!.ca!;
    // Un d20 que deje el ataque justo en su CA: primero se mira el bono con un 10
    const prueba = prepararAtaqueCriatura(e0, { instanciaId: b, habilidadId: 'garra', objetivos: [pj.id] }, (c) => (c === 20 ? 10 : 3));
    if (!prueba.ok) throw new Error(prueba.motivo);
    const bono = total(prueba.plan.tarjeta.tiradas.find((t) => t.tipo === 'ataque')!.tirada) - 10;
    const d20 = Math.min(19, Math.max(2, ca - bono));
    const r0 = prepararAtaqueCriatura(e0, { instanciaId: b, habilidadId: 'garra', objetivos: [pj.id] }, (c) => (c === 20 ? d20 : 3));
    if (!r0.ok) throw new Error(r0.motivo);
    const atk = r0.plan.tarjeta.tiradas.find((t) => t.tipo === 'ataque')!.tirada;
    const sobra = total(atk) - ca;
    expect(sobra).toBeGreaterThanOrEqual(0); // impacta: hay ventana (Esquiva asombrosa)
    const x = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r0.plan.tarjeta });
    const quienes = quienesPueden(e0, r0.plan.detalle);
    expect(quienes.length).toBe(1);
    let e = hacer(e0, { tipo: 'ataque-criatura', plan: r0.plan, entrada: x, espera: { hasta: 1000 + ESPERA_MS, quienes } });
    e = hacer(e, { tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: atk.id, ajuste: { tipo: 'sumar', n: -(sobra + 1) }, origen: 'Palabras cortantes', autor: 'Bram' }, jug);
    const z = entrada(e, x.id);
    if (z.tipo !== 'lanzamiento') throw new Error('no');
    expect(z.lanzamiento.objetivos[0].cambios.some((c) => c.startsWith('Ahora falla'))).toBe(true);
    expect(z.lanzamiento.gasto).toContain('Palabras cortantes (Bram)');
    e = hacer(e, { tipo: 'resolver-ventana', entradaId: x.id });
    expect(actorDe(e, pj.id)!.pvActual).toBe(60);
    // Ya aplicado, no se ajusta
    expect(() => hacer(e, { tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: atk.id, ajuste: { tipo: 'sumar', n: 1 }, origen: '', autor: 'DM' })).toThrow('ya se ha aplicado');
  });
});

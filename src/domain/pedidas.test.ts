import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { total } from './dados';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { pendientesDe, prepararRespuesta, resultadoPedida, textoQue, type Pedida } from './pedidas';
import { lineasChat } from './registro';
import { juntar, repartir } from './tablas';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2, pj3] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug = (id: string): Quien => ({ rol: { tipo: 'jugador', personajeId: id }, actor: id });
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const pedida = (e: Estado, id: string) => e.registro!.find((x) => x.id === id) as Pedida;
const responderCon = (e: Estado, id: string, pj: string, d20: number, q: Quien = jug(pj)) =>
  hacer(e, { tipo: 'responder-tirada', entradaId: id, personajeId: pj, tirada: prepararRespuesta(e, pedida(e, id), pj, () => d20)! }, q);

describe('tiradas pedidas por el DM (A3.6)', () => {
  it('el DM pide una salvación de DES CD 15 a tres; cada uno tira la suya con su hoja', () => {
    let e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'salvacion', car: 'des' }, cd: 15, a: [pj1.id, pj2.id, pj3.id], motivo: 'Trampa de foso' } });
    expect(pedida(e, 'p1')).toMatchObject({ tipo: 'pedida', autor: 'DM', quien: 'dm', cd: 15, motivo: 'Trampa de foso' });
    expect(pendientesDe(e, pj1.id)).toHaveLength(1);
    const t = prepararRespuesta(e, pedida(e, 'p1'), pj1.id, () => 10)!;
    expect(t.motivo).toBe('Salvación de DES · Trampa de foso');
    expect(total(t)).toBe(10 + hoja(e, pj1).salvaciones.des.total);
    e = responderCon(e, 'p1', pj1.id, 20);
    e = responderCon(e, 'p1', pj2.id, 1);
    const r = resultadoPedida(pedida(e, 'p1'));
    expect(r.supera[pj1.id]).toBe(true);
    expect(r.supera[pj2.id]).toBe(false);
    expect(r.faltan).toEqual([pj3.id]);
    expect(pendientesDe(e, pj1.id)).toHaveLength(0);
    // Cuenta en los récords
    expect(e.records?.[pj1.id]).toBeTruthy();
  });

  it('cada uno tira la suya (no la de otro) y una sola vez; el DM puede por cualquiera', () => {
    const e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'habilidad', habilidad: 'percepcion' }, a: [pj1.id, pj2.id] } });
    const t = prepararRespuesta(e, pedida(e, 'p1'), pj2.id)!;
    expect(motivoAccion(e, { tipo: 'responder-tirada', entradaId: 'p1', personajeId: pj2.id, tirada: t, quien: jug(pj1.id) })).not.toBeNull();
    expect(motivoAccion(e, { tipo: 'responder-tirada', entradaId: 'p1', personajeId: pj2.id, tirada: t, quien: dm })).toBeNull();
    const x = responderCon(e, 'p1', pj1.id, 12);
    expect(() => responderCon(x, 'p1', pj1.id, 18)).toThrow('Ya la ha tirado');
    expect(() => responderCon(x, 'p1', pj3.id, 18, dm)).toThrow('no se le pide');
    expect(motivoAccion(e0, { tipo: 'pedir-tirada', entradaId: 'z', datos: { que: { tipo: 'prueba', car: 'fue' }, a: [pj1.id] }, quien: jug(pj1.id) })).not.toBeNull();
  });

  it('prueba de característica sin habilidad, con lo que suma a todas las pruebas', () => {
    const e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'prueba', car: 'fue' }, a: [pj1.id] } });
    expect(total(prepararRespuesta(e, pedida(e, 'p1'), pj1.id, () => 10)!)).toBe(10 + hoja(e, pj1).pruebas.fue.total);
    expect(textoQue({ tipo: 'prueba', car: 'fue' })).toBe('Prueba de FUE');
    expect(textoQue({ tipo: 'habilidad', habilidad: 'sigilo' })).toBe('Sigilo');
  });

  it('en grupo, la superan si la supera al menos la mitad (cuando han tirado todos)', () => {
    let e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'habilidad', habilidad: 'sigilo' }, cd: 12, grupo: true, a: [pj1.id, pj2.id, pj3.id, e0.personajes[3].id] } });
    e = responderCon(e, 'p1', pj1.id, 20);
    e = responderCon(e, 'p1', pj2.id, 20);
    expect(resultadoPedida(pedida(e, 'p1')).grupo).toBeNull();
    e = responderCon(e, 'p1', pj3.id, 1);
    e = responderCon(e, 'p1', e0.personajes[3].id, 1);
    expect(resultadoPedida(pedida(e, 'p1')).grupo).toBe(true);
  });

  it('solo para el DM: la tira el DM, es privada y no les llega a los jugadores (ni en local ni con tablas)', () => {
    let e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'habilidad', habilidad: 'percepcion' }, cd: 14, oculta: true, a: [pj1.id] } });
    expect(prepararRespuesta(e, pedida(e, 'p1'), pj1.id)!.privada).toBe(true);
    expect(motivoAccion(e, { tipo: 'responder-tirada', entradaId: 'p1', personajeId: pj1.id, tirada: prepararRespuesta(e, pedida(e, 'p1'), pj1.id)!, quien: jug(pj1.id) })).toBe('Esta tirada la hace el DM');
    e = responderCon(e, 'p1', pj1.id, 15, dm);
    expect(pendientesDe(e, pj1.id)).toHaveLength(0);
    expect(lineasChat(e, [], pj1.id).some((l) => l.id === 'p1')).toBe(false);
    expect(lineasChat(e, [], 'dm').some((l) => l.id === 'p1')).toBe(true);
    const visto = juntar(filasPara(repartir(e), { esDm: false, personajes: [pj1.id] }));
    expect(visto.registro!.some((l) => l.id === 'p1')).toBe(false);
    expect(juntar(filasPara(repartir(e), { esDm: true, personajes: [] })).registro!.some((l) => l.id === 'p1')).toBe(true);
  });

  it('rechaza peticiones raras', () => {
    expect(() => hacer(e0, { tipo: 'pedir-tirada', entradaId: 'z', datos: { que: { tipo: 'prueba', car: 'fue' }, a: [] } })).toThrow('Elige a quién');
    expect(() => hacer(e0, { tipo: 'pedir-tirada', entradaId: 'z', datos: { que: { tipo: 'prueba', car: 'fue' }, cd: 99, a: [pj1.id] } })).toThrow('CD');
  });
});

describe('aplicar el daño de una salvación pedida', () => {
  it('entero a quien falla, la mitad (o nada) a quien la supera; los que no han tirado, nada', async () => {
    const { danoPorSalvacion } = await import('./pedidas');
    let e = hacer(e0, { tipo: 'pedir-tirada', entradaId: 'p1', datos: { que: { tipo: 'salvacion', car: 'des' }, cd: 15, a: [pj1.id, pj2.id, pj3.id] } });
    e = responderCon(e, 'p1', pj1.id, 20);
    e = responderCon(e, 'p1', pj2.id, 1);
    expect(danoPorSalvacion(pedida(e, 'p1'), 21, 'mitad')).toEqual([{ id: pj1.id, cantidad: 10 }, { id: pj2.id, cantidad: 21 }]);
    expect(danoPorSalvacion(pedida(e, 'p1'), 21, 'nada')).toEqual([{ id: pj2.id, cantidad: 21 }]);
  });
});

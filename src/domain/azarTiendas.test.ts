// Compras, tratos, trueques y servicios al azar (con semilla fija): el dinero que sale es el del precio, lo comprado sale de los
// estantes, nadie paga lo que no tiene, repetir la acción da lo mismo y deshacer lo deja como estaba.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion } from './acciones';
import { huella, restaurar } from './deshacer';
import { CLAVES, valorPc } from './monedas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Rol } from './roles';
import type { Estado } from './tipos';

function azarDe(semilla: number) {
  let s = semilla;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}
const foto = (e: Estado) => repartir(e).filter((f) => !['registro', 'peticiones', 'movimientos', 'records'].includes(f.t)).map((f) => {
  const { registroMonedas: _r, actualizada: _a, actualizado: _b, ...d } = f.d as Record<string, unknown>;
  return `${f.t} ${f.id} ${JSON.stringify(Object.entries(d).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)))}`;
}).sort();
const dinero = (e: Estado) => e.personajes.reduce((n, p) => n + valorPc(p.monedas), valorPc(e.party.tesoro));
const cosas = (e: Estado) => e.objetos.reduce((n, o) => n + o.cantidad, 0);
const cerrados = (e: Estado) => new Map((e.tratos ?? []).filter((t) => t.estado === 'cerrado' && !t.puerta).map((t) => [t.id, t]));

describe('tiendas al azar', () => {
  it.each([1, 2, 3, 4])('ni regalan ni cobran de más (semilla %i)', (semilla) => {
    const r = azarDe(semilla), n = (max: number) => Math.floor(r() * max), uno = <T,>(l: readonly T[]): T => l[n(l.length)];
    let e = migrar(estadoInicial());
    const pjs = e.personajes.map((p) => p.id), art = (id: string, precioPo: number, quedan?: number) => ({ id, precioPo, ...(quedan != null ? { quedan, repone: quedan } : {}), datos: { nombre: `Cosa ${id}`, categoria: 'Varios', rareza: 'común', icono: 'bag', pesoKg: 1, valorPo: precioPo } });
    const datos = { nombre: 'La Jarra', vendedor: { nombre: 'Berta' }, abierta: true, ciudad: 'Puerto', articulos: [art('a', 3, 4), art('b', 0.07), art('c', 25, 2)], servicios: [{ id: 's1', nombre: 'Cura', tipo: 'curacion', precioPo: 5 }, { id: 's2', nombre: 'Identificar', tipo: 'identificar', precioPo: 2 }], rebajas: [{ id: 'r', pct: 15, personajeId: pjs[0] }] };
    const hacer = (c: CuerpoAccion, i: number, rol: Rol) => ({ ...accion(c, { actor: 'X', rol }, 1e12 + i * 1000), id: `az-${semilla}-${i}` });
    e = aplicarAccion(e, hacer({ tipo: 'guardar-tienda', tiendaId: 't', datos, trastienda: { nombre: 'Detrás', articulos: [art('z', 9, 3)] } } as never, 999, { tipo: 'dm' }));
    const compra = () => Array.from({ length: n(3) }, () => ({ articuloId: uno(['a', 'b', 'c']), cantidad: 1 + n(3) }));
    const suyos = (pj: string) => e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj);
    const vende = (pj: string) => Array.from({ length: n(3) }, () => ({ objetoId: uno(suyos(pj))?.id ?? 'nada', cantidad: 1 + n(2) }));
    const trato = () => uno((e.tratos ?? []).filter((t) => t.estado === 'propuesto' || t.estado === 'contraoferta'))?.id ?? 'nada';
    const pagaCon = () => uno(['personaje', 'personaje', 'tesoro'] as const);
    const crear: ((i: number, pj: string) => CuerpoAccion)[] = [
      (i, pj) => ({ tipo: 'proponer-trato', tratoId: `p${i}`, tiendaId: 't', personajeId: pj, pagaCon: pagaCon(), compra: compra(), vende: vende(pj), ofertaPc: n(4000) - 1500 }),
      (i, pj) => ({ tipo: 'responder-trato', tratoId: `c${i}`, respuesta: 'comprar', comprar: { tiendaId: 't', personajeId: pj, pagaCon: pagaCon(), compra: compra() } }),
      () => ({ tipo: 'responder-trato', tratoId: trato(), respuesta: uno(['aceptar', 'aceptar', 'aceptar', 'rechazar', 'cancelar'] as const) }),
      () => ({ tipo: 'responder-trato', tratoId: trato(), respuesta: 'contraofertar', precioPc: n(3000) - 500 }),
      (i, pj) => ({ tipo: 'abrir-trueque', tratoId: `q${i}`, tiendaId: 't', personajeId: pj }),
      () => ({ tipo: 'cambiar-trueque', tratoId: trato(), compra: compra(), pcDm: n(300) }),
      (_i, pj) => ({ tipo: 'cambiar-trueque', tratoId: trato(), vende: vende(pj), pcJug: n(500), pagaCon: pagaCon() }),
      (_i, pj) => ({ tipo: 'ayudar-trueque', tiendaId: 't', truequeId: e.tiendas?.find((t) => t.id === 't')?.truecan?.[0]?.truequeId ?? 'nada', personajeId: pj, lineas: suyos(pj).slice(0, 2).map((o) => ({ objetoId: o.id, cantidad: 1, modo: uno(['trato', 'vende'] as const) })) }),
      () => ({ tipo: 'sincronizar-trueques' }),
      (i, pj) => ({ tipo: 'contratar-servicio', tratoId: `s${i}`, tiendaId: 't', personajeId: pj, servicioId: uno(['s1', 's2']), pagaCon: pagaCon(), objetoId: uno(suyos(pj))?.id }),
      (i) => ({ tipo: 'reponer-tiendas', dia: Math.floor(i / 20) }),
      (_i, pj) => ({ tipo: 'cambiar-pv', personajeId: pj, delta: -n(20) }),
    ];
    let cuantos = 0;
    for (let i = 0; i < 160; i++) {
      const pj = uno(pjs), cuerpo = uno(crear)(i, pj), rol: Rol = r() < 0.5 ? { tipo: 'dm' } : { tipo: 'jugador', personajeId: pj };
      const a = hacer(cuerpo, i, rol);
      if (motivoAccion(e, a)) continue;
      const que = JSON.stringify(cuerpo).slice(0, 300);
      let d: Estado;
      try { d = aplicarAccion(e, a); } catch (err) { expect((err as Error).message, que).not.toMatch(/undefined|null|is not a/); continue; } // No valía, con su motivo
      const antes = cerrados(e), nuevos = [...cerrados(d).values()].filter((t) => !antes.has(t.id) && !t.ayuda);
      const pago = nuevos.reduce((s, t) => s + (t.precioPc ?? 0), 0);
      const ayudas = nuevos.flatMap((t) => t.trueque?.ayudas ?? []);
      if (!ayudas.some((x) => x.modo === 'vende')) expect(dinero(d), que).toBe(dinero(e) - pago);
      expect(cosas(d) - cosas(e), que).toBe(nuevos.reduce((s, t) => s + t.compra.reduce((q, c) => q + c.cantidad, 0) - t.vende.reduce((q, c) => q + c.cantidad, 0), 0) - ayudas.reduce((q, c) => q + c.cantidad, 0));
      for (const m of [d.party.tesoro, ...d.personajes.map((p) => p.monedas)]) expect(CLAVES.every((k) => Number.isInteger(m[k]) && m[k] >= 0), que).toBe(true);
      for (const x of (d.tiendas ?? []).flatMap((t) => t.articulos)) expect(x.quedan == null || (Number.isInteger(x.quedan) && x.quedan >= 0), que).toBe(true);
      expect(foto(aplicarAccion(e, a)), `repetir ${que}`).toEqual(foto(d));
      expect(foto(juntar(repartir(d))), `en tablas ${que}`).toEqual(foto(d));
      expect(foto(restaurar(d, huella(e, d))), `deshacer ${que}`).toEqual(foto(e));
      cuantos += nuevos.length;
      e = d;
    }
    expect(cuantos).toBeGreaterThan(3);
  });
});

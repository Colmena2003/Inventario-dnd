// Acciones al azar (con semilla fija) sobre el inventario, las monedas y la ficha: pase lo que pase, nada se pierde ni se
// duplica, cada cosa sigue en un sitio que existe, repetir la acción da lo mismo y deshacer lo deja como estaba.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { prepararDescanso } from './descanso';
import { huella, restaurar } from './deshacer';
import { CLAVES, valorPc } from './monedas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Estado, Monedas, Objeto, TipoRanura } from './tipos';

/** Un azar que se repite: la misma semilla, los mismos números. */
function azarDe(semilla: number) {
  let s = semilla;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

const RANURAS: TipoRanura[] = ['cabeza', 'capa', 'armadura', 'guantes', 'botas', 'amuleto', 'anillo', 'cuerpoACuerpo', 'distancia'];
/** Lo que no se deshace (historiales) y las fechas, fuera; los campos, en orden. */
const foto = (e: Estado) => repartir(e).filter((f) => !['registro', 'peticiones', 'movimientos', 'records'].includes(f.t)).map((f) => {
  const { registroMonedas: _r, actualizada: _a, actualizado: _b, ...d } = f.d as Record<string, unknown>;
  return `${f.t} ${f.id} ${JSON.stringify(Object.entries(d).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)))}`;
}).sort();
const cuantos = (e: Estado) => e.objetos.reduce((n, o) => n + o.cantidad, 0);
const dinero = (e: Estado) => e.personajes.reduce((n, p) => n + valorPc(p.monedas), valorPc(e.party.tesoro));

function revisar(e: Estado, que: string) {
  const sitios = new Set<string>(), ids = new Set<string>();
  for (const o of e.objetos) {
    expect(ids.has(o.id), `${que}: dos objetos con el mismo id`).toBe(false);
    ids.add(o.id);
    expect(Number.isInteger(o.cantidad) && o.cantidad > 0, `${que}: cantidad ${o.cantidad}`).toBe(true);
    if (o.dentroDe) {
      expect(e.objetos.find((b) => b.id === o.dentroDe)?.propietario, `${que}: en una bolsa de otro o que no existe`).toEqual(o.propietario);
      expect(o.contenedor || o.equipadoEn, `${que}: una bolsa dentro de otra, o equipado dentro de una`).toBeFalsy();
    }
    if (o.equipadoEn || o.sintonizado) expect(o.propietario.tipo, `${que}: equipado sin personaje`).toBe('personaje');
    const donde = o.equipadoEn ? `${o.equipadoEn.ranura}${o.equipadoEn.indice}` : o.posicion != null ? `${o.dentroDe ?? ''}#${o.posicion}` : null;
    if (donde) {
      const sitio = `${JSON.stringify(o.propietario)} ${donde}`;
      expect(sitios.has(sitio), `${que}: dos objetos en ${sitio}`).toBe(false);
      sitios.add(sitio);
    }
  }
  for (const m of [e.party.tesoro, ...e.personajes.map((p) => p.monedas)]) expect(CLAVES.every((k) => Number.isInteger(m[k]) && m[k] >= 0), `${que}: monedas ${JSON.stringify(m)}`).toBe(true);
}

/** Las que no crean ni gastan objetos. */
const MUEVEN = new Set(['mover-objeto', 'vaciar-bolsa', 'bolsa-privada', 'ordenar', 'sintonizar', 'cambiar-pv', 'condiciones', 'descansar']);

describe('acciones al azar', () => {
  it.each([1, 2, 3])('nada se pierde, se duplica ni queda suelto (semilla %i)', (semilla) => {
    const r = azarDe(semilla);
    const n = (max: number) => Math.floor(r() * max);
    const uno = <T,>(l: readonly T[]): T => l[n(l.length)];
    let e = migrar(estadoInicial());
    const pjs = e.personajes.map((p) => p.id);
    const bolsa = (id: string, propietario: Objeto['propietario']): Objeto => ({
      id, nombre: id, icono: 'bag', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1, propietario, equipadoEn: null, contenedor: {},
    } as Objeto);
    e = { ...e, objetos: [...e.objetos, bolsa('morral', { tipo: 'personaje', id: pjs[0] }), bolsa('saco', { tipo: 'alijo' })] };
    const obj = () => uno(e.objetos).id;
    const de = () => (r() < 0.3 ? { tipo: 'alijo' as const } : { tipo: 'personaje' as const, id: uno(pjs) });
    const bolsaDe = () => (r() < 0.4 ? 'tesoro' as const : { personajeId: uno(pjs) });
    const crear: (() => CuerpoAccion)[] = [
      () => ({ tipo: 'mover-objeto', objetoId: obj(), destino: { propietario: de(), equipar: { ranura: uno(RANURAS), indice: n(2) } } }),
      () => ({ tipo: 'mover-objeto', objetoId: obj(), destino: { propietario: de(), posicion: n(40) }, ...(r() < 0.5 ? { cantidad: 1 + n(4) } : {}) }),
      () => ({ tipo: 'mover-objeto', objetoId: obj(), destino: { propietario: de(), dentroDe: uno(['morral', 'saco']) } }),
      () => ({ tipo: 'vaciar-bolsa', bolsaId: uno(['morral', 'saco']) }),
      () => ({ tipo: 'bolsa-privada', bolsaId: 'morral', para: uno([null, pjs[0]]) }),
      () => ({ tipo: 'ordenar', propietario: de(), orden: uno(['rareza', 'categoria', 'valor', 'peso', 'nombre'] as const) }),
      () => ({ tipo: 'sintonizar', objetoId: obj() }),
      () => ({ tipo: 'cantidad', objetoId: obj(), cantidad: n(6) }),
      () => ({ tipo: 'eliminar-objeto', objetoId: obj() }),
      () => ({ tipo: 'comer', personajeId: uno(pjs), objetoId: obj() }),
      () => { const delta = Object.fromEntries(CLAVES.map((k) => [k, n(40) - 15])) as Monedas; return { tipo: 'monedas', cambios: [{ bolsa: bolsaDe(), delta }], descripcion: 'Al azar' }; },
      () => ({ tipo: 'cambiar-pv', personajeId: uno(pjs), delta: n(60) - 35 }),
      () => ({ tipo: 'condiciones', personajeId: uno(pjs), anadir: [uno(['envenenado', 'derribado'])] }),
      () => ({ tipo: 'descansar', plan: prepararDescanso(e, pjs, uno(['corto', 'largo'] as const)) }),
      () => (pjs.length > 2 && r() < 0.3 ? { tipo: 'eliminar-personaje', personajeId: pjs.splice(1 + n(pjs.length - 1), 1)[0] } : { tipo: 'vaciar-bolsa', bolsaId: 'saco' }),
    ];
    let hechas = 0;
    for (let i = 0; i < 80; i++) {
      const cuerpo = uno(crear)();
      const a = { ...accion(cuerpo, { actor: 'DM', rol: { tipo: 'dm' } }, 1e12 + i * 1000), id: `azar-${semilla}-${i}` };
      let d: Estado;
      try { d = aplicarAccion(e, a); } catch { continue; } // No valía (la ranura no es suya, no hay monedas…): no cambia nada
      const que = JSON.stringify(cuerpo).slice(0, 200);
      revisar(d, que);
      if (MUEVEN.has(cuerpo.tipo)) expect(cuantos(d), que).toBe(cuantos(e));
      if (cuerpo.tipo !== 'monedas') expect(dinero(d), que).toBe(dinero(e));
      expect(foto(aplicarAccion(e, a)), `repetir ${que}`).toEqual(foto(d));
      expect(foto(juntar(repartir(d))), `en tablas ${que}`).toEqual(foto(d));
      expect(foto(restaurar(d, huella(e, d))), `deshacer ${que}`).toEqual(foto(e));
      e = d;
      hechas++;
    }
    expect(hechas).toBeGreaterThan(35);
  });
});

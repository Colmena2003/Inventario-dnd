import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { DESHACIBLES, huella, invertir, nombreDeshacer, YA_CAMBIADO, type CambioDeshacer } from './deshacer';
import { migrar } from './objetos';
import type { EntradaRegistro, Estado } from './tipos';

// Como una campaña ya abierta: la biblioteca al día (la de la semilla se registra con la primera acción)
const e0: Estado = sincronizarBiblioteca(migrar(estadoInicial()));
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const objetoDe = (e: Estado, id: string) => e.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === id && !o.contenedor && !o.dentroDe)!;
const obj = (e: Estado, id: string) => e.objetos.find((o) => o.id === id);
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;

let n = 0;
const nota = (): EntradaRegistro => ({ id: `nota-${++n}`, fecha: 1, autor: 'Aldric', tipo: 'mensaje', emote: true, texto: 'deshace algo' });
const deshacer = (e: Estado, cambios: CambioDeshacer[], q: Quien = dm) => hacer(e, { tipo: 'deshacer', cambios, entrada: nota() }, q);
/** Lo que se deshace: todo menos los historiales y los récords (el orden de los objetos va en su `posicion`). */
const porId = <T extends { id: string }>(xs: T[] = []) => [...xs].sort((a, b) => (a.id < b.id ? -1 : 1));
const lo = (e: Estado) => JSON.parse(JSON.stringify({
  party: e.party, personajes: e.personajes, objetos: porId(e.objetos), biblioteca: porId(e.biblioteca), bestiario: e.bestiario, instancias: e.instancias, reloj: e.reloj,
}));

describe('deshacer y rehacer lo propio (A5.5)', () => {
  it('mover un objeto: deshacer lo devuelve y rehacer lo vuelve a mover', () => {
    const o = objetoDe(e0, pj1.id);
    const e1 = hacer(e0, { tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'alijo' } } }, jugador);
    const h = huella(e0, e1);
    expect(h.length).toBeGreaterThan(0);
    const e2 = deshacer(e1, h, jugador);
    expect(obj(e2, o.id)?.propietario).toEqual(o.propietario);
    expect(lo(e2)).toEqual(lo(e0));
    const e3 = deshacer(e2, invertir(h), jugador);
    expect(obj(e3, o.id)?.propietario).toEqual({ tipo: 'alijo' });
  });

  it('deja una nota en el registro y no toca lo ya anotado', () => {
    const e1 = hacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -3 });
    const e2 = deshacer(e1, huella(e0, e1));
    expect(pj(e2, pj1.id).pvActual).toBe(pj1.pvActual);
    expect(e2.registro?.[0]?.tipo).toBe('mensaje');
    expect((e2.registro ?? []).length).toBe((e1.registro ?? []).length + 1);
  });

  it('crear y eliminar: lo creado desaparece y lo eliminado vuelve a su sitio', () => {
    const o = objetoDe(e0, pj1.id);
    const creado = hacer(e0, { tipo: 'crear-objeto', objeto: { ...o, id: 'o-nuevo', nombre: 'Daga de prueba', cantidad: 1 } });
    expect(obj(deshacer(creado, huella(e0, creado)), 'o-nuevo')).toBeUndefined();
    const i = e0.objetos.findIndex((x) => x.id === o.id);
    const sin = hacer(e0, { tipo: 'eliminar-objeto', objetoId: o.id });
    const vuelto = deshacer(sin, huella(e0, sin));
    expect(vuelto.objetos.findIndex((x) => x.id === o.id)).toBe(i);
    expect(lo(vuelto).objetos).toEqual(lo(e0).objetos);
  });

  it('si alguien lo ha cambiado después, no se deshace (no se pisa lo de otro)', () => {
    const o = objetoDe(e0, pj1.id);
    const e1 = hacer(e0, { tipo: 'cantidad', objetoId: o.id, cantidad: 5 }, jugador);
    const otro = hacer(e1, { tipo: 'cantidad', objetoId: o.id, cantidad: 7 });
    expect(() => deshacer(otro, huella(e0, e1), jugador)).toThrow(YA_CAMBIADO);
  });

  it('campo a campo: lo que otro cambió en otros campos de la misma ficha se queda', () => {
    const e1 = hacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -2 }, jugador);
    const otro = hacer(e1, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['envenenado'] });
    const e2 = deshacer(otro, huella(e0, e1), jugador);
    expect(pj(e2, pj1.id).pvActual).toBe(pj1.pvActual);
    expect(pj(e2, pj1.id).condiciones).toContain('envenenado');
  });

  it('un jugador no deshace lo que alcanzó a otros; el DM sí', () => {
    const e1 = hacer(e0, { tipo: 'cambiar-pv', personajeId: pj2.id, delta: -4 }, jugador);
    const h = huella(e0, e1);
    const a = accion({ tipo: 'deshacer', cambios: h, entrada: nota() }, jugador);
    expect(motivoAccion(e1, a)).toMatch(/otros personajes/);
    expect(pj(deshacer(e1, h, dm), pj2.id).pvActual).toBe(pj2.pvActual);
    // El reloj es de todos
    const t = hacer(e0, { tipo: 'pasar-tiempo', segundos: 3600 }, jugador);
    expect(motivoAccion(t, accion({ tipo: 'deshacer', cambios: huella(e0, t), entrada: nota() }, jugador))).not.toBeNull();
  });

  it('las tiradas y el chat no se deshacen; el nombre dice qué se deshace', () => {
    expect(DESHACIBLES.has('anotar-tirada')).toBe(false);
    expect(DESHACIBLES.has('anotar')).toBe(false);
    expect(DESHACIBLES.has('cambiar-turno')).toBe(false);
    const o = objetoDe(e0, pj1.id);
    expect(nombreDeshacer(e0, { tipo: 'mover-objeto', objetoId: o.id })).toBe(`Mover ${o.nombre}`);
    expect(nombreDeshacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id })).toBe(`PV de ${pj1.nombre.split(' ')[0]}`);
  });

  it('la huella pasa por JSON (se guarda en la cola) y da lo mismo', () => {
    const o = objetoDe(e0, pj1.id);
    const e1 = hacer(e0, { tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    const a = accion({ tipo: 'deshacer', cambios: huella(e0, e1), entrada: nota() }, dm);
    expect(lo(aplicarAccion(e1, JSON.parse(JSON.stringify(a))))).toEqual(lo(aplicarAccion(e1, a)));
  });
});

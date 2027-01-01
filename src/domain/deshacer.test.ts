import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { DESHACIBLES, huella, invertir, motivoCambiado, nombreDeshacer, YA_CAMBIADO, type CambioDeshacer } from './deshacer';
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

  it('recuperar de la biblioteca lo que ya lleva suma a su pila, y deshacerlo la deja como estaba', () => {
    const o = e0.objetos.find((x) => x.propietario.tipo === 'personaje' && !x.equipadoEn && !x.dentroDe && !x.contenedor && !x.sintonizado && x.fichaId && !x.ocultoPara && x.pesoKg < 1)!;
    const e1 = hacer(e0, { tipo: 'recuperar-ficha', fichaId: o.fichaId!, propietario: o.propietario, cantidad: 2 });
    expect(e1.objetos).toHaveLength(e0.objetos.length);
    expect(obj(e1, o.id)?.cantidad).toBe(o.cantidad + 2);
    expect(obj(deshacer(e1, huella(e0, e1)), o.id)?.cantidad).toBe(o.cantidad);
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

describe('deshacer cuando otro ha seguido jugando', () => {
  const yelmo = (id: string, mas = {}) => ({ ...objetoDe(e0, pj1.id), id, nombre: id, cantidad: 1, tipo: undefined, propiedades: [], equipadoEn: null, sintonizado: false, posicion: undefined, ranuras: undefined, propietario: { tipo: 'personaje', id: pj1.id }, ...mas }) as Estado['objetos'][number];
  const con = (...l: Estado['objetos']): Estado => ({ ...e0, objetos: [...e0.objetos.filter((o) => o.propietario.tipo !== 'personaje' || o.propietario.id !== pj1.id), ...l] });

  it('no pone dos cosas en la misma ranura', () => {
    const en = { ranura: 'cabeza' as const, indice: 0 }, a = con(yelmo('viejo', { equipadoEn: en }), yelmo('nuevo'));
    const b = { ...a, objetos: a.objetos.map((o) => (o.id === 'viejo' ? { ...o, equipadoEn: null } : o)) }, h = huella(a, b);
    const c = { ...b, objetos: b.objetos.map((o) => (o.id === 'nuevo' ? { ...o, equipadoEn: en } : o)) };
    expect(motivoCambiado(b, h)).toBeNull();
    expect(motivoCambiado(c, h)).toBe('Ahora lleva nuevo en ese sitio: quítaselo antes de deshacer');
  });

  it('ni un arma a dos manos con algo en la otra', () => {
    const mano = (indice: number) => ({ ranura: 'cuerpoACuerpo' as const, indice }), a = con(yelmo('mandoble', { propiedades: ['dosManos'], equipadoEn: mano(0) }), yelmo('escudo'));
    const b = { ...a, objetos: a.objetos.map((o) => (o.id === 'mandoble' ? { ...o, equipadoEn: null } : o)) }, h = huella(a, b);
    expect(motivoCambiado({ ...b, objetos: b.objetos.map((o) => (o.id === 'escudo' ? { ...o, equipadoEn: mano(1) } : o)) }, h)).toMatch(/^Ahora lleva escudo/);
  });

  it('pero sí con una luz en la otra mano (D-4)', () => {
    const mano = (indice: number) => ({ ranura: 'cuerpoACuerpo' as const, indice }), a = con(yelmo('mandoble', { propiedades: ['dosManos'], equipadoEn: mano(0) }), yelmo('Torch'));
    const b = { ...a, objetos: a.objetos.map((o) => (o.id === 'mandoble' ? { ...o, equipadoEn: null } : o)) }, h = huella(a, b);
    expect(motivoCambiado({ ...b, objetos: b.objetos.map((o) => (o.id === 'Torch' ? { ...o, equipadoEn: mano(1) } : o)) }, h)).toBeNull();
  });

  it('ni pasa del máximo de sintonías', () => {
    const s = { requiereSintonizacion: true, sintonizado: true }, a = con(yelmo('a', s), yelmo('b', s), yelmo('c', s), yelmo('d', { ...s, sintonizado: false }));
    const poner = (e: Estado, id: string, sintonizado: boolean) => ({ ...e, objetos: e.objetos.map((o) => (o.id === id ? { ...o, sintonizado } : o)) });
    const b = poner(a, 'a', false), h = huella(a, b);
    expect(motivoCambiado(b, h)).toBeNull();
    expect(motivoCambiado(poner(b, 'd', true), h)).toMatch(/máximo de objetos/);
  });

  it('deshacer un golpe no despierta a quien ya dormía, y a quien tiró el golpe lo levanta', () => {
    const con = (condiciones: string[]): Estado => ({ ...e0, personajes: e0.personajes.map((p) => (p.id === pj1.id ? { ...p, pvActual: 5, condiciones } : p)) });
    for (const antes of [con(['inconsciente']), con([])]) {
      const b = hacer(antes, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -8 });
      expect(pj(b, pj1.id)).toMatchObject({ pvActual: 0 });
      const c = deshacer(b, huella(antes, b));
      expect(pj(c, pj1.id)).toMatchObject({ pvActual: 5, condiciones: pj(antes, pj1.id).condiciones });
    }
  });

  it('se rehace aunque la app haya cambiado sola quién tuvo la ficha por última vez', () => {
    const o = objetoDe(e0, pj1.id), b = hacer(e0, { tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    const h = huella(e0, b);
    const otro: Estado = { ...b, biblioteca: b.biblioteca!.map((f) => (f.id === o.fichaId ? { ...f, ultimoDueno: 'Otra' } : f)) };
    expect(motivoCambiado(otro, h)).toBeNull();
  });

  it('ni quita el tablero de investigación en el que otro ya ha puesto algo', () => {
    const a = hacer(e0, { tipo: 'crear-tablero-inv', tableroId: 't', nombre: 'Caso', color: 'rojo' }), h = huella(e0, a);
    expect(motivoCambiado(a, h)).toBeNull();
    const b = hacer(a, { tipo: 'poner-zona-inv', zonaId: 'z', tableroId: 't', x: 0, y: 0, ancho: 300, alto: 300, nombre: 'Puerto', color: 'azul' });
    expect(motivoCambiado(b, h)).toMatch(/puesto encima/);
    expect(() => deshacer(b, h)).toThrow(/puesto encima/);
  });
});

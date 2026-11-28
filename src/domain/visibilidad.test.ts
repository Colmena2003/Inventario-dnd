// A1.3 en objetos (visibilidad.ts): ocultos, sin identificar y de solo algunos; la biblioteca no los delata.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { repararContenedores } from './contenedores';
import { DESHACIBLES } from './deshacer';
import { migrar } from './objetos';
import { apilables } from './reglas';
import { clave, completar, diferencias, juntar, repartir, type FilaGuardada } from './tablas';
import type { Estado, Objeto } from './tipos';
import { vistaPara } from './visibilidad';

const e0: Estado = sincronizarBiblioteca(repararContenedores(migrar(estadoInicial())));
const [blanca, ceni] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugadora = (pj = blanca): Quien => ({ rol: { tipo: 'jugador', personajeId: pj.id }, actor: pj.nombre });
// Uno que sea el único de su ficha y de su nombre (si hubiera otro igual a la vista, su nombre llegaría con razón)
const unico = (o: Objeto) => e0.objetos.filter((x) => x.fichaId === o.fichaId || x.nombre === o.nombre).length === 1;
const deBlanca = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === blanca.id && !o.contenedor && !o.dentroDe && !o.equipadoEn && unico(o))!;
const comoJugadora = (e: Estado, pj = blanca) => filasPara(repartir(e), { esDm: false, personajes: [pj.id] }).map(completar);
const obj = (e: Estado, id = deBlanca.id) => e.objetos.find((o) => o.id === id);
const visible = (e: Estado, pj = blanca) => juntar(comoJugadora(e, pj));
const hacer = (e: Estado, c: Parameters<typeof accion>[0], q: Quien = dm) => aplicarAccion(e, accion(c, q));

describe('quién ve cada objeto (A1.3)', () => {
  it('oculto: solo lo ve el DM, ni el objeto ni su ficha de la biblioteca', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'ninguno', loVen: null });
    expect(obj(e)?.acceso).toBe('ninguno');
    const v = visible(e);
    expect(obj(v)).toBeUndefined();
    expect(JSON.stringify(comoJugadora(e))).not.toContain(`"${deBlanca.nombre}"`);
    expect(filasPara(repartir(e), { esDm: true, personajes: [] }).some((f) => f.id === deBlanca.id)).toBe(true);
    // Al mostrarlo vuelve para todos, también en la biblioteca
    const otra = hacer(e, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: null, loVen: null });
    expect(obj(visible(otra))?.nombre).toBe(deBlanca.nombre);
    expect(visible(otra).biblioteca?.some((f) => f.id === deBlanca.fichaId)).toBe(true);
  });

  it('sin identificar: la jugadora ve su aspecto y no lo que es; el DM lo identifica', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'limitado', loVen: null, aspecto: { nombre: 'Frasco turbio' } });
    const fila = comoJugadora(e).find((f) => f.id === deBlanca.id)!;
    expect(fila.d).toMatchObject({ nombre: 'Frasco turbio', propietario: deBlanca.propietario, cantidad: deBlanca.cantidad, pesoKg: deBlanca.pesoKg });
    expect(JSON.stringify(comoJugadora(e))).not.toContain(`"${deBlanca.nombre}"`);
    expect(fila.d.valorPo).toBe(0);
    const ident = hacer(e, { tipo: 'identificar-objeto', objetoId: deBlanca.id });
    expect(obj(visible(ident))).toMatchObject({ nombre: deBlanca.nombre, valorPo: deBlanca.valorPo });
    expect(obj(ident)?.aspecto).toBeUndefined();
  });

  it('sin aspecto, la cara sale de su categoría', () => {
    const pocion = e0.objetos.find((o) => o.categoria === 'Pociones')!;
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: pocion.id, acceso: 'limitado', loVen: null });
    expect(obj(e, pocion.id)?.aspecto).toEqual({ nombre: 'Poción desconocida', icono: pocion.icono });
  });

  it('la jugadora mueve lo sin identificar y no manda de vuelta lo que ha rellenado su navegador', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'limitado', loVen: null });
    const recibidas = comoJugadora(e);
    const guardadas = new Map<string, FilaGuardada>(recibidas.map((f) => [clave(f.t, f.id), { f, v: 1 }]));
    const despues = hacer(juntar(recibidas), { tipo: 'mover-objeto', objetoId: deBlanca.id, destino: { propietario: { tipo: 'alijo' } } }, jugadora());
    const cambios = diferencias(guardadas, repartir(despues)).filter((c) => c.t === 'objetos');
    expect(cambios).toHaveLength(1);
    expect(Object.keys(cambios[0].set ?? {})).not.toContain('nombre');
    expect(cambios[0].set).toMatchObject({ propietario: { tipo: 'alijo' } });
  });

  it('de solo algunos: Cenicienta lo ve, Blancanieves no', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: null, loVen: [ceni.id] });
    expect(obj(visible(e, ceni))?.nombre).toBe(deBlanca.nombre);
    expect(obj(visible(e, blanca))).toBeUndefined();
  });

  it('solo el DM decide quién ve un objeto, ni con la acción ni editándolo', () => {
    expect(motivoAccion(e0, { ...accion({ tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'ninguno', loVen: null }, jugadora()) })).toMatch(/Solo el DM/);
    expect(motivoAccion(e0, { ...accion({ tipo: 'identificar-objeto', objetoId: deBlanca.id }, jugadora()) })).toMatch(/Solo el DM/);
    expect(() => hacer(e0, { tipo: 'editar-objeto', objeto: deBlanca, campos: { acceso: 'ninguno' } }, jugadora())).toThrow(/Solo el DM/);
    const limitado = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'limitado', loVen: null });
    expect(() => hacer(limitado, { tipo: 'editar-objeto', objeto: obj(limitado)!, campos: { nombre: 'Ya sé qué es' } }, jugadora())).toThrow(/identificarlo/);
  });

  it('lo oculto o sin identificar no se apila con otro igual', () => {
    const a: Objeto = { ...deBlanca, id: 'a' };
    expect(apilables(a, { ...deBlanca, id: 'b' })).toBe(true);
    expect(apilables(a, { ...deBlanca, id: 'b', acceso: 'limitado' })).toBe(false);
    expect(apilables({ ...a, loVen: [ceni.id] }, { ...deBlanca, id: 'b', loVen: [ceni.id] })).toBe(false);
  });

  it('se puede deshacer', () => {
    expect(DESHACIBLES.has('visibilidad-objeto')).toBe(true);
    expect(DESHACIBLES.has('identificar-objeto')).toBe(true);
  });
});

describe('la biblioteca no delata lo escondido', () => {
  it('lo de una bolsa privada: su ficha solo para su jugadora', () => {
    const bolsa = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === ceni.id && !o.dentroDe && !o.equipadoEn && o.id !== deBlanca.id)!;
    const dentro = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === ceni.id && !o.dentroDe && o.id !== bolsa.id && !o.contenedor && unico(o))!;
    let e: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.id === bolsa.id ? { ...o, contenedor: {}, equipadoEn: null, privadaPara: ceni.id } : o.id === dentro.id ? { ...o, dentroDe: bolsa.id, equipadoEn: null } : o)) };
    e = sincronizarBiblioteca(repararContenedores(e));
    const ficha = e.biblioteca!.find((f) => f.id === dentro.fichaId)!;
    expect(ficha.soloPara).toBe(ceni.id);
    expect(JSON.stringify(comoJugadora(e, blanca))).not.toContain(`"${dentro.nombre}"`);
    expect(visible(e, ceni).biblioteca?.find((f) => f.id === ficha.id)?.nombre).toBe(dentro.nombre);
  });

  it('el DM, que no ve lo de las bolsas privadas, no destapa la ficha al hacer otra cosa', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'ninguno', loVen: null });
    const ficha = e.biblioteca!.find((f) => f.id === deBlanca.fichaId)!;
    expect(ficha.soloDm).toBe(true);
    // Una ficha reservada a alguien que el DM ve recortada: al hacer otra cosa, no cambia su reserva
    const reservada = { ...e, biblioteca: e.biblioteca!.map((f) => (f.id === ficha.id ? { ...f, soloDm: undefined, soloPara: ceni.id } : f)), objetos: e.objetos.filter((o) => o.fichaId !== ficha.id) };
    const delDm = juntar(filasPara(repartir(sincronizarBiblioteca(reservada)), { esDm: true, personajes: [] }).map(completar));
    const guardadas = new Map<string, FilaGuardada>(repartir(delDm).map((f) => [clave(f.t, f.id), { f, v: 1 }]));
    const despues = hacer(delDm, { tipo: 'cambiar-pv', personajeId: blanca.id, delta: -1 });
    expect(diferencias(guardadas, repartir(despues)).filter((c) => c.t === 'biblioteca')).toEqual([]);
  });
});

describe('sin servidor (campañas de este navegador)', () => {
  it('la pantalla de la jugadora tampoco enseña lo oculto ni lo que es lo sin identificar', () => {
    let e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'limitado', loVen: null, aspecto: { nombre: 'Frasco turbio' } });
    const otro = e0.objetos.find((o) => o.id !== deBlanca.id && !o.contenedor && !o.dentroDe)!;
    e = hacer(e, { tipo: 'visibilidad-objeto', objetoId: otro.id, acceso: 'ninguno', loVen: null });
    const v = vistaPara(e, { esDm: false, personajes: [blanca.id] });
    expect(obj(v)?.nombre).toBe('Frasco turbio');
    expect(obj(v, otro.id)).toBeUndefined();
    expect(vistaPara(e, { esDm: true, personajes: [] })).toBe(e);
    expect(vistaPara(e0, { esDm: false, personajes: [blanca.id] })).toBe(e0);
  });
});

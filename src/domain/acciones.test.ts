import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, camposCambiados, ErrorAccion, motivoAccion, probarAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import type { Tirada } from './dados';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador1: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const espectador: Quien = { rol: { tipo: 'espectador' }, actor: 'Espectador' };
const nadie: Quien = { rol: null, actor: '' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
/** Un objeto de ese personaje que no sea una bolsa ni esté dentro de una. */
const objetoDe = (e: Estado, id: string) => e.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === id && !o.contenedor && !o.dentroDe)!;

describe('acciones: se pueden guardar y repetir', () => {
  it('pasan por JSON sin perder nada y, leídas de vuelta, dan el mismo estado', () => {
    const a = accion({ tipo: 'cambiar-pv', personajeId: pj1.id, delta: -3 }, dm);
    const leida = JSON.parse(JSON.stringify(a));
    expect(leida).toEqual(a);
    expect(aplicarAccion(e0, leida)).toEqual(aplicarAccion(e0, a));
  });

  it('repetir la misma acción crea los mismos ids (objetos nuevos, montones partidos)', () => {
    const o = objetoDe(e0, pj1.id);
    const conVarios = hacer(e0, { tipo: 'cantidad', objetoId: o.id, cantidad: 3 });
    const a = accion({ tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'alijo' } }, cantidad: 1 }, dm);
    const x = aplicarAccion(conVarios, a);
    const y = aplicarAccion(conVarios, a);
    expect(x.objetos.map((q) => q.id)).toEqual(y.objetos.map((q) => q.id));
    const crear = accion({ tipo: 'crear-objeto', objeto: { ...o, id: 'o-nuevo', nombre: 'Daga de prueba', cantidad: 1 } }, dm);
    expect(aplicarAccion(e0, crear).biblioteca?.map((f) => f.id)).toEqual(aplicarAccion(e0, crear).biblioteca?.map((f) => f.id));
  });

  it('una acción que ya no vale lanza ErrorAccion y no toca el estado', () => {
    const a = accion({ tipo: 'eliminar-objeto', objetoId: 'no-existe' }, dm);
    expect(probarAccion(e0, a)).toBe(e0);
    expect(() => aplicarAccion(e0, accion({ tipo: 'cambiar-pv', personajeId: 'nadie', delta: -1 }, dm))).toThrow(ErrorAccion);
  });

  it('un movimiento visto en otro sitio se descarta: no se le quita a quien lo cogió', () => {
    const o = objetoDe(e0, pj1.id);
    const cogido = hacer(e0, { tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    const tarde = accion({ tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'alijo' } }, desde: o.propietario }, dm);
    expect(() => aplicarAccion(cogido, tarde)).toThrow('Otro jugador lo ha movido antes');
  });

  it('el mismo dueño con los campos en otro orden (como lo devuelve el servidor) no cuenta como movido', () => {
    const o = objetoDe(e0, pj1.id);
    const delServidor: Estado = { ...e0, objetos: e0.objetos.map((x) => (x.id === o.id ? { ...x, propietario: { id: pj1.id, tipo: 'personaje' } as typeof x.propietario } : x)) };
    const a = accion({ tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'personaje', id: pj2.id } }, desde: { tipo: 'personaje', id: pj1.id } }, dm);
    expect(() => aplicarAccion(delServidor, a)).not.toThrow();
  });
});

describe('acciones: permisos en el dominio', () => {
  it('un espectador y quien aún no ha dicho quién es no cambian nada', () => {
    const c: CuerpoAccion = { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -1 };
    expect(motivoAccion(e0, { ...c, quien: espectador })).toMatch(/espectador/);
    expect(motivoAccion(e0, { ...c, quien: nadie })).toMatch(/Elige quién eres/);
    expect(() => hacer(e0, c, espectador)).toThrow(ErrorAccion);
  });

  it('salvo crear su propio personaje al entrar', () => {
    const nuevo = { ...pj1, id: 'pj-mio', nombre: 'Recién llegada' };
    const r = hacer(e0, { tipo: 'cambiar-ficha', personajeId: nuevo.id, nuevo, propio: true }, nadie);
    expect(r.personajes.some((p) => p.id === 'pj-mio')).toBe(true);
    expect(() => hacer(e0, { tipo: 'cambiar-ficha', personajeId: nuevo.id, nuevo }, espectador)).toThrow(/espectador/);
  });

  it('un jugador cambia lo suyo; lo de otro personaje lo pide', () => {
    expect(motivoAccion(e0, { tipo: 'condiciones', personajeId: pj1.id, anadir: ['Cegado'], quien: jugador1 })).toBeNull();
    expect(motivoAccion(e0, { tipo: 'condiciones', personajeId: pj2.id, anadir: ['Cegado'], quien: jugador1 })).toMatch(/solo lo cambia su jugador/);
    const ajeno = objetoDe(e0, pj2.id);
    expect(motivoAccion(e0, { tipo: 'mover-objeto', objetoId: ajeno.id, destino: { propietario: { tipo: 'alijo' } }, quien: jugador1 })).toMatch(/pídeselo/);
    // Herir a otro (combate) sí
    expect(motivoAccion(e0, { tipo: 'cambiar-pv', personajeId: pj2.id, delta: -2, quien: jugador1 })).toBeNull();
  });

  it('lo de la campaña es solo del DM, también al repetirlo', () => {
    for (const c of [{ tipo: 'edicion', edicion: '2024' }, { tipo: 'vaciar-registro' }, { tipo: 'herramientas', seleccion: {} }] as CuerpoAccion[]) {
      expect(motivoAccion(e0, { ...c, quien: jugador1 })).toMatch(/Solo el DM/);
      expect(motivoAccion(e0, { ...c, quien: dm })).toBeNull();
    }
    const err = (() => { try { hacer(e0, { tipo: 'edicion', edicion: '2024' }, jugador1); } catch (x) { return x as ErrorAccion; } return null; })();
    expect(err?.permiso).toBe(true);
  });

  it('el permiso se mira sobre el estado al que se aplica: si el objeto ya es de otro, no se mueve', () => {
    const o = objetoDe(e0, pj1.id);
    const mover = accion({ tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'alijo' } } }, jugador1);
    expect(() => aplicarAccion(e0, mover)).not.toThrow();
    const regalado = hacer(e0, { tipo: 'mover-objeto', objetoId: o.id, destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    expect(() => aplicarAccion(regalado, mover)).toThrow(/pídeselo/);
  });

  it('la salvación de concentración la tira la app por el herido aunque el daño lo ponga otro', () => {
    const t = { id: 't1', fecha: 1, quien: pj2.id, nombre: 'x', dados: [{ tipo: 'd20' as const, valor: 12 }], modificador: 0, motivo: 'Concentración' } as unknown as Tirada;
    const entrada = { id: 'r1', fecha: 1, autor: 'x', quien: pj2.id, tipo: 'tirada' as const, tirada: t };
    expect(motivoAccion(e0, { tipo: 'anotar-tirada', entrada, tirada: t, quien: jugador1 })).toMatch(/solo lo cambia su jugador/);
    expect(motivoAccion(e0, { tipo: 'anotar-tirada', entrada, tirada: t, regla: true, quien: jugador1 })).toBeNull();
  });
});

describe('A1.9: la ficha por campos y las condiciones por añadir y quitar', () => {
  it('guardar el editor no devuelve los PV que quitó el DM mientras estaba abierto', () => {
    const abierto = pj(e0, pj1.id);
    const herido = hacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -5 });
    const pvTrasGolpe = pj(herido, pj1.id).pvActual;
    const editado = { ...abierto, nombre: `${abierto.nombre} el Bravo` };
    const campos = camposCambiados(abierto, editado);
    expect(Object.keys(campos)).toEqual(['nombre']);
    const r = hacer(herido, { tipo: 'cambiar-ficha', personajeId: pj1.id, campos }, jugador1);
    expect(pj(r, pj1.id).nombre).toBe(editado.nombre);
    expect(pj(r, pj1.id).pvActual).toBe(pvTrasGolpe);
  });

  it('un campo que se vacía en el editor se quita', () => {
    const conTrasfondo = { ...pj(e0, pj1.id), trasfondo: 'Soldado' };
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj1.id ? conTrasfondo : p)) };
    const { trasfondo: _t, ...sin } = conTrasfondo;
    const r = hacer(e, { tipo: 'cambiar-ficha', personajeId: pj1.id, campos: camposCambiados(conTrasfondo, sin as typeof conTrasfondo) });
    expect(pj(r, pj1.id).trasfondo).toBeUndefined();
  });

  it('dos que marcan a la vez condiciones distintas conservan las dos', () => {
    const base = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj1.id ? { ...p, condiciones: [] } : p)) };
    const a = accion({ tipo: 'condiciones', personajeId: pj1.id, anadir: ['Envenenado'] }, dm);
    const b = accion({ tipo: 'condiciones', personajeId: pj1.id, anadir: ['Cegado'] }, jugador1);
    const r = aplicarAccion(aplicarAccion(base, a), b);
    expect(pj(r, pj1.id).condiciones).toEqual(['Envenenado', 'Cegado']);
    const quitada = hacer(r, { tipo: 'condiciones', personajeId: pj1.id, quitar: ['envenenado'] });
    expect(pj(quitada, pj1.id).condiciones).toEqual(['Cegado']);
  });
});

describe('eliminar-personaje: no deja cabos sueltos', () => {
  const bendecir = (id: string, lanzadorId: string) =>
    ({ id, nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' }, lanzadorId, lanzamientoId: 'l-bendecir' });

  it('acaba lo que mantenía con concentración en otros y deja lo demás', () => {
    const otro = { id: 'otro', nombre: 'Escudo de fe', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' }, lanzadorId: 'dm' };
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj2.id ? { ...p, efectos: [bendecir('b2', pj1.id), otro] } : p.id === pj1.id ? { ...p, efectos: [bendecir('b1', pj1.id)] } : p)) } as Estado;
    const r = hacer(e1, { tipo: 'eliminar-personaje', personajeId: pj1.id });
    expect(r.personajes.some((p) => p.id === pj1.id)).toBe(false);
    expect(pj(r, pj2.id).efectos?.map((ef) => ef.id)).toEqual(['otro']);
  });

  it('cancela sus peticiones pendientes, las suyas y las que le hicieron, y deja las resueltas', () => {
    const base = { fecha: 1, objetoNombre: 'Daga', icono: 'bag', rareza: 'común' as const, cantidad: 1, destino: { propietario: { tipo: 'alijo' as const } }, autor: 'x' };
    const e1: Estado = { ...e0, peticiones: [
      { ...base, id: 'p1', objetoId: 'o1', dueno: pj2.id, solicitante: pj1.id, estado: 'pendiente' },
      { ...base, id: 'p2', objetoId: 'o2', dueno: pj1.id, solicitante: pj2.id, estado: 'pendiente' },
      { ...base, id: 'p3', objetoId: 'o3', dueno: pj1.id, solicitante: pj2.id, estado: 'aceptada' },
    ] };
    const r = hacer(e1, { tipo: 'eliminar-personaje', personajeId: pj1.id });
    expect(r.peticiones?.map((p) => [p.id, p.estado])).toEqual([['p1', 'cancelada'], ['p2', 'cancelada'], ['p3', 'aceptada']]);
    expect(r.peticiones?.[0].motivo).toMatch(/ha dejado la party/);
  });
});

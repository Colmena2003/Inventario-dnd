import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { aplicacionesDe, previa, tipoDanoDeMotivo, ultimaHecha, type Aplicacion } from './aplicar';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { lineasChat } from './registro';
import type { Criatura, Estado } from './tipos';

const esqueleto: Criatura = {
  id: 'c-esq', nombre: 'Esqueleto', actitud: 'agresiva', ca: 13, pv: 13, pvDados: '2d8+4', velocidad: '30 pies',
  vulnerabilidades: 'contundente', inmunidades: 'veneno', resistencias: 'fuego', habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
function base(): Estado {
  const e: Estado = { ...migrar(estadoInicial()), bestiario: [esqueleto] };
  const r = prepararInstancias(e, esqueleto.id, 2, { idBase: 'e', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias.map((i, k) => (k === 1 ? { ...i, oculta: true } : i)));
}
const e0 = base();
const [pj1, pj2] = e0.personajes;
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const ap = (e: Estado, id: string) => e.registro!.find((x) => x.id === id) as Aplicacion;
const pv = (e: Estado, id: string) => [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === id)!.pvActual;

describe('aplicar desde el registro (A3.5)', () => {
  it('lee el tipo de daño del motivo de la tirada', () => {
    expect(tipoDanoDeMotivo('Espada larga · daño cortante')).toBe('cortante');
    expect(tipoDanoDeMotivo('Fire Bolt · daño Fire')).toBe('fuego');
    expect(tipoDanoDeMotivo('Bola de fuego · daño fuego (crítico)')).toBe('fuego');
    expect(tipoDanoDeMotivo('Curar heridas · curación')).toBeUndefined();
  });

  it('el DM aplica a varios: cada uno con sus defensas, y queda anotado con los PV de antes y después', () => {
    const e = hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { tiradaId: 't1', tipoDano: 'fuego', objetivos: [{ id: 'e:0', cantidad: 10 }, { id: pj1.id, cantidad: 5 }] } });
    expect(pv(e, 'e:0')).toBe(13 - 5); // resiste el fuego
    const x = ap(e, 'a1');
    expect(x).toMatchObject({ tipo: 'aplicacion', estado: 'hecha', autor: 'DM', quien: 'dm', tiradaId: 't1', tipoDano: 'fuego' });
    expect(x.objetivos[0]).toMatchObject({ id: 'e:0', nombre: 'Esqueleto 1', cantidad: 10, hecho: 5, defensa: 'resistente', pv: [13, 8], temp: [0, 0] });
    expect(x.objetivos[1].hecho).toBe(5);
    expect(aplicacionesDe(e, 't1')).toHaveLength(1);
    expect(lineasChat(e).some((l) => l.id === 'a1')).toBe(true);
    // Repetida (la misma acción otra vez, al sincronizar), no se aplica dos veces
    expect(pv(hacer(e, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { objetivos: [{ id: 'e:0', cantidad: 10 }] } }), 'e:0')).toBe(8);
  });

  it('la vista previa cuenta las defensas; curar no pasa del máximo', () => {
    expect(previa(e0, 'e:0', 10, { tipoDano: 'contundente' })).toEqual({ hecho: 20, defensa: 'vulnerable' });
    expect(previa(e0, 'e:0', 10, { tipoDano: 'veneno' })).toEqual({ hecho: 0, defensa: 'inmune' });
    expect(previa(e0, 'e:0', 10, { cura: true })).toEqual({ hecho: 0, defensa: null });
  });

  it('el jugador no aplica: propone, y el DM confirma o descarta', () => {
    const pide: CuerpoAccion = { tipo: 'aplicar-dano', entradaId: 'x', peticion: { objetivos: [{ id: 'e:0', cantidad: 4 }] } };
    expect(motivoAccion(e0, { ...pide, quien: jugador })).toBe('Solo el DM aplica el daño: propónselo');
    let e = hacer(e0, { tipo: 'proponer-aplicacion', entradaId: 'p1', peticion: { tiradaId: 't2', objetivos: [{ id: 'e:0', cantidad: 4 }] } }, jugador);
    expect(ap(e, 'p1')).toMatchObject({ estado: 'propuesta', quien: pj1.id, autor: 'Aldric' });
    expect(pv(e, 'e:0')).toBe(13);
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'p1' });
    expect(ap(e, 'p1')).toMatchObject({ estado: 'hecha', quien: pj1.id });
    expect(pv(e, 'e:0')).toBe(9);
    expect(e.registro!.filter((x) => x.id === 'p1')).toHaveLength(1);
    // Otra, descartada por quien la propuso
    e = hacer(e, { tipo: 'proponer-aplicacion', entradaId: 'p2', peticion: { objetivos: [{ id: 'e:0', cantidad: 4 }] } }, jugador);
    expect(motivoAccion(e, { tipo: 'descartar-aplicacion', entradaId: 'p2', quien: { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'x' } })).not.toBeNull();
    e = hacer(e, { tipo: 'descartar-aplicacion', entradaId: 'p2' }, jugador);
    expect(ap(e, 'p2').estado).toBe('descartada');
    expect(() => hacer(e, { tipo: 'aplicar-dano', entradaId: 'p2' })).toThrow('descartado');
  });

  it('deshacer la última devuelve los PV y los temporales; si alguien los ha tocado, no', () => {
    let e = hacer(e0, { tipo: 'pv-temporales', personajeId: pj1.id, n: 5 });
    const antes = e.personajes.find((p) => p.id === pj1.id)!;
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { objetivos: [{ id: pj1.id, cantidad: 8 }] } });
    expect(e.personajes.find((p) => p.id === pj1.id)).toMatchObject({ pvActual: antes.pvActual - 3 });
    e = hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a1' });
    expect(e.personajes.find((p) => p.id === pj1.id)).toMatchObject({ pvActual: antes.pvActual, pvTemporales: 5 });
    expect(ap(e, 'a1').estado).toBe('deshecha');
    expect(ultimaHecha(e)).toBeUndefined();

    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'a2', peticion: { objetivos: [{ id: 'e:0', cantidad: 3 }] } });
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'a3', peticion: { objetivos: [{ id: 'e:0', cantidad: 3 }] } });
    expect(() => hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a2' })).toThrow('Solo se puede deshacer la última');
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: 'e:0', delta: -1 });
    expect(() => hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a3' })).toThrow('han cambiado');
    expect(motivoAccion(e, { tipo: 'deshacer-aplicacion', entradaId: 'a3', quien: jugador })).not.toBeNull();
  });

  it('deshacer un golpe que dejó a un personaje a 0 PV lo levanta', () => {
    let e = hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { objetivos: [{ id: pj1.id, cantidad: pj1.pvActual }] } });
    expect(pv(e, pj1.id)).toBe(0);
    e = hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a1' });
    expect(pv(e, pj1.id)).toBe(pj1.pvActual);
  });

  it('deshacer un golpe a quien ya estaba a 0 PV le quita los fallos de muerte que sumó', () => {
    let e = hacer(e0, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -pj1.pvActual });
    const antes = e.personajes.find((p) => p.id === pj1.id)!.muerte;
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { objetivos: [{ id: pj1.id, cantidad: 3 }] } });
    expect(e.personajes.find((p) => p.id === pj1.id)!.muerte?.fallos).toBe((antes?.fallos ?? 0) + 1);
    e = hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a1' });
    expect(e.personajes.find((p) => p.id === pj1.id)!.muerte ?? null).toEqual(antes ?? null);
  });

  it('una criatura escondida va marcada (los jugadores no la ven en el registro)', () => {
    const e = hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { objetivos: [{ id: 'e:1', cantidad: 2 }] } });
    expect(ap(e, 'a1').objetivos[0].oculto).toBe(true);
  });

  it('cuenta en los récords de combate: daño hecho, recibido, abatidos y curado; al deshacer, se resta (A3.9)', () => {
    let e = hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a1', peticion: { de: pj2.id, objetivos: [{ id: 'e:0', cantidad: 20 }, { id: pj1.id, cantidad: 4 }] } });
    expect(e.records![pj2.id].combate).toEqual({ hecho: 17, abatidos: 1 }); // 13 al esqueleto (le quedaban 13) y 4 a Aldric
    expect(e.records![pj1.id].combate).toEqual({ recibido: 4 });
    e = hacer(e, { tipo: 'deshacer-aplicacion', entradaId: 'a1' });
    expect(e.records![pj2.id].combate).toEqual({ hecho: 0, abatidos: 0 });
    e = hacer(e, { tipo: 'aplicar-dano', entradaId: 'a2', peticion: { de: pj2.id, cura: true, objetivos: [{ id: pj1.id, cantidad: 3 }] } });
    expect(e.records![pj2.id].combate!.curado).toBe(3);
    // El daño puesto a mano en el combate también cuenta como recibido
    e = hacer(e, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -2 });
    expect(e.records![pj1.id].combate!.recibido).toBe(2);
  });

  it('rechaza peticiones raras', () => {
    expect(() => hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a', peticion: { objetivos: [] } })).toThrow('Elige a quién');
    expect(() => hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a', peticion: { objetivos: [{ id: 'e:0', cantidad: 2.5 }] } })).toThrow('entero');
    expect(() => hacer(e0, { tipo: 'aplicar-dano', entradaId: 'a', peticion: { objetivos: [{ id: 'nadie', cantidad: 2 }] } })).toThrow('Ninguno');
  });
});

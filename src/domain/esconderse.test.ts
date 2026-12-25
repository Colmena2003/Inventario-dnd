import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { hacerAccionComun } from './accionesComunes';
import { contraObjetivo } from './apuntar';
import { gastarCoste, motivoNoPuede } from './ataqueCriatura';
import { costesArma } from './costesBarra';
import { escondido, gastarAtaque, recuperar, vaPreparada } from './economia';
import { prepararInstancias } from './encuentro';
import { descubiertos, valeSigilo } from './esconderse';
import { insigniasDe } from './insignias';
import { actorDe } from './actor';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, EntradaRegistro, Estado, HabilidadCriatura } from './tipos';

const base = migrar(estadoInicial());
const a = base.personajes[0];
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
const msj = (x: object = {}) => crearEntrada({ autor: 'x', quien: a.id, tipo: 'mensaje', texto: 'x', ...x } as never);
// Percepción pasiva 12
const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 30, botin: [], creada: 0, actualizada: 0, desafio: '1', caracteristicas: { fue: 14, des: 10, con: 10, int: 10, sab: 14, car: 10 }, habilidades: [] };

function mesa(edicion: '2014' | '2024'): Estado {
  let e: Estado = { ...base, bestiario: [lobo], personajes: base.personajes.map((p) => ({ ...p, edicion, condiciones: [], habilidades: [] })) };
  e = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } } as Estado['party'] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const l = prepararInstancias(e, 'lobo', 1, { idBase: 'l', ahora: 1 });
  if (!l.ok) throw new Error('instancias');
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: l.instancias, fichas: [{ fichaId: 'fa', actorId: a.id, x: 2, y: 2 }, { fichaId: 'fl', actorId: 'l:0', x: 3, y: 2 }] });
  return { ...e, mesa: { ...e.mesa, activa: 'esc' }, encuentro: { ...(e.encuentro ?? {}), activo: true, orden: [a.id, 'l:0'].map((id) => ({ id, iniciativa: 1 })), turno: a.id } as never };
}
const oculto = (e: Estado, total: number) => hacerAccionComun(e, a.id, 'esconderse', false, msj(), { escondido: { total, desde: 5000 } });
const con = (e: Estado, x: object): Estado => ({ ...e, registro: [...(e.registro ?? []), { ...msj(), fecha: 6000, ...x } as EntradaRegistro] });

describe('esconderse', () => {
  it('ataca con ventaja y le atacan con desventaja, y se ve en su ficha', () => {
    const e = oculto(mesa('2014'), 18);
    expect(contraObjetivo(e, 'l:0', { cac: true, atacante: a.id }).vent).toContain('no le ven');
    expect(contraObjetivo(e, a.id, { cac: true, atacante: 'l:0' }).desv.join()).toContain('no se le ve');
    expect(insigniasDe(e, actorDe(e, a.id)!).map((i) => i.nombre)).toContain('Escondido');
  });

  it('se acaba al atacar o al lanzar un conjuro; un rasgo o una prueba no lo quitan, ni empezar su turno', () => {
    const e = oculto(mesa('2014'), 18);
    expect(escondido(recuperar(e, a.id), a.id)).toBe(true);
    expect(escondido(con(e, { tipo: 'tirada', tirada: {} }), a.id)).toBe(true);
    expect(escondido(con(e, { tipo: 'tirada', tirada: {}, ataque: {} }), a.id)).toBe(false);
    expect(escondido(con(e, { tipo: 'tirada', tirada: {}, ataque: {}, quien: 'otro' }), a.id)).toBe(true);
    expect(escondido(con(e, { tipo: 'lanzamiento', lanzamiento: { tiradas: [], objetivos: [] } }), a.id)).toBe(false);
    expect(escondido(con(e, { tipo: 'lanzamiento', lanzamiento: { rasgo: true, tiradas: [], objetivos: [] } }), a.id)).toBe(true);
    const tras = con(e, { tipo: 'tirada', tirada: {}, ataque: {} });
    expect(actorDe(tras, a.id) && recuperar(tras, a.id).personajes[0].economia?.escondido).toBeUndefined();
  });

  it('[2014] le ve quien iguale su Sigilo con la Percepción pasiva; [2024] hace falta un 15', () => {
    expect(descubiertos(oculto(mesa('2014'), 13))).toEqual([]);
    expect(descubiertos(oculto(mesa('2014'), 12))).toEqual([{ id: a.id, por: 'l:0' }]);
    expect([14, 15].map((n) => valeSigilo(mesa('2024'), a.id, n))).toEqual([false, true]);
    expect(descubiertos(oculto(mesa('2024'), 15))).toEqual([]);
  });

  it('dejarse ver lo quita, y volver a fallar también', () => {
    const e = oculto(mesa('2014'), 18);
    expect(escondido(hacerAccionComun(e, a.id, 'dejarse-ver', false, msj()), a.id)).toBe(false);
    expect(escondido(hacerAccionComun(e, a.id, 'esconderse', false, msj()), a.id)).toBe(false);
  });
});

describe('preparar', () => {
  it('queda pendiente y, al hacerla, gasta la reacción', () => {
    const e = hacerAccionComun(mesa('2014'), a.id, 'preparar', false, msj());
    expect(insigniasDe(e, actorDe(e, a.id)!).map((i) => i.nombre)).toContain('Preparar');
    const eco = hacerAccionComun(e, a.id, 'hacer-preparada', false, msj()).personajes[0].economia;
    expect(eco).toMatchObject({ accion: true, reaccion: true });
    expect(eco?.preparada).toBeUndefined();
  });

  it('fuera de su turno, lo que haga con su acción es lo preparado: un ataque, con la reacción (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const suTurno = hacerAccionComun(mesa(ed), a.id, 'preparar', false, msj());
      expect(vaPreparada(suTurno, a.id)).toBe(false);
      const e: Estado = { ...suTurno, encuentro: { ...suTurno.encuentro!, turno: 'l:0' } };
      expect(costesArma(e, a.id)).toEqual([{ tipo: 'reaccion', falta: false }]);
      const tras = gastarAtaque(e, a.id);
      expect(tras.personajes[0].economia).toEqual({ accion: true, reaccion: true });
      // Ya no tiene nada preparado: otro ataque vuelve a ser una acción de más
      expect(costesArma(tras, a.id)).toEqual([{ tipo: 'accion', falta: true }]);
    }
  });

  it('una criatura también puede hacerlo aunque ya haya gastado la acción', () => {
    const h = { id: 'm', nombre: 'Mordisco', tipo: 'accion' } as HabilidadCriatura;
    let e = mesa('2014');
    e = { ...e, bestiario: [{ ...lobo, habilidades: [h] }], encuentro: { ...e.encuentro!, turno: 'l:0' } };
    e = hacerAccionComun(e, 'l:0', 'preparar', false, msj());
    const l = () => e.instancias!.find((i) => i.id === 'l:0')!;
    expect(motivoNoPuede(e, l(), h)).toContain('acción');
    e = { ...e, encuentro: { ...e.encuentro!, turno: a.id } };
    expect(motivoNoPuede(e, l(), h)).toBeNull();
    e = gastarCoste(e, l(), h);
    expect(l().economia?.reaccion).toBe(true);
    expect(l().economia?.preparada).toBeUndefined();
  });
});

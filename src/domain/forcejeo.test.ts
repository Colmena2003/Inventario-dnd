import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe, cambiarCondicionesActor } from './actor';
import { apuntarArma, contraObjetivo } from './apuntar';
import { hacerAccionComun, comunesDe } from './accionesComunes';
import { economiaDe, recuperar } from './economia';
import { prepararInstancias } from './encuentro';
import { agarradoPor, agarrados, aplicarForcejeo, cdForcejeo, motivoForcejeo, prepararForcejeo, presasTrasMover } from './forcejeo';
import { rutaDeFicha, velocidadesDe } from './movimiento';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import { prepararSalvacionPendiente, resolverPendiente } from './salvacionesPendientes';
import type { Criatura, Estado } from './tipos';

const bicho = (id: string, tamano: string, x: Partial<Criatura> = {}): Criatura => ({
  id, nombre: id, actitud: 'agresiva', tamano, pv: 30, botin: [], creada: 0, actualizada: 0, desafio: '1',
  caracteristicas: { fue: 14, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [], ...x,
});
const base = migrar(estadoInicial());
const [a, b] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
const msj = () => crearEntrada({ autor: 'x', quien: a.id, tipo: 'mensaje', texto: 'x' } as never);
/** Dados en orden: el de quien lo intenta y el del otro (con ventaja, sobran). */
const dados = (...n: number[]) => { let k = 0; return () => n[Math.min(k++, n.length - 1)]; };

/** El personaje en (2,2), el lobo a su derecha, el gigante a dos casillas y el compañero debajo. En combate. */
function mesa(edicion: '2014' | '2024', cadaUno = false): Estado {
  let e: Estado = { ...base, bestiario: [bicho('lobo', 'Mediano'), bicho('gigante', 'Enorme')], personajes: base.personajes.map((p) => ({ ...p, edicion, condiciones: [], habilidades: [] })) };
  e = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion, ...(cadaUno ? {} : { automatismos: { cadaUnoSuSalvacion: false } }) } } as Estado['party'] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const l = prepararInstancias(e, 'lobo', 2, { idBase: 'l', ahora: 1 }), g = prepararInstancias(e, 'gigante', 1, { idBase: 'g', ahora: 1 });
  if (!l.ok || !g.ok) throw new Error('instancias');
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: [...l.instancias, ...g.instancias], fichas: [
    { fichaId: 'fa', actorId: a.id, x: 2, y: 2 }, { fichaId: 'fb', actorId: b.id, x: 2, y: 3 },
    { fichaId: 'fl', actorId: 'l:0', x: 3, y: 2 }, { fichaId: 'fl2', actorId: 'l:1', x: 9, y: 9 }, { fichaId: 'fg', actorId: 'g:0', x: 0, y: 5 },
  ] });
  return { ...e, mesa: { ...e.mesa, activa: 'esc' }, encuentro: { ...(e.encuentro ?? {}), activo: true, orden: [a.id, b.id, 'l:0', 'l:1'].map((id) => ({ id, iniciativa: 1 })), turno: a.id } as never };
}
const plan = (e: Estado, ...x: Parameters<typeof prepararForcejeo> extends [unknown, ...infer R] ? R : never) => {
  const r = prepararForcejeo(e, ...x);
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
};

describe('empujar, derribar y agarrar', () => {
  it('[2014] prueba enfrentada: si gana cae al suelo; si empatan o pierde, aguanta', () => {
    const e = mesa('2014');
    const gana = plan(e, a.id, 'derribar', 'l:0', true, dados(20, 1));
    expect(gana.dados).toHaveLength(2);
    expect(actorDe(aplicarForcejeo(e, gana), 'l:0')?.condiciones).toContain('Derribado');
    const pierde = plan(e, a.id, 'derribar', 'l:0', true, dados(1, 20));
    expect(pierde.tarjeta.objetivos[0].salvacion).toMatchObject({ supera: true, prueba: expect.any(String) });
    expect(actorDe(aplicarForcejeo(e, pierde), 'l:0')?.condiciones).toEqual([]);
  });

  it('[2024] el otro salva con su botón contra 8 + FUE + competencia, con la que mejor se le da', () => {
    let e = mesa('2024', true);
    const p = plan(e, a.id, 'agarrar', 'l:0', true);
    const pend = p.tarjeta.objetivos[0].pendiente;
    expect(pend).toMatchObject({ tipo: 'salvacion', car: 'fue', cd: cdForcejeo(e, a.id) });
    expect(p.dados).toHaveLength(0);
    const entrada = crearEntrada({ autor: 'x', quien: a.id, tipo: 'lanzamiento', lanzamiento: p.tarjeta } as never);
    e = hacer(e, { tipo: 'accion-comun', actorId: a.id, comun: 'agarrar', entrada, extra: { forcejeo: p } });
    expect(economiaDe(e, a.id)).toMatchObject({ accion: true, ataques: 1 });
    expect(agarradoPor(e, 'l:0')).toBeNull();
    const s = prepararSalvacionPendiente(e, entrada.id, 'l:0', () => 1);
    if (!s.ok) throw new Error(s.motivo);
    e = resolverPendiente(e, entrada.id, 'l:0', { salvacion: s.salvacion });
    expect(agarradoPor(e, 'l:0')?.origen).toBe(a.id);
    expect(agarrados(e, a.id)).toEqual(['l:0']);
    expect(velocidadesDe(e, 'l:0').every((v) => v.pies === 0)).toBe(true);
  });

  it('[2014] un jugador no cambia a una criatura: el otro queda pendiente con su prueba contra lo que sacó', () => {
    let e = mesa('2014');
    const p = plan(e, a.id, 'derribar', 'l:0', false, dados(15));
    expect(p.consecuencia).toBeUndefined();
    expect(p.dados).toHaveLength(1);
    expect(p.tarjeta.objetivos[0].pendiente).toMatchObject({ tipo: 'salvacion', prueba: 'atletismo', cd: p.dados[0].modificador + 15 });
    const entrada = crearEntrada({ autor: 'x', quien: a.id, tipo: 'lanzamiento', lanzamiento: p.tarjeta } as never);
    e = hacerAccionComun(e, a.id, 'derribar', false, entrada, { forcejeo: p });
    expect(actorDe(e, 'l:0')?.condiciones).toEqual([]);
    const s = prepararSalvacionPendiente(e, entrada.id, 'l:0', () => 2);
    if (!s.ok) throw new Error(s.motivo);
    expect(s.salvacion).toMatchObject({ supera: false, prueba: 'Atletismo' });
    expect(actorDe(resolverPendiente(e, entrada.id, 'l:0', { salvacion: s.salvacion }), 'l:0')?.condiciones).toEqual(['Derribado']);
    // Paralizado no puede resistirse, saque lo que saque
    const quieto = prepararSalvacionPendiente(cambiarCondicionesActor(e, 'l:0', { anadir: ['Paralizado'] }), entrada.id, 'l:0', () => 20);
    expect(quieto.ok && quieto.salvacion).toMatchObject({ supera: false, falla: true });
  });

  it('empujar mueve la ficha 5 pies, salvo que haya pared o alguien detrás', () => {
    const e = mesa('2014');
    const donde = (x: Estado) => { const f = x.fichas!.find((y) => y.id === 'fl')!; return [f.x, f.y]; };
    expect(donde(aplicarForcejeo(e, plan(e, a.id, 'empujar', 'l:0', true, dados(20, 1))))).toEqual([4, 2]);
    const pared = { ...e, escenas: e.escenas!.map((x) => (x.id === 'esc' ? { ...x, muros: [{ id: 'm', p: [4, 0, 4, 5] }] as never } : x)) };
    const p = plan(pared, a.id, 'empujar', 'l:0', true, dados(20, 1));
    expect(p.tarjeta.objetivos[0].cambios[0]).toMatch(/pared/);
    expect(donde(aplicarForcejeo(pared, p))).toEqual([3, 2]);
    const detras = { ...e, fichas: e.fichas!.map((f) => (f.id === 'fl2' ? { ...f, x: 4, y: 2 } : f)) };
    expect(donde(aplicarForcejeo(detras, plan(detras, a.id, 'empujar', 'l:0', true, dados(20, 1))))).toEqual([3, 2]);
    // Si alguien la movió mientras rodaban los dados, no salta de vuelta
    const movida = { ...e, fichas: e.fichas!.map((f) => (f.id === 'fl' ? { ...f, x: 7, y: 7 } : f)) };
    expect(donde(aplicarForcejeo(movida, plan(e, a.id, 'empujar', 'l:0', true, dados(20, 1))))).toEqual([7, 7]);
  });

  it('dice por qué no se puede: lejos, demasiado grande, ya en el suelo', () => {
    const e = mesa('2014');
    expect(motivoForcejeo(e, a.id, 'l:1', 'empujar')).toMatch(/pies/);
    expect(motivoForcejeo(e, a.id, 'g:0', 'empujar')).toMatch(/grande/);
    expect(motivoForcejeo(cambiarCondicionesActor(e, 'l:0', { anadir: ['Derribado'] }), a.id, 'l:0', 'derribar')).toMatch(/suelo/);
  });
});

describe('soltarse y soltar', () => {
  const presa = (ed: '2014' | '2024') => cambiarCondicionesActor(mesa(ed), a.id, { anadir: ['Agarrado'], detalle: { origen: 'l:0', desde: 0 } });

  it('se suelta si gana la prueba, y gasta la acción', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = presa(ed);
      const p = plan(e, a.id, 'soltarse', undefined, false, ed === '2014' ? dados(1, 20) : dados(20));
      const r = hacerAccionComun(e, a.id, 'soltarse', false, msj(), { forcejeo: p });
      expect(agarradoPor(r, a.id)).toBeNull();
      expect(economiaDe(r, a.id).accion).toBe(true);
      const mal = plan(e, a.id, 'soltarse', undefined, false, ed === '2014' ? dados(20, 1) : dados(1));
      expect(agarradoPor(aplicarForcejeo(e, mal), a.id)).not.toBeNull();
    }
  });

  it('se libra de un conjuro con la prueba de cada edición, y se va todo lo que le puso', () => {
    const preso = (id: string, pruebas: ('atletismo' | 'fue' | 'des')[]) => {
      const e = cambiarCondicionesActor(mesa('2024'), id, { anadir: ['Apresado'], detalle: { origen: b.id, fuente: 'Web', desde: 0, lanzamientoId: 'lz', zafar: { cd: 12, pruebas } } });
      return hacer(e, { tipo: 'aplicar-efecto', ids: [id], efecto: { id: 'ef', nombre: 'Web', modificadores: [], duracion: { tipo: 'indefinida' }, lanzamientoId: 'lz' } });
    };
    // El lobo: FUE 14 → 10 + 2 llega justo
    for (const pruebas of [['fue'], ['atletismo'], ['fue', 'des']] as const) {
      const e = preso('l:0', [...pruebas]);
      expect(actorDe(e, 'l:0')!.efectos.length).toBe(1);
      const r = aplicarForcejeo(e, plan(e, 'l:0', 'soltarse', undefined, true, dados(10)));
      expect(actorDe(r, 'l:0')).toMatchObject({ condiciones: [], efectos: [] });
      expect(actorDe(aplicarForcejeo(e, plan(e, 'l:0', 'soltarse', undefined, true, dados(9))), 'l:0')!.condiciones).toEqual(['Apresado']);
    }
    expect(actorDe(aplicarForcejeo(preso('l:0', []), plan(preso('l:0', []), 'l:0', 'soltarse', undefined, true, dados(1))), 'l:0')!.condiciones).toEqual([]);
    expect(actorDe(aplicarForcejeo(preso(a.id, ['atletismo']), plan(preso(a.id, ['atletismo']), a.id, 'soltarse', undefined, false, dados(20))), a.id)!.condiciones).toEqual([]);
  });

  it('soltar no cuesta nada; ninguna de las dos está siempre en la barra', () => {
    const e = presa('2014');
    const r = hacerAccionComun(e, 'l:0', 'soltar', false, msj());
    expect(agarradoPor(r, a.id)).toBeNull();
    expect(economiaDe(r, 'l:0')).toEqual({});
    expect(comunesDe(e, a.id).map((c) => c.id)).not.toContain('soltarse');
  });

  it('[2024] agarrado, ataca con desventaja a quien no le agarra', () => {
    const e = presa('2024');
    expect(contraObjetivo(e, 'l:0', { cac: true, atacante: a.id }).desv).toEqual([]);
    expect(contraObjetivo(e, 'l:1', { cac: true, atacante: a.id }).desv).toEqual(['agarrado por otro']);
    expect(contraObjetivo(presa('2014'), 'l:1', { cac: true, atacante: a.id }).desv).toEqual([]);
  });
});

describe('ayudar', () => {
  const ayudada = () => hacerAccionComun(mesa('2024'), a.id, 'ayudar', false, msj(), { ayuda: { id: 'ay1', objetivo: 'l:0' } });

  it('el próximo ataque de un aliado contra ese enemigo tiene ventaja; el suyo propio y los del enemigo, no', () => {
    const e = ayudada();
    expect(economiaDe(e, a.id).ayuda).toEqual({ id: 'ay1', objetivo: 'l:0' });
    expect(apuntarArma(e, 'esc', b.id, 'l:0', { cuerpo: 5 })).toMatchObject({ modo: 'ventaja', ayuda: 'ay1' });
    expect(apuntarArma(e, 'esc', a.id, 'l:0', { cuerpo: 5 })?.ayuda).toBeUndefined();
    expect(contraObjetivo(e, 'l:1', { cac: true, atacante: b.id }).ayuda).toBeUndefined();
  });

  it('se gasta con el primer ataque que la lleva y, si nadie la usa, se va al empezar su turno', () => {
    const e = ayudada();
    const gastada = { ...e, registro: [{ id: 'x', fecha: 1, autor: 'b', quien: b.id, tipo: 'tirada', tirada: {} as never, ayuda: 'ay1' } as never, ...(e.registro ?? [])] };
    expect(contraObjetivo(gastada, 'l:0', { cac: true, atacante: b.id }).vent).toEqual([]);
    expect(contraObjetivo(recuperar(e, a.id), 'l:0', { cac: true, atacante: b.id }).vent).toEqual([]);
  });
});

describe('lo que pasa con un agarre al moverse', () => {
  const presa = (quien: string, de: string) => cambiarCondicionesActor(mesa('2014'), quien, { anadir: ['Agarrado'], detalle: { origen: de, fuente: 'Agarrar', desde: 0 } });
  const mover = (e: Estado, ...movs: { fichaId: string; x: number; y: number }[]) => hacer(e, { tipo: 'mover-fichas', movs });
  const tras = (e: Estado, ...movs: { fichaId: string; x: number; y: number }[]) => presasTrasMover(e.fichas ?? [], mover(e, ...movs));

  it('quien agarra se la lleva por el mismo lado, y cada pie le cuesta el doble', () => {
    const e = presa('l:0', a.id);
    expect(rutaDeFicha(e, 'fa', [], { x: 2, y: 0 })?.pies).toBe(20);
    expect(rutaDeFicha(mesa('2014'), 'fa', [], { x: 2, y: 0 })?.pies).toBe(10);
    expect(tras(e, { fichaId: 'fa', x: 2, y: 0 })).toEqual({ movs: [{ fichaId: 'fl', x: 3, y: 0 }], sueltas: [] });
  });

  it('si ese lado está ocupado va al hueco más cercano; si sigue a su alcance, no se mueve', () => {
    const e = presa('l:0', a.id);
    const r = tras(e, { fichaId: 'fa', x: 8, y: 9 });
    expect(r.sueltas).toEqual([]);
    expect(r.movs).toHaveLength(1);
    expect(r.movs[0]).not.toMatchObject({ x: 9, y: 9 });
    expect(tras(e, { fichaId: 'fa', x: 2, y: 1 })).toEqual({ movs: [], sueltas: [] });
  });

  it('queda suelta si es ella la que se aleja o si quien la agarra cae', () => {
    const e = presa('l:0', a.id);
    expect(tras(e, { fichaId: 'fl', x: 8, y: 2 }).sueltas).toMatchObject([{ id: 'l:0', condicion: 'Agarrado' }]);
    const cae = { ...e, personajes: e.personajes.map((p) => (p.id === a.id ? { ...p, pvActual: 0 } : p)) };
    expect(presasTrasMover(cae.fichas ?? [], cae)).toMatchObject({ movs: [], sueltas: [{ id: 'l:0' }] });
  });

  it('sin que se mueva nadie, estar lejos no la suelta; los dos juntos tampoco', () => {
    const e = presa('l:0', a.id);
    const lejos = mover(e, { fichaId: 'fl', x: 8, y: 2 });
    expect(presasTrasMover(lejos.fichas ?? [], lejos)).toEqual({ movs: [], sueltas: [] });
    expect(tras(e, { fichaId: 'fa', x: 5, y: 5 }, { fichaId: 'fl', x: 6, y: 5 })).toEqual({ movs: [], sueltas: [] });
  });
});

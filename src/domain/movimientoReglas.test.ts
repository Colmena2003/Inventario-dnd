// Fallos de movimiento de la revisión de reglas del 2026-12-25: levantarse, agarres, atravesar criaturas, esconderse y
// el terreno de las zonas que solo frenan a los enemigos.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { cambiarCondicionesActor } from './actor';
import { llevaPresa } from './agarres';
import { escondido, moverse } from './economia';
import { prepararInstancias } from './encuentro';
import { levantarse, restanteDe, rutaDeFicha } from './movimiento';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

const bicho = (id: string, tamano: string): Criatura => ({
  id, nombre: id, actitud: 'agresiva', tamano, pv: 30, botin: [], creada: 0, actualizada: 0, desafio: '1',
  caracteristicas: { fue: 14, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [],
});
const base = migrar(estadoInicial());
const [a, b] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

/**
 * Bella (a) en (2,2), Ariel (b) en (4,2), un lobo mediano en (2,4), un gigante enorme en (5,5) (ocupa 3×3) y un ratón
 * diminuto en (2,6). En combate. Todos en una fila para cruzarlos andando.
 */
function mesa(edicion: '2014' | '2024'): Estado {
  let e: Estado = {
    ...base, bestiario: [bicho('lobo', 'Mediano'), bicho('gigante', 'Enorme'), bicho('raton', 'Diminuto'), bicho('duende', 'Pequeño')],
    personajes: base.personajes.map((p) => ({ ...p, edicion, condiciones: [], habilidades: [] })),
  };
  e = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } } as Estado['party'] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Castillo de Bella', visible: true });
  const l = prepararInstancias(e, 'lobo', 1, { idBase: 'l', ahora: 1 }), g = prepararInstancias(e, 'gigante', 1, { idBase: 'g', ahora: 1 });
  const r = prepararInstancias(e, 'raton', 1, { idBase: 'r', ahora: 1 }), d = prepararInstancias(e, 'duende', 1, { idBase: 'd', ahora: 1 });
  if (!l.ok || !g.ok || !r.ok || !d.ok) throw new Error('instancias');
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: [...l.instancias, ...g.instancias, ...r.instancias, ...d.instancias], fichas: [
    { fichaId: 'fa', actorId: a.id, x: 2, y: 2 }, { fichaId: 'fb', actorId: b.id, x: 4, y: 2 },
    { fichaId: 'fl', actorId: 'l:0', x: 2, y: 4 }, { fichaId: 'fg', actorId: 'g:0', x: 5, y: 5 }, { fichaId: 'fr', actorId: 'r:0', x: 2, y: 6 },
    { fichaId: 'fd', actorId: 'd:0', x: 12, y: 12 },
  ] });
  return {
    ...e, mesa: { ...e.mesa, activa: 'esc' },
    encuentro: { ...(e.encuentro ?? {}), activo: true, orden: [a.id, b.id, 'l:0', 'g:0', 'r:0', 'd:0'].map((id) => ({ id, iniciativa: 1 })), turno: a.id } as never,
  };
}
const conVelocidad = (e: Estado, id: string, caminar: number): Estado =>
  ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, velocidad: caminar } : p)) });

describe('levantarse cuesta la mitad de la velocidad, redondeando hacia abajo', () => {
  it('[2024] con 25 pies cuesta 12, y le quedan 13', () => {
    let e = cambiarCondicionesActor(conVelocidad(mesa('2024'), a.id, 30), a.id, { anadir: ['Derribado'] });
    // Con lo que le cuenta su ficha anda 25
    expect(restanteDe(e, a.id).velocidad).toBe(25);
    expect(levantarse(e, a.id)?.pies).toBe(12);
    e = moverse(e, a.id, 12);
    expect(restanteDe(e, a.id).queda).toBe(13);
  });
  it('[2014] con 35 pies cuesta 17; con 30, 15', () => {
    const e = cambiarCondicionesActor(conVelocidad(mesa('2014'), a.id, 35), a.id, { anadir: ['Derribado'] });
    expect(levantarse(e, a.id)?.pies).toBe(17);
    expect(levantarse(conVelocidad(e, a.id, 30), a.id)?.pies).toBe(15);
  });
});

describe('arrastrar a quien se agarra', () => {
  const agarra = (edicion: '2014' | '2024', presa: string, quien: string) =>
    cambiarCondicionesActor(mesa(edicion), presa, { anadir: ['Agarrado'], detalle: { origen: quien, fuente: 'Agarrar', desde: 0 } });
  it('[2014] solo es gratis si la presa es dos tamaños menor: un duende con un ratón va al doble', () => {
    expect(llevaPresa(agarra('2014', 'r:0', 'd:0'), 'd:0')).toBe(true);
    expect(llevaPresa(agarra('2014', 'r:0', a.id), a.id)).toBe(false);
  });
  it('[2024] una presa diminuta no pesa nunca', () => {
    expect(llevaPresa(agarra('2024', 'r:0', 'd:0'), 'd:0')).toBe(false);
    expect(llevaPresa(agarra('2024', 'l:0', a.id), a.id)).toBe(true);
  });
});

describe('el espacio de otra criatura es terreno difícil al atravesarlo', () => {
  // De (2,1) a (2,3) pasando por la casilla de Bella (2,2): 10 pies sin contarla, 15 si cuenta como difícil
  const cruzaBella = (e: Estado, quien: string) => {
    const x = hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: quien === b.id ? 'fb' : 'fl', x: 2, y: 1 }] });
    return rutaDeFicha(x, quien === b.id ? 'fb' : 'fl', [], { x: 2, y: 3 })?.pies;
  };
  it('[2014] la de un aliado lo es', () => {
    expect(cruzaBella(mesa('2014'), b.id)).toBe(15);
  });
  it('[2024] la de un aliado no lo es', () => {
    expect(cruzaBella(mesa('2024'), b.id)).toBe(10);
  });
  it('la de un enemigo dos tamaños distinto lo es en las dos ediciones (Bella cruza al gigante)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = hacer(mesa(ed), { tipo: 'mover-fichas', movs: [{ fichaId: 'fa', x: 4, y: 6 }] });
      // De (4,6) a (8,6): pisa (5,6), (6,6), (7,6) del gigante y acaba en (8,6)
      expect(rutaDeFicha(e, 'fa', [], { x: 8, y: 6 })?.pies).toBe(35);
    }
  });
  it('[2024] la de una criatura diminuta no lo es; [2014] sí', () => {
    const cruzaRaton = (ed: '2014' | '2024') => rutaDeFicha(hacer(mesa(ed), { tipo: 'mover-fichas', movs: [{ fichaId: 'fa', x: 2, y: 5 }] }), 'fa', [], { x: 2, y: 7 })?.pies;
    expect(cruzaRaton('2024')).toBe(10);
    expect(cruzaRaton('2014')).toBe(15);
  });
  it('la propia ficha no cuenta, ni una que vuela por encima ni una criatura muerta', () => {
    expect(rutaDeFicha(mesa('2014'), 'fa', [], { x: 2, y: 3 })?.pies).toBe(5);
    const e = hacer(mesa('2014'), { tipo: 'mover-fichas', movs: [{ fichaId: 'fa', x: 2, y: 3 }] });
    // De (2,3) a (2,5) pasando por el lobo (2,4)
    expect(rutaDeFicha(e, 'fa', [], { x: 2, y: 5 })?.pies).toBe(15);
    const vuela = { ...e, fichas: (e.fichas ?? []).map((f) => (f.id === 'fl' ? { ...f, altura: 30 } : f)) };
    expect(rutaDeFicha(vuela, 'fa', [], { x: 2, y: 5 })?.pies).toBe(10);
    const muerto = { ...e, instancias: (e.instancias ?? []).map((i) => (i.id === 'l:0' ? { ...i, pvActual: 0 } : i)) };
    expect(rutaDeFicha(muerto, 'fa', [], { x: 2, y: 5 })?.pies).toBe(10);
  });
});

describe('esconderse solo se rompe con un conjuro que se oye', () => {
  const oculto = (e: Estado): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === a.id ? { ...p, economia: { escondido: { total: 18, desde: 5000 } } } : p)) });
  const lanza = (e: Estado, lanzamiento: object): Estado => ({
    ...e, registro: [...(e.registro ?? []), { ...crearEntrada({ autor: 'x', quien: a.id, tipo: 'mensaje', texto: 'x' } as never), fecha: 6000, tipo: 'lanzamiento', lanzamiento: { tiradas: [], objetivos: [], ...lanzamiento } } as unknown as EntradaRegistro],
  });
  for (const ed of ['2014', '2024'] as const) {
    it(`[${ed}] con V se acaba; solo S o M, no; Sutil tampoco`, () => {
      const e = oculto(mesa(ed));
      expect(escondido(e, a.id)).toBe(true);
      expect(escondido(lanza(e, { detalles: ['60 pies', 'V, S', '1 minuto'] }), a.id)).toBe(false);
      expect(escondido(lanza(e, { detalles: ['Personal', 'S, M (un pelo)', '1 hora'] }), a.id)).toBe(true);
      expect(escondido(lanza(e, { detalles: ['Personal', 'V, S'], pasivas: ['Sutil: sin componentes verbales ni somáticos'] }), a.id)).toBe(true);
      // Con tirada de ataque se acaba igual, aunque no se oiga
      expect(escondido(lanza(e, { detalles: ['120 pies', 'S'], tiradas: [{ tipo: 'ataque' }] }), a.id)).toBe(false);
      // Sin saber sus componentes, por si acaso se acaba
      expect(escondido(lanza(e, {}), a.id)).toBe(false);
    });
  }
});


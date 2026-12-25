import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { gastar, moverse } from './economia';
import { prepararInstancias } from './encuentro';
import {
  trazadoZonas,
  alcanceCuerpo, alcanceDeTexto, avisosOportunidad, distanciaEntre, hostiles, modoHabitual, pisaDificil, restanteDe, rutaDeFicha, rutaPor,
  ultimoPasoAlcanzable, velocidadesDe,
} from './movimiento';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const lobo: Criatura = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, botin: [], creada: 0, actualizada: 0,
  habilidades: [{ id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.' }],
};
const ogro: Criatura = {
  id: 'ogro', nombre: 'Ogro', actitud: 'agresiva', tamano: 'Grande', pv: 59, botin: [], creada: 0, actualizada: 0,
  habilidades: [{ id: 'garrote', tipo: 'accion', nombre: 'Garrote', descripcion: 'Ataque con arma cuerpo a cuerpo: +6 al ataque, alcance 10 pies.' }],
};
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo, ogro] };
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));

/** El personaje 1 en (2, 2), un lobo pegado a su derecha, un ogro a dos casillas abajo y otro lobo escondido. */
function preparada(): Estado {
  let e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const l = prepararInstancias(e, 'lobo', 2, { idBase: 'l', ahora: 1000 });
  const o = prepararInstancias(e, 'ogro', 1, { idBase: 'o', ahora: 1000 });
  if (!l.ok || !o.ok) throw new Error('instancias');
  e = hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: [...l.instancias, ...o.instancias],
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 },
      { fichaId: 'f2', actorId: pj2.id, x: 0, y: 0 },
      { fichaId: 'lobo1', actorId: 'l:0', x: 3, y: 2 },
      { fichaId: 'lobo2', actorId: 'l:1', x: 1, y: 2, oculta: true },
      { fichaId: 'ogro', actorId: 'o:0', x: 2, y: 4 },
    ],
  });
  return e;
}

describe('la ruta y su coste (M-3)', () => {
  it('recto y en diagonal con la regla de 5 pies', () => {
    const r = rutaPor([{ x: 0, y: 0 }, { x: 3, y: 1 }], { regla: '5' });
    expect(r.pasos.map((p) => [p.x, p.y, p.diagonal])).toEqual([[1, 1, true], [2, 1, false], [3, 1, false]]);
    expect(r.pies).toBe(15);
  });

  it('con 5-10-5, una de cada dos diagonales cuesta 10, también entre tramos', () => {
    expect(rutaPor([{ x: 0, y: 0 }, { x: 3, y: 3 }], { regla: '5-10-5' }).pies).toBe(20);
    // Una diagonal en cada tramo: la segunda es la par
    const r = rutaPor([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }], { regla: '5-10-5' });
    expect(r.pasos.map((p) => p.pies)).toEqual([5, 10]);
  });

  it('el terreno difícil cuesta el doble mientras la huella lo pisa', () => {
    const zona = [{ x: 2, y: 0, ancho: 2, alto: 1 }];
    const r = rutaPor([{ x: 0, y: 0 }, { x: 5, y: 0 }], { regla: '5', dificil: zona });
    expect(r.pasos.map((p) => p.pies)).toEqual([5, 10, 10, 5, 5]);
    expect(r.pies).toBe(35);
    // Una ficha grande lo pisa antes
    expect(pisaDificil(1, 0, { ancho: 2, alto: 2 }, zona)).toBe(true);
    expect(pisaDificil(0, 0, { ancho: 2, alto: 2 }, zona)).toBe(false);
  });

  it('las diminutas van a medias casillas, y cada media cuesta 5 pies', () => {
    const r = rutaPor([{ x: 0.5, y: 0 }, { x: 1.5, y: 0 }], { regla: '5', tam: { ancho: 0.5, alto: 0.5 } });
    expect(r.pasos).toHaveLength(2);
    expect(r.pies).toBe(10);
  });

  it('sin moverse no hay pasos', () => {
    expect(rutaPor([{ x: 2, y: 2 }, { x: 2, y: 2 }], { regla: '5' }).pasos).toEqual([]);
  });

  it('la ruta de una ficha usa la regla de la mesa y el terreno de su escena', () => {
    let e = preparada();
    e = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, mesa: { diagonales: '5-10-5' } } } };
    e = { ...e, escenas: e.escenas!.map((s) => (s.id === 'esc' ? { ...s, dificil: [{ x: 0, y: 5, ancho: 10, alto: 1 }] } : s)) };
    const r = rutaDeFicha(e, 'f1', [], { x: 4, y: 4 })!;
    expect(r.pies).toBe(15); // dos diagonales: 5 + 10
    // Pasa por el ogro (2,4)-(3,5): su espacio también es difícil, y en (2,5) no se suma dos veces
    expect(rutaDeFicha(e, 'f1', [{ x: 2, y: 5 }], { x: 2, y: 6 })!.pies).toBe(5 + 10 + 10 + 5);
    expect(rutaDeFicha(e, 'nada', [], { x: 0, y: 0 })).toBeNull();
  });
});

describe('lo que le queda de movimiento', () => {
  it('su velocidad menos lo que lleva; correr la duplica', () => {
    let e = preparada();
    const v = velocidadesDe(e, pj1.id)[0];
    expect(v.modo).toBe('caminar');
    e = moverse(e, pj1.id, 20);
    const r = restanteDe(e, pj1.id);
    expect(r).toEqual({ velocidad: v.pies, gastado: 20, queda: Math.max(0, v.pies - 20) });
    expect(restanteDe(e, pj1.id, 'caminar', 1).queda).toBe(v.pies * 2 - 20);
    // Una velocidad que no tiene: 0
    expect(restanteDe(e, pj1.id, 'excavar').queda).toBe(0);
  });

  it('marca hasta dónde llega', () => {
    const r = rutaPor([{ x: 0, y: 0 }, { x: 8, y: 0 }], { regla: '5' });
    expect(ultimoPasoAlcanzable(r, 30)).toBe(5);
    expect(ultimoPasoAlcanzable(r, 0)).toBe(-1);
    expect(ultimoPasoAlcanzable(r, 100)).toBe(7);
  });
});

describe('aviso de ataque de oportunidad', () => {
  it('el alcance sale del texto del bloque, en pies o metros', () => {
    expect(alcanceDeTexto('Melee Weapon Attack: +4 to hit, reach 10 ft.')).toBe(10);
    expect(alcanceDeTexto('alcance 3 m')).toBe(10);
    expect(alcanceDeTexto('a distancia 80/320')).toBeNull();
    const e = preparada();
    expect(alcanceCuerpo(e, 'l:0')).toBe(5);
    expect(alcanceCuerpo(e, 'o:0')).toBe(10);
    expect(alcanceCuerpo(e, pj1.id)).toBeGreaterThanOrEqual(5);
  });

  it('distancia entre huellas: pegadas 5, una casilla en medio 10, encima 0', () => {
    const a = { x: 0, y: 0, ancho: 1, alto: 1 };
    expect(distanciaEntre(a, { x: 1, y: 1, ancho: 1, alto: 1 }, '5')).toBe(5);
    expect(distanciaEntre(a, { x: 2, y: 0, ancho: 1, alto: 1 }, '5')).toBe(10);
    expect(distanciaEntre(a, { x: 0, y: 0, ancho: 2, alto: 2 }, '5')).toBe(0);
    // Un grande pegado por su borde
    expect(distanciaEntre(a, { x: 1, y: -1, ancho: 2, alto: 2 }, '5')).toBe(5);
  });

  it('personajes contra criaturas', () => {
    const e = preparada();
    expect(hostiles(e, pj1.id, 'l:0')).toBe(true);
    expect(hostiles(e, pj1.id, pj2.id)).toBe(false);
    expect(hostiles(e, 'l:0', 'o:0')).toBe(false);
  });

  it('avisa al salir del alcance del lobo, no al quedarse dentro del del ogro', () => {
    const e = preparada();
    // Hacia arriba: sale del lobo (pegado) en el segundo paso y del ogro (alcance 10) en el primero
    const r = rutaDeFicha(e, 'f1', [], { x: 2, y: 0 })!;
    const avisos = avisosOportunidad(e, 'f1', r);
    expect(avisos.map((a) => [a.fichaId, a.paso])).toEqual([['ogro', 0], ['lobo1', 1]]);
    // Moverse al lado sin salir de ningún alcance
    const quieto = rutaDeFicha(e, 'f1', [], { x: 3, y: 3 })!;
    expect(avisosOportunidad(e, 'f1', quieto)).toEqual([]);
  });

  it('el escondido solo avisa al Máster; retirarse o sin reacción no avisa', () => {
    let e = preparada();
    const r = rutaDeFicha(e, 'f1', [], { x: 6, y: 2 })!; // se aleja del lobo escondido (izquierda)
    expect(avisosOportunidad(e, 'f1', r).some((a) => a.fichaId === 'lobo2')).toBe(false);
    expect(avisosOportunidad(e, 'f1', r, { esDm: true }).find((a) => a.fichaId === 'lobo2')?.oculta).toBe(true);
    expect(avisosOportunidad(e, 'f1', r, { retirado: true })).toEqual([]);
    e = gastar(gastar(e, 'o:0', 'reaccion'), 'l:1', 'reaccion');
    expect(avisosOportunidad(e, 'f1', r, { esDm: true }).map((a) => a.fichaId)).toEqual(['lobo1']);
  });
});

describe('pintar el terreno difícil', () => {
  it('junta casillas en rectángulos y borra', async () => {
    const { pintarDificil, zonasDeCeldas } = await import('./movimiento');
    const z = pintarDificil([], [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 3, y: 0 }]);
    expect(z).toEqual([{ x: 0, y: 0, ancho: 2, alto: 2 }, { x: 3, y: 0, ancho: 1, alto: 1 }]);
    expect(pintarDificil(z, [{ x: 0.5, y: 0.2 }], true)).toEqual([{ x: 1, y: 0, ancho: 1, alto: 1 }, { x: 3, y: 0, ancho: 1, alto: 1 }, { x: 0, y: 1, ancho: 2, alto: 1 }]);
    expect(zonasDeCeldas([])).toEqual([]);
  });
});

describe('acciones comunes', () => {
  it('correr gasta la acción y suma la velocidad; retirarse y esquivar se apuntan; fuera de combate solo el registro', async () => {
    const { hacerAccionComun } = await import('./accionesComunes');
    const { crearEntrada } = await import('./registro');
    const { economiaDe } = await import('./economia');
    const ent = () => crearEntrada({ autor: 'x', quien: pj1.id, tipo: 'mensaje', texto: 'corre' } as never);
    let e = preparada();
    const fuera = hacerAccionComun(e, pj1.id, 'correr', false, ent());
    expect(economiaDe(fuera, pj1.id)).toEqual({});
    expect(fuera.registro?.length).toBe((e.registro?.length ?? 0) + 1);
    e = { ...e, encuentro: { ...(e.encuentro ?? {}), activo: true, orden: [{ id: pj1.id, iniciativa: 10 }], turno: pj1.id } as never };
    const v = restanteDe(e, pj1.id).velocidad;
    e = hacerAccionComun(e, pj1.id, 'correr', false, ent());
    expect(economiaDe(e, pj1.id)).toMatchObject({ accion: true, carreras: 1 });
    expect(restanteDe(e, pj1.id).velocidad).toBe(v * 2);
    // Como acción adicional, solo con un rasgo que lo dé (Acción astuta)
    expect(() => hacerAccionComun(e, pj1.id, 'retirarse', true, ent())).toThrow(/Acción astuta/);
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, habilidades: [...(p.habilidades ?? []), { id: 'h-astuta', nombre: 'Acción astuta' }] } : p)) };
    e = hacerAccionComun(e, pj1.id, 'retirarse', true, ent());
    expect(economiaDe(e, pj1.id)).toMatchObject({ adicional: true, retirado: true });
    expect(() => hacerAccionComun(e, pj1.id, 'ayudar', true, ent())).toThrow(/adicional/);
  });
});

it('el dibujo de unas zonas lleva solo el borde de fuera, sin rayas entre filas ni entre zonas que se pisan', () => {
  const g = { ox: 0, oy: 0, px: 10 };
  const { borde } = trazadoZonas([{ x: 0, y: 0, ancho: 2, alto: 1 }, { x: 0, y: 1, ancho: 2, alto: 1 }, { x: 1, y: 0, ancho: 1, alto: 2 }], g);
  expect(borde.match(/M[^M]+/g)!.sort()).toEqual(['M0 0H20', 'M0 0V20', 'M0 20H20', 'M20 0V20']);
  expect(trazadoZonas([{ x: 0.5, y: 0, ancho: 1, alto: 1 }], g).borde).toBe('M5 0H15V10H5Z');
});

describe('con qué se mueve si nadie elige', () => {
  const modo = (velocidad: Criatura['velocidad']) => {
    const e = preparada();
    return modoHabitual({ ...e, bestiario: e.bestiario!.map((c) => (c.id === 'lobo' ? { ...c, velocidad } : c)) }, 'l:0');
  };
  it('andando, aunque también vuele', () => expect(modo('40 ft., fly 80 ft.')).toBe('caminar'));
  it('volando, si no anda (contemplador) o apenas anda (murciélago)', () => {
    expect(modo('0 ft., fly 20 ft. (hover)')).toBe('volar');
    expect(modo('5 ft., fly 30 ft.')).toBe('volar');
  });
  it('nadando, si es lo único que hace; no trepa ni nada si aún puede dar un paso', () => {
    expect(modo('0 ft., swim 40 ft.')).toBe('nadar');
    expect(modo('5 ft., swim 40 ft.')).toBe('caminar');
  });
});

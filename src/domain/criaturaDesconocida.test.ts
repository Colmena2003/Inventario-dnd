// Criatura desconocida (encuentro.ts): el Máster esconde el nombre de una criatura con un clic y la revela con otro.
// Los jugadores leen «Criatura desconocida N» en todas partes; el Máster sigue viendo cuál es.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { camposNombreOculto, prepararInstancias, sinNombresOcultos } from './encuentro';
import { fichasParaVer } from './fichasVista';
import { migrar } from './objetos';
import type { Criatura, Estado } from './tipos';

const lobo: Criatura = { id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, pvDados: '2d8+2', habilidades: [], botin: [], creada: 0, actualizada: 0 };
const e0: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj1] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));

/** Una escena a la vista con un personaje y tres lobos. */
function preparada(): Estado {
  const e = hacer(e0, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Bosque', visible: true });
  const p = prepararInstancias(e, 'lobo', 3, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  return hacer(e, {
    tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias,
    fichas: [
      { fichaId: 'f1', actorId: pj1.id, x: 2, y: 3 },
      { fichaId: 'l1', actorId: 'i:0', x: 10, y: 4 },
      { fichaId: 'l2', actorId: 'i:1', x: 11, y: 4 },
      { fichaId: 'l3', actorId: 'i:2', x: 12, y: 4 },
    ],
  });
}

/** Lo mismo que hace el menú de la ficha: los campos y la acción de siempre. */
function cambiarNombre(e: Estado, id: string, ocultar: boolean, q = dm): Estado {
  const campos = camposNombreOculto(e, id, ocultar);
  if (!campos) throw new Error('nada que cambiar');
  return hacer(e, { tipo: 'editar-instancia', instanciaId: id, campos }, q);
}

describe('criatura desconocida', () => {
  it('esconder el nombre: «Criatura desconocida 1, 2…»; revelar devuelve el suyo con su número', () => {
    let e = cambiarNombre(preparada(), 'i:1', true);
    expect(actorDe(e, 'i:1')!.nombre).toBe('Criatura desconocida 1');
    e = cambiarNombre(e, 'i:2', true);
    expect(actorDe(e, 'i:2')!.nombre).toBe('Criatura desconocida 2');
    // La de en medio se revela: vuelve a ser «Lobo 2», y su número de desconocida queda libre para la siguiente
    e = cambiarNombre(e, 'i:1', false);
    expect(actorDe(e, 'i:1')!.nombre).toBe('Lobo 2');
    expect(e.instancias!.find((i) => i.id === 'i:1')!.desconocida).toBeUndefined();
    e = cambiarNombre(e, 'i:0', true);
    expect(actorDe(e, 'i:0')!.nombre).toBe('Criatura desconocida 1');
    // La que no se toca, igual
    expect(actorDe(e, 'i:2')!.nombre).toBe('Criatura desconocida 2');
  });

  it('el nombre de verdad no se guarda en la criatura: no le llega al jugador ni en los datos', () => {
    const e = cambiarNombre(preparada(), 'i:0', true);
    expect(JSON.stringify(e.instancias!.find((i) => i.id === 'i:0'))).not.toContain('Lobo');
  });

  it('el jugador ve «Criatura desconocida»; el Máster, el nombre de verdad aparte', () => {
    const e = cambiarNombre(preparada(), 'i:0', true);
    const delJugador = fichasParaVer(e, 'esc', { esDm: false, personajes: [pj1.id] }).find((v) => v.ficha.id === 'l1')!;
    expect(delJugador.nombre).toBe('Criatura desconocida 1');
    expect(delJugador.nombreReal).toBeUndefined();
    const delMaster = fichasParaVer(e, 'esc', { esDm: true, personajes: [] }).find((v) => v.ficha.id === 'l1')!;
    expect(delMaster.nombreReal).toBe('Lobo 1');
    // La que no está escondida no lleva nombre aparte
    expect(fichasParaVer(e, 'esc', { esDm: true, personajes: [] }).find((v) => v.ficha.id === 'l2')!.nombreReal).toBeUndefined();
  });

  it('solo el Máster la esconde o la revela', () => {
    expect(() => cambiarNombre(preparada(), 'i:0', true, jug)).toThrow(/DM/);
  });

  it('duplicar una desconocida da otra desconocida, con su propio número', () => {
    let e = cambiarNombre(preparada(), 'i:0', true);
    e = hacer(e, { tipo: 'duplicar-fichas', copias: [{ fichaId: 'l1', copiaId: 'l4', x: 13, y: 4 }] });
    const nueva = e.instancias!.find((i) => i.id === e.fichas!.find((f) => f.id === 'l4')!.actorId)!;
    expect(nueva.nombre).toBe('Criatura desconocida 2');
    // Y al revelarla es un lobo más, numerado tras los otros
    expect(actorDe(cambiarNombre(e, nueva.id, false), nueva.id)!.nombre).toBe('Lobo 4');
  });

  it('sin nada que hacer, no cambia nada: ya escondida, ya revelada, o sin plantilla en el bestiario', () => {
    const e = cambiarNombre(preparada(), 'i:0', true);
    expect(camposNombreOculto(e, 'i:0', true)).toBeNull();
    expect(camposNombreOculto(e, 'i:1', false)).toBeNull();
    const sinBestiario: Estado = { ...e, bestiario: [] };
    expect(camposNombreOculto(sinBestiario, 'i:1', true)).toBeNull();
  });

  it('las que pone el Máster salen ya desconocidas, cada una con su número, y se revelan con el suyo', () => {
    let e = cambiarNombre(preparada(), 'i:1', true); // ya hay una «Criatura desconocida 1»
    const p = prepararInstancias(e, 'lobo', 2, { idBase: 'n', ahora: 2000, desconocida: true });
    if (!p.ok) throw new Error(p.motivo);
    expect(p.instancias.map((i) => i.nombre)).toEqual(['Criatura desconocida 2', 'Criatura desconocida 3']);
    e = hacer(e, { tipo: 'crear-instancias', instancias: p.instancias });
    expect(actorDe(cambiarNombre(e, 'n:1', false), 'n:1')!.nombre).toBe('Lobo 5');
    // Sin pedirlo (las invocaciones de un jugador), con su nombre de siempre
    const q = prepararInstancias(e, 'lobo', 1, { idBase: 'm', ahora: 2000 });
    expect(q.ok && q.instancias[0].nombre).toBe('Lobo 6');
  });

  it('un número de desconocida que no es entero no se acepta', () => {
    expect(() => hacer(preparada(), { tipo: 'editar-instancia', instanciaId: 'i:0', campos: { desconocida: 1.5 } })).toThrow(/entero/);
  });
});

describe('lo que el Máster tiene escondido sale en el registro como «Criatura desconocida» (la dueña, 2026-12-25)', () => {
  it('una bola de fuego que da a una escondida no dice a quién: solo cambia el nombre con el que se prepara', () => {
    const e = preparada();
    // El lobo 2 con la ficha escondida y el 3 con la instancia escondida; el 1, a la vista
    const conOcultas: Estado = {
      ...e,
      fichas: e.fichas!.map((f) => (f.id === 'l2' ? { ...f, oculta: true } : f)),
      instancias: e.instancias!.map((i) => (i.id === 'i:2' ? { ...i, oculta: true } : i)),
    };
    const vista = sinNombresOcultos(conOcultas);
    expect(actorDe(vista, 'i:0')?.nombre).toBe('Lobo 1');
    expect(actorDe(vista, 'i:1')?.nombre).toBe('Criatura desconocida');
    expect(actorDe(vista, 'i:2')?.nombre).toBe('Criatura desconocida');
    // Lo demás, igual (los PV, sus fichas); y sin nada escondido, el mismo estado
    expect(actorDe(vista, 'i:1')?.pvActual).toBe(actorDe(conOcultas, 'i:1')?.pvActual);
    expect(sinNombresOcultos(e)).toBe(e);
    // La que ya tiene el nombre escondido sigue con su número
    const desconocida = cambiarNombre(conOcultas, 'i:1', true);
    expect(actorDe(sinNombresOcultos(desconocida), 'i:1')?.nombre).toMatch(/^Criatura desconocida \d/);
  });
});

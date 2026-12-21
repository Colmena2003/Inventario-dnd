import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES } from './deshacer';
import {
  bloqueado, corte, dentroDePoligono, imantar, limpiarAbiertas, motivoMuro, motivoMuros, motivoPuertaJugador, muroCerca, murosDeCadena,
  pasoDe, poligonoVisible, poligonoVisibleLineal, bloqueadoLineal, tramoBloqueado, type Muro,
} from './muros';
import { migrar } from './objetos';
import type { Estado } from './tipos';

const caja = { x0: 0, y0: 0, x1: 20, y1: 20 };
/** Un muro vertical en x = 5, de y = 0 a y = 10. */
const pared: Muro = { id: 'm1', p: [5, 0, 5, 10] };

describe('muros: qué para cada tipo', () => {
  it('cada tipo para lo suyo; la puerta abierta no para nada', () => {
    expect(['mueve', 'vista', 'luz'].map((s) => pasoDe(pared, s as 'mueve'))).toEqual(['para', 'para', 'para']);
    expect(pasoDe({ ...pared, tipo: 'invisible' }, 'vista')).toBe('libre');
    expect(pasoDe({ ...pared, tipo: 'invisible' }, 'mueve')).toBe('para');
    expect(pasoDe({ ...pared, tipo: 'etereo' }, 'mueve')).toBe('libre');
    expect(pasoDe({ ...pared, tipo: 'etereo' }, 'vista')).toBe('para');
    expect(pasoDe({ ...pared, tipo: 'ventana' }, 'luz')).toBe('libre');
    expect(pasoDe({ ...pared, tipo: 'terreno' }, 'vista')).toBe('limitado');
    const puerta: Muro = { ...pared, puerta: 'puerta' };
    expect(pasoDe(puerta, 'mueve')).toBe('para');
    expect(pasoDe(puerta, 'mueve', ['m1'])).toBe('libre');
    // Un muro que no es puerta no se abre aunque su id esté en la lista
    expect(pasoDe(pared, 'mueve', ['m1'])).toBe('para');
  });

  it('un jugador abre una puerta normal, no la de llave ni la secreta', () => {
    expect(motivoPuertaJugador({ ...pared, puerta: 'puerta' })).toBeNull();
    expect(motivoPuertaJugador({ ...pared, puerta: 'llave' })).toMatch(/llave/);
    expect(motivoPuertaJugador({ ...pared, puerta: 'puerta', secreta: true })).toMatch(/ninguna puerta/);
    expect(motivoPuertaJugador(pared)).toMatch(/ninguna puerta/);
  });
});

describe('muros: geometría', () => {
  it('corta un segmento que lo cruza, no uno paralelo ni uno que se queda corto', () => {
    expect(corte(0, 5, 10, 5, pared.p)).toBeCloseTo(0.5);
    expect(corte(0, 5, 4, 5, pared.p)).toBeNull();
    expect(corte(6, 0, 6, 10, pared.p)).toBeNull();
    // Pasar justo por la punta cuenta: no se cuela nada por la junta de dos muros
    expect(corte(0, 10, 10, 10, pared.p)).toBeCloseTo(0.5);
  });

  it('el movimiento se para en el muro y pasa por la puerta abierta', () => {
    const a = { x: 2.5, y: 4.5 }, b = { x: 7.5, y: 4.5 };
    expect(bloqueado(a, b, [pared], 'mueve')).toBe(true);
    expect(bloqueado(a, b, [{ ...pared, puerta: 'puerta' }], 'mueve', ['m1'])).toBe(false);
    expect(bloqueado(a, { x: 2.5, y: 12 }, [pared], 'mueve')).toBe(false);
    // El camino casilla a casilla: el tramo que cruza el muro es el tercero (de 4.5 a 5.5)
    const puntos = [2.5, 3.5, 4.5, 5.5, 6.5].map((x) => ({ x, y: 4.5 }));
    expect(tramoBloqueado(puntos, [pared])).toBe(2);
    expect(tramoBloqueado(puntos, [])).toBe(-1);
  });

  it('dos muros de terreno tapan la vista; uno, no', () => {
    const t1: Muro = { id: 't1', p: [5, 0, 5, 10], tipo: 'terreno' }, t2: Muro = { id: 't2', p: [6, 0, 6, 10], tipo: 'terreno' };
    const a = { x: 2, y: 5 }, b = { x: 8, y: 5 };
    expect(bloqueado(a, b, [t1], 'vista')).toBe(false);
    expect(bloqueado(a, b, [t1, t2], 'vista')).toBe(true);
    // Pero el paso lo paran los dos
    expect(bloqueado(a, b, [t1], 'mueve')).toBe(true);
  });

  it('el polígono de visión no pasa del muro y llega al borde de la escena por donde no hay', () => {
    const poli = poligonoVisible({ x: 2, y: 5 }, [pared], 'vista', caja);
    expect(dentroDePoligono(poli, 4, 5)).toBe(true);
    expect(dentroDePoligono(poli, 8, 5)).toBe(false);
    // Por debajo del muro (que acaba en y = 10) se ve hasta el otro lado
    expect(dentroDePoligono(poli, 8, 17)).toBe(true);
    // Justo detrás del final del muro, en su sombra
    expect(dentroDePoligono(poli, 8, 14)).toBe(false);
    // Sin muros, toda la caja
    const todo = poligonoVisible({ x: 2, y: 5 }, [], 'vista', caja);
    expect(dentroDePoligono(todo, 19.5, 19.5)).toBe(true);
    expect(dentroDePoligono(todo, 21, 5)).toBe(false);
  });

  it('con radio, el polígono es redondo y no pasa de ahí', () => {
    const poli = poligonoVisible({ x: 10, y: 10 }, [], 'luz', caja, 4);
    expect(dentroDePoligono(poli, 13.5, 10)).toBe(true);
    expect(dentroDePoligono(poli, 14.5, 10)).toBe(false);
    expect(dentroDePoligono(poli, 12.7, 12.7)).toBe(true); // a 3.8 en diagonal
    expect(dentroDePoligono(poli, 13, 13)).toBe(false); // a 4.24
  });

  it('el muro invisible no tapa la vista; el etéreo sí', () => {
    expect(dentroDePoligono(poligonoVisible({ x: 2, y: 5 }, [{ ...pared, tipo: 'invisible' }], 'vista', caja), 8, 5)).toBe(true);
    expect(dentroDePoligono(poligonoVisible({ x: 2, y: 5 }, [{ ...pared, tipo: 'etereo' }], 'vista', caja), 8, 5)).toBe(false);
  });
});

describe('muros: dibujarlos', () => {
  it('una cadena de puntos es una fila de muros pegados; los puntos repetidos se saltan', () => {
    const m = murosDeCadena([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }], ['a', 'b', 'c'], { tipo: 'terreno' });
    expect(m).toEqual([{ id: 'a', p: [0, 0, 4, 0], tipo: 'terreno' }, { id: 'c', p: [4, 0, 4, 3], tipo: 'terreno' }]);
  });

  it('imanta a las esquinas (y a los medios) y encuentra el muro cercano', () => {
    expect(imantar({ x: 3.4, y: 7.6 })).toEqual({ x: 3, y: 8 });
    expect(imantar({ x: 3.4, y: 7.6 }, true)).toEqual({ x: 3.5, y: 7.5 });
    expect(muroCerca([pared], { x: 5.2, y: 3 })?.id).toBe('m1');
    expect(muroCerca([pared], { x: 6, y: 3 })).toBeUndefined();
  });

  it('valida: dos puntos distintos, tipos que existen, sin ids repetidos', () => {
    expect(motivoMuro(pared)).toBeNull();
    expect(motivoMuro({ id: 'x', p: [1, 1, 1, 1] })).toMatch(/dos puntos/);
    expect(motivoMuro({ id: 'x', p: [1, 1, 2, 2], tipo: 'lava' as never })).toMatch(/no es válido/);
    expect(motivoMuro({ id: 'x', p: [1, 1, NaN, 2] })).toMatch(/no es válido/);
    expect(motivoMuros([pared, pared])).toMatch(/mismo id/);
  });

  it('las puertas abiertas que dejan de ser puertas se olvidan', () => {
    expect(limpiarAbiertas(['m1', 'm2', 'm2'], [{ ...pared, puerta: 'puerta' }, { id: 'm2', p: [0, 0, 1, 0] }])).toEqual(['m1']);
  });
});

describe('muros y puertas: acciones', () => {
  const e0: Estado = migrar(estadoInicial());
  const [pj1] = e0.personajes;
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
  const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
  const base = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
  const conMuros = hacer(base, {
    tipo: 'poner-muros', escenaId: 'a',
    muros: [pared, { id: 'p1', p: [5, 10, 5, 11], puerta: 'puerta' }, { id: 'p2', p: [5, 11, 5, 12], puerta: 'llave' }, { id: 'p3', p: [5, 12, 5, 13], puerta: 'puerta', secreta: true }],
  });
  const enCripta = hacer(conMuros, { tipo: 'activar-escena', escenaId: 'a' });

  it('solo el Máster pone y quita muros y luces', () => {
    for (const c of [
      { tipo: 'poner-muros', escenaId: 'a', muros: [pared] },
      { tipo: 'quitar-muros', escenaId: 'a', muroIds: ['m1'] },
      { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'l', x: 1, y: 1, brillante: 20, tenue: 40 }] },
      { tipo: 'quitar-luces', escenaId: 'a', luzIds: ['l'] },
    ] as CuerpoAccion[]) {
      expect(motivoAccion(enCripta, { ...c, quien: jug })).toMatch(/Máster/);
      expect(motivoAccion(enCripta, { ...c, quien: dm })).toBeNull();
    }
  });

  it('se guardan limpios en la escena; poner otro con el mismo id lo cambia', () => {
    const x = conMuros.escenas!.find((y) => y.id === 'a')!;
    expect(x.muros).toHaveLength(4);
    const e = hacer(conMuros, { tipo: 'poner-muros', escenaId: 'a', muros: [{ ...pared, p: [5.004, 0, 5, 9], tipo: 'ventana' }] });
    expect(e.escenas!.find((y) => y.id === 'a')!.muros!.find((m) => m.id === 'm1')).toEqual({ id: 'm1', p: [5, 0, 5, 9], tipo: 'ventana' });
    expect(() => hacer(conMuros, { tipo: 'poner-muros', escenaId: 'a', muros: [{ id: 'x', p: [1, 1, 1, 1] }] })).toThrow('dos puntos');
  });

  it('el jugador abre y cierra la puerta normal de su escena; la de llave y la secreta, no', () => {
    expect(motivoAccion(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true, quien: jug })).toBeNull();
    expect(motivoAccion(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p2', abierta: true, quien: jug })).toMatch(/llave/);
    expect(motivoAccion(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p3', abierta: true, quien: jug })).toMatch(/ninguna puerta/);
    expect(motivoAccion(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'm1', abierta: true, quien: jug })).toMatch(/ninguna puerta/);
    // En otra escena, no
    expect(motivoAccion(conMuros, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true, quien: jug })).toMatch(/escena en la que estás/);
    // El Máster abre cualquiera
    expect(motivoAccion(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p2', abierta: true, quien: dm })).toBeNull();
    let e = hacer(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true }, jug);
    expect(e.escenas!.find((y) => y.id === 'a')!.abiertas).toEqual(['p1']);
    e = hacer(e, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: false }, jug);
    expect(e.escenas!.find((y) => y.id === 'a')!.abiertas).toBeUndefined();
  });

  it('al quitar una puerta abierta se olvida que estaba abierta', () => {
    let e = hacer(enCripta, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true });
    e = hacer(e, { tipo: 'quitar-muros', escenaId: 'a', muroIds: ['p1'] });
    const x = e.escenas!.find((y) => y.id === 'a')!;
    expect(x.abiertas).toBeUndefined();
    expect(x.muros).toHaveLength(3);
    e = hacer(e, { tipo: 'quitar-muros', escenaId: 'a', muroIds: [], todos: true });
    expect(e.escenas!.find((y) => y.id === 'a')!.muros).toBeUndefined();
  });

  it('las luces de la escena se validan y se quitan', () => {
    let e = hacer(base, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'h', x: 3, y: 3, brillante: 20, tenue: 40, color: '#ff9944' }] });
    expect(e.escenas!.find((y) => y.id === 'a')!.luces).toHaveLength(1);
    expect(() => hacer(base, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'h', x: 3, y: 3, brillante: 40, tenue: 20 }] })).toThrow('luz tenue');
    e = hacer(e, { tipo: 'quitar-luces', escenaId: 'a', luzIds: ['h'] });
    expect(e.escenas!.find((y) => y.id === 'a')!.luces).toBeUndefined();
  });

  it('la visión se enciende y se apaga desde los ajustes de la escena', () => {
    let e = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { ambiente: 'reloj' } } });
    expect(e.escenas!.find((y) => y.id === 'a')!.vision).toEqual({ ambiente: 'reloj' });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { compartida: true } } });
    expect(e.escenas!.find((y) => y.id === 'a')!.vision).toEqual({ ambiente: 'reloj', compartida: true });
    e = hacer(e, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: null } });
    expect(e.escenas!.find((y) => y.id === 'a')!.vision).toBeUndefined();
    expect(() => hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { ambiente: 'eclipse' as never } } })).toThrow('no existe');
  });

  it('todo se puede deshacer', () => {
    for (const t of ['poner-muros', 'quitar-muros', 'puerta', 'poner-luces', 'quitar-luces']) expect(DESHACIBLES.has(t as never)).toBe(true);
  });
});

describe('muros: con muchos muros, el índice da lo mismo que mirarlos uno a uno', () => {
  // Generador fijo: siempre los mismos mapas
  const azar = (semilla: number) => () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const TIPOS = [undefined, undefined, undefined, 'terreno', 'ventana', 'etereo', 'invisible'] as const;
  const mapa = (semilla: number, n: number) => {
    const r = azar(semilla);
    const muros: Muro[] = [];
    for (let i = 0; i < n; i++) {
      const x = Math.floor(r() * 30), y = Math.floor(r() * 30), k = r();
      // Tramos de una casilla (lo normal al dibujar en cadena), alguno largo y alguno en diagonal o a media casilla
      const p: Muro['p'] = k < 0.4 ? [x, y, x + 1, y] : k < 0.8 ? [x, y, x, y + 1] : k < 0.9 ? [x, y, x + Math.floor(r() * 12) - 6, y + Math.floor(r() * 12) - 6] : [x + 0.5, y, x + 0.5, y + 2];
      if (p[0] === p[2] && p[1] === p[3]) p[2] += 1;
      const tipo = TIPOS[Math.floor(r() * TIPOS.length)];
      muros.push({ id: `m${i}`, p, ...(tipo ? { tipo } : {}), ...(r() < 0.1 ? { puerta: 'puerta' as const } : {}) });
    }
    const abiertas = muros.filter((m, i) => m.puerta && i % 2).map((m) => m.id);
    return { muros, abiertas, r };
  };
  const cajaGrande = { x0: 0, y0: 0, x1: 30, y1: 30 };

  it('el polígono de visión sale idéntico, con y sin radio', () => {
    for (const semilla of [1, 7, 42]) {
      const { muros, abiertas, r } = mapa(semilla, 300);
      for (let i = 0; i < 9; i++) {
        // Centros de casilla, esquinas de la rejilla (donde se juntan muros) y puntos cualquiera
        const o = i % 3 === 0 ? { x: Math.floor(r() * 30) + 0.5, y: Math.floor(r() * 30) + 0.5 } : i % 3 === 1 ? { x: Math.floor(r() * 30), y: Math.floor(r() * 30) } : { x: r() * 30, y: r() * 30 };
        for (const s of ['vista', 'luz'] as const) {
          for (const radio of [undefined, 4, 12]) {
            expect(poligonoVisible(o, muros, s, cajaGrande, radio, abiertas)).toEqual(poligonoVisibleLineal(o, muros, s, cajaGrande, radio, abiertas));
          }
        }
      }
    }
  });

  it('bloqueado sale idéntico', () => {
    for (const semilla of [3, 11]) {
      const { muros, abiertas, r } = mapa(semilla, 400);
      for (let i = 0; i < 400; i++) {
        const a = i % 2 ? { x: Math.floor(r() * 30) + 0.5, y: Math.floor(r() * 30) + 0.5 } : { x: r() * 32 - 1, y: r() * 32 - 1 };
        const b = i % 4 < 2 ? { x: a.x + Math.floor(r() * 7) - 3, y: a.y + Math.floor(r() * 7) - 3 } : { x: r() * 30, y: r() * 30 };
        for (const s of ['mueve', 'vista', 'luz'] as const) expect(bloqueado(a, b, muros, s, abiertas)).toBe(bloqueadoLineal(a, b, muros, s, abiertas));
      }
    }
  });

  it('el mismo punto con los mismos muros devuelve el mismo polígono, también si la lista es otra copia', () => {
    const { muros } = mapa(5, 100);
    const o = { x: 10.5, y: 10.5 };
    const a = poligonoVisible(o, muros, 'vista', cajaGrande);
    expect(poligonoVisible(o, muros.map((m) => ({ ...m })), 'vista', cajaGrande)).toBe(a);
    // Con una puerta abierta ya es otro
    const puerta = muros.find((m) => m.puerta);
    if (puerta) expect(poligonoVisible(o, muros, 'vista', cajaGrande, undefined, [puerta.id])).not.toBe(a);
    // Y al mover un muro, también
    expect(poligonoVisible(o, [{ ...muros[0], p: [0, 0, 0, 1] }, ...muros.slice(1)], 'vista', cajaGrande)).not.toBe(a);
  });
});

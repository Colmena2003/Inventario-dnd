import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, huella } from './deshacer';
import {
  conTrazo, dentro, asomaDeLaNiebla, hayNiebla, limpiarTrazo, motivoNiebla, motivoTrazo, nieblaEntera, mascaraVisible, partirPorNiebla, simplificarPincel, tapadoEn, trozosPincel,
  TRAZOS_NIEBLA_MAX, type Niebla, type TrazoNiebla,
} from './niebla';
import { migrar } from './objetos';
import type { Estado } from './tipos';

const rect = (x: number, y: number, ancho: number, alto: number, quita?: true): TrazoNiebla => ({ f: 'rect', x, y, ancho, alto, ...(quita ? { quita } : {}) });

describe('niebla: formas', () => {
  it('rectángulo, círculo, polígono y pincel saben si un punto cae dentro', () => {
    expect(dentro(rect(0, 0, 2, 2), 1, 1)).toBe(true);
    expect(dentro(rect(0, 0, 2, 2), 2, 2)).toBe(true);
    expect(dentro(rect(0, 0, 2, 2), 2.1, 1)).toBe(false);
    expect(dentro({ f: 'circulo', x: 5, y: 5, r: 2 }, 6.4, 6.4)).toBe(true);
    expect(dentro({ f: 'circulo', x: 5, y: 5, r: 2 }, 6.5, 6.5)).toBe(false);
    // Una L
    const l: TrazoNiebla = { f: 'poligono', p: [0, 0, 4, 0, 4, 1, 1, 1, 1, 4, 0, 4] };
    expect(dentro(l, 0.5, 3)).toBe(true);
    expect(dentro(l, 3, 0.5)).toBe(true);
    expect(dentro(l, 3, 3)).toBe(false);
    expect(dentro(l, 4, 0.5)).toBe(true); // el borde cuenta
    const pincel: TrazoNiebla = { f: 'pincel', p: [0, 0, 10, 0], r: 1 };
    expect(dentro(pincel, 5, 0.9)).toBe(true);
    expect(dentro(pincel, 5, 1.1)).toBe(false);
    expect(dentro(pincel, -0.9, 0)).toBe(true);
    expect(dentro({ f: 'pincel', p: [3, 3], r: 1 }, 3.5, 3.5)).toBe(true);
  });

  it('el último trazo que cubre un punto manda; si ninguno, cómo empezó la escena', () => {
    let n: Niebla = nieblaEntera(true);
    expect(tapadoEn(n, 7, 7)).toBe(true);
    n = conTrazo(n, rect(0, 0, 10, 10, true));
    expect(tapadoEn(n, 7, 7)).toBe(false);
    n = conTrazo(n, { f: 'circulo', x: 7, y: 7, r: 1 });
    expect(tapadoEn(n, 7, 7)).toBe(true);
    expect(tapadoEn(n, 2, 2)).toBe(false);
    expect(tapadoEn(n, 20, 20)).toBe(true);
    expect(tapadoEn(undefined, 1, 1)).toBe(false);
    expect(tapadoEn({ trazos: [rect(0, 0, 1, 1)] }, 3, 3)).toBe(false);
  });
});

describe('niebla: cambiarla', () => {
  it('un trazo que tapa del todo a otros se los come', () => {
    let n = conTrazo(undefined, rect(1, 1, 1, 1));
    n = conTrazo(n, { f: 'circulo', x: 1.5, y: 1.5, r: 0.2, quita: true });
    n = conTrazo(n, { f: 'pincel', p: [8, 8, 9, 9], r: 0.5 });
    expect(n.trazos).toHaveLength(3);
    n = conTrazo(n, rect(0, 0, 5, 5, true));
    expect(n.trazos).toHaveLength(2); // el pincel queda fuera, sigue
    expect(n.trazos[0].f).toBe('pincel');
    // Un círculo grande se come uno pequeño y un rectángulo de dentro
    let c = conTrazo(undefined, { f: 'circulo', x: 0, y: 0, r: 0.5 });
    c = conTrazo(c, rect(1, 1, 1, 1));
    c = conTrazo(c, { f: 'circulo', x: 0, y: 0, r: 10 });
    expect(c.trazos).toEqual([{ f: 'circulo', x: 0, y: 0, r: 10 }]);
  });

  it('destapar sobre una escena despejada y sin nada debajo no se guarda', () => {
    expect(hayNiebla(conTrazo(undefined, rect(0, 0, 3, 3, true)))).toBe(false);
    expect(hayNiebla(conTrazo(nieblaEntera(true), rect(0, 0, 3, 3, true)))).toBe(true);
    expect(hayNiebla(nieblaEntera(false))).toBe(false);
  });

  it('redondea, da la vuelta a los rectángulos dibujados hacia atrás y aligera el pincel', () => {
    expect(limpiarTrazo(rect(5.123, 5, -2, -3.456))).toEqual({ f: 'rect', x: 3.12, y: 1.54, ancho: 2, alto: 3.46 });
    const muchos = Array.from({ length: 101 }, (_, i) => [i * 0.01, 0]).flat();
    const p = simplificarPincel(muchos, 1);
    expect(p.length).toBeLessThan(10);
    expect(p.slice(0, 2)).toEqual([0, 0]);
    expect(p.slice(-2)).toEqual([1, 0]); // el último se queda
  });

  it('dice por qué no vale un trazo o una niebla', () => {
    expect(motivoTrazo(rect(0, 0, 1, 1))).toBeNull();
    expect(motivoTrazo(rect(0, 0, 0, 1))).toMatch(/no es válido/);
    expect(motivoTrazo({ f: 'circulo', x: 0, y: 0, r: Number.NaN })).toMatch(/no es válido/);
    expect(motivoTrazo({ f: 'poligono', p: [0, 0, 1, 1] })).toMatch(/tres puntos/);
    expect(motivoTrazo({ f: 'pincel', p: [0, 0], r: 50 })).toMatch(/pincel/);
    expect(motivoTrazo({ f: 'triangulo' } as unknown as TrazoNiebla)).toMatch(/no es válido/);
    const llena: Niebla = { trazos: Array.from({ length: TRAZOS_NIEBLA_MAX + 1 }, (_, i) => rect(i, 0, 1, 1)) };
    expect(motivoNiebla(llena)).toMatch(/Tapar todo/);
  });

  it('una ficha se ve si asoma alguna de sus casillas', () => {
    const n: Niebla = { tapada: true, trazos: [rect(0, 0, 3, 3, true)] };
    expect(asomaDeLaNiebla(n, 1, 1)).toBe(true);
    expect(asomaDeLaNiebla(n, 5, 5)).toBe(false);
    // Un ogro (2×2) con una casilla dentro de lo destapado
    expect(asomaDeLaNiebla(n, 2, 2, { ancho: 2, alto: 2 })).toBe(true);
    expect(asomaDeLaNiebla(n, 3, 3, { ancho: 2, alto: 2 })).toBe(false);
    // Una diminuta (media casilla)
    expect(asomaDeLaNiebla(n, 2.5, 2.5, { ancho: 0.5, alto: 0.5 })).toBe(true);
    expect(asomaDeLaNiebla(undefined, 9, 9)).toBe(true);
  });

  it('una ficha se ve en cuanto asoma un trozo, aunque tenga el centro tapado (encargo de la dueña, 2026-12-25)', () => {
    const tam = { ancho: 1, alto: 1 };
    // Niebla tapando desde la izquierda el 60 % de un lobo: asoma el 40 % y ya se ve (antes desaparecía entero)
    expect(asomaDeLaNiebla({ trazos: [rect(0, 0, 5.6, 20)] }, 5, 5, tam)).toBe(true);
    // Un punto de niebla justo en el centro no lo esconde
    expect(asomaDeLaNiebla({ trazos: [{ f: 'circulo', x: 5.5, y: 5.5, r: 0.1 }] }, 5, 5, tam)).toBe(true);
    // Escena tapada y un hueco destapado que solo coge una esquina: asoma
    expect(asomaDeLaNiebla({ tapada: true, trazos: [{ f: 'circulo', x: 5.1, y: 5.1, r: 0.3, quita: true }] }, 5, 5, tam)).toBe(true);
    // Tapado casi entero (menos de una décima fuera): no
    expect(asomaDeLaNiebla({ trazos: [rect(0, 0, 5.95, 20)] }, 5, 5, tam)).toBe(false);
    // Tocar el borde de lo destapado no es asomar
    expect(asomaDeLaNiebla({ tapada: true, trazos: [rect(0, 0, 5, 20, true)] }, 5, 5, tam)).toBe(false);
  });
});

describe('niebla: acciones del tablero', () => {
  const e0: Estado = migrar(estadoInicial());
  const pj = e0.personajes[0];
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj.id }, actor: 'Uno' };
  const hacer = (e: Estado, c: CuerpoAccion, t = 1000) => aplicarAccion(e, accion(c, dm, t));
  const e1 = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });

  it('solo el Máster pinta la niebla', () => {
    for (const c of [
      { tipo: 'niebla-trazo', escenaId: 'a', trazo: rect(0, 0, 1, 1) },
      { tipo: 'niebla-entera', escenaId: 'a', tapada: true },
    ] as CuerpoAccion[]) {
      expect(motivoAccion(e1, { ...c, quien: jug })).toMatch(/Máster pinta la niebla/);
      expect(motivoAccion(e1, { ...c, quien: dm })).toBeNull();
    }
  });

  it('tapa todo, destapa a trozos y se puede deshacer', () => {
    const e2 = hacer(e1, { tipo: 'niebla-entera', escenaId: 'a', tapada: true }, 2000);
    expect(e2.escenas![0].niebla).toEqual({ tapada: true, trazos: [] });
    expect(e2.escenas![0].actualizada).toBe(2000);
    const a = accion({ tipo: 'niebla-trazo', escenaId: 'a', trazo: rect(0, 0, 4, 4, true) }, dm, 3000);
    expect(DESHACIBLES.has(a.tipo)).toBe(true);
    const e3 = aplicarAccion(e2, a);
    expect(tapadoEn(e3.escenas![0].niebla, 1, 1)).toBe(false);
    expect(tapadoEn(e3.escenas![0].niebla, 6, 6)).toBe(true);
    expect(huella(e2, e3).some((c) => c.t === 'escenas' && c.campos.includes('niebla'))).toBe(true);
    // Destapar todo quita el campo
    const e4 = hacer(e3, { tipo: 'niebla-entera', escenaId: 'a', tapada: false });
    expect(e4.escenas![0].niebla).toBeUndefined();
  });

  it('rechaza trazos que no valen y escenas que no existen', () => {
    expect(() => hacer(e1, { tipo: 'niebla-trazo', escenaId: 'a', trazo: { f: 'poligono', p: [0, 0] } })).toThrow('tres puntos');
    expect(() => hacer(e1, { tipo: 'niebla-trazo', escenaId: 'a', trazo: rect(0, 0, Infinity, 1) })).toThrow('no es válido');
    expect(() => hacer(e1, { tipo: 'niebla-entera', escenaId: 'zz', tapada: true })).toThrow();
  });
});

describe('niebla: lo que va encima del lienzo', () => {
  it('parte el terreno difícil en lo que se ve y lo que tapa la niebla, por tiras de cada fila', () => {
    const zonas = [{ x: 0, y: 0, ancho: 4, alto: 2 }];
    // Sin niebla, todo se ve tal cual
    expect(partirPorNiebla(zonas, null)).toEqual({ vistas: zonas, tapadas: [] });
    // Tapadas las dos columnas de la derecha
    const n: Niebla = { trazos: [rect(2, 0, 5, 5)] };
    const p = partirPorNiebla(zonas, n);
    expect(p.vistas).toEqual([{ x: 0, y: 0, ancho: 2, alto: 1 }, { x: 0, y: 1, ancho: 2, alto: 1 }]);
    expect(p.tapadas).toEqual([{ x: 2, y: 0, ancho: 2, alto: 1 }, { x: 2, y: 1, ancho: 2, alto: 1 }]);
    // Todo tapado salvo un hueco destapado en medio
    const h = partirPorNiebla([{ x: 0, y: 0, ancho: 3, alto: 1 }], { tapada: true, trazos: [rect(1, 0, 1, 1, true)] });
    expect(h.vistas).toEqual([{ x: 1, y: 0, ancho: 1, alto: 1 }]);
    expect(h.tapadas).toEqual([{ x: 0, y: 0, ancho: 1, alto: 1 }, { x: 2, y: 0, ancho: 1, alto: 1 }]);
  });
});

describe('niebla: la máscara de lo que se ve (fichas a medias)', () => {
  const g = { px: 50, ox: 0, oy: 0 };
  it('pinta los trazos en orden, en píxeles del mapa: tapar en negro, destapar en blanco', () => {
    const svg = mascaraVisible({ tapada: true, trazos: [rect(2, 0, 3, 1, true), { f: 'circulo', x: 4, y: 4, r: 1 }] }, g, { ancho: 1000, alto: 500 }, 100);
    expect(svg).toContain('viewBox="-100 -100 1200 700"');
    // Empieza tapada (negro) y luego el rectángulo destapado (blanco) y el círculo tapado (negro), en ese orden
    const fondo = svg.indexOf('fill="black"/>'), destapa = svg.indexOf('<rect x="100" y="0" width="150" height="50" fill="white"/>');
    const tapa = svg.indexOf('<circle cx="200" cy="200" r="50" fill="black"/>');
    expect(fondo).toBeGreaterThan(-1);
    expect(destapa).toBeGreaterThan(fondo);
    expect(tapa).toBeGreaterThan(destapa);
    // Con el borde difuminado, como el lienzo
    expect(svg).toContain('feGaussianBlur');
  });
  it('el pincel va como trazo redondo del ancho de su radio', () => {
    const svg = mascaraVisible({ trazos: [{ f: 'pincel', p: [0, 0, 2, 0], r: 0.5 }] }, g, { ancho: 500, alto: 500 }, 0);
    expect(svg).toContain('<polyline points="0 0 100 0" fill="none" stroke="black" stroke-width="50"');
  });
});

describe('un trazo de pincel largo no se pierde al soltar', () => {
  // Como lo manda la pantalla: un punto cada cuarto de radio, 2000 puntos (un garabato largo)
  const largo = Array.from({ length: 2000 }, (_, i) => [i * 0.25, (i % 40) * 0.25]).flat();

  it('tal cual, la regla lo rechaza entero (lo que pasaba antes)', () => {
    expect(motivoTrazo({ f: 'pincel', p: largo, r: 1 })).toMatch('demasiado largo');
  });

  it('se parte en trozos válidos y seguidos que cubren todo el trazo', () => {
    const trozos = trozosPincel(largo, 1);
    expect(trozos.length).toBeGreaterThan(1);
    for (const p of trozos) expect(motivoTrazo({ f: 'pincel', p, r: 1 })).toBeNull();
    // Cada trozo empieza donde acaba el anterior: no queda hueco
    for (let i = 1; i < trozos.length; i++) expect(trozos[i].slice(0, 2)).toEqual(trozos[i - 1].slice(-2));
    // Empieza y acaba donde el trazo
    expect(trozos[0].slice(0, 2)).toEqual(largo.slice(0, 2));
    expect(trozos.at(-1)!.slice(-2)).toEqual(largo.slice(-2));
    // Y la niebla acepta todos los trozos seguidos
    let n = conTrazo(null, { f: 'pincel', p: trozos[0], r: 1 });
    for (const p of trozos.slice(1)) n = conTrazo(n, { f: 'pincel', p, r: 1 });
    expect(motivoNiebla(n)).toBeNull();
  });

  it('un trazo corto sigue siendo uno solo', () => {
    expect(trozosPincel([0, 0, 1, 1, 2, 2], 1)).toHaveLength(1);
  });
});

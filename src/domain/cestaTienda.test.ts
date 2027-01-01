// La cesta del escaparate (rediseño de las tiendas, 2026-12-21).
import { describe, expect, it } from 'vitest';
import { leerCesta, lineasVivas, maxDeArticulo, ponerEnCesta, totalCesta, type LineaCesta } from './cestaTienda';
import type { Articulo } from './tiendas';
import type { DatosFicha } from './tipos';

const art = (id: string, precioPo: number, quedan?: number): Articulo => ({ id, datos: { nombre: id } as DatosFicha, precioPo, ...(quedan != null ? { quedan } : {}) });
const espada = art('espada', 15, 3);
const cuerda = art('cuerda', 1);
const agotada = art('agotada', 5, 0);

describe('Cesta del escaparate', () => {
  it('guardada y leída queda igual; lo roto no rompe nada', () => {
    const c: LineaCesta[] = [{ id: 'espada', tras: false, n: 2 }, { id: 'cuerda', tras: true, n: 1 }];
    expect(leerCesta(JSON.stringify(c))).toEqual(c);
    expect(leerCesta(null)).toEqual([]);
    expect(leerCesta('{{')).toEqual([]);
    expect(leerCesta('[null,{"id":"x","n":-1},{"id":"y","n":"2"}]')).toEqual([]);
  });

  it('añade, cambia la cantidad y quita líneas; la tienda y la trastienda van aparte', () => {
    let c: LineaCesta[] = [];
    c = ponerEnCesta(c, espada, false, 1);
    c = ponerEnCesta(c, espada, false, 2);
    expect(c).toEqual([{ id: 'espada', tras: false, n: 2 }]);
    c = ponerEnCesta(c, espada, true, 1);
    expect(c).toHaveLength(2);
    c = ponerEnCesta(c, espada, false, 0);
    expect(c).toEqual([{ id: 'espada', tras: true, n: 1 }]);
  });

  it('no pasa de lo que queda; sin límite deja hasta 99; lo agotado no entra', () => {
    expect(ponerEnCesta([], espada, false, 10)[0].n).toBe(3);
    expect(maxDeArticulo(cuerda)).toBe(99);
    expect(ponerEnCesta([], cuerda, false, 500)[0].n).toBe(99);
    expect(ponerEnCesta([], agotada, false, 1)).toEqual([]);
  });

  it('olvida lo que ya no está o se ha agotado y recorta a lo que queda', () => {
    const c: LineaCesta[] = [{ id: 'espada', tras: false, n: 3 }, { id: 'cuerda', tras: false, n: 2 }, { id: 'borrada', tras: false, n: 1 }, { id: 'espada', tras: true, n: 1 }];
    const vivas = lineasVivas(c, [{ ...espada, quedan: 1 }, cuerda]);
    expect(vivas.map((l) => [l.id, l.n])).toEqual([['espada', 1], ['cuerda', 2]]);
    expect(lineasVivas(c, [espada, cuerda], [{ ...espada, quedan: 0 }]).some((l) => l.tras)).toBe(false);
  });

  it('el total va en piezas de cobre y con la reputación', () => {
    const lineas = lineasVivas([{ id: 'espada', tras: false, n: 2 }, { id: 'cuerda', tras: false, n: 3 }], [espada, cuerda]);
    expect(totalCesta(lineas, 0)).toBe(3300);
    // −10 %: 15 po → 13 po 5 pp; 1 po → 9 pp
    expect(totalCesta(lineas, -10)).toBe(2 * 1350 + 3 * 90);
  });
});

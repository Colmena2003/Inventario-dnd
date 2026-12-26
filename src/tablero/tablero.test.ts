import { describe, expect, it } from 'vitest';
import { aMundo, aPantalla, centrarEn, desplazar, encuadrar, limitarZoom, zoomEn, zoomRueda, ZOOM_MAX, ZOOM_MIN } from './camara';
import { CAPAS, visibilidadCapa } from './capas';
import { LADO_MOSAICO, mosaicos } from './mosaicos';
import { encajeDe, lineasCuadricula, mismaVista, PX_CASILLA, VISTA_VACIA, vistaDeEscena, vistaDeMapa, type VistaEscena } from './vista';

describe('cámara del tablero', () => {
  it('pasa de la pantalla al mundo y vuelve', () => {
    const c = { x: 120, y: -40, zoom: 0.5 };
    const m = aMundo(c, { x: 300, y: 200 });
    expect(m).toEqual({ x: 360, y: 480 });
    expect(aPantalla(c, m)).toEqual({ x: 300, y: 200 });
  });

  it('el zoom deja quieto el punto del cursor', () => {
    const c = { x: 10, y: 20, zoom: 1 };
    const cursor = { x: 400, y: 300 };
    const antes = aMundo(c, cursor);
    const z = zoomEn(c, 2.5, cursor);
    expect(z.zoom).toBe(2.5);
    const despues = aMundo(z, cursor);
    expect(despues.x).toBeCloseTo(antes.x);
    expect(despues.y).toBeCloseTo(antes.y);
  });

  it('el zoom tiene tope por arriba y por abajo, y no admite NaN', () => {
    expect(limitarZoom(100)).toBe(ZOOM_MAX);
    expect(limitarZoom(0)).toBe(ZOOM_MIN);
    expect(limitarZoom(Number.NaN)).toBe(1);
    expect(zoomRueda(1, 100)).toBeLessThan(1);
    expect(zoomRueda(1, -100)).toBeGreaterThan(1);
    expect(zoomRueda(ZOOM_MAX, -10000)).toBe(ZOOM_MAX);
  });

  it('arrastrar mueve la cámara lo mismo que el ratón', () => {
    expect(desplazar({ x: 5, y: 5, zoom: 3 }, 10, -20)).toEqual({ x: 15, y: -15, zoom: 3 });
  });

  it('centrar pone el punto en medio de la vista sin cambiar el zoom', () => {
    const c = centrarEn({ x: 0, y: 0, zoom: 2 }, { x: 100, y: 50 }, { ancho: 800, alto: 600 });
    expect(c.zoom).toBe(2);
    expect(aPantalla(c, { x: 100, y: 50 })).toEqual({ x: 400, y: 300 });
  });

  it('encuadrar enseña el mapa entero con margen, sin acercar de más', () => {
    const vista = { ancho: 1000, alto: 600 };
    const grande = encuadrar({ x: 0, y: 0, ancho: 8000, alto: 5000 }, vista, 40);
    expect(grande.zoom).toBeCloseTo(Math.min(920 / 8000, 520 / 5000));
    const esquina = aPantalla(grande, { x: 0, y: 0 });
    const otra = aPantalla(grande, { x: 8000, y: 5000 });
    expect(esquina.x).toBeGreaterThanOrEqual(40 - 1e-9);
    expect(otra.y).toBeLessThanOrEqual(560 + 1e-9);
    // Centrado
    expect((esquina.x + otra.x) / 2).toBeCloseTo(500);
    expect((esquina.y + otra.y) / 2).toBeCloseTo(300);
    // Un mapa pequeño se ve a su tamaño
    expect(encuadrar({ x: 0, y: 0, ancho: 200, alto: 100 }, vista).zoom).toBe(1);
  });
});

describe('mosaicos del mapa', () => {
  it('parten un mapa de 8000 × 5000 en trozos de 2048 como mucho que lo cubren entero', () => {
    const t = mosaicos(8000, 5000);
    expect(t).toHaveLength(4 * 3);
    expect(t.every((r) => r.ancho <= LADO_MOSAICO && r.alto <= LADO_MOSAICO && r.ancho > 0 && r.alto > 0)).toBe(true);
    expect(t.reduce((s, r) => s + r.ancho * r.alto, 0)).toBe(8000 * 5000);
    expect(t[t.length - 1]).toEqual({ x: 6144, y: 4096, ancho: 1856, alto: 904 });
  });

  it('un mapa pequeño es un solo trozo, y uno vacío ninguno', () => {
    expect(mosaicos(1500, 900)).toEqual([{ x: 0, y: 0, ancho: 1500, alto: 900 }]);
    expect(mosaicos(0, 900)).toEqual([]);
    expect(mosaicos(2048, 2048)).toHaveLength(1);
    expect(mosaicos(2049, 2048)).toHaveLength(2);
  });
});

describe('capas del tablero', () => {
  it('van siempre en el mismo orden, con el mapa abajo y el puntero arriba', () => {
    const ids = CAPAS.map((c) => c.id);
    expect(ids[0]).toBe('mapa');
    expect(ids[ids.length - 1]).toBe('puntero');
    expect(ids.indexOf('fichas')).toBeLessThan(ids.indexOf('niebla'));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('la capa del Máster solo la ve él, y semitransparente', () => {
    expect(visibilidadCapa('master', false).visible).toBe(false);
    const dm = visibilidadCapa('master', true);
    expect(dm.visible).toBe(true);
    expect(dm.alfa).toBeGreaterThan(0);
    expect(dm.alfa).toBeLessThan(1);
    expect(visibilidadCapa('fichas', false)).toEqual({ visible: true, alfa: 1 });
  });

  it('la cuadrícula se puede ocultar', () => {
    expect(visibilidadCapa('cuadricula', false, { cuadricula: false }).visible).toBe(false);
    expect(visibilidadCapa('cuadricula', true).visible).toBe(true);
  });
});

describe('vista de la escena', () => {
  it('la escena vacía es un tablero de casillas de 5 pies', () => {
    expect(VISTA_VACIA.mapa).toBeUndefined();
    expect(VISTA_VACIA.ancho % VISTA_VACIA.pxCasilla).toBe(0);
  });

  it('un mapa de Recursos lleva su imagen y su casilla medida', () => {
    const v = vistaDeMapa({ imagenUrl: 'https://x/m.webp', recurso: { tipo: 'mapa', ancho: 3000, alto: 2000, pxCasilla: 100 } });
    expect(v).toEqual({ ancho: 3000, alto: 2000, pxCasilla: 100, mapa: { url: 'https://x/m.webp', ancho: 3000, alto: 2000 } });
    // Sin casilla medida, la de siempre
    expect(vistaDeMapa({ imagenUrl: 'u', recurso: { tipo: 'mapa', ancho: 10, alto: 10 } })?.pxCasilla).toBe(PX_CASILLA);
    expect(vistaDeMapa({ recurso: { tipo: 'mapa', ancho: 10, alto: 10 } })).toBeNull();
    expect(vistaDeMapa({ imagenUrl: 'u', recurso: { tipo: 'mapa', ancho: 0, alto: 10 } })).toBeNull();
  });

  it('las líneas de la cuadrícula cubren el mapa y se mueven con el desplazamiento', () => {
    expect(lineasCuadricula(210, 70)).toEqual([0, 70, 140, 210]);
    expect(lineasCuadricula(250, 70)).toEqual([0, 70, 140, 210]);
    expect(lineasCuadricula(250, 70, 30)).toEqual([30, 100, 170, 240]);
    // Un desplazamiento negativo o de más de una casilla es el mismo que su resto
    expect(lineasCuadricula(250, 70, -40)).toEqual([30, 100, 170, 240]);
    expect(lineasCuadricula(250, 70, 100)).toEqual([30, 100, 170, 240]);
    expect(lineasCuadricula(250, 0)).toEqual([]);
  });

  it('la vista de una escena lleva su mapa y su cuadrícula; sin mapa, el tablero vacío', () => {
    const mapaDoc = { id: 'm', titulo: '', texto: '', compartido: 'nadie' as const, creado: 0, actualizado: 0, imagenUrl: 'u', recurso: { tipo: 'mapa' as const, ancho: 3000, alto: 2000, pxCasilla: 100 } };
    const x = { id: 'e', nombre: 'E', creada: 0, actualizada: 0, mapaId: 'm', cuadricula: { dx: 20, color: 'rojo' as const } };
    const v = vistaDeEscena(x, mapaDoc);
    expect(v).toMatchObject({ ancho: 3000, alto: 2000, pxCasilla: 100, mapa: { url: 'u' } });
    expect(v.rejilla).toEqual({ dx: 20, dy: 0, color: 0x7a2e22, grosor: 1, opacidad: 0.45 });
    const vacia = vistaDeEscena({ id: 'v', nombre: 'V', creada: 0, actualizada: 0, cuadricula: { px: 50 } }, undefined);
    expect(vacia.mapa).toBeUndefined();
    expect(vacia).toMatchObject({ ancho: 40 * 50, alto: 30 * 50, pxCasilla: 50 });
    expect(vistaDeEscena(undefined, undefined).pxCasilla).toBe(PX_CASILLA);
  });
});

describe('mismaVista: el lienzo no repinta si la escena cambia en algo que no se pinta', () => {
  const base: VistaEscena = { ancho: 1400, alto: 1000, pxCasilla: 70, mapa: { url: 'a.png', ancho: 1400, alto: 1000 }, rejilla: { dx: 0, dy: 0, color: 1, grosor: 1, opacidad: 0.4 } };
  it('igual por dentro, aunque sea otro objeto', () => {
    expect(mismaVista(base, JSON.parse(JSON.stringify(base)) as VistaEscena)).toBe(true);
  });
  it('cualquier cosa que se pinte la cambia', () => {
    expect(mismaVista(base, { ...base, pxCasilla: 71 })).toBe(false);
    expect(mismaVista(base, { ...base, mapa: { ...base.mapa!, url: 'b.png' } })).toBe(false);
    expect(mismaVista(base, { ...base, rejilla: { ...base.rejilla!, dx: 3 } })).toBe(false);
    expect(mismaVista(base, { ...base, fondo: 0x101010 })).toBe(false);
    expect(mismaVista(base, { ...base, mapa: undefined })).toBe(false);
  });
});

describe('encajeDe: de un momento de la escena a otro, cada casilla se queda donde estaba', () => {
  const vista = (url: string, k = 1, escena = 's'): VistaEscena => ({
    escena, ancho: 1400 * k, alto: 1000 * k, pxCasilla: 70 * k, mapa: { url, ancho: 1400 * k, alto: 1000 * k }, rejilla: { dx: 7 * k, dy: 0, color: 1, grosor: 1, opacidad: 1 } });
  it('con el doble de resolución, el doble; con la misma, nada que mover', () => {
    expect(encajeDe(vista('a'), vista('b', 2))).toEqual({ k: 2, x: 0, y: 0 });
    expect(encajeDe(vista('a'), vista('b'))).toEqual({ k: 1, x: 0, y: 0 });
  });
  it('otra escena, la misma imagen u otro tamaño: se encuadra como siempre', () => {
    expect(encajeDe(vista('a'), vista('b', 1, 'otra'))).toBeNull();
    expect(encajeDe(vista('a'), vista('a'))).toBeNull();
    expect(encajeDe(vista('a'), { ...vista('b'), ancho: 2800 })).toBeNull();
    expect(encajeDe(null, vista('b'))).toBeNull();
  });
});

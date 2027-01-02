import { describe, expect, it } from 'vitest';
import { ALTO, ALTO_APAISADO, ANCHO_MAX, ANCHO_MIN, COMPACTO, ESCALA_MAX_COMPACTO, esApaisado, esPantallaCompacta, medirLienzo } from './lienzo';

describe('medidas del lienzo', () => {
  it('en escritorio, como siempre: 1080 de alto y al menos 1920 de ancho', () => {
    expect(medirLienzo(1920, 1080, false)).toEqual({ escala: 1, ancho: 1920, alto: ALTO, compacto: false });
    expect(medirLienzo(2560, 1080, false).ancho).toBe(ANCHO_MAX);
    expect(medirLienzo(1024, 768, false).escala).toBeCloseTo(1024 / ANCHO_MIN);
  });

  it('una ventana a cero no da NaN', () => {
    expect(Number.isFinite(medirLienzo(0, 0, true).escala)).toBe(true);
  });

  it('tableta apaisada (1024 × 768): la letra sale a su tamaño, no a la mitad', () => {
    const m = medirLienzo(1024, 768, true);
    expect(m.compacto).toBe(true);
    expect(m.escala).toBeGreaterThan(1);
    expect(m.alto).toBe(COMPACTO.alto);
    expect(m.ancho * m.escala).toBeLessThanOrEqual(1024);
  });

  it('tableta en vertical y móvil: el lienzo toma la forma de la pantalla', () => {
    const t = medirLienzo(768, 1024, true);
    expect(t.ancho).toBeGreaterThanOrEqual(COMPACTO.ancho);
    expect(t.alto * t.escala).toBeLessThanOrEqual(1024 + 1);
    const m = medirLienzo(375, 812, true);
    expect(m.ancho).toBe(COMPACTO.ancho);
    expect(m.alto).toBeGreaterThan(COMPACTO.alto);
    expect(m.escala).toBeCloseTo(375 / COMPACTO.ancho);
  });

  it('tableta en vertical y tableta grande: el sitio de sobra es para el mapa, no para agrandar los botones', () => {
    for (const [w, h] of [[768, 1024], [820, 1180], [1024, 1366], [1366, 1024]] as const) {
      const m = medirLienzo(w, h, true);
      expect(m.escala).toBe(ESCALA_MAX_COMPACTO);
      expect(m.ancho).toBe(Math.floor(w / ESCALA_MAX_COMPACTO));
      expect(m.ancho).toBeGreaterThanOrEqual(620);
      expect(m.alto).toBe(Math.floor(h / ESCALA_MAX_COMPACTO));
      expect(esApaisado(m)).toBe(false);
    }
  });

  it('móvil apaisado: la letra no sale a la mitad y la barra va en una fila', () => {
    for (const [w, h] of [[844, 390], [667, 375], [932, 430]] as const) {
      const m = medirLienzo(w, h, true);
      expect(m.alto).toBe(ALTO_APAISADO);
      expect(m.escala).toBeCloseTo(h / ALTO_APAISADO);
      expect(m.ancho * m.escala).toBeLessThanOrEqual(w);
      expect(esApaisado(m)).toBe(true);
    }
    // entre un alto y otro, a tamaño natural: nunca más grande que la pantalla
    expect(medirLienzo(1100, 640, true)).toEqual({ escala: 1, ancho: 1100, alto: 640, compacto: true });
    for (const [w, h] of [[390, 844], [1024, 768], [1180, 820]] as const) expect(esApaisado(medirLienzo(w, h, true))).toBe(false);
    expect(esApaisado(medirLienzo(1920, 500, false))).toBe(false);
  });

  it('cuándo pasa a compacto', () => {
    expect(esPantallaCompacta(1920, false)).toBe(false);
    expect(esPantallaCompacta(1366, false)).toBe(false);
    expect(esPantallaCompacta(1366, true)).toBe(true);
    expect(esPantallaCompacta(1024, false)).toBe(true);
    expect(esPantallaCompacta(390, true)).toBe(true);
  });
});

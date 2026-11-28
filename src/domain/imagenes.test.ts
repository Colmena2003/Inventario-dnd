import { describe, expect, it } from 'vitest';
import { estadoCuota, LADO_MAPA, MB_ARCHIVO_MAX, motivoArchivo, PIXELES_MAX, tamanoSeguro } from './imagenes';
import { tamanoGuardado } from './recursos';

const MB = 1024 * 1024;

describe('imágenes grandes (A1.10)', () => {
  it('un mapa se guarda hasta 8000 px de lado, si no pasa del tope de píxeles de Safari', () => {
    // Alargado: cabe entero
    expect(tamanoSeguro(8000, 2000, LADO_MAPA)).toEqual({ ancho: 8000, alto: 2000 });
    // Más grande: al lado mayor
    expect(tamanoSeguro(16000, 4000, LADO_MAPA)).toEqual({ ancho: 8000, alto: 2000 });
    // Cuadrado de 8000: pasaría de 16,7 Mpx; se queda en 4096×4096, con la misma forma
    const c = tamanoSeguro(8000, 8000, LADO_MAPA);
    expect(c.ancho * c.alto).toBeLessThanOrEqual(PIXELES_MAX);
    expect(c.ancho).toBe(c.alto);
    expect(c.ancho).toBe(4096);
    // Lo pequeño no se agranda
    expect(tamanoSeguro(300, 200, LADO_MAPA)).toEqual({ ancho: 300, alto: 200 });
    // La biblioteca de recursos apunta lo mismo que se guarda
    expect(tamanoGuardado(12000, 6000, LADO_MAPA)).toEqual(tamanoSeguro(12000, 6000, LADO_MAPA));
  });

  it('nunca pasa del tope, sea cual sea la forma', () => {
    for (const [a, h] of [[8000, 8000], [8000, 5000], [7000, 7000], [20000, 20000], [1, 9999], [9999, 1]]) {
      const t = tamanoSeguro(a, h, LADO_MAPA);
      expect(t.ancho * t.alto).toBeLessThanOrEqual(PIXELES_MAX);
      expect(Math.max(t.ancho, t.alto)).toBeLessThanOrEqual(LADO_MAPA);
    }
  });

  it('límite de archivo', () => {
    expect(motivoArchivo(5 * MB, 'image/png')).toBeNull();
    expect(motivoArchivo((MB_ARCHIVO_MAX + 1) * MB, 'image/jpeg')).toMatch(/el máximo es 40 MB/);
    expect(motivoArchivo(10, 'application/pdf')).toMatch(/no es una imagen/);
  });

  it('aviso de cuota por campaña', () => {
    expect(estadoCuota(50 * MB, 200)).toMatchObject({ nivel: 'bien', pct: 25 });
    expect(estadoCuota(170 * MB, 200)).toMatchObject({ nivel: 'aviso' });
    expect(estadoCuota(210 * MB, 200).nivel).toBe('lleno');
    expect(estadoCuota(210 * MB, 200).texto).toMatch(/Ya no caben más/);
  });
});

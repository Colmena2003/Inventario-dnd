import { describe, expect, it } from 'vitest';
import { conMotivo, esErrorDeRed, textoError } from './errorRed';

describe('errores de red en español', () => {
  it('traduce los fallos de red de cada navegador y de supabase-js', () => {
    for (const m of ['Failed to fetch', 'TypeError: Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.', 'fetch failed', 'Network request failed']) {
      expect(esErrorDeRed(new TypeError(m))).toBe(true);
      expect(esErrorDeRed({ message: m, code: '' })).toBe(true);
    }
    expect(conMotivo('No se pudo conectar', new TypeError('Failed to fetch'))).toBe('No se pudo conectar: no hay conexión con el servidor; comprueba internet y vuelve a probar');
  });
  it('los demás errores se quedan como vienen', () => {
    expect(esErrorDeRed(new Error('permission denied for table campanas'))).toBe(false);
    expect(textoError(new Error('Ese código ya existe'))).toBe('Ese código ya existe');
    expect(textoError(null)).toBe('error desconocido');
  });
});

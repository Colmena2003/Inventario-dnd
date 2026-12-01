import { describe, expect, it } from 'vitest';
import { esFalloDeCarga } from './versionNueva';

describe('fallos al traer un trozo de la web (versión nueva publicada)', () => {
  it('reconoce los mensajes de Chrome, Firefox, Safari y Vite', () => {
    expect(esFalloDeCarga(new TypeError('Failed to fetch dynamically imported module: https://x/assets/LanzarConjuro-ab12.js'))).toBe(true);
    expect(esFalloDeCarga(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(esFalloDeCarga(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(esFalloDeCarga(new Error('Unable to preload CSS for /assets/mesa-12.css'))).toBe(true);
  });

  it('los demás fallos no recargan la página', () => {
    expect(esFalloDeCarga(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(esFalloDeCarga('otra cosa')).toBe(false);
  });
});

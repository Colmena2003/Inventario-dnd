import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(ruta, 'utf8');

/** «Alegreya normal 700» de cada cara que se pide a Google Fonts en index.html. */
function carasDeIndex(): string[] {
  const url = leer('index.html').match(/fonts\.googleapis\.com\/css2\?([^"]+)/)![1];
  return url.split('&').filter((x) => x.startsWith('family=')).flatMap((x) => {
    const [nombre, eje] = x.slice(7).split(':');
    const familia = nombre.replace(/\+/g, ' ');
    return eje.split('@')[1].split(';').map((v) => {
      const partes = v.split(',');
      return `${familia} ${partes.length > 1 && partes[0] === '1' ? 'italic' : 'normal'} ${partes.at(-1)}`;
    });
  });
}

describe('cifras de la web', () => {
  it('cada letra y peso de index.html tiene su cara de dígitos: si falta una, vuelven las cifras a distinta altura', () => {
    const caras = [...leer('src/styles/cifras.css').matchAll(/@font-face \{ font-family: '([^']+)'; font-style: (\w+); font-weight: (\d+);[^}]*unicode-range: U\+30-39;/g)]
      .map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    expect(carasDeIndex().length).toBeGreaterThan(0);
    expect(caras.sort()).toEqual(carasDeIndex().sort());
  });
});

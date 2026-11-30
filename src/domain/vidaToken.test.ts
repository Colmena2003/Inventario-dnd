import { describe, expect, it } from 'vitest';
import { MODOS_VIDA, modoVidaPorDefecto, vidaDelToken } from './vidaToken';

describe('la vida dentro del token: el velo rojo es la vida que falta', () => {
  it('con toda la vida, sin velo; 40/50, un 20 %; a 0, entero', () => {
    expect(vidaDelToken('cifras', 50, 50).perdida).toBe(0);
    expect(vidaDelToken('cifras', 40, 50).perdida).toBeCloseTo(0.2);
    expect(vidaDelToken('cifras', 0, 50)).toMatchObject({ perdida: 1, cifra: '0/50', tono: 'caido' });
  });

  it('con cifras: los números y los temporales aparte', () => {
    expect(vidaDelToken('cifras', 40, 59, 8)).toEqual({ perdida: 1 - 40 / 59, cifra: '40/59', extra: 8, tono: 'sano' });
    expect(vidaDelToken('cifras', 20, 40).tono).toBe('herido');
    expect(vidaDelToken('cifras', 5, 40).tono).toBe('grave');
  });

  it('solo barra: a cuartos y sin números', () => {
    expect(vidaDelToken('barra', 40, 59, 8)).toEqual({ perdida: 0.25, cifra: null, extra: 0, tono: 'sano' });
    expect(vidaDelToken('barra', 100, 100).perdida).toBe(0);
    expect(vidaDelToken('barra', 1, 100).perdida).toBe(0.75);
    expect(vidaDelToken('barra', 0, 100).perdida).toBe(1);
  });

  it('oculta: ni velo ni números', () => {
    expect(vidaDelToken('oculta', 3, 10)).toEqual({ perdida: null, cifra: null, extra: 0, tono: null });
  });

  it('valores raros no rompen el velo', () => {
    expect(vidaDelToken('cifras', 80, 59).perdida).toBe(0);
    expect(vidaDelToken('cifras', -5, 59)).toMatchObject({ perdida: 1, cifra: '0/59' });
    expect(vidaDelToken('cifras', 3, 0).perdida).toBe(1);
  });

  it('por defecto: el Máster y los personajes con cifras; las criaturas, al jugador, solo la barra', () => {
    expect(modoVidaPorDefecto({ esDm: true, esPersonaje: false })).toBe('cifras');
    expect(modoVidaPorDefecto({ esDm: false, esPersonaje: true })).toBe('cifras');
    expect(modoVidaPorDefecto({ esDm: false, esPersonaje: false })).toBe('barra');
    expect(MODOS_VIDA.map((m) => m.id)).toEqual(['cifras', 'barra', 'oculta']);
  });
});

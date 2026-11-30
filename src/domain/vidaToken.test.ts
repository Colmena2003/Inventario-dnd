import { describe, expect, it } from 'vitest';
import { MODOS_VIDA, modoVidaPorDefecto, vidaDelToken } from './vidaToken';

describe('la vida dentro del token', () => {
  it('con cifras: la capa exacta, los números y los temporales encima', () => {
    expect(vidaDelToken('cifras', 40, 59, 8)).toEqual({ capa: 40 / 59, temporales: 8 / 59, cifra: '40/59', extra: 8, tono: 'sano' });
    expect(vidaDelToken('cifras', 59, 59, 8).temporales).toBe(0);
    expect(vidaDelToken('cifras', 20, 40).tono).toBe('herido');
    expect(vidaDelToken('cifras', 5, 40).tono).toBe('grave');
    expect(vidaDelToken('cifras', 0, 40)).toMatchObject({ capa: 0, cifra: '0/40', tono: 'caido' });
  });

  it('solo barra: a cuartos y sin números', () => {
    expect(vidaDelToken('barra', 40, 59, 8)).toEqual({ capa: 0.75, temporales: 0, cifra: null, extra: 0, tono: 'sano' });
    expect(vidaDelToken('barra', 1, 100).capa).toBe(0.25);
    expect(vidaDelToken('barra', 0, 100).capa).toBe(0);
  });

  it('oculta: ni capa ni números', () => {
    expect(vidaDelToken('oculta', 3, 10)).toEqual({ capa: null, temporales: 0, cifra: null, extra: 0, tono: null });
  });

  it('valores raros no rompen la capa', () => {
    expect(vidaDelToken('cifras', 80, 59).capa).toBe(1);
    expect(vidaDelToken('cifras', -5, 59)).toMatchObject({ capa: 0, cifra: '0/59' });
    expect(vidaDelToken('cifras', 3, 0).capa).toBe(0);
  });

  it('por defecto: el Máster y los personajes con cifras; las criaturas, al jugador, solo la barra', () => {
    expect(modoVidaPorDefecto({ esDm: true, esPersonaje: false })).toBe('cifras');
    expect(modoVidaPorDefecto({ esDm: false, esPersonaje: true })).toBe('cifras');
    expect(modoVidaPorDefecto({ esDm: false, esPersonaje: false })).toBe('barra');
    expect(MODOS_VIDA.map((m) => m.id)).toEqual(['cifras', 'barra', 'oculta']);
  });
});

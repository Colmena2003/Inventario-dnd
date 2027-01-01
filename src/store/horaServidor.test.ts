import { afterEach, describe, expect, it, vi } from 'vitest';
import { desfaseCon, fetchConHora } from './horaServidor';

const cab = (ms: number) => new Date(ms).toUTCString();
const T = Date.UTC(2027, 0, 1, 20, 0, 0);

describe('la hora del servidor', () => {
  it('con el reloj en hora no toca nada, aunque la cabecera venga al segundo', () => {
    for (const mas of [0, 300, 999]) expect(desfaseCon(0, cab(T), T + mas, T + mas + 200)).toBe(0);
  });
  it('un reloj cinco minutos adelantado o atrasado se corrige, con menos de un segundo de error', () => {
    for (const mal of [5 * 60_000, -5 * 60_000]) {
      const d = desfaseCon(0, cab(T), T + 400 + mal, T + 600 + mal);
      expect(Math.abs(d + mal)).toBeLessThan(1000);
    }
  });
  it('una vez corregido, no baila con cada respuesta, y se quita si ponen bien la hora', () => {
    const d = desfaseCon(0, cab(T), T - 300_000, T - 299_900);
    expect(desfaseCon(d, cab(T + 7000), T - 292_200, T - 292_000)).toBe(d);
    expect(desfaseCon(d, cab(T), T + 100, T + 200)).toBe(0);
  });
  it('sin cabecera, con una que no es una fecha o con una respuesta muy lenta, se queda como estaba', () => {
    expect(desfaseCon(0, null, T, T)).toBe(0);
    expect(desfaseCon(9000, 'hola', T, T)).toBe(9000);
    expect(desfaseCon(0, cab(T + 60_000), T, T + 9000)).toBe(0);
  });
});

describe('fetchConHora', () => {
  const antes = Date.now;
  afterEach(() => { Date.now = antes; vi.unstubAllGlobals(); });
  it('pone Date.now a la hora del servidor y lo devuelve al quitarse el desajuste', async () => {
    const hora = (mas: number) => vi.stubGlobal('fetch', async () => new Response('{}', { headers: { date: cab(antes() + mas) } }));
    hora(10 * 60_000);
    await fetchConHora('https://x.test');
    expect(Math.abs(Date.now() - antes() - 10 * 60_000)).toBeLessThan(1500);
    hora(0);
    await fetchConHora('https://x.test');
    expect(Date.now).toBe(antes);
  });
});

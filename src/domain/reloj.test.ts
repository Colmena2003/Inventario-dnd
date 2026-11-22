import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import { prepararDescanso } from './descanso';
import { INICIO, leerReloj, segundosDe } from './reloj';
import { juntar, repartir } from './tablas';
import type { Estado, PuestoIniciativa } from './tipos';

const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: e0.personajes[0].id }, actor: 'x' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));

describe('el reloj de la campaña (A2.5, A4.4)', () => {
  it('se lee como día y hora; sin reloj, día 1 a las 8', () => {
    expect(leerReloj(segundosDe(e0)).texto).toBe('Día 1 · 08:00');
    expect(leerReloj(2 * 86400 + 14 * 3600 + 20 * 60)).toMatchObject({ dia: 3, hora: 14, minuto: 20, texto: 'Día 3 · 14:20', franja: 'tarde' });
    expect(leerReloj(23 * 3600).franja).toBe('noche');
  });

  it('avanza al pasar el tiempo (lo puede hacer cualquiera que juegue)', () => {
    const e = hacer(e0, { tipo: 'pasar-tiempo', segundos: 3600 }, jug);
    expect(segundosDe(e)).toBe(INICIO + 3600);
  });

  it('un descanso largo son 8 horas; uno corto, 1', () => {
    const largo = prepararDescanso(e0, e0.personajes.map((p) => p.id), 'largo');
    expect(segundosDe(hacer(e0, { tipo: 'descansar', plan: largo }))).toBe(INICIO + 8 * 3600);
    const corto = prepararDescanso(e0, e0.personajes.map((p) => p.id), 'corto');
    expect(segundosDe(hacer(e0, { tipo: 'descansar', plan: corto }))).toBe(INICIO + 3600);
  });

  it('cada ronda de combate son 6 segundos', () => {
    const P = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
    let e = hacer(e0, { tipo: 'iniciativa', puestos: [P(e0.personajes[0].id, 20), P(e0.personajes[1].id, 10)] });
    e = hacer(e, { tipo: 'empezar-combate' });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });
    expect(e.encuentro!.ronda).toBe(2);
    expect(segundosDe(e)).toBe(INICIO + 6);
  });

  it('el DM lo pone en un día y una hora; los jugadores, no', () => {
    expect(leerReloj(segundosDe(hacer(e0, { tipo: 'fijar-reloj', dia: 4, hora: 21, minuto: 30 }))).texto).toBe('Día 4 · 21:30');
    expect(motivoAccion(e0, { tipo: 'fijar-reloj', dia: 1, hora: 1, quien: jug })).not.toBeNull();
  });

  it('va en su propia fila de la party y vuelve igual', () => {
    const e = hacer(e0, { tipo: 'pasar-tiempo', segundos: 60 });
    expect(repartir(e).find((f) => f.t === 'party' && f.id === 'reloj')?.d).toEqual({ segundos: INICIO + 60 });
    expect(juntar(repartir(e)).reloj).toEqual({ segundos: INICIO + 60 });
  });
});

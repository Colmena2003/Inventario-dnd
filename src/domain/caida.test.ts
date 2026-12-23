// Caerse desde la altura de la ficha: los 1d6 por cada 10 pies de las dos ediciones y lo que lo frena (caida.ts).
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import { accion, aplicarAccion } from './acciones';
import { actorDe } from './actor';
import { dadosCaida, opcionesCaida, prepararCaida, type IdCaida } from './caida';
import { economiaDe } from './economia';
import { heroe } from './heroePrueba';
import type { EntradaRegistro, Estado } from './tipos';

type R = { id: string; nombre: string; version: string; descripcion: string; modificadores?: object[] };
const DM = { rol: { tipo: 'dm' as const }, actor: 'DM' };
function en(altura: number, o: { raza?: string; mejora?: string; clase?: string; nivel?: number } = {}): Estado {
  const h = heroe(o.clase ?? 'clase:fighter', o.nivel ?? 5), p = h.personajes[0];
  const r = (razas as unknown as R[]).find((x) => x.id === o.raza);
  const rasgos = r ? [{ id: 'raza', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion, modificadores: r.modificadores }, ...(o.mejora ? [{ id: 'raza~animal-enhancement', nombre: 'Animal Enhancement', tipo: 'raza', opcionElegida: o.mejora }] : [])] : [];
  return {
    ...h, objetos: [], personajes: [{ ...p, pvActual: 40, habilidades: [...p.habilidades!, ...rasgos] }], escenas: [{ id: 's', nombre: 'S', visible: true }], mesa: { activa: 's' }, registro: [],
    fichas: [{ id: 'f1', escenaId: 's', actorId: p.id, x: 5, y: 5, altura }],
    encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 20 }] },
  } as unknown as Estado;
}
const yo = (e: Estado) => actorDe(e, e.personajes[0].id)!;
const ficha = (e: Estado) => e.fichas![0];
function cae(e: Estado, opcion: IdCaida = 'caer', dado = 3, quien: Parameters<typeof accion>[1] = DM): Estado {
  const r = prepararCaida(e, ficha(e), opcion, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, accion({ tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 5, y: 5, altura: null }], caida: { plan: r.plan, entrada: { id: 'r', creada: 1, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as unknown as EntradaRegistro } }, quien, 5));
}
const herido = (e: Estado) => 40 - yo(e).pvActual;
const derribado = (e: Estado) => yo(e).condiciones.includes('Derribado');

describe('caerse', () => {
  it('1d6 por cada 10 pies enteros, 20d6 como mucho, y queda derribado en el suelo', () => {
    expect([5, 10, 19, 35, 200, 900].map(dadosCaida)).toEqual([0, 1, 1, 3, 20, 20]);
    const e = cae(en(35));
    expect([herido(e), derribado(e), ficha(e).altura]).toEqual([9, true, undefined]);
    expect(e.registro).toHaveLength(1);
    expect(opcionesCaida(en(5), ficha(en(5)))).toEqual([]);
  });

  it('un jugador cae con su ficha, no con la de otro; y repetir la caída no hace daño dos veces', () => {
    const e = en(30), id = e.personajes[0].id;
    expect(herido(cae(e, 'caer', 3, { rol: { tipo: 'jugador', personajeId: id }, actor: 'X' } as never))).toBe(9);
    expect(() => cae(e, 'caer', 3, { rol: { tipo: 'jugador', personajeId: 'otro' }, actor: 'X' } as never)).toThrow();
    const r = prepararCaida(e, ficha(e), 'caer', () => 3), plan = r.ok ? r.plan : null!;
    const a = accion({ tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 5, y: 5, altura: null }], caida: { plan, entrada: { id: 'r', creada: 1, tipo: 'mensaje', texto: '' } as unknown as EntradaRegistro } }, DM, 5);
    expect(() => aplicarAccion(aplicarAccion(e, a), a)).toThrow('Ya no está a esa altura');
  });

  it('hadozee (Glide): con su reacción, ni daño ni derribado', () => {
    const e = en(60, { raza: 'raza:hadozee-aag' });
    expect(opcionesCaida(e, ficha(e)).map((x) => x.id)).toEqual(['caer', 'planear']);
    const r = cae(e, 'planear');
    expect([herido(r), derribado(r), ficha(r).altura, economiaDe(r, yo(r).id).reaccion]).toEqual([0, false, undefined, true]);
    const sin = { ...r, fichas: e.fichas };
    expect(opcionesCaida(sin, ficha(sin))[1].motivo).toBe('Ya ha gastado su reacción');
  });

  it('Simic (Manta Glide): 100 pies menos sin gastar nada; con otra mejora, no', () => {
    const e = cae(en(120, { raza: 'raza:simic-hybrid-ggr', mejora: 'Manta Glide' }));
    expect([herido(e), economiaDe(e, yo(e).id).reaccion]).toEqual([6, undefined]);
    const m = en(90, { raza: 'raza:simic-hybrid-ggr', mejora: 'Manta Glide' });
    expect(opcionesCaida(m, ficha(m))).toEqual([{ id: 'caer', nombre: 'Se cae', texto: 'sin daño' }]);
    const n = en(90, { raza: 'raza:simic-hybrid-ggr', mejora: 'Nimble Climber' });
    expect(opcionesCaida(n, ficha(n))[0].texto).toBe('9d6');
  });

  it('monje (Slow Fall), en las dos ediciones: cinco veces su nivel menos', () => {
    for (const clase of ['clase:monk', 'clase:monk-2024']) {
      const e = en(100, { clase, nivel: 5 });
      expect(opcionesCaida(e, ficha(e))[1], clase).toMatchObject({ id: 'frenar', texto: '10d6 − 25', reaccion: true });
      const r = cae(e, 'frenar', 3);
      expect([herido(r), derribado(r)], clase).toEqual([5, true]);
      expect([herido(cae(e, 'frenar', 2)), derribado(cae(e, 'frenar', 2))], clase).toEqual([0, false]);
    }
  });
});

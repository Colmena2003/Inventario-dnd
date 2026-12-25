import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion, type Accion } from './acciones';
import { actorDe } from './actor';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { Criatura, EfectoTemporal, Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const conj = (n: string, v: Edicion) => rasgoDeEntrada(fichas.find((x) => x.nombre === n && x.version === v)!, 'h');
/** Una maga y tres criaturas de 5, 20 y 120 PV; los dados sacan siempre su media alta. */
function mesa(n: string, ed: Edicion): Estado {
  const e = estadoInicial(), p = e.personajes[0];
  const maga: Personaje = { ...p, id: 'maga', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [conj(n, ed)], espaciosUsados: [], condiciones: [], efectos: [], agotamiento: 0, pvActual: 40, pvMax: 90, pvTemporales: 0 };
  const cr = (id: string, tipo: string) => ({ id, nombre: id, tipo, habilidades: [], botin: [], creada: 0, actualizada: 0 }) as unknown as Criatura;
  const i = (id: string, pv: number, c = 'orco') => ({ id, nombre: id, criaturaId: c, pvActual: pv, pvMax: 120, pvTemporales: 0, condiciones: [], creada: 0 });
  return {
    ...e, personajes: [maga, { ...maga, id: 'amiga', nombre: 'Tiana', habilidades: [], pvActual: 10 }], objetos: [], bestiario: [cr('orco', 'Humanoide'), cr('zombi', 'Muerto viviente')],
    instancias: [i('pequeño', 5), i('mediano', 20), i('grande', 120), i('muerto', 3, 'zombi')], automatismos: { ...(e as { automatismos?: object }).automatismos, salvaciones: false },
  } as unknown as Estado;
}
const lanzar = (e: Estado, nivel: number, el: Partial<EleccionLanzamiento>, dado = (c: number) => Math.ceil(c / 2)) => {
  const r = prepararLanzamiento(e, { lanzadorId: 'maga', hechizo: e.personajes[0].habilidades![0], nivel, objetivos: [], ...el }, dado);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarLanzamiento(e, r.plan) };
};
const pv = (e: Estado, id: string) => actorDe(e, id)!.pvActual;
const dm = { rol: { tipo: 'dm' }, actor: 'DM' };
const golpear = (e: Estado, motivo: string, ids: Record<string, number>) => aplicarAccion({
  ...e, registro: [{ id: 't', fecha: 1, autor: 'Maga', quien: 'maga', tipo: 'tirada', tirada: { id: 'tt', quien: 'maga', nombre: 'Maga', dados: [], modificador: 0, fecha: 1, motivo } }],
} as unknown as Estado, { tipo: 'aplicar-dano', entradaId: 'ap', peticion: { respondeA: 't', objetivos: Object.entries(ids).map(([id, cantidad]) => ({ id, cantidad })) }, id: 'a', fecha: 2, quien: dm } as unknown as Accion);

describe('los PV deciden', () => {
  it.each(['2014', '2024'] as const)('Palabra de poder: matar (%s): con 100 PV o menos muere; con más, según la edición', (ed) => {
    const e = mesa('Power Word Kill', ed);
    expect(pv(lanzar(e, 9, { criaturas: ['mediano'] }).e, 'mediano')).toBe(0);
    const { plan, e: r } = lanzar(e, 9, { criaturas: ['grande'] });
    expect(pv(r, 'grande')).toBe(120);
    expect(plan.tarjeta!.danoPendiente?.partes.map((x) => x.formula)).toEqual(ed === '2024' ? ['12d12'] : undefined);
    expect(lanzar(e, 9, { criaturas: ['mediano'] }).plan.tarjeta!.danoPendiente).toBeUndefined();
  });

  it('Dormir 2014: del que menos tiene al que más, sin los muertos vivientes', () => {
    // 5d8 a 4 = 20: el de 5 cae y al de 20 ya no le llega
    const { e } = lanzar(mesa('Sleep', '2014'), 1, { criaturas: ['mediano', 'grande', 'pequeño', 'muerto'] });
    expect(['pequeño', 'mediano', 'grande', 'muerto'].map((id) => actorDe(e, id)!.condiciones)).toEqual([['Inconsciente', 'Derribado'], [], [], []]); // inconsciente es caer derribado
  });

  it('Rociada de color 2014: ciega hasta agotar los PV', () => {
    const { e } = lanzar(mesa('Color Spray', '2014'), 1, { criaturas: ['mediano', 'pequeño', 'muerto'] });
    expect(['muerto', 'pequeño', 'mediano'].map((id) => actorDe(e, id)!.condiciones)).toEqual([['Cegado'], ['Cegado'], ['Cegado']]);
  });

  it.each(['2014', '2024'] as const)('Tañido por los muertos (%s): d12 si ya está herido', (ed) => {
    const e = mesa('Toll the Dead', ed);
    const f = (id: string) => lanzar(e, 0, { criaturas: [id] }, () => 1).plan.tarjeta!.danoPendiente!.partes[0].formula;
    expect([f('grande'), f('mediano')]).toEqual(['4d8', '4d12']);
  });
});

describe('tras el daño', () => {
  it('Toque vampírico cura la mitad de lo que hace, también en los turnos siguientes', () => {
    const e = golpear(mesa('Vampiric Touch', '2024'), 'Vampiric Touch: Atacar · daño necrótico', { grande: 13 });
    expect([pv(e, 'grande'), pv(e, 'maga')]).toEqual([107, 46]);
    // Solo lo que de verdad pierde
    expect(pv(golpear(mesa('Vampiric Touch', '2014'), 'Vampiric Touch · daño necrótico', { pequeño: 13 }), 'maga')).toBe(42);
  });

  it('Dañar no baja de 1 PV y reduce sus PV máximos', () => {
    const e = golpear(mesa('Harm', '2014'), 'Harm · daño necrótico', { amiga: 40, mediano: 50 });
    expect([pv(e, 'amiga'), pv(e, 'mediano')]).toEqual([1, 1]);
    expect(actorDe(e, 'amiga')!.pvMax).toBeLessThan(actorDe(mesa('Harm', '2014'), 'amiga')!.pvMax);
  });

  it('Vínculo protector: quien lo lanzó recibe lo mismo', () => {
    const e0 = mesa('Warding Bond', '2024');
    const ef: EfectoTemporal = { id: 'v', nombre: 'Warding Bond', modificadores: [], duracion: { tipo: 'tiempo', segundos: 3600 }, lanzadorId: 'maga' } as unknown as EfectoTemporal;
    const e = golpear({ ...e0, personajes: e0.personajes.map((p) => (p.id === 'amiga' ? { ...p, efectos: [ef] } : p)) }, 'Garra · daño', { amiga: 6 });
    expect([pv(e, 'amiga'), pv(e, 'maga')]).toEqual([4, 34]);
  });

  it('Transferencia de vida: ella pierde lo que sacan los dados y el otro recupera el doble', () => {
    const { e } = lanzar(mesa('Life Transference', '2014'), 4, { objetivos: ['amiga'] });
    expect([pv(e, 'maga'), pv(e, 'amiga')]).toEqual([20, 50]);
  });
});

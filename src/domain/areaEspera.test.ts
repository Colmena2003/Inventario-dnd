// Lo que un conjuro hace al lanzarlo y lo que solo hace a quien entra o empieza el turno dentro, y la explosión de Ice Knife
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion } from './acciones';
import { alcanceDe } from './alcances';
import { designaInafectados, esperaDentro, seRepite, type Plantilla } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { conReglaConjuro, reglaDeConjuro } from './efectosConjuro';
import { prepararLanzamiento, type EleccionLanzamiento, type PlanLanzamiento } from './lanzamiento';
import { pendientesTurno } from './turnos';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const conjuro = (n: string, ed: Edicion): HabilidadPj => {
  const h = rasgoDeEntrada(fichas.find((x) => x.nombre === n && x.version === ed)!, 'h');
  return conReglaConjuro(h, reglaDeConjuro(n, ed));
};
const quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const AREA: Plantilla = { forma: 'circulo', c: { x: 10, y: 10 }, r: 1 };
/** El mago en (2, 2), un orco en (9, 9), un trasgo a su lado y otro a dos casillas. */
function mesa(n: string, ed: Edicion, combate = true): Estado {
  const e0 = estadoInicial();
  const h = rasgoDeEntrada(fichas.find((x) => x.nombre === n && x.version === ed)!, 'h');
  const mago = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [h], espaciosUsados: [], condiciones: [], efectos: [] } as unknown as Personaje;
  const cria = (id: string) => ({ id, nombre: id, pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 });
  return {
    ...e0, personajes: [mago], instancias: ['orco', 'cerca', 'lejos'].map(cria), escenas: [{ id: 's', nombre: 'S', ancho: 30, alto: 30 }], mesa: { activa: 's' },
    ...(combate ? { encuentro: { activo: true, ronda: 1, turno: 'mago', turnoDesde: 7, orden: [{ id: 'mago', tipo: 'personaje' }, { id: 'orco', tipo: 'criatura' }] } } : { encuentro: undefined }),
    fichas: [['mago', 2, 2], ['orco', 9, 9], ['cerca', 10, 10], ['lejos', 11, 9]].map(([actorId, x, y]) => ({ id: `f-${actorId}`, escenaId: 's', actorId, x, y })),
  } as unknown as Estado;
}
function lanzar(e: Estado, nivel: number, mas: Partial<EleccionLanzamiento>, dado?: (c: number) => number): PlanLanzamiento {
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: e.personajes[0].habilidades![0], nivel, objetivos: [], ...mas }, dado);
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}
const enArea = { criaturas: ['orco'], area: { escenaId: 's', plantilla: AREA, color: '#ffffff' } };

describe('las áreas que esperan', () => {
  it('son las que su texto solo da a quien entra, empieza o acaba el turno dentro', () => {
    const l = fichas.filter((h) => esperaDentro(h.descripcion) && alcanceDe(conjuro(h.nombre, h.version as Edicion).conjuro, h.descripcion).area
      && (h.salvacion || h.tiradas?.some((t) => t.tipo === 'dano')) && !reglaDeConjuro(h.nombre, h.version as Edicion)?.area).map((h) => `${h.nombre} ${h.version}`);
    expect(l).toEqual([
      'Blade Barrier 2014', 'Cloud of Daggers 2014', 'Cloudkill 2014', 'Control Winds 2014', 'Dark Star 2014', 'Dust Devil 2014', "Evard's Black Tentacles 2014", 'Guardian of Faith 2024', 'Gust of Wind 2014',
      'Maelstrom 2014', 'Moonbeam 2014', 'Prismatic Wall 2014', 'Prismatic Wall 2024', 'Ravenous Void 2014', 'Sickening Radiance 2014', 'Sleet Storm 2014', 'Sleet Storm 2024',
      'Spirit Guardians 2014', 'Stinking Cloud 2014', 'Stinking Cloud 2024', 'Web 2014', 'Web 2024', 'Zone of Truth 2014', 'Zone of Truth 2024',
    ]);
  });
  it('Moonbeam de 2014 no toca a nadie al ponerlo y sí al empezar el turno dentro («starts its turn there»)', () => {
    const e = mesa('Moonbeam', '2014'), plan = lanzar(e, 2, enArea);
    expect(plan.tarjeta!.objetivos.filter((x) => x.personajeId === 'orco')).toEqual([]);
    expect(plan.tarjeta!.danoPendiente).toBeUndefined();
    expect(plan.tarjeta!.pasivas?.join()).toContain('empiece su turno dentro');
    const puesto = aplicarAccion(e, { tipo: 'lanzar-hechizo', plan, id: 'x', fecha: 1, quien } as never);
    const suTurno = { ...puesto, encuentro: { ...puesto.encuentro!, turno: 'orco', turnoDesde: 8 } } as Estado;
    expect(pendientesTurno(suTurno).filter((x) => x.tipo === 'area')).toMatchObject([{ actorId: 'orco', salvacion: { car: 'con' } }]);
  });
  it('el de 2024 sí («When the Cylinder appears, each creature in it…»), y fuera de combate, los dos', () => {
    for (const plan of [lanzar(mesa('Moonbeam', '2024'), 2, enArea), lanzar(mesa('Moonbeam', '2014', false), 2, enArea)]) {
      expect(plan.tarjeta!.objetivos.some((x) => x.personajeId === 'orco')).toBe(true);
      expect(plan.tarjeta!.danoPendiente?.partes[0].formula).toBe('2d10');
    }
  });
});

describe('las que solo piden su salvación al lanzarlas', () => {
  it('su texto no dice nada de quien sigue dentro', () => {
    const r = (n: string, v: string) => seRepite(fichas.find((x) => x.nombre === n && x.version === v)!.descripcion);
    for (const v of ['2014', '2024']) {
      for (const n of ['Hypnotic Pattern', 'Faerie Fire', 'Entangle', 'Confusion', 'Slow', 'Weird', 'Calm Emotions', 'Reverse Gravity', 'Fear', 'Call Lightning', 'Storm of Vengeance']) expect([n, v, r(n, v)]).toEqual([n, v, false]);
      for (const n of ['Moonbeam', 'Web', 'Stinking Cloud', 'Grease', 'Earthquake', 'Wall of Fire', 'Insect Plague', 'Spirit Guardians', 'Sleet Storm']) expect([n, v, r(n, v)]).toEqual([n, v, true]);
    }
  });
  it.each(['2014', '2024'] as const)('Hypnotic Pattern (%s): el turno siguiente dentro no pide nada, y desde su icono se puede repetir', (ed) => {
    const e = mesa('Hypnotic Pattern', ed), plan = lanzar(e, 3, enArea);
    expect(plan.tarjeta!.objetivos.some((x) => x.personajeId === 'orco')).toBe(true);
    const puesto = aplicarAccion(e, { tipo: 'lanzar-hechizo', plan, id: 'x', fecha: 1, quien } as never);
    expect(puesto.personajes[0].efectos!.find((x) => x.area)!.area).toMatchObject({ cuando: 'mano', salvacion: { car: 'sab' } });
    expect(pendientesTurno({ ...puesto, encuentro: { ...puesto.encuentro!, turno: 'orco', turnoDesde: 8 } } as Estado).filter((x) => x.tipo === 'area')).toEqual([]);
  });
});

describe('las áreas que el compendio no traía', () => {
  it.each([
    ['Cloud of Daggers', '2014', 'cubo', 5], ['Thunderclap', '2014', 'radio', 5], ['Earth Tremor', '2014', 'radio', 10], ['Tidal Wave', '2014', 'linea', 30], ['Sleep', '2014', 'esfera', 20], ['Sleep', '2024', 'esfera', 5],
    ['Dark Star', '2014', 'esfera', 40], ["Aganazzar's Scorcher", '2014', 'linea', 30], ['Earthquake', '2014', 'radio', 100], ['Earthquake', '2024', 'radio', 100], ['Reverse Gravity', '2024', 'cilindro', 50],
  ] as const)('%s (%s) se apunta en el mapa', (n, ed, forma, pies) => {
    expect(alcanceDe(conjuro(n, ed).conjuro).area).toMatchObject({ forma, pies });
  });
});

it.each(['2014', '2024'] as const)('Gust of Wind (%s): «60 feet long and 10 feet wide»', (ed) => {
  expect(alcanceDe(conjuro('Gust of Wind', ed).conjuro).area).toEqual({ forma: 'linea', pies: 60, ancho: 10 });
});

it('«each creature of your choice»: los tuyos quedan fuera al apuntar', () => {
  const l = fichas.filter((h) => designaInafectados(h.descripcion) && alcanceDe(conjuro(h.nombre, h.version as Edicion).conjuro, h.descripcion).area).map((h) => `${h.nombre} ${h.version}`);
  for (const n of ['Slow 2014', 'Slow 2024', 'Destructive Wave 2014', 'Destructive Wave 2024', 'Spirit Guardians 2014', 'Conjure Volley 2024', 'Weird 2024']) expect(l).toContain(n);
  for (const n of ['Thunderclap 2014', 'Fireball 2014', 'Fireball 2024', 'Calm Emotions 2014']) expect(l).not.toContain(n);
});

describe.each(['2014', '2024'] as const)('Ice Knife (%s): «Hit or miss, the shard then explodes»', (ed) => {
  it('el impacto hace 1d10 y la explosión, 2d6 a él y a los que tiene a 5 pies, con su salvación', () => {
    const plan = lanzar(mesa('Ice Knife', ed), 3, { criaturas: ['orco'] }, () => 1);
    expect(plan.ataques).toHaveLength(1);
    // Sin los identificadores, que son al azar y pueden llevar «d6» dentro
    const golpe = JSON.stringify(plan.ataques[0].siguiente, (k, v) => (/id$/i.test(k) ? undefined : v));
    expect(golpe).toContain('1d10');
    expect(golpe).not.toContain('d6');
    const t = plan.tarjetaTras!;
    expect(t).toMatchObject({ nombre: 'Ice Knife', paso: 'salvacion', salvacion: { car: 'des' }, danoPendiente: { alSuperar: 'nada' } });
    expect(t.danoPendiente!.partes.map((x) => x.formula)).toEqual(['4d6']);
    expect(t.objetivos.map((x) => x.personajeId).sort()).toEqual(['cerca', 'orco']);
  });
});

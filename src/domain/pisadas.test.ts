import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion } from './acciones';
import { conPies, resolverAreaEnTurno, tocaAlEntrar, tocaAlLlegar, type AreaEnTurno, type Plantilla } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { prepararLanzamiento, prepararRepeticion } from './lanzamiento';
import { pendientesTurno } from './turnos';
import type { Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const AREA: Plantilla = { forma: 'circulo', c: { x: 10, y: 10 }, r: 4 };
let tarjetaPuesta: { danoPendiente?: unknown } = {};
/** Un mago lejos, un orco en (2, 9) con el turno y el conjuro puesto entre las columnas 6 y 13. */
function puesto(n: string, ed: Edicion, nivel: number, x = 2, turno = 'orco'): Estado {
  const e0 = estadoInicial();
  const mago = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [rasgoDeEntrada(fichas.find((h) => h.nombre === n && h.version === ed)!, 'h')], espaciosUsados: [], condiciones: [], efectos: [] } as unknown as Personaje;
  const e = {
    ...e0, personajes: [mago], instancias: [{ id: 'orco', nombre: 'Orco', pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 }],
    escenas: [{ id: 's', nombre: 'S', ancho: 30, alto: 30 }], mesa: { activa: 's' }, encuentro: { activo: true, ronda: 1, turno, turnoDesde: 7, orden: [{ id: 'orco', tipo: 'criatura' }, { id: 'mago', tipo: 'personaje' }] },
    fichas: [{ id: 'f', escenaId: 's', actorId: 'orco', x, y: 9 }, { id: 'g', escenaId: 's', actorId: 'mago', x: 25, y: 25 }],
  } as unknown as Estado;
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: mago.habilidades![0], nivel, objetivos: [], elegido: mago.habilidades![0].conjuro?.elige?.opciones[0], area: { escenaId: 's', plantilla: AREA, color: '#ffffff' } });
  if (!r.ok) throw new Error(r.motivo);
  tarjetaPuesta = r.plan.tarjeta!;
  expect(r.plan.tarjeta!.objetivos.filter((x) => x.personajeId !== 'mago')).toEqual([]);
  if (n === 'Spike Growth') expect(r.plan.tarjeta!.danoPendiente).toBeUndefined();
  return aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: 'x', fecha: 1, quien } as never);
}
const mover = (e: Estado, x: number, mas = {}, m = {}) => aplicarAccion(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f', x, y: 9, ...m }], ...mas, id: `m${x}`, fecha: 2, quien } as never);
const avisos = (e: Estado) => pendientesTurno(e).filter((p) => p.tipo === 'area') as unknown as AreaEnTurno[];
const efecto = (e: Estado) => e.personajes[0].efectos!.find((x) => x.area)!;

describe.each(['2014', '2024'] as const)('Spike Growth (%s): 2d4 por cada 5 pies que se anda dentro', (ed) => {
  it('no hace daño a quien está dentro sin moverse', () => {
    const e = puesto('Spike Growth', ed, 2, 9);
    expect(efecto(e).area).toMatchObject({ porPies: true, dificil: 'todos' });
    expect(avisos(e)).toEqual([]);
  });
  it('cuenta los pies al entrar y por dentro, los suma si anda más y se cobran una vez', () => {
    const e = mover(puesto('Spike Growth', ed, 2), 7);
    expect(avisos(e)).toMatchObject([{ actorId: 'orco', pies: 10 }]);
    const mas = mover(e, 8), [a] = avisos(mas);
    expect(a.pies).toBe(15);
    expect(prepararRepeticion(mas, conPies(efecto(mas), a.pies!), ['orco'])!.tarjeta.danoPendiente!.partes[0].formula).toBe('6d4');
    const cobrado = resolverAreaEnTurno(mas, 'orco', a.clave);
    expect(avisos(cobrado)).toEqual([]);
    expect(avisos(mover(cobrado, 9))).toMatchObject([{ pies: 5 }]);
  });
  it('cruzarla entera cuesta sus 40 pies; rodearla, teletransportarse o volar, nada', () => {
    const e = puesto('Spike Growth', ed, 2);
    expect(avisos(mover(e, 20))).toMatchObject([{ pies: 40 }]);
    expect(avisos(mover(e, 20, {}, { ruta: [{ x: 2, y: 20 }, { x: 20, y: 20 }] }))).toEqual([]);
    expect(avisos(mover(e, 9, { teleporta: true }))).toEqual([]);
    expect(avisos(mover(e, 9, {}, { altura: 10 }))).toEqual([]);
  });
  it('a quien empujan fuera de su turno le toca en el momento', () => {
    expect(avisos(mover(puesto('Spike Growth', ed, 2, 5, 'mago'), 7))).toMatchObject([{ actorId: 'orco', pies: 10 }]);
  });
});

describe('cruzar un área', () => {
  it('lo dice el texto de cada edición', () => {
    const t = (n: string, v: string) => tocaAlEntrar(fichas.find((x) => x.nombre === n && x.version === v)!.descripcion);
    for (const v of ['2014', '2024']) for (const n of ['Moonbeam', 'Web', 'Cloudkill', 'Insect Plague', 'Sleet Storm', 'Zone of Truth', 'Spirit Guardians', 'Grease']) expect([n, v, t(n, v)]).toEqual([n, v, true]);
    expect([t('Stinking Cloud', '2014'), t('Entangle', '2014'), t('Entangle', '2024')]).toEqual([false, false, false]);
  });
  it.each([['Moonbeam', '2014', 2], ['Moonbeam', '2024', 2], ['Web', '2014', 2], ['Web', '2024', 2]] as const)('%s (%s): quien la cruza y sale recibe el aviso una vez por turno', (n, ed, nivel) => {
    const e = mover(puesto(n, ed, nivel), 20), [a, ...mas] = avisos(e);
    expect([a, mas]).toMatchObject([{ actorId: 'orco', entra: true }, []]);
    expect(a.salvacion).toBeTruthy();
    const hecho = resolverAreaEnTurno(e, 'orco', a.clave);
    expect(avisos(mover(hecho, 9))).toEqual([]);
    expect(avisos({ ...e, encuentro: { ...e.encuentro!, turnoDesde: 8 } })).toEqual([]);
  });
  it('Snare (2014): salta al pisarla, no al ponerla', () => {
    const e = puesto('Snare', '2014', 1);
    expect(avisos(e)).toEqual([]);
    expect(avisos(mover(e, 9))).toMatchObject([{ nombre: 'Snare', entra: true, salvacion: { car: 'des' } }]);
  });
  it('a quien ya le tocó al lanzarlo no le vuelve a tocar en ese turno, y sí en el siguiente', () => {
    const e = mover(mover(puesto('Moonbeam', '2024', 2, 9, 'mago'), 20), 9);
    expect(avisos(e)).toEqual([]);
    const luego = puesto('Moonbeam', '2024', 2, 9, 'mago');
    expect(avisos(mover(mover({ ...luego, encuentro: { ...luego.encuentro!, turnoDesde: 8 } }, 20), 9))).toHaveLength(1);
  });
  it('salir de donde ya estaba no es entrar', () => {
    const e = puesto('Moonbeam', '2024', 2, 9);
    expect(avisos(mover({ ...e }, 20))).toEqual([]);
  });
});

it('un área que se queda puesta sin nadie dentro no pide tirar su daño; con alguien, sí', () => {
  const vacia = puesto('Moonbeam', '2024', 2, 2);
  expect(efecto(vacia).area!.dano).toBeTruthy();
  expect(tarjetaPuesta.danoPendiente).toBeUndefined();
  const mago = { ...vacia.personajes[0], efectos: [], espaciosUsados: [] }, e = { ...vacia, personajes: [mago] };
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: mago.habilidades![0], nivel: 2, objetivos: [], criaturas: ['orco'], area: { escenaId: 's', plantilla: AREA, color: '#ffffff' } });
  expect(r.ok && r.plan.tarjeta!.danoPendiente).toBeTruthy();
});

it.each(['2014', '2024'] as const)('Grease (%s): terreno difícil, y quien entra salva o cae derribado', (ed) => {
  const e = mover(puesto('Grease', ed, 1), 9), [a] = avisos(e);
  expect(efecto(e).area).toMatchObject({ dificil: 'todos', cruzar: true, cuando: 'fin' });
  expect(a).toMatchObject({ entra: true, salvacion: { car: 'des' } });
  expect(JSON.stringify(prepararRepeticion(e, efecto(e), ['orco'])!.tarjeta.objetivos[0].pendiente)).toContain('Derribado');
});

describe('un área que se mueve encima de alguien', () => {
  const llega = (n: string, v: string) => tocaAlLlegar(fichas.find((x) => x.nombre === n && x.version === v)!.descripcion);
  it('la mayoría, solo en 2024: lo dice su texto', () => {
    for (const n of ['Spirit Guardians', 'Moonbeam', 'Cloudkill', 'Cloud of Daggers', 'Incendiary Cloud', 'Conjure Woodland Beings', 'Conjure Celestial', 'Lightning Ring', 'Dirge', 'Doomtide', 'Cacophonic Shield', "Yolande's Regal Presence"]) expect([n, llega(n, '2024')]).toEqual([n, true]);
    for (const n of ['Spirit Guardians', 'Moonbeam', 'Cloudkill', 'Cloud of Daggers']) expect([n, llega(n, '2014')]).toEqual([n, false]);
    expect(llega('Whirlwind', '2014')).toBe(true);
  });
  const mueve = (e: Estado, x: number) => aplicarAccion(e, { tipo: 'mover-area', actorId: 'mago', efectoId: efecto(e).id, plantilla: { ...AREA, c: { x, y: 10 } }, id: `a${x}`, fecha: 3, quien } as never);
  it('Moonbeam (2024): a quien le cae encima le toca una vez en ese turno; en 2014, no', () => {
    const e = puesto('Moonbeam', '2024', 2, 2, 'mago'), ya = mueve(e, 4), [a, ...mas] = avisos(ya);
    expect([a, mas]).toMatchObject([{ actorId: 'orco', entra: true, salvacion: { car: 'con' } }, []]);
    const hecho = resolverAreaEnTurno(ya, 'orco', a.clave);
    expect(avisos(mueve(mueve(hecho, 10), 4))).toEqual([]);
    expect(avisos(mueve(puesto('Moonbeam', '2014', 2, 2, 'mago'), 4))).toEqual([]);
    expect(avisos(mueve(puesto('Moonbeam', '2024', 2, 9, 'mago'), 11))).toEqual([]);
  });
  it('Spirit Guardians (2024): al andar quien la lleva, a los enemigos por los que pasa', () => {
    const e0 = puesto('Spirit Guardians', '2024', 3, 9, 'mago');
    const e = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, efectos: p.efectos!.map((ef) => (ef.area ? { ...ef, area: { ...ef.area, sigue: true as const, yaDentro: [], plantilla: { forma: 'circulo' as const, c: { x: 25.5, y: 25.5 }, r: 3 } } } : ef)) })) };
    const anda = (x: number, y: number, mas = {}) => aplicarAccion(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'g', x, y, ruta: [{ x: 25, y: 9 }] }], ...mas, id: 'g', fecha: 3, quien } as never);
    expect(avisos(anda(12, 9))).toMatchObject([{ actorId: 'orco', entra: true }]);
    expect(avisos(anda(0, 9))).toHaveLength(1);
    expect(avisos(anda(20, 9))).toEqual([]);
  });
});

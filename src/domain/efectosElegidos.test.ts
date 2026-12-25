// Los rasgos que se eligen cada vez y los que se pagan con ki, Inspiración o Canalizar divinidad (efectosElegidos.ts), con el
// texto del compendio de su edición y personajes con los rasgos reales.

import { describe, expect, it } from 'vitest';
import { atajosDano } from './atajosDano';
import { cambiarAutomatismo } from './automatismos';
import { REGLAS_ELEGIDAS } from './efectosElegidos';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { ajusteDanoConjuro } from './pasivasDote';
import { furtivoAstuto } from './pasivasClase';
import { pasivasDe } from './pasivas';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { FURIA } from './reglas';
import { respuestaDeRasgo } from './respuestasRasgo';
import type { Estado, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
function de(sub: string, nivel: number, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = con({ ...heroe(c.id, nivel, `subclase:${sub}`), objetos: [] }, cambios);
  const bicho = { id: 'c1', nombre: 'c1', tipo: 'Humanoide', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] };
  const x = {
    ...e, bestiario: [bicho] as unknown as Estado['bestiario'],
    instancias: ['a', 'b'].map((id) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12 })) as unknown as Instancia[],
  } as Estado;
  return cambiarAutomatismo(ajustarUsosPorNivel(x, yo(x).id), 'cadaUnoSuSalvacion', false);
}
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre.replace(/^Channel Divinity: /, '').startsWith(nombre))!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const furioso = { efectos: [{ id: 'f', nombre: FURIA, modificadores: [], duracion: { tipo: 'indefinida' } }] } as Partial<Personaje>;
/** Lo usa: los d20 sacan 1 (quien salva, falla) y los demás dados, 3. */
const usa = (e: Estado, nombre: string, opcion: string, mas: object = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion, ...mas }, {}, (c) => (c === 20 ? 1 : Math.min(3, c)));
  if (!r.ok) throw new Error(r.motivo);
  return aplicarRasgo(e, r.plan);
};
const bicho = (e: Estado, id = 'a') => e.instancias!.find((i) => i.id === id)!;

it('cada regla es de un rasgo que existe en su edición', () => {
  const nombres = clases.flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)].map((r) => ({ v: c.version, n: r.nombre.toLowerCase().replace(/^channel divinity: /, '') })));
  for (const r of REGLAS_ELEGIDAS) expect(nombres.some((x) => r.nombre.test(x.n) && (!r.ed || r.ed === x.v)), String(r.nombre)).toBe(true);
});

describe('[2024] Golpe astuto', () => {
  const cd = (e: Estado) => 8 + hoja(e, yo(e)).competencia.total + hoja(e, yo(e)).mod.des;
  it('Poison: «Constitution saving throw… Poisoned condition for 1 minute», y repite', () => {
    const e = de('rogue-thief-2024', 5);
    expect(receta(e, 'Cunning Strike').opciones!.find((o) => o.id === 'poison')).toMatchObject({ salvacion: { car: 'con', cd: cd(e) }, repiteSalvacion: true });
    const r = usa(e, 'Cunning Strike', 'poison', { criaturas: ['a'] });
    expect(JSON.stringify(bicho(r).condiciones)).toContain('Envenenado');
    expect(bicho(r).pvActual).toBe(90);
  });
  it('Envenom Weapons (asesino, 13): «also takes 2d6 Poison damage whenever it fails»', () => {
    expect(bicho(usa(de('rogue-assassin-2024', 13), 'Cunning Strike', 'poison', { criaturas: ['a'] })).pvActual).toBe(84);
    expect(receta(de('rogue-assassin-2024', 12), 'Cunning Strike').opciones![0].dados).toBeUndefined();
  });
  it('Trip, Withdraw y los de Devious Strikes', () => {
    const e = de('rogue-thief-2024', 14);
    expect(JSON.stringify(bicho(usa(e, 'Cunning Strike', 'trip', { criaturas: ['a'] })).condiciones)).toContain('Derribado');
    expect(receta(e, 'Cunning Strike').opciones!.find((o) => o.id === 'withdraw')).toMatchObject({ mueve: Math.floor(hoja(e, yo(e)).velocidad.caminar.total / 2), sinAccion: true });
    expect(JSON.stringify(bicho(usa(e, 'Devious Strikes', 'knock-out', { criaturas: ['a'] })).condiciones)).toContain('Inconsciente');
    expect(JSON.stringify(bicho(usa(e, 'Devious Strikes', 'obscure', { criaturas: ['a'] })).condiciones)).toContain('Cegado');
    expect(JSON.stringify(bicho(usa(e, 'Devious Strikes', 'daze', { criaturas: ['a'] })).efectos)).toContain('Atontado');
  });
  it('el Ataque furtivo se ofrece con los dados que quedan: uno menos, y dos, tres o seis más adelante', () => {
    const dados = (n: number) => furtivoAstuto(yo(de('rogue-thief-2024', n)), '2024').map((x) => x.dado);
    expect(dados(4)).toEqual([]);
    expect(dados(5)).toEqual(['2d6']);
    expect(dados(11)).toEqual(['5d6', '4d6']);
    expect(dados(14)).toEqual(['6d6', '5d6', '4d6', '1d6']);
    expect(furtivoAstuto(yo(de('rogue-thief', 14)), '2014')).toEqual([]);
  });
});

describe('Open Hand Technique', () => {
  it.each([['2014', 'monk-open-hand'], ['2024', 'monk-open-hand-2024']])('[%s] derriba, empuja 15 pies o le quita los ataques de oportunidad', (_ed, sub) => {
    const e = de(sub, 5), h = hoja(e, yo(e)), cd = 8 + h.competencia.total + h.mod.sab;
    expect(receta(e, 'Open Hand').opciones!.map((o) => [o.id, o.salvacion?.car, o.salvacion?.cd, o.empuje?.pies])).toEqual([['derribar', 'des', cd, undefined], ['empujar', 'fue', cd, 15], ['confundir', undefined, undefined, undefined]]);
    const r = usa(e, 'Open Hand', 'derribar', { criaturas: ['a'] });
    expect(JSON.stringify(bicho(r).condiciones)).toContain('Derribado');
    expect(yo(r).habilidades).toEqual(yo(e).habilidades);
    expect(bicho(usa(e, 'Open Hand', 'confundir', { criaturas: ['a'] })).efectos![0].modificadores[0].objetivo).toBe('sinOportunidad');
  });
});

describe('Bárbaro de 2014', () => {
  it('Wild Surge: solo en Furia, y lo que dura se va con ella', () => {
    expect(receta(de('barbarian-wild-magic-tce', 5), 'Wild Surge').bloqueo).toBe('Solo en Furia');
    const e = de('barbarian-wild-magic-tce', 5, furioso);
    expect(bicho(usa(e, 'Wild Surge', 'zarcillos', { criaturas: ['a', 'b'] }), 'b').pvActual).toBe(87);
    const rayo = usa(e, 'Wild Surge', 'rayo', { criaturas: ['a'] });
    expect(bicho(rayo).pvActual).toBe(87);
    expect(JSON.stringify(bicho(rayo).condiciones)).toContain('Cegado');
    const luces = usa(e, 'Wild Surge', 'luces');
    expect(hoja(luces, yo(luces)).ca.total).toBe(hoja(e, yo(e)).ca.total + 1);
    expect(yo(luces).efectos!.find((x) => x.nombre === 'Luces protectoras')!.mientras).toBe(FURIA);
    expect(receta(de('barbarian-wild-magic-tce', 10, furioso), 'Unstable Backlash').opciones).toHaveLength(10);
  });
  it('Bolstering Magic: «roll a d3 whenever making an attack roll or an ability check», con uno de sus usos', () => {
    const e = de('barbarian-wild-magic-tce', 6), r = usa(e, 'Bolstering Magic', 'd3', { objetivoId: yo(e).id });
    expect(yo(r).efectos!.at(-1)!.modificadores.map((m) => m.objetivo)).toEqual(['ataque', 'pruebas:todas']);
    expect(rasgo(r, 'Bolstering Magic').usos).toBe(rasgo(r, 'Bolstering Magic').usosMax! - 1);
  });
  it('Infectious Fury: salva SAB o 2d12 psíquico, con uno de sus usos', () => {
    const e = de('barbarian-beast-tce', 10, furioso), r = usa(e, 'Infectious Fury', 'psiquico', { criaturas: ['a'] });
    expect(bicho(r).pvActual).toBe(84);
    expect(rasgo(r, 'Infectious Fury').usos).toBe(3);
  });
});

describe('Bardo', () => {
  it('Blade Flourish: gasta la Inspiración, hace daño y Defensive lo suma a su CA', () => {
    const e = de('bard-swords-xge', 5), r = usa(e, 'Blade Flourish', 'defensive', { criaturas: ['a'] });
    expect(bicho(r).pvActual).toBe(87);
    expect(hoja(r, yo(r)).ca.total).toBe(hoja(e, yo(e)).ca.total + 3);
    expect(rasgo(r, 'Bardic Inspiration').usos).toBe(rasgo(r, 'Bardic Inspiration').usosMax! - 1);
    expect(bicho(usa(e, 'Blade Flourish', 'slashing', { criaturas: ['a', 'b'] }), 'b').pvActual).toBe(87);
  });
  it("[2024] Moon's Inspiration: Eclipse no gasta más; Vitalidad, una; con Eventide's Splendor, 1d6 gratis", () => {
    const e = con(de('bard-moon-2024-frhof', 14), { pvActual: 10 }), quedan = (x: Estado) => rasgo(x, 'Bardic Inspiration').usos ?? rasgo(x, 'Bardic Inspiration').usosMax;
    const eclipse = usa(e, "Moon's Inspiration", 'eclipse');
    expect(quedan(eclipse)).toBe(quedan(e));
    expect(JSON.stringify(yo(eclipse).condiciones)).toContain('Invisible');
    const vital = usa(e, "Moon's Inspiration", 'vitalidad', { objetivoId: yo(e).id });
    expect(quedan(vital)).toBe(quedan(e)! - 1);
    expect(yo(vital).pvActual).toBe(13);
    expect(hoja(vital, yo(vital)).velocidad.caminar.total).toBe(hoja(e, yo(e)).velocidad.caminar.total + 10);
    expect(quedan(usa(e, "Moon's Inspiration", 'vitalidad-gratis', { objetivoId: yo(e).id }))).toBe(quedan(e));
    expect(receta(de('bard-moon-2024-frhof', 3), "Moon's Inspiration").opciones!.map((o) => o.id)).toEqual(['eclipse', 'vitalidad']);
  });
});

it('[2014] Lunar Phenomenon: cada fase, una vez por descanso largo', () => {
  const e = de('sorcerer-lunar-dsotdq', 18), r = usa(e, 'Lunar Phenomenon', 'nueva', { criaturas: ['a'] });
  expect(bicho(r).pvActual).toBe(81);
  expect(bicho(r).efectos![0].modificadores[0].objetivo).toBe('velocidadCero');
  const o = (id: string) => receta(r, 'Lunar Phenomenon').opciones!.find((x) => x.id === id)!;
  expect([o('nueva').bloqueo, o('llena').bloqueo]).toEqual([expect.stringContaining('descanso largo'), undefined]);
});

describe('Lo que se paga con ki o con Canalizar divinidad', () => {
  const tirada = (arma: string, tipo: string, valor: number) => ({
    entradaId: 'x', de: 'p', t: { id: 't', nombre: '', fecha: 0, dados: [{ tipo: 'd8', valor }], modificador: 0, motivo: `${arma} · daño ${tipo}` },
  }) as unknown as Parameters<typeof atajosDano>[2];
  const conjuro = (nombre: string) => ({ id: 'cj', nombre, tipo: 'conjuro', conjuro: { nivel: 1 } }) as unknown as NonNullable<Personaje['habilidades']>[number];

  it('[2014] Radiant Sun Bolt: un ataque a 30 pies con DES y el dado de Artes marciales, y dos más por 1 de ki', () => {
    const e = de('monk-sun-soul-xge', 5), h = hoja(e, yo(e)), rayo = h.naturales!.find((a) => a.objeto.nombre === 'Rayo solar')!;
    expect(rayo).toMatchObject({ dado: '1d6', tipo: 'radiante', car: 'des', ranura: 'distancia', bono: { total: h.mod.des + h.competencia.total } });
    expect(receta(e, 'Radiant Sun Bolt')).toMatchObject({ paga: { coste: 1 }, opciones: [{ ataques: 2, recurso: 'adicional' }] });
  });
  it('[2014] Destructive Wrath: relámpago o trueno al máximo, antes de lanzar o ya tirado', () => {
    const e = con(de('cleric-tempest', 5), {}), p = yo(e), q = { ...p, habilidades: [...p.habilidades!, conjuro('Chispa')] };
    const e2 = con(e, q), c = (tipo: string, valor = 3) => ({ ...tirada('Chispa', tipo, valor), de: p.id });
    expect(atajosDano(e2, yo(e2), c('trueno'))[0]).toMatchObject({ nombre: 'Channel Divinity: Destructive Wrath', uso: { gastos: [{ tipo: 'usos' }] } });
    expect(atajosDano(e2, yo(e2), c('trueno'))[0].ajuste(0)).toMatchObject({ tipo: 'sumar', n: 5 });
    expect(atajosDano(e2, yo(e2), c('fuego'))).toEqual([]);
    expect(atajosDano(e2, yo(e2), c('trueno', 8))).toEqual([]);
    const r = usa(e, 'Destructive Wrath', 'usar');
    expect(ajusteDanoConjuro(yo(r), 'relámpago')?.minimo).toBeGreaterThan(12);
    expect(ajusteDanoConjuro(yo(r), 'fuego')).toBeUndefined();
  });
  it('[2014] One with the Blade: +1 dado marcial por 1 de ki; Spell Bombardment: otro dado si uno saca su máximo', () => {
    const m = de('monk-kensei-xge', 6);
    expect(receta(m, 'One with the Blade').opciones![0]).toMatchObject({ dados: '1d6', unaVez: 'turno', marca: true });
    const s = de('sorcerer-wild', 18), e = con(s, { habilidades: [...yo(s).habilidades!, conjuro('Bola')] }), c = (v: number) => ({ ...tirada('Bola', 'fuego', v), de: yo(s).id });
    expect(atajosDano(e, yo(e), c(8))[0]).toMatchObject({ nombre: 'Spell Bombardment', seleccion: { d8: 1 } });
    expect(atajosDano(e, yo(e), c(7))).toEqual([]);
  });
  it('[2014, Tasha] Magical Guidance: repite una prueba por un punto', () => {
    const e = de('sorcerer-draconic', 5), h = { id: 'mg', nombre: 'Magical Guidance', tipo: 'clase' } as NonNullable<Personaje['habilidades']>[number];
    expect(respuestaDeRasgo(e, yo(e), h, { ...tirada('Sigilo', '', 3), de: yo(e).id })).toMatchObject({ m: { tirada: 'prueba', pieza: 'repetir' }, gastos: [{ n: 1 }] });
  });
});

it('[2024] Empowered Strikes: los golpes sin armas, de fuerza o del tipo de siempre', () => {
  const e = de('monk-open-hand-2024', 6), sin = con(e, { pasivas: { 'golpe-fuerza': false } });
  expect([hoja(e, yo(e)).desarmado.tipo, hoja(sin, yo(sin)).desarmado.tipo, hoja(de('monk-open-hand-2024', 5), yo(de('monk-open-hand-2024', 5))).desarmado.tipo]).toEqual(['fuerza', 'contundente', 'contundente']);
  expect(pasivasDe(e, yo(e)).map((x) => x.id)).toContain('golpe-fuerza');
});

it('las demás: cada una con lo que dice su texto', () => {
  const op = (sub: string, n: number, nombre: string, id?: string) => { const l = receta(de(sub, n), nombre).opciones!; return id ? l.find((o) => o.id === id) : l[0]; };
  expect(op('ranger-gloom-stalker-2024', 11, "Stalker's Flurry", 'miedo')).toMatchObject({ salvacion: { car: 'sab' }, condicion: 'Asustado', varias: true });
  expect(op('ranger-gloom-stalker-2024', 11, "Stalker's Flurry", 'otro-golpe')).toMatchObject({ ataques: 1 });
  expect(op('paladin-noble-genies-2024-frhof', 15, 'Elemental Rebuke', 'fuego')).toMatchObject({ salvacion: { car: 'des', exito: 'mitad de daño' }, etiqueta: 'fuego', coste: 0 });
  expect(op('wizard-graviturgy-egw', 6, 'Gravity Well')).toMatchObject({ marca: true, empuje: { pies: 5, libre: true } });
  expect(op('sorcerer-storm-xge', 7, 'Heart of the Storm')).toMatchObject({ dados: '3', etiqueta: 'relámpago', varias: true, radio: 10 });
  expect(op('fighter-banneret-2024-frhof', 10, 'Rallying Surge')).toMatchObject({ objetivos: 'otro' });
  expect(op('cleric-arcana-scag', 6, 'Spell Breaker')).toMatchObject({ bloqueo: expect.any(String) });
  expect(op('bard-moon-2024-frhof', 6, 'Blessing of Moonlight')).toMatchObject({ id: 'brillar' });
});

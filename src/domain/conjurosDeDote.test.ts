// Lo que una dote cambia en el conjuro que da o en cómo se paga (conjurosDeDote.ts, pagosDote.ts). Cada caso cita su texto.
import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import { cdPorDano } from './automatizacion';
import { rasgoDeEntrada, type EntradaConjuro, type EntradaDote } from './compendio';
import { opcionesDe } from './conjuros';
import { conjurosAlDia } from './conjurosOtorgados';
import { concentracionDe } from './uso';
import { con, dote, enFicha, entradaDote, opcion, usar, yo } from './dotePrueba';
import { eleccionesDeRaza, esDelDescanso } from './elegirRaza';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { alcanceConDotes } from './pasivasDote';
import { pagoDeConjuro } from './reacciones';
import type { Estado, HabilidadPj } from './tipos';

const conj = (hechizos as unknown as EntradaConjuro[]).filter((x) => x.version === '2024');
const conjuro = (n: string, mas: Partial<HabilidadPj> = {}): HabilidadPj => ({ ...rasgoDeEntrada(conj.find((x) => x.nombre === n)!, `cj-${n}`), preparado: true, ...mas });
/** Un personaje de 2024 con esa dote y los conjuros que da, como los pone la ficha. */
const conSuyos = (nombre: string, o: Parameters<typeof con>[2] = {}): Estado => {
  const e = con(nombre, '2024', o);
  let n = 0;
  return { ...e, personajes: [conjurosAlDia(yo(e), dotes as unknown as EntradaDote[], conj, () => `n${n++}`), ...e.personajes.slice(1)] };
};
const suyo = (e: Estado, n: string) => yo(e).habilidades!.find((h) => h.conjuro && h.nombre === n)!;
const ops = (e: Estado, n: string) => opcionesDe(yo(e), suyo(e, n), [], '2024');
const lanza = (e: Estado, n: string, el: object = {}): Estado => {
  const h = suyo(e, n), r = prepararLanzamiento(e, { lanzadorId: yo(e).id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(e, r.plan);
};

describe('Potent Dragonmark [EFA 2024]', () => {
  const marca = (o = {}) => conSuyos('Potent Dragonmark', { clase: 'cleric', otras: [{ ...enFicha('Mark of Scribing', '2024'), id: 'marca' }], ...o });

  it('«You always have the spells on your Spells of the Mark list prepared»: hasta el nivel de su espacio', () => {
    const de = (nivel: number) => yo(marca({ nivel })).habilidades!.filter((h) => h.origen === entradaDote('Potent Dragonmark', '2024').id);
    expect(de(5).map((h) => h.nombre).sort()).toEqual(['Animal Messenger', 'Command', 'Illusory Script', 'Sending', 'Silence', 'Tongues']);
    expect(de(5).every((h) => h.preparado)).toBe(true);
    expect(de(10).map((h) => h.nombre)).toEqual(expect.arrayContaining(['Arcane Eye', 'Confusion', 'Dream']));
  });

  it('volver a abrir la ficha no los repite, y sin marca no pone ninguno', () => {
    const e = marca();
    const otra = conjurosAlDia(yo(e), dotes as unknown as EntradaDote[], conj, () => 'x');
    expect(otra.habilidades!.map((h) => h.id)).toEqual(yo(e).habilidades!.map((h) => h.id));
    expect(conjurosAlDia(otra, dotes as unknown as EntradaDote[], conj, () => 'x')).toBe(otra);
    expect(yo(conSuyos('Potent Dragonmark')).habilidades!.filter((h) => h.conjuro)).toEqual([]);
  });

  it('su espacio: «half your level (round up)», solo para los de la marca, y se gasta', () => {
    const e = marca({ otras: [{ ...enFicha('Mark of Scribing', '2024'), id: 'marca' }, conjuro('Bless')] });
    expect(ops(e, 'Command')).toContainEqual({ nivel: 3, pacto: false, libres: 1, dote: 'marca' });
    expect(ops(e, 'Comprehend Languages').some((o) => o.dote === 'marca')).toBe(true);
    expect(ops(e, 'Bless').some((o) => o.dote)).toBe(false);
    const luego = lanza(e, 'Command', { nivel: 3, dote: 'marca', criaturas: ['i1'], modo: 'Quieto' });
    expect(dote(luego).usos).toBe(0);
    expect(yo(luego).espaciosUsados ?? []).toEqual(yo(e).espaciosUsados ?? []);
    expect(ops(luego, 'Command').some((o) => o.dote)).toBe(false);
  });

  it('también paga una reacción: el Shield de la marca del centinela', () => {
    const e = conSuyos('Potent Dragonmark', { clase: 'fighter', otras: [{ ...enFicha('Mark of Sentinel', '2024'), id: 'marca' }] });
    const h = { ...suyo(e, 'Shield'), usos: 0 };
    expect(pagoDeConjuro(yo(e), h, [], '2024')).toMatchObject({ dote: 'marca', nivel: 3 });
  });
});

describe('Ritual Caster [XPHB 2024], Quick Ritual', () => {
  it('«using its regular casting time… doesn\'t require a spell slot», una vez por descanso largo y solo si está preparado', () => {
    const e = con('Ritual Caster', '2024', { otras: [conjuro('Detect Magic')] });
    expect(dote(e)).toMatchObject({ usosMax: 1, recarga: 'Descanso largo' });
    expect(ops(e, 'Detect Magic').map((o) => o.dote ?? (o.ritual ? 'normal' : ''))).toEqual(expect.arrayContaining(['ritual', 'normal']));
    const luego = lanza(e, 'Detect Magic', { nivel: 1, dote: 'ritual' });
    expect(ops(luego, 'Detect Magic').map((o) => o.dote)).toEqual([undefined]);
    const mago = con('Ritual Caster', '2024', { clase: 'wizard', otras: [conjuro('Detect Magic', { preparado: false })] });
    expect(ops(mago, 'Detect Magic').some((o) => o.dote)).toBe(false);
  });
  it('[2014] no lo tiene', () => {
    expect(ops(con('Ritual Caster', '2014', { otras: [conjuro('Detect Magic')] }), 'Detect Magic').some((o) => o.dote)).toBe(false);
  });
});

describe('Concentración', () => {
  it('Child of the Sun: el daño no rompe Faerie Fire lanzado sin espacio; con espacio, sí puede', () => {
    const e = conSuyos('Child of the Sun', { clase: 'druid' });
    expect(cdPorDano(lanza(e, 'Faerie Fire', { gratis: true, criaturas: ['i1'] }), yo(e).id, 10)).toBeUndefined();
    expect(cdPorDano(lanza(e, 'Faerie Fire', { criaturas: ['i1'] }), yo(e).id, 10)).toBe(10);
  });
  it('Boon of Revelry: «taking damage doesn\'t break your Concentration on it», siempre', () => {
    const e = conSuyos('Boon of Revelry', { nivel: 20, clase: 'bard' });
    expect(cdPorDano(lanza(e, "Otto's Irresistible Dance", { criaturas: ['i1'] }), yo(e).id, 30)).toBeUndefined();
  });
  it('Enclave Magic: Beast Sense sin espacio no se concentra; con espacio, sí', () => {
    const e = conSuyos('Enclave Magic', { clase: 'druid' });
    expect(concentracionDe(lanza(e, 'Beast Sense', { gratis: true, objetivos: [yo(e).id] }), yo(e).id)).toBeNull();
    expect(concentracionDe(lanza(e, 'Beast Sense', { objetivos: [yo(e).id] }), yo(e).id)).toBe('Beast Sense');
  });
});

describe('Alcance y objetivos', () => {
  const alc = { tipo: 'distancia', pies: 30 };
  it('Telekinetic: Mage Hand +30 pies; en 2014, solo si ya lo sabía', () => {
    const en = (ed: '2014' | '2024', origen?: string) => alcanceConDotes(yo(con('Telekinetic', ed)), ed, { nombre: 'Mage Hand', origen }, alc).pies;
    expect(en('2024', 'dote:telekinetic-2024')).toBe(60);
    expect(en('2014', 'dote:telekinetic-tce')).toBe(30);
    expect(en('2014')).toBe(60);
  });
  it('Greater Mark of Finding: Hunter\'s Mark sin espacio, el doble de lejos y sin invisibilidad; con espacio, igual que siempre', () => {
    const e = conSuyos('Greater Mark of Finding', { clase: 'ranger', otras: [{ ...enFicha('Mark of Finding', '2024'), id: 'marca' }] });
    const h = suyo(e, "Hunter's Mark"), pies = (g?: boolean) => alcanceConDotes(yo(e), '2024', h, { tipo: 'distancia', pies: 90 }, g).pies;
    expect([pies(true), pies()]).toEqual([180, 90]);
    const marcado = (el: object) => lanza(e, "Hunter's Mark", { criaturas: ['i1'], ...el }).instancias!.find((x) => x.id === 'i1')!.efectos?.some((x) => x.contra?.sinInvisible) ?? false;
    expect(marcado({ gratis: true })).toBe(true);
    expect(marcado({})).toBe(false);
  });
  it('Mark of Handling: Animal Friendship con una monstruosidad de Inteligencia 3 o menos, desde nivel 3', () => {
    const e0 = conSuyos('Mark of Handling', { clase: 'ranger' });
    const e = (int: number, x = e0): Estado => ({ ...x, bestiario: x.bestiario!.map((c) => ({ ...c, tipo: 'Monstruosidad', caracteristicas: { ...c.caracteristicas!, int } })) });
    const rechaza = (x: Estado) => { const h = suyo(x, 'Animal Friendship'); const r = prepararLanzamiento(x, { lanzadorId: yo(x).id, hechizo: h, nivel: 1, gratis: true, objetivos: [], criaturas: ['i1'] }, () => 1); return r.ok && /No le afecta/.test(JSON.stringify(r.plan)); };
    expect(rechaza(e(3))).toBe(false);
    expect(rechaza(e(8))).toBe(true);
    expect(rechaza(e(3, conSuyos('Mark of Handling', { clase: 'ranger', nivel: 2 })))).toBe(true);
  });
});

describe('Healer [PHB 2014] y los familiares', () => {
  it('«When you use a healer\'s kit to stabilize a dying creature, that creature also regains 1 hit point»', () => {
    const e0 = con('Healer', '2014'), aliado = e0.personajes[1].id;
    const caido: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === aliado ? { ...p, pvActual: 0 } : p)) };
    expect(usar(caido, 'estabilizar', { objetivoId: aliado }).personajes[1].pvActual).toBe(1);
    expect(() => usar({ ...e0, personajes: e0.personajes.map((p) => (p.id === aliado ? { ...p, pvActual: 3 } : p)) }, 'estabilizar', { objetivoId: aliado })).toThrow(/no está a 0 PV/);
  });
  it('Elemental Familiar: se elige en la ficha cuando se quiera y el estallido lleva ese daño', () => {
    const e = con('Elemental Familiar', '2024', { mas: { opcionElegida: 'Frío' } });
    expect(eleccionesDeRaza(yo(e), dote(e))[0]).toMatchObject({ cuantas: 1, elegidas: ['Frío'] });
    expect(esDelDescanso(dote(e))).toBe(false);
    expect(opcion(e).etiqueta).toBe('frío');
  });
});

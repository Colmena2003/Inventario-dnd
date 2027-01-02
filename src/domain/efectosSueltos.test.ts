// Los rasgos que solo dejaban su texto (efectosSueltos.ts), con el texto de su edición, y el Ataque furtivo del espadachín y
// del inquisitivo (furtivo.ts).

import { describe, expect, it } from 'vitest';
import { adicionalDe, piesAyuda } from './accionesComunes';
import { atajosPara } from './atajosTirada';
import { PERSPICAZ, REGLAS_SUELTAS } from './efectosSueltos';
import type { Ficha } from './fichas';
import { motivoFurtivo } from './furtivo';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { lemaDeRasgo } from './misReacciones';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Tirada } from './dados';
import type { Estado, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0], amigo = (e: Estado) => e.personajes[1];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
function de(sub: string, nivel: number, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = con({ ...heroe(c.id, nivel, `subclase:${sub}`), objetos: [] }, cambios);
  return ajustarUsosPorNivel(e, yo(e).id);
}
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre === nombre)!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const usa = (e: Estado, nombre: string, opcion?: string, mas: object = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion, ...mas }, {}, () => 4);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarRasgo(e, r.plan) };
};
const quedan = (e: Estado, nombre: string) => rasgo(e, nombre).usos ?? rasgo(e, nombre).usosMax;

/** El personaje en la casilla 0 y lo demás donde se diga: criaturas, y «amigo» para otro personaje. */
function enMapa(e: Estado, casillas: Record<string, number>, instancias: Partial<Instancia>[] = []): Estado {
  const f = (actorId: string, x: number) => ({ id: `f-${actorId}`, actorId, escenaId: 's', x, y: 0 }) as unknown as Ficha;
  return {
    ...e, escenas: [{ id: 's', nombre: 's', ancho: 40, alto: 10 }] as unknown as Estado['escenas'], mesa: { activa: 's' } as Estado['mesa'],
    bestiario: [{ id: 'c1', nombre: 'c1', tipo: 'Humanoide', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: Object.keys(casillas).filter((k) => k !== 'amigo').map((id) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12, ...instancias.find((x) => x.id === id) })) as unknown as Instancia[],
    fichas: [f(yo(e).id, 0), ...Object.entries(casillas).map(([k, x]) => f(k === 'amigo' ? amigo(e).id : k, x))],
  } as Estado;
}

it('cada regla es de un rasgo que existe en su edición', () => {
  const nombres = clases.flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)].map((r) => ({ v: c.version, n: r.nombre.toLowerCase().replace(/^channel divinity: /, '') })));
  for (const r of REGLAS_SUELTAS) expect(nombres.some((x) => r.nombre.test(x.n) && (!r.ed || r.ed === x.v)), String(r.nombre)).toBe(true);
});

describe('Experimental Elixir', () => {
  it('[2014] uno, dos desde el 6 y tres desde el 15; cura 2d4 + INT y los demás dejan su efecto', () => {
    expect([3, 6, 15].map((n) => receta(de('artificer-alchemist-tce', n), 'Experimental Elixir').usos?.max)).toEqual([1, 2, 3]);
    const e = de('artificer-alchemist-tce', 6);
    const a = usa(e, 'Experimental Elixir', 'curacion', { objetivoId: amigo(e).id });
    expect(a.plan.formula).toBe('2d4+3');
    const ca = hoja(e, amigo(e)).ca.total, b = usa(a.e, 'Experimental Elixir', 'resistencia', { objetivoId: amigo(e).id }).e;
    expect(hoja(b, amigo(b)).ca.total).toBe(ca + 1);
    expect(quedan(b, 'Experimental Elixir')).toBe(0);
    expect(prepararRasgo(b, { personajeId: yo(b).id, habilidadId: rasgo(b, 'Experimental Elixir').id, opcion: 'vuelo' }).ok).toBe(false);
  });
  it('un espacio de conjuro devuelve un elixir, y la tabla no gasta ninguno', () => {
    const e = usa(de('artificer-alchemist-tce', 6), 'Experimental Elixir', 'rapidez').e;
    expect(quedan(usa(e, 'Experimental Elixir', 'tabla').e, 'Experimental Elixir')).toBe(1);
    const x = usa(e, 'Experimental Elixir', 'crear').e;
    expect(quedan(x, 'Experimental Elixir')).toBe(2);
    expect(yo(x).espaciosUsados?.[0]).toBe(1);
  });
  it('[2024] dos, tres, cuatro y cinco, y mejoran en los niveles 9 y 15', () => {
    expect([3, 5, 9, 15].map((n) => receta(de('artificer-alchemist-2024-efa', n), 'Experimental Elixir').usos?.max)).toEqual([2, 3, 4, 5]);
    const e = de('artificer-alchemist-2024-efa', 15), v = hoja(e, yo(e)).velocidad.caminar.total;
    expect(usa(e, 'Experimental Elixir', 'curacion').plan.formula).toBe('4d8+3');
    const x = usa(usa(e, 'Experimental Elixir', 'rapidez').e, 'Experimental Elixir', 'vuelo').e;
    expect(hoja(x, yo(x)).velocidad.caminar.total).toBe(v + 20);
    expect(hoja(x, yo(x)).velocidad.volar!.total).toBeGreaterThanOrEqual(30);
  });
});

describe('volver de 0 PV', () => {
  it('[2014] Strength of the Grave: la salvación no gasta el uso; superarla sí, y deja 1 PV', () => {
    expect(prepararRasgo(de('sorcerer-shadow-xge', 5), { personajeId: yo(de('sorcerer-shadow-xge', 5)).id, habilidadId: rasgo(de('sorcerer-shadow-xge', 5), 'Strength of the Grave').id, opcion: 'salvar' }).ok).toBe(false);
    const e = de('sorcerer-shadow-xge', 5, { pvActual: 0 });
    const a = usa(e, 'Strength of the Grave', 'salvar');
    expect(a.plan.gasta).toBe(0);
    const b = usa(a.e, 'Strength of the Grave', 'levantarse').e;
    expect([yo(b).pvActual, quedan(b, 'Strength of the Grave')]).toEqual([1, 0]);
  });
  it('[2024] Power of Shadow: CAR + nivel de hechicero', () => {
    const e = usa(de('sorcerer-shadow-2024-rhw', 7, { pvActual: 0 }), 'Power of Shadow', 'levantarse').e;
    expect(yo(e).pvActual).toBe(3 + 7);
  });
  it('Soul of Artifice: 1 PV en 2014 y 20 por objeto en 2024', () => {
    expect(yo(usa(de('artificer-alchemist-tce', 20, { pvActual: 0 }), 'Soul of Artifice').e).pvActual).toBe(1);
    expect(yo(usa(de('artificer-alchemist-2024-efa', 20, { pvActual: 0 }), 'Soul of Artifice', 'deshacer-2').e).pvActual).toBe(40);
  });
});

describe('estados y curaciones', () => {
  it('The Third Eye: 60 pies en 2014 y 120 en 2024', () => {
    for (const [sub, pies] of [['wizard-divination', 60], ['wizard-diviner-2024', 120]] as const) {
      const e = usa(de(sub, 10), 'The Third Eye', 'oscuridad').e;
      expect(hoja(e, yo(e)).sentidos.find((s) => /oscuridad/i.test(s.nombre))!.pies).toBeGreaterThanOrEqual(pies);
      expect(quedan(e, 'The Third Eye')).toBe(0);
    }
  });
  it('Spirit Totem: el oso da 5 + nivel PV temporales a cada uno', () => {
    const e = de('druid-shepherd-xge', 6), x = usa(e, 'Spirit Totem', 'oso', { objetivoId: yo(e).id, tambien: [amigo(e).id] }).e;
    expect([yo(x).pvTemporales, amigo(x).pvTemporales! >= 11]).toEqual([11, true]);
    expect(amigo(x).efectos?.some((f) => f.nombre === 'Tótem espiritual: oso')).toBe(true);
  });
  it('Clockwork Cavalcade reparte 100 PV en las dos ediciones', () => {
    for (const sub of ['sorcerer-clockwork-soul-tce', 'sorcerer-clockwork-2024']) {
      const e = de(sub, 18, { pvActual: 1 }), x = usa(e, 'Clockwork Cavalcade', 'entre-2', { objetivoId: yo(e).id, tambien: [amigo(e).id] }).e;
      expect(yo(x).pvActual).toBe(51);
    }
  });
  it('Master Transmuter: la panacea cura todo en 2014 y la mitad del máximo en 2024', () => {
    for (const [sub, parte] of [['wizard-transmutation', 1], ['wizard-transmuter-2024-au', 0.5]] as const) {
      const e = de(sub, 14, { pvActual: 1, condiciones: ['Envenenado'] }), max = hoja(e, yo(e)).pvMax.total;
      const x = usa(e, 'Master Transmuter', 'panacea').e;
      expect(yo(x).pvActual).toBe(Math.min(max, 1 + Math.floor(max * parte)));
      expect(yo(x).condiciones).toEqual([]);
    }
  });
});

describe('Ataque furtivo sin ventaja', () => {
  const espadachin = () => de('rogue-swashbuckler-xge', 5);
  it('[XGE] Rakish Audacity: a 5 pies y sin nadie más junto a él', () => {
    const e = enMapa(espadachin(), { malo: 1 });
    expect(motivoFurtivo(e, yo(e).id, 'malo', undefined)).toBe('a solas con el objetivo');
    expect(motivoFurtivo(e, yo(e).id, 'malo', 'desventaja')).toBeNull();
    const otro = enMapa(espadachin(), { malo: 1, 'otro malo': -1 });
    expect(motivoFurtivo(otro, yo(otro).id, 'malo', undefined)).toBeNull();
    const lejos = enMapa(espadachin(), { malo: 4 });
    expect(motivoFurtivo(lejos, yo(lejos).id, 'malo', undefined)).toBeNull();
    const ladron = enMapa(de('rogue-thief-2024', 5), { malo: 1 });
    expect(motivoFurtivo(ladron, yo(ladron).id, 'malo', undefined)).toBeNull();
  });
  it('una invocación de la party cuenta como aliado; un enemigo suelto, no', () => {
    const invocada = { id: 'lobo', invocada: { por: 'x' } } as unknown as Partial<Instancia>;
    const e = enMapa(de('rogue-thief', 5), { malo: 5, lobo: 6 }, [invocada]);
    expect(motivoFurtivo(e, yo(e).id, 'malo', undefined)).toBe('lobo junto al objetivo');
    const sin = enMapa(de('rogue-thief', 5), { malo: 5, lobo: 6 });
    expect(motivoFurtivo(sin, yo(sin).id, 'malo', undefined)).toBeNull();
  });
  it('[XGE] Insightful Fighting: contra el que ha marcado, y solo quien lo marcó', () => {
    const e = enMapa(de('rogue-inquisitive-xge', 5), { malo: 6 });
    const x = usa(e, 'Insightful Fighting', 'marcar', { criaturas: ['malo'] });
    expect(x.plan.criaturas?.[0].efecto?.nombre).toBe(PERSPICAZ);
    const marcado = { ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos: [x.plan.criaturas![0].efecto!] })) };
    expect(motivoFurtivo(marcado, yo(e).id, 'malo', undefined)).toBe('le has leído los movimientos');
    expect(motivoFurtivo(marcado, amigo(e).id, 'malo', undefined)).toBeNull();
  });
});

describe('lo que cuesta y lo que dice cada uno', () => {
  it('War Priest da su ataque con la adicional en las dos ediciones', () => {
    for (const sub of ['cleric-war', 'cleric-war-2024']) {
      const e = de(sub, 5);
      expect(receta(e, 'War Priest').opciones![0].ataques, sub).toBe(1);
      expect(lemaDeRasgo(e, yo(e), rasgo(e, 'War Priest'), receta(e, 'War Priest'))).toBe('Un ataque con tu acción adicional');
    }
  });
  it('Arcane Charge va con la Oleada de acción: no gasta otra', () => {
    for (const sub of ['fighter-eldritch-knight', 'fighter-eldritch-knight-2024']) expect(receta(de(sub, 15), 'Arcane Charge').opciones![0].sinAccion, sub).toBe(true);
  });
  it('Vanish y Master of Tactics van en los botones de siempre, y se ayuda a 30 pies', () => {
    const c = clases.find((x) => x.id === 'clase:ranger')!, r = heroe(c.id, 14);
    expect(adicionalDe(r, yo(r).id, 'esconderse')).toBe(true);
    const m = de('rogue-mastermind-xge', 3), l = de('rogue-thief', 3);
    expect([adicionalDe(m, yo(m).id, 'ayudar'), piesAyuda(m, yo(m).id), adicionalDe(l, yo(l).id, 'ayudar'), piesAyuda(l, yo(l).id)]).toEqual([true, 30, false, 5]);
  });
  it('lo que la app ofrece cuando toca lo dice, en vez de «deja su texto»', () => {
    const e = heroe('clase:rogue-2024', 5), i = heroe('clase:fighter', 9);
    expect(lemaDeRasgo(e, yo(e), rasgo(e, 'Uncanny Dodge'), receta(e, 'Uncanny Dodge'))).toMatch(/mitad del daño.*Se te ofrece solo/);
    expect(lemaDeRasgo(i, yo(i), rasgo(i, 'Indomitable'), receta(i, 'Indomitable'))).toMatch(/tarjeta de la tirada/);
  });
});

describe('tiradas ya hechas', () => {
  const tirada = (e: Estado, mas: Partial<Tirada> = {}) => ({ id: 't', fecha: 0, quien: yo(e).id, nombre: 'x', dados: [{ tipo: 'd20', valor: 3 }], modificador: 2, motivo: 'Salvación de SAB', ...mas }) as unknown as Tirada;
  const nombres = (e: Estado, t: Tirada, mas = {}) => atajosPara(e, yo(e).id, { t, de: yo(e).id, ...mas }).map((a) => a.nombre);
  it('[2024] Countercharm repite una salvación fallada, y no una prueba', () => {
    const e = heroe('clase:bard-2024', 7), t = tirada(e);
    expect(nombres(e, t, { salvacion: { cd: 15, car: 'sab' } })).toContain('Countercharm');
    expect(nombres(e, t, { salvacion: { cd: 5, car: 'sab' } })).not.toContain('Countercharm');
    expect(nombres(e, tirada(e, { motivo: 'Atletismo' }))).not.toContain('Countercharm');
    const viejo = heroe('clase:bard', 7);
    expect(nombres(viejo, tirada(viejo), { salvacion: { cd: 15, car: 'sab' } })).not.toContain('Countercharm');
  });
  it('Fanatical Focus repite una salvación fallada en Furia, una vez por Furia; en 2024 suma su bono', () => {
    // «If you fail a saving throw while you're raging, you can reroll it, and you must use the new roll… only once per rage»
    for (const [clase, sub, etiqueta] of [['clase:barbarian', 'subclase:barbarian-zealot-xge', 'Fanatical Focus ↻'], ['clase:barbarian-2024', 'subclase:barbarian-zealot-2024', 'Fanatical Focus ↻ +2']]) {
      const e = heroe(clase, 6, sub), falla = { salvacion: { cd: 15, car: 'sab' as const } };
      const lleva = (...nombres: string[]): Estado => ({ ...e, personajes: [{ ...yo(e), efectos: nombres.map((nombre) => ({ id: nombre, nombre, modificadores: [], duracion: { tipo: 'indefinida' as const } })) }, ...e.personajes.slice(1)] });
      expect(nombres(e, tirada(e), falla)).not.toContain('Fanatical Focus');
      const f = lleva('Furia'), a = atajosPara(f, yo(f).id, { t: tirada(f), de: yo(f).id, ...falla }).find((x) => x.nombre === 'Fanatical Focus')!;
      expect(a.etiqueta).toBe(etiqueta);
      expect(a.uso.deja!.efecto).toMatchObject({ nombre: 'Usado: Fanatical Focus', mientras: 'Furia' });
      const ya = lleva('Furia', 'Usado: Fanatical Focus');
      expect(nombres(ya, tirada(ya), falla)).not.toContain('Fanatical Focus');
    }
  });
  it('Chronal Shift repite la de cualquiera; Restore Balance quita la ventaja o la desventaja', () => {
    const c = de('wizard-chronurgy-egw', 5);
    expect(nombres(c, tirada(c))).toContain('Chronal Shift');
    for (const sub of ['sorcerer-clockwork-soul-tce', 'sorcerer-clockwork-2024']) {
      const e = de(sub, 5);
      expect(nombres(e, tirada(e))).not.toContain('Restore Balance');
      expect(nombres(e, tirada(e, { modo: 'desventaja', dados: [{ tipo: 'd20', valor: 3 }, { tipo: 'd20', valor: 9, descartado: true }] } as unknown as Partial<Tirada>)), sub).toContain('Restore Balance');
    }
  });
});

import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { conConjurosDeSubclase, elegirOpcionConjuros, listaAmpliada, tablaDeEleccion } from './conjurosSubclase';
import { borradorVacio, decisionesDe, pendientes, recorridoCompleto, vistaPrevia, type Borrador } from './creador';
import { REGLAS_TEXTO } from './decisiones';
import type { Edicion } from './ediciones';
import { opcionElegida } from './eleccionConjuros';
import { heroe } from './heroePrueba';
import { catalogoDe, type DecisionesNivel } from './progresion';
import { conjurosElegibles, elegiblesAlSubir, planDeConjuros, repartirConjuros } from './seleccionConjuros';

const todo = [clasesJson, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const cat = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const clases = clasesJson as unknown as EntradaClase[];
const e0 = estadoInicial();
const ids = () => { let n = 0; return () => `n${++n}`; };

/** Un borrador de esa subclase; `eleccion` se apunta en el nivel en que se gana la subclase. */
const borrador = (ed: Edicion, claseId: string, subclaseId: string, nivel: number, eleccion?: [string, string], mas: Partial<Borrador> = {}): Borrador => {
  const c = clases.find((x) => x.id === claseId)!;
  const en = c.nivelSubclase ?? 3;
  const niveles: DecisionesNivel[] = Array.from({ length: nivel }, (_, i) => (i + 1 === en ? { subclaseId, ...(eleccion ? { elecciones: { [eleccion[0]]: [{ nombre: eleccion[1] }] } } : {}) } : {}));
  return { ...borradorVacio(e0), edicion: ed, claseId, nivel, niveles, ...mas };
};
const plan = (b: Borrador) => planDeConjuros(cat[b.edicion!], recorridoCompleto(e0, b, cat[b.edicion!])[0], (n) => decisionesDe(b, n))!;
const elegibles = (b: Borrador) => conjurosElegibles(cat[b.edicion!], plan(b)).map((x) => x.nombre);
const ficha = (b: Borrador) => vistaPrevia(e0, b, cat[b.edicion!]);
/** Un personaje ya hecho que elige desde su ficha. */
const hecho = (ed: Edicion, claseId: string, subId: string, nivel: number, opcion: string) => elegirOpcionConjuros(cat[ed], heroe(claseId, nivel, subId).personajes[0], 0, opcion, ids());
const conjurosDe = (p: { habilidades?: { nombre: string; conjuro?: unknown }[] }) => (p.habilidades ?? []).filter((h) => h.conjuro).map((h) => h.nombre);

describe('cada opción que decide conjuros tiene su tabla', () => {
  it('en 2014 y en 2024, y sus conjuros están en el compendio', () => {
    const reglas = REGLAS_TEXTO.filter((r) => r.enConjuros);
    expect(reglas.map((r) => r.sub).sort()).toEqual([
      'subclase:druid-land', 'subclase:druid-land-2024', 'subclase:sorcerer-divine-soul-xge', 'subclase:sorcerer-lunar-dsotdq', 'subclase:warlock-genie-tce', 'subclase:warlock-vestige-2024-au',
    ]);
    for (const r of reglas) {
      const sub = clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === r.sub)!;
      for (const o of r.opciones) expect(tablaDeEleccion(clases, sub, o)?.filas.flatMap((f) => f.nombres).length, `${r.sub} ${o}`).toBeGreaterThan(0);
    }
  });
});

describe('Alma divina (Divine Magic, 2014)', () => {
  const de = (o?: string) => borrador('2014', 'clase:sorcerer', 'subclase:sorcerer-divine-soul-xge', 1, o ? ['Afinidad divina', o] : undefined);
  it('la afinidad se pide en Conjuros, no en Clase', () => {
    const f = pendientes(e0, de(), cat['2014']);
    expect(f.conjuros.join(' ')).toMatch(/Afinidad divina/);
    expect(f.clase.join(' ')).not.toMatch(/Afinidad divina/);
    expect(pendientes(e0, de('Good'), cat['2014']).conjuros.join(' ')).not.toMatch(/Afinidad divina/);
  });
  it('«You learn an additional spell based on that affinity»: llega a la ficha sin gastar cupo', () => {
    expect(conjurosDe(ficha(de('Good')))).toContain('Cure Wounds');
    expect(conjurosDe(ficha(de('Evil')))).toContain('Inflict Wounds');
    expect(conjurosDe(ficha(de('Evil')))).not.toContain('Cure Wounds');
    expect(plan(de('Good')).conjuros.hay).toBe(0);
  });
});

describe('Genio (Genie Expanded Spells, 2014)', () => {
  const de = (o: string | undefined, nivel: number) => borrador('2014', 'clase:warlock', 'subclase:warlock-genie-tce', nivel, o ? ['Tipo de genio', o] : undefined);
  it('suma la columna común y la de su genio, y no la de los otros', () => {
    const l = elegibles(de('Dao', 5));
    expect(l).toEqual(expect.arrayContaining(['Detect Evil and Good', 'Sanctuary', 'Spike Growth', 'Meld into Stone']));
    expect(l).not.toContain('Fireball');
    expect(elegibles(de('Efreeti', 5))).toContain('Fireball');
    expect(elegibles(de(undefined, 5))).toContain('Detect Evil and Good');
  });
  it('son para elegir: no se ponen solos en la ficha', () => expect(conjurosDe(ficha(de('Efreeti', 5)))).not.toContain('Fireball'));
  it('Elemental Gift (nivel 6) da la resistencia del genio elegido', () => {
    const p = hecho('2014', 'clase:warlock', 'subclase:warlock-genie-tce', 6, 'Efreeti');
    expect(JSON.stringify((p.habilidades ?? []).flatMap((h) => h.modificadores ?? []))).toMatch(/fuego/);
  });
});

describe('Hechicería lunar (Lunar Embodiment, 2014)', () => {
  it('aprende los de las tres fases, y el de nivel 1 de la suya sale gratis una vez', () => {
    expect(conjurosDe(ficha(borrador('2014', 'clase:sorcerer', 'subclase:sorcerer-lunar-dsotdq', 2, ['Fase lunar', 'New Moon'])))).toEqual(expect.arrayContaining(['Shield', 'Ray of Sickness', 'Color Spray']));
    const p = hecho('2014', 'clase:sorcerer', 'subclase:sorcerer-lunar-dsotdq', 3, 'Full Moon');
    expect(conjurosDe(p)).toEqual(expect.arrayContaining(['Shield', 'Ray of Sickness', 'Color Spray', 'Lesser Restoration']));
    expect(p.habilidades!.find((h) => h.nombre === 'Shield')).toMatchObject({ usosGratis: true, usosMax: 1 });
    expect(p.habilidades!.find((h) => h.nombre === 'Ray of Sickness')!.usosGratis).toBeUndefined();
  });
});

describe('Círculo de la Tierra', () => {
  it('[5e] la tierra se pide y da sus conjuros; otra tierra, los suyos', () => {
    const b = (o?: string) => borrador('2014', 'clase:druid', 'subclase:druid-land', 3, o ? ['Tierra del círculo', o] : undefined);
    expect(pendientes(e0, b(), cat['2014']).conjuros.join(' ')).toMatch(/Tierra del círculo/);
    expect(conjurosDe(hecho('2014', 'clase:druid', 'subclase:druid-land', 3, 'Arctic'))).toEqual(expect.arrayContaining(['Hold Person', 'Spike Growth']));
    expect(conjurosDe(hecho('2014', 'clase:druid', 'subclase:druid-land', 3, 'Coast'))).toEqual(expect.arrayContaining(['Mirror Image', 'Misty Step']));
  });
  it('[5.5e] «Whenever you finish a Long Rest, choose one type of land»: al cambiarla en la ficha se van los de antes', () => {
    const b = borrador('2024', 'clase:druid-2024', 'subclase:druid-land-2024', 3, ['Tierra del círculo', 'Arid']);
    b.niveles[0] = { elecciones: { 'Orden primigenia': [{ nombre: 'Warden' }] } };
    const p = ficha(b);
    const sub = clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === 'subclase:druid-land-2024')!;
    expect(conjurosDe(p)).toEqual(expect.arrayContaining(['Blur', 'Burning Hands', 'Fire Bolt']));
    const otra = elegirOpcionConjuros(cat['2024'], p, 0, 'Polar', ids());
    expect(opcionElegida(otra, sub)).toBe('Polar');
    expect(conjurosDe(otra)).toEqual(expect.arrayContaining(['Fog Cloud', 'Hold Person', 'Ray of Frost']));
    expect(conjurosDe(otra)).not.toContain('Fire Bolt');
  });
});

describe('Vestigio y Vástago de los Tres (2024)', () => {
  it('el dominio del vestigio se elige en Conjuros y da los suyos', () => {
    const b = (o?: string) => borrador('2024', 'clase:warlock-2024', 'subclase:warlock-vestige-2024-au', 3, o ? ['Dominio del vestigio', o] : undefined);
    expect(pendientes(e0, b(), cat['2024']).conjuros.join(' ')).toMatch(/Dominio del vestigio/);
    expect(plan(b('Life')).siempre.map((x) => x.nombre)).toEqual(expect.arrayContaining(['Cure Wounds', 'Bless']));
    expect(conjurosDe(hecho('2024', 'clase:warlock-2024', 'subclase:warlock-vestige-2024-au', 3, 'Life'))).toContain('Cure Wounds');
  });
  it('el truco del Vástago de los Tres va con la resistencia de su dios y usa la Inteligencia', () => {
    const p = heroe('clase:rogue-2024', 3, 'subclase:rogue-scion-of-the-three-2024-frhof').personajes[0];
    const con = (r: string) => conConjurosDeSubclase(cat['2024'], { ...p, habilidades: p.habilidades!.map((h) => (h.nombre === 'Dread Allegiance' ? { ...h, resistenciaElegida: r } : h)) }, ids());
    expect(con('necrótico').habilidades!.find((h) => h.nombre === 'Chill Touch')?.conjuro?.caracteristica).toBe('int');
    expect(conjurosDe(con('veneno'))).toEqual(['Blade Ward']);
  });
});

describe('personajes ya creados', () => {
  it('un Alma divina de antes, sin la elección, la hace desde su ficha y no pierde nada', () => {
    const p = heroe('clase:sorcerer', 5, 'subclase:sorcerer-divine-soul-xge').personajes[0];
    const r = elegirOpcionConjuros(cat['2014'], p, 0, 'Law', ids());
    expect(conjurosDe(r)).toContain('Bless');
    expect((p.habilidades ?? []).every((h) => r.habilidades!.some((x) => x.id === h.id))).toBe(true);
    const otra = elegirOpcionConjuros(cat['2014'], r, 0, 'Chaos', ids());
    expect(conjurosDe(otra)).toContain('Bane');
    expect(conjurosDe(otra)).not.toContain('Bless');
  });
});

describe('listas que suman la raza, el trasfondo o una dote', () => {
  it('[5e] un hechicero del gremio Azorius elige los de su tabla, y sin el trasfondo no', () => {
    const con = trasfondos.find((x) => /azorius/i.test(x.id))!.id;
    const b = (mas: Partial<Borrador>) => borrador('2014', 'clase:sorcerer', 'subclase:sorcerer-draconic', 3, undefined, mas);
    expect(elegibles(b({ trasfondoId: con } as Partial<Borrador>))).toContain('Ensnaring Strike');
    expect(elegibles(b({}))).not.toContain('Ensnaring Strike');
  });
});

describe('las notas entre paréntesis de las tablas no esconden el conjuro', () => {
  it('Fathomless suma Bigby’s Hand (appears as a tentacle)', () => {
    const sub = clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === 'subclase:warlock-fathomless-tce')!;
    expect(listaAmpliada(cat['2014'].conjuros, sub, 9, 5).map((x) => x.nombre)).toContain("Bigby's Hand");
  });
});

describe('la etapa Conjuros se puede terminar', () => {
  it('[5.5e] con los conjuros elegidos no queda nada, aunque el Savant del mago se elija en Clase', () => {
    let b = borrador('2024', 'clase:wizard-2024', 'subclase:wizard-evoker-2024', 3);
    const lista = conjurosElegibles(cat['2024'], plan(b));
    const de = (n: number, hasta: number) => lista.filter((x) => (n ? x.conjuro.nivel > 0 : x.conjuro.nivel === 0)).slice(0, hasta).map((x) => x.id);
    const p = plan(b);
    const rep = repartirConjuros(cat['2024'], p.huecos, [...de(0, p.trucos.cap), ...de(1, p.conjuros.cap ?? 0)], p.modo);
    b = { ...b, niveles: b.niveles.map((d, i) => ({ ...d, conjuros: rep[i + 1] })) };
    expect(pendientes(e0, b, cat['2024']).conjuros).toEqual([]);
    expect(pendientes(e0, b, cat['2024']).clase.join(' ')).toMatch(/Erudito de evocación/);
  });
});

describe('al subir de nivel', () => {
  const brujo = clases.find((c) => c.id === 'clase:warlock')!;
  const genio = brujo.subclases!.find((s) => s.id === 'subclase:warlock-genie-tce')!;
  const lista = (p?: Parameters<typeof elegiblesAlSubir>[6], d?: DecisionesNivel) => elegiblesAlSubir(cat['2014'], brujo, 5, genio, 3, 'nuevos', p, d).lista.map((x) => x.nombre);
  it('cuenta el genio que ya tiene y el que está eligiendo', () => {
    expect(lista()).not.toContain('Fireball');
    expect(lista(hecho('2014', 'clase:warlock', genio.id, 4, 'Efreeti'))).toContain('Fireball');
    expect(lista(undefined, { elecciones: { 'Tipo de genio': [{ nombre: 'Efreeti' }] } })).toContain('Fireball');
  });
});

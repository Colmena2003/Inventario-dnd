// Rasgos distintivos de subclase (efectosSubclase.ts) y la media cobertura que dan algunos (mediaCobertura.ts), con el texto
// del compendio de su edición y personajes con los rasgos reales.

import { describe, expect, it } from 'vitest';
import { apuntarArma as apuntar } from './apuntar';
import { REGLAS_SUBCLASE } from './efectosSubclase';
import type { Ficha } from './fichas';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { mediaCoberturaDe } from './mediaCobertura';
import { dificilDe } from './movimiento';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0], amigo = (e: Estado) => e.personajes[1];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
function de(sub: string, nivel: number, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = con({ ...heroe(c.id, nivel, `subclase:${sub}`), objetos: [] }, cambios);
  return ajustarUsosPorNivel(e, yo(e).id);
}
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre.replace(/^Channel Divinity: /, '').startsWith(nombre))!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const opcion = (e: Estado, nombre: string, id: string) => receta(e, nombre).opciones!.find((o) => o.id === id)!;
const usa = (e: Estado, nombre: string, op?: string, mas: object = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion: op, ...mas }, {}, () => 4);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarRasgo(e, r.plan) };
};

/** El personaje en la casilla 0, su amigo y las criaturas donde se diga. */
function enMapa(e: Estado, casillas: Record<string, number>, instancias: Partial<Instancia>[] = [], dificil?: object[]): Estado {
  const f = (actorId: string, x: number) => ({ id: `f-${actorId}`, actorId, escenaId: 's', x, y: 0 }) as unknown as Ficha;
  return {
    ...e, escenas: [{ id: 's', nombre: 's', ancho: 40, alto: 10, ...(dificil ? { dificil } : {}) }] as unknown as Estado['escenas'], mesa: { activa: 's' } as Estado['mesa'],
    bestiario: [{ id: 'c1', nombre: 'c1', tipo: 'Humanoide', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: Object.keys(casillas).filter((k) => k !== 'amigo').map((id) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12, ...instancias.find((x) => x.id === id) })) as unknown as Instancia[],
    fichas: [f(yo(e).id, 0), ...Object.entries(casillas).map(([k, x]) => f(k === 'amigo' ? amigo(e).id : k, x))],
  } as Estado;
}
const cobertura = (e: Estado, objetivo: string) => apuntar(e, 's', 'a', objetivo, { cuerpo: 5, normal: 150, largo: 600 }, 'Arco')!.cobertura;

it('cada regla es de un rasgo que existe en su edición', () => {
  const nombres = clases.flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)].map((r) => ({ v: c.version, n: r.nombre.toLowerCase().replace(/^channel divinity: /, '') })));
  for (const r of REGLAS_SUBCLASE) expect(nombres.some((x) => r.nombre.test(x.n) && (!r.ed || r.ed === x.v)), String(r.nombre)).toBe(true);
});

describe('Invoke Duplicity', () => {
  it.each([['2014', 'cleric-trickery', true], ['2024', 'cleric-trickery-2024', false]])('[%s] crear gasta Canalizar; distraer y mover van gratis mientras dura', (_ed, sub, concentra) => {
    const e = enMapa(de(sub, 5), { a: 1 });
    expect(prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, 'Invoke Duplicity').id, opcion: 'distraer', criaturas: ['a'] }, {}, () => 4).ok).toBe(false);
    const x = usa(e, 'Invoke Duplicity', 'crear');
    expect(!!yo(x.e).efectos!.find((f) => f.nombre === 'Duplicado ilusorio')!.concentracion).toBe(concentra);
    // Con él ya creado, lo primero es lo que permite, y no dice que gaste nada
    expect(receta(x.e, 'Invoke Duplicity').opciones![0]).toMatchObject({ id: 'distraer', lema: expect.not.stringMatching(/gasta/) });
    const y = usa(x.e, 'Invoke Duplicity', 'distraer', { criaturas: ['a'] });
    expect(yo(y.e).habilidades).toEqual(yo(x.e).habilidades);
    expect(apuntar(y.e, 's', yo(e).id, 'a', { cuerpo: 5 }, 'Maza')!.modo).toBe('ventaja');
    expect(apuntar(y.e, 's', amigo(e).id, 'a', { cuerpo: 5 }, 'Maza')?.modo).toBeUndefined();
  });
  it('Improved Duplicity y Transposition de 2024 añaden curar y cambiarse de sitio', () => {
    const ids = (sub: string, n: number) => receta(de(sub, n), 'Invoke Duplicity').opciones!.map((o) => o.id);
    expect(ids('cleric-trickery-2024', 5)).toEqual(['crear', 'distraer', 'mover']);
    expect(ids('cleric-trickery-2024', 17)).toEqual(['crear', 'distraer', 'mover', 'cambiar', 'curar']);
    expect(ids('cleric-trickery', 17)).toEqual(['crear', 'distraer', 'mover']);
  });
});

describe('Elemental Smite [2024]', () => {
  const e = enMapa(de('paladin-noble-genies-2024-frhof', 5), { a: 1, b: 2 });
  it('Dao apresa, Djinni resiste, Marid salva FUE y derriba, Efreeti hace 2d4 de fuego', () => {
    expect(usa(e, 'Elemental Smite', 'dao', { criaturas: ['a'] }).e.instancias![0].condiciones.join()).toMatch(/Apresado/);
    const d = usa(e, 'Elemental Smite', 'djinni').e;
    expect(hoja(d, yo(d)).resistencias.map((r) => r.texto)).toEqual(expect.arrayContaining(['contundente', 'cortante', 'perforante']));
    expect(opcion(e, 'Elemental Smite', 'marid')).toMatchObject({ salvacion: { car: 'fue' }, condicion: 'Derribado', empuje: { pies: 15 } });
    expect(opcion(e, 'Elemental Smite', 'efreeti')).toMatchObject({ dados: '2d4', etiqueta: 'fuego', maxCriaturas: 2 });
  });
});

describe('media cobertura de los rasgos', () => {
  const des = (e: Estado, p: Personaje) => hoja(e, p).salvaciones.des.total;
  it('Twilight Shroud: solo con el santuario abierto, a 30 pies, y nunca a un enemigo', () => {
    const e = enMapa(de('cleric-twilight-tce', 17), { a: 20, amigo: 5, b: 3 });
    expect(cobertura(e, amigo(e).id)).toBe(0);
    const x = usa(e, 'Twilight Sanctuary', 'crear').e;
    expect([cobertura(x, yo(x).id), cobertura(x, amigo(x).id), cobertura(x, 'b')]).toEqual([2, 2, 0]);
    expect(des(x, amigo(x)) - des(e, amigo(e))).toBe(2);
    const lejos = { ...x, fichas: x.fichas!.map((f) => (f.actorId === amigo(x).id ? { ...f, x: 10 } : f)) };
    expect(mediaCoberturaDe(lejos, amigo(x).id)).toBeNull();
    // Antes del 17, el santuario no da cobertura
    const y = usa(enMapa(de('cleric-twilight-tce', 5), { a: 20 }), 'Twilight Sanctuary', 'crear').e;
    expect(cobertura(y, yo(y).id)).toBe(0);
  });
  it('dentro del santuario: 1d6 + nivel temporales o quitar Asustado, sin gastar más', () => {
    const e = usa(enMapa(de('cleric-twilight-tce', 5), { amigo: 1 }), 'Twilight Sanctuary', 'crear').e;
    const x = usa(e, 'Twilight Sanctuary', 'aliviar', { objetivoId: amigo(e).id });
    expect(x.plan.formula).toBe('1d6+5 PV temporales');
    expect(amigo(x.e).pvTemporales).toBeGreaterThanOrEqual(6);
    const a = { ...e, personajes: e.personajes.map((p, i) => (i === 1 ? { ...p, condiciones: ['Asustado'] } : p)) };
    expect(amigo(usa(a, 'Twilight Sanctuary', 'calmar', { objetivoId: amigo(a).id }).e).condiciones).toEqual([]);
  });
  it.each([['2014', 'artificer-artillerist-tce', 'eldritch cannon|tce'], ['2024', 'artificer-artillerist-2024-efa', 'eldritch cannon|efa']])('[%s] Fortified Position: a 10 pies del cañón', (_ed, sub, clave) => {
    const e0 = de(sub, 15);
    const e = enMapa(con(e0, { efectos: [{ id: 'ef', nombre: 'Cañón', duracion: { tipo: 'indefinida' }, modificadores: [], invoca: { clave } }] as unknown as Personaje['efectos'] }), { a: 20, c: 1, amigo: 3 }, [{ id: 'c', invocada: { personajeId: yo(e0).id, efectoId: 'ef' } }]);
    expect(cobertura(e, amigo(e).id)).toBe(2);
    expect(cobertura({ ...e, instancias: e.instancias!.map((i) => (i.id === 'c' ? { ...i, pvActual: 0 } : i)) }, amigo(e).id)).toBe(0);
  });
  it('Smite of Protection [2024]: en su aura, hasta su próximo turno', () => {
    const e = enMapa(de('paladin-devotion-2024', 15), { a: 20, amigo: 2 });
    const x = usa(e, 'Smite of Protection').e;
    expect([cobertura(e, amigo(e).id), cobertura(x, amigo(x).id)]).toEqual([0, 2]);
  });
});

describe('lo demás', () => {
  it('Knowledge of the Ages [2014]: competencia en la habilidad elegida', () => {
    const e = de('cleric-knowledge', 5), ops = receta(e, 'Knowledge of the Ages').opciones!;
    const id = ops[0].id, x = usa(e, 'Knowledge of the Ages', id).e;
    const h = (s: Estado) => (hoja(s, yo(s)).habilidades as Record<string, { competente: boolean }>)[id].competente;
    expect([h(e), h(x)]).toEqual([false, true]);
  });
  it('Elemental Affinity [2014]: 1 punto de hechicería y resiste el tipo de su dragón', () => {
    const e0 = de('sorcerer-draconic', 6);
    expect(receta(e0, 'Elemental Affinity').opciones).toHaveLength(5);
    const e = con(e0, { habilidades: yo(e0).habilidades!.map((h) => (h.nombre === 'Elemental Affinity' ? { ...h, nombre: 'Elemental Affinity: Dragón rojo (fuego)' } : h)) });
    expect(receta(e, 'Elemental Affinity').opciones!.map((o) => o.texto)).toEqual(['Resistir fuego']);
    const x = usa(e, 'Elemental Affinity', 'fuego').e;
    expect(hoja(x, yo(x)).resistencias.map((r) => r.texto)).toContain('fuego');
  });
  it('Wind Soul: 3 + CAR vuelan 30 pies, y él también', () => {
    const e = de('sorcerer-storm-xge', 18);
    expect(receta(e, 'Wind Soul').opciones![0]).toMatchObject({ varios: 6, tambienYo: true });
  });
  it('Cloak of Shadows [2024]: invisible aunque ataque; el de 2014, no cambia', () => {
    const e = de('monk-shadow-2024', 17), x = usa(e, 'Cloak of Shadows').e;
    expect(yo(x).condiciones).toContain('Invisible');
    expect(opcion(e, 'Cloak of Shadows', 'usar')?.acabaAl).toBeUndefined();
  });
  it("Land's Stride [2014]: el terreno difícil pintado no le cuesta; a los demás, sí", () => {
    const zona = [{ x: 1, y: 0, ancho: 3, alto: 1 }];
    const e = enMapa(de('druid-land', 6), { amigo: 8 }, [], zona);
    expect(dificilDe(e, 's', yo(e).id)).toEqual([]);
    expect(dificilDe(e, 's', amigo(e).id).length).toBeGreaterThan(0);
    const antes = enMapa(de('druid-land', 5), {}, [], zona);
    expect(dificilDe(antes, 's', yo(antes).id)).toHaveLength(1);
  });
  it('Modify Magic, Inspiring Movement, Power Surge y Telepathic Speech llevan sus números', () => {
    expect(receta(de('cleric-arcana-2024-au', 5), 'Modify Magic').opciones!.map((o) => o.dados)).toEqual(['2d8+5', '1d6']);
    expect(receta(de('wizard-war-xge', 10), 'Power Surge').opciones![0]).toMatchObject({ dados: '5', unaVez: 'turno' });
    expect(receta(de('sorcerer-aberrant-mind-tce', 5), 'Telepathic Speech').opciones![0].efecto!.duracion).toEqual({ tipo: 'tiempo', segundos: 300 });
    const baila = de('bard-dance-2024', 6);
    expect(receta(baila, 'Inspiring Movement').opciones![0].mueve).toBe(Math.floor(hoja(baila, yo(baila)).velocidad.caminar.total / 2));
  });
});

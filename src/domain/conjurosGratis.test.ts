// Los rasgos de clase que dejan lanzar un conjuro sin gastar espacio, con el texto real del compendio
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaConjuro } from './compendio';
import { lanzarConjuro, opcionesDe } from './conjuros';
import { CONJUROS_GRATIS } from './conjurosGratis';
import { conConjurosDeSubclase, conjurosQueDan } from './conjurosSubclase';
import { reglaCompanero } from './companeros';
import { clases, heroe } from './heroePrueba';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const todos = hechizos as unknown as EntradaConjuro[];
const catDe = (p: Personaje) => ({ edicion: p.edicion!, clases, conjuros: todos.filter((x) => x.version === p.edicion) });
let n = 0;
const alDia = (e: Estado): Estado => {
  const p = conConjurosDeSubclase(catDe(e.personajes[0]), e.personajes[0], () => `z${n++}`);
  return ajustarUsosPorNivel({ ...e, personajes: [p, ...e.personajes.slice(1)] }, p.id);
};
const claseDe = (sub: string) => (sub.startsWith('clase:') ? sub : clases.find((c) => c.subclases?.some((s) => s.id === sub))!.id);
const de = (sub: string, nivel: number, cambios: Partial<Personaje> = {}) => alDia(heroe(claseDe(sub), nivel, sub.startsWith('clase:') ? undefined : sub, cambios));
const conjuro = (e: Estado, nombre: string, suelto = false): HabilidadPj | undefined => e.personajes[0].habilidades!.find((h) => h.conjuro && h.nombre === nombre && !!h.conjuro.innato === suelto);

describe('conjuros sin gastar espacio', () => {
  it('cada rasgo de la tabla existe en su clase, y sus conjuros en el catálogo de su edición', () => {
    for (const x of CONJUROS_GRATIS) {
      const c = clases.find((y) => y.id === claseDe(x.de))!;
      const rasgos = x.de.startsWith('clase:') ? c.rasgos! : c.subclases!.find((s) => s.id === x.de)!.rasgos;
      expect(rasgos.some((r) => r.nombre === x.rasgo), `${x.de} ${x.rasgo}`).toBe(true);
      if (x.conjuros === 'elegidos') continue;
      const e = de(x.de, 20);
      for (const nombre of x.conjuros) {
        const h = conjuro(e, nombre, !!x.suelto);
        expect(h, `${x.de} ${nombre}`).toBeTruthy();
        const veces = x.usos({ nivel: 20, pb: 6, mod: { fue: 3, des: 2, con: 2, int: 3, sab: 3, car: 3 } });
        if (h!.conjuro!.nivel && veces) expect([h!.usosMax, h!.recarga], `${x.de} ${nombre}`).toEqual([veces, x.descanso === 'corto' ? 'Descanso corto' : 'Descanso largo']);
      }
    }
  });
  it("[2024] Hunter's Mark: 2 gratis, y uno más a los niveles 5, 9, 13 y 17, sin devolver lo gastado", () => {
    const c = clases.find((x) => x.id === 'clase:ranger-2024')! as unknown as { tabla: { nivel: number; valores: string[] }[] };
    for (const f of c.tabla) expect(conjuro(de('clase:ranger-2024', f.nivel), "Hunter's Mark")!.usosMax, `nivel ${f.nivel}`).toBe(Number(f.valores[0]));
    const e = de('clase:ranger-2024', 4), h = conjuro(e, "Hunter's Mark")!;
    const gastado = lanzarConjuro(e, e.personajes[0].id, h.id, { nivel: 1, gratis: true });
    const sube = ajustarUsosPorNivel({ ...gastado, personajes: [{ ...gastado.personajes[0], clases: [{ ...gastado.personajes[0].clases[0], nivel: 5 }] }, ...gastado.personajes.slice(1)] }, e.personajes[0].id);
    expect(conjuro(sube, "Hunter's Mark")).toMatchObject({ usosMax: 3, usos: 2 });
  });
  it.each(['subclase:ranger-fey-wanderer-tce', 'subclase:ranger-fey-wanderer-2024'])('Misty Wanderer (%s): Misty Step gratis tantas veces como su Sabiduría, y luego con espacios', (sub) => {
    const antes = conjuro(de(sub, 14), 'Misty Step')!;
    expect(antes.usosGratis).toBeUndefined();
    const e = de(sub, 15), h = conjuro(e, 'Misty Step')!;
    expect(h).toMatchObject({ usosGratis: true, usosMax: 3, preparado: true });
    expect(opcionesDe(e.personajes[0], h).map((o) => !!o.gratis)).toContain(true);
    expect(opcionesDe(e.personajes[0], h).some((o) => !o.gratis && o.nivel === 2)).toBe(true);
    const flojo = de(sub, 15, { sab: 8 });
    expect(conjuro(flojo, 'Misty Step')!.usosMax).toBe(1);
  });
  it('Restorative Reagents: Lesser Restoration sin prepararlo va aparte, solo con sus usos, y no quita elegirlo para prepararlo', () => {
    for (const sub of ['subclase:artificer-alchemist-tce', 'subclase:artificer-alchemist-2024-efa']) {
      const e = de(sub, 9), h = conjuro(e, 'Lesser Restoration', true)!;
      expect(h).toMatchObject({ usosMax: 3, conjuro: { innato: true, caracteristica: 'int' } });
      expect(opcionesDe(e.personajes[0], h).every((o) => o.innato)).toBe(true);
      expect(conjurosQueDan(catDe(e.personajes[0]), e.personajes[0]).some((x) => x.nombre === 'Lesser Restoration')).toBe(false);
      expect(alDia(e).personajes[0].habilidades!.length).toBe(e.personajes[0].habilidades!.length);
      // Al perder el rasgo se va, y el que tuviera preparado se queda
      const baja = alDia({ ...e, personajes: [{ ...e.personajes[0], clases: [{ ...e.personajes[0].clases[0], nivel: 8 }] }, ...e.personajes.slice(1)] });
      expect(conjuro(baja, 'Lesser Restoration', true)).toBeUndefined();
    }
  });
  it('un uso para todos: Consult the Spirits y Walker in Dreams gastan los demás al lanzar uno', () => {
    for (const [sub, nivel, uno, otro] of [['subclase:barbarian-ancestral-guardian-xge', 10, 'Augury', 'Clairvoyance'], ['subclase:druid-dreams-xge', 14, 'Scrying', 'Dream']] as const) {
      const e = de(sub, nivel), h = conjuro(e, uno, true)!;
      const r = lanzarConjuro(e, e.personajes[0].id, h.id, { nivel: h.conjuro!.nivel });
      expect([conjuro(r, uno, true)!.usos, conjuro(r, otro, true)!.usos], sub).toEqual([0, 0]);
    }
  });
  it('[2024] Natural Recovery: uno de los conjuros de su tierra, gratis, una vez por descanso largo', () => {
    const e0 = heroe('clase:druid-2024', 6, 'subclase:druid-land-2024');
    const land = clases.find((c) => c.id === 'clase:druid-2024')!.subclases!.find((s) => s.id === 'subclase:druid-land-2024')!;
    expect(land.rasgos.find((r) => r.nombre === 'Natural Recovery')!.descripcion).toMatch(/cast one of the level 1\+ spells that you have prepared from your Circle Spells feature without expending a spell slot/);
    const p = { ...e0.personajes[0], habilidades: [...e0.personajes[0].habilidades!, { id: 'arida', nombre: 'Arid Land', tipo: 'subclase', compendioId: 'subclase:druid-land-2024:circle-of-the-land-spells:arid', descripcion: '' } as unknown as HabilidadPj] };
    const e = alDia({ ...e0, personajes: [p, ...e0.personajes.slice(1)] });
    const suyos = e.personajes[0].habilidades!.filter((h) => h.origen === 'subclase:druid-land-2024:conjuros-elegidos' && h.conjuro!.nivel);
    expect(suyos.length).toBeGreaterThan(1);
    expect(suyos.every((h) => h.usosGratis && h.usosMax === 1)).toBe(true);
    const r = lanzarConjuro(e, p.id, suyos[0].id, { nivel: suyos[0].conjuro!.nivel, gratis: true });
    expect(r.personajes[0].habilidades!.filter((h) => h.origen === suyos[0].origen && h.conjuro!.nivel).map((h) => h.usos)).toEqual(suyos.map(() => 0));
    // Con un espacio no se gasta
    const con = lanzarConjuro(e, p.id, suyos[0].id, { nivel: suyos[0].conjuro!.nivel });
    expect(con.personajes[0].habilidades!.find((h) => h.id === suyos[1].id)!.usos).toBe(1);
  });
  it('Conjuros insignia: cada uno, una vez a nivel 3 sin espacio, también en quien ya los tenía', () => {
    for (const c of ['clase:wizard', 'clase:wizard-2024']) {
      const e0 = heroe(c, 20), ficha = todos.find((x) => x.nombre === 'Fireball' && x.version === e0.personajes[0].edicion)!;
      const h: HabilidadPj = { id: 'bola', nombre: 'Fireball', tipo: 'conjuro', descripcion: '', mecanica: 'texto', compendioId: ficha.id, conjuro: ficha.conjuro, preparado: true, origen: `${c}:conjuros:20:signature-spells` };
      const e = ajustarUsosPorNivel({ ...e0, personajes: [{ ...e0.personajes[0], habilidades: [h] }, ...e0.personajes.slice(1)] }, e0.personajes[0].id);
      expect(e.personajes[0].habilidades![0]).toMatchObject({ usosGratis: true, usosMax: 1, usos: 1, recarga: 'Descanso corto' });
    }
  });
  it.each(['subclase:ranger-fey-wanderer-tce', 'subclase:ranger-fey-wanderer-2024'])('Fey Reinforcements (%s) trae a su feérico, con o sin concentración, una vez por descanso largo', (sub) => {
    const e = de(sub, 11), p = e.personajes[0], h = p.habilidades!.find((x) => x.nombre === 'Fey Reinforcements')!;
    const r = recetaDe(e, p, h)!;
    expect(r.usos).toEqual({ max: 1, recarga: 'Descanso largo' });
    expect(r.opciones!.map((o) => o.texto)).toEqual(['Sin concentración', 'Con concentración']);
    expect(reglaCompanero(h.nombre, p.edicion!)).toBeTruthy();
    expect(conjuro(e, 'Summon Fey')).toMatchObject({ preparado: true });
  });
  it('Refined Reanimation y Walker in Dreams ya no llevan sus usos en el rasgo, tampoco en una ficha de antes', () => {
    for (const [sub, nombre] of [['subclase:artificer-reanimator-2024-rhw', 'Refined Reanimation'], ['subclase:druid-dreams-xge', 'Walker in Dreams']]) {
      const e = de(sub, 15), p = e.personajes[0];
      const viejo = { ...e, personajes: [{ ...p, habilidades: p.habilidades!.map((h) => (h.nombre === nombre ? { ...h, usosMax: 1, usos: 0, recarga: 'Descanso largo', usosTexto: true as const } : h)) }, ...e.personajes.slice(1)] };
      for (const x of [e, ajustarUsosPorNivel(viejo, p.id)]) expect(x.personajes[0].habilidades!.find((h) => h.nombre === nombre)!.usosMax, nombre).toBeUndefined();
    }
  });
});

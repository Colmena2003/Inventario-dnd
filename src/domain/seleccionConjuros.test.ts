import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { borradorVacio, decisionesDe, pendientes, recorridoCompleto, type Borrador } from './creador';
import { catalogoDe, faltaEnNivel } from './progresion';
import { conjurosElegibles, motivoNoAnadir, planDeConjuros, repartirConjuros } from './seleccionConjuros';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const cat = catalogoDe(todo, '2014');
const e0 = estadoInicial();
const b0 = (): Borrador => ({ ...borradorVacio(e0), edicion: '2014', claseId: 'clase:bard', nivel: 3, niveles: [{}, {}, {}] });

describe('selección de conjuros como compendio', () => {
  it('suma los cupos de todos los niveles de la clase y bloquea los niveles de conjuro que aún no alcanza', () => {
    const rec = recorridoCompleto(e0, b0(), cat)[0];
    const plan = planDeConjuros(cat, rec, (n) => decisionesDe(b0(), n))!;
    expect(plan.modo).toBe('conocidos');
    expect(plan.nivelMax).toBe(2);
    expect(plan.trucos.cap).toBe(2);
    expect(plan.conjuros.cap).toBe(6);
    expect(plan.niveles[3].estado).toBe('bloqueado');
    expect(plan.niveles[1].estado).toBe('pendiente');
    const nueve = conjurosElegibles(cat, plan).filter((x) => x.conjuro.nivel > 2);
    expect(nueve).toEqual([]);
  });

  it('al volver atrás y cambiar la subclase, un conjuro elegido que ahora da ella se avisa', () => {
    // El dominio de la Vida de 2024 da Bless («always have certain spells ready»); la Mente aberrante de 2014, Arms of Hadar
    for (const ed of ['2014', '2024'] as const) {
      const c = catalogoDe(todo, ed);
      const [clase, sub, da, nivel] = ed === '2024' ? ['clase:cleric-2024', 'subclase:cleric-life-2024', 'Bless', 3] : ['clase:sorcerer', 'subclase:sorcerer-aberrant-mind-tce', 'Arms of Hadar', 1];
      const id = c.conjuros.find((x) => x.nombre === da)!.id;
      const falta = (subclaseId?: string) => pendientes(e0, { ...borradorVacio(e0), edicion: ed, claseId: clase as string, nivel: nivel as number, niveles: Array.from({ length: nivel as number }, (_, i) => ({ ...(i === 0 ? { conjuros: [id] } : {}), ...(i === (nivel as number) - 1 && subclaseId ? { subclaseId } : {}) })) }, c).conjuros.filter((x) => x.startsWith(da as string));
      expect(falta(), ed).toEqual([]);
      expect(falta(sub as string), ed).toEqual([`${da} ya te lo da ${c.clases.find((x) => x.id === clase)!.nombre}: quítalo y elige otro`]);
    }
  });

  it('el reparto automático cumple las reglas por nivel, y al llenarse el cupo no deja añadir más', () => {
    const b = b0();
    const rec = recorridoCompleto(e0, b, cat)[0];
    const plan = planDeConjuros(cat, rec, (n) => decisionesDe(b, n))!;
    const lista = conjurosElegibles(cat, plan);
    const trucos = lista.filter((x) => x.conjuro.nivel === 0).slice(0, 2).map((x) => x.id);
    const n2 = lista.filter((x) => x.conjuro.nivel === 2).slice(0, 2).map((x) => x.id);
    const n1 = lista.filter((x) => x.conjuro.nivel === 1).slice(0, 4).map((x) => x.id);
    const rep = repartirConjuros(cat, plan.huecos, [...n2, ...trucos, ...n1], plan.modo);
    const niveles = Object.entries(rep).map(([n, c]) => { const l = [...(b.niveles)]; l[Number(n) - 1] = { conjuros: c }; return [Number(n), c] as const; });
    for (const [n, c] of niveles) {
      const g = rec.pasos[n - 1].g;
      expect(faltaEnNivel(cat, { ...g, eligeSubclase: false, mejora: false, elecciones: [], experto: null }, { conjuros: c }, rec.pasos[n - 1].antes)).toEqual([]);
    }
    const lleno = { ...b, niveles: b.niveles.map((d, i) => ({ ...d, conjuros: rep[i + 1] })) };
    const plan2 = planDeConjuros(cat, recorridoCompleto(e0, lleno, cat)[0], (n) => decisionesDe(lleno, n))!;
    expect(plan2.completo).toBe(true);
    expect(motivoNoAnadir(plan2, lista.find((x) => x.conjuro.nivel === 1 && !plan2.ids.includes(x.id))!)).toMatch(/todos los conjuros/);
  });
});

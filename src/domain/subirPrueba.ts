// Ayudas para las pruebas de la subida de nivel: un personaje sin nada y lo primero que valga en todo lo que pida un nivel.

import type { EntradaClase } from './compendio';
import { carsAElegir, cumpleFiltro } from './conjurosOtorgados';
import { opcionesExperto } from './decisiones';
import { conjurosDeMas, faltaEnNivel, gananciaDeNivel, nivelEnFicha, type Catalogo, type DecisionesNivel } from './progresion';
import type { Personaje } from './tipos';

let n = 0;
export const idsPrueba = () => `h${n++}`;

/** Elige lo primero que valga en todo lo que pida ese nivel. */
export function alAzar(cat: Catalogo, clase: EntradaClase, nivel: number, p: Personaje, subclaseId?: string): DecisionesNivel {
  const d: DecisionesNivel = subclaseId ? { subclaseId } : {};
  const g = gananciaDeNivel(clase, nivel, p, subclaseId);
  if (g.mejora) d.mejora = { doteId: cat.dotes.find((x) => /^ability score improvement$/i.test(x.nombre))!.id, reparto: { con: 2 } };
  if (g.experto) d.experto = opcionesExperto(p, false).habilidades.slice(0, g.experto.cuantas);
  for (const x of g.conjurosRasgo) {
    const l = x.conjuros![0], usados = new Set<string>(), elegidos: Record<string, string[]> = {};
    const ya = new Set((p.habilidades ?? []).map((h) => h.compendioId));
    l.conjuros.forEach((c, i) => {
      if (!c.elige || c.desde > 20) return;
      elegidos[i] = cat.conjuros.filter((s) => cumpleFiltro(s, c.elige!) && !usados.has(s.id) && !ya.has(s.id)).slice(0, c.elige.cuantos).map((s) => s.id);
      elegidos[i].forEach((y) => usados.add(y));
    });
    d.conjurosRasgo = { ...d.conjurosRasgo, [x.id]: { ...(x.conjuros!.length > 1 ? { lista: 0 } : {}), ...(carsAElegir(l).length ? { car: carsAElegir(l)[0] } : {}), elegidos } };
  }
  if (g.conjuros) {
    const tiene = new Set((p.habilidades ?? []).map((h) => h.compendioId)), libres = cat.conjuros.filter((s) => !tiene.has(s.id));
    d.conjuros = [...libres.filter((s) => s.conjuro.nivel === 0).slice(0, g.conjuros.trucos), ...libres.filter((s) => s.conjuro.nivel === 1).slice(0, g.conjuros.modo === 'lista' ? 0 : g.conjuros.conjuros + conjurosDeMas(cat, g, p, d))].map((s) => s.id);
  }
  for (const { eleccion, nuevas } of g.elecciones) {
    const van: { nombre: string }[] = [];
    for (const o of eleccion.opciones ?? []) {
      if (van.length === nuevas) break;
      const falta = faltaEnNivel(cat, { ...g, elecciones: [{ eleccion, nuevas: van.length + 1, deSubclase: false }] }, { ...d, elecciones: { ...d.elecciones, [eleccion.nombre]: [...van, { nombre: o.nombre }] } }, p);
      if (!falta.length) van.push({ nombre: o.nombre });
    }
    d.elecciones = { ...d.elecciones, [eleccion.nombre]: van };
  }
  return d;
}

/** Hasta ese nivel, con la foto de la ficha en cada uno. */
export function subirHasta(cat: Catalogo, desde: Personaje, clase: EntradaClase, subId: string | undefined, hasta: number): { p: Personaje; fotos: Personaje[]; parado?: string } {
  let p = desde;
  const fotos = [p];
  for (let k = 1; k <= hasta; k++) {
    const g = gananciaDeNivel(clase, k, p);
    try { p = nivelEnFicha(p, cat, clase, alAzar(cat, clase, k, p, g.eligeSubclase ? subId : undefined), idsPrueba); } catch (err) { return { p, fotos, parado: `${k}: ${(err as Error).message}` }; }
    fotos.push(p);
  }
  return { p, fotos };
}

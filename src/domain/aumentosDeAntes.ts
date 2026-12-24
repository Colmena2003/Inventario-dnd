// El aumento de característica de más de catorce subrazas de 2014: hasta el 2026-12-23 el compendio sumaba el de la subraza al
// de su raza (el tiefling de Zariel, +4 CAR). El compendio ya está bien (scripts/5etools/curadoAumentosRaza.ts), pero quien se
// hizo antes lo conserva en su rasgo. Aquí se reconoce por los números exactos que daba entonces: si alguien los ha tocado a
// mano o repartió con las reglas de Tasha, no casan y no se dice nada. Se corrige con un botón, nunca solo: cambia la ficha de
// una campaña en marcha.

import type { EntradaRaza } from './compendio';
import { hoja } from './hoja';
import type { Caracteristica, Estado, HabilidadPj, Modificador, Personaje } from './tipos';

type Fijos = Partial<Record<Caracteristica, number>>;
/** Los fijos que daba cada una. */
const ANTES: Record<string, Fijos> = {
  'raza:dragonborn-draconblood-egw': { fue: 2, car: 2, int: 2 },
  'raza:dragonborn-ravenite-egw': { fue: 4, car: 1, con: 1 },
  'raza:half-elf-variant-mark-of-detection-erlw': { car: 2, sab: 2 },
  'raza:half-elf-variant-mark-of-storm-erlw': { car: 4, des: 1 },
  'raza:half-orc-variant-mark-of-finding-erlw': { fue: 2, con: 1 },
  'raza:tiefling-dispater-mtf': { int: 1, car: 4, des: 1 },
  'raza:tiefling-fierna-mtf': { int: 1, car: 4, sab: 1 },
  'raza:tiefling-glasya-mtf': { int: 1, car: 4, des: 1 },
  'raza:tiefling-levistus-mtf': { int: 1, car: 4, con: 1 },
  'raza:zariel-tiefling': { int: 1, car: 4, fue: 1 },
  'raza:tiefling-variant-devil-s-tongue-scag': { int: 2, car: 2 },
  'raza:tiefling-variant-hellfire-scag': { int: 2, car: 2 },
  'raza:tiefling-variant-infernal-legacy-scag': { int: 2, car: 2 },
  'raza:tiefling-variant-winged-scag': { int: 2, car: 2 },
};
export const RAZAS_CON_AUMENTO_DE_MAS = Object.keys(ANTES);

const esCar = (m: Modificador) => m.objetivo.startsWith('car:');
const suma = (l: readonly Modificador[]): Fijos => l.filter(esCar).reduce<Fijos>((s, m) => { const c = m.objetivo.slice(4) as Caracteristica; return { ...s, [c]: (s[c] ?? 0) + (m.valor ?? 0) }; }, {});

export interface AumentoDeMas { habilidadId: string; raza: string; antes: Fijos; ahora: Fijos; /** El rasgo ya corregido. */ h: HabilidadPj }

/** Si el rasgo de su raza conserva el aumento duplicado, lo que suma, lo que da el manual y el rasgo corregido. */
export function aumentoDeMas(p: Pick<Personaje, 'habilidades'>, razas: readonly EntradaRaza[]): AumentoDeMas | null {
  for (const h of p.habilidades ?? []) {
    const fijos = h.tipo === 'raza' ? ANTES[h.compendioId ?? ''] : undefined, x = fijos && razas.find((r) => r.id === h.compendioId);
    if (!fijos || !x) continue;
    const mods = h.modificadores ?? [], cars = mods.filter(esCar), n = Object.keys(fijos).length;
    // Los fijos iban delante, y detrás lo que repartió
    if (cars.length < n || cars.slice(0, n).some((m) => fijos[m.objetivo.slice(4) as Caracteristica] !== m.valor)) return null;
    const reparto = cars.slice(n), puntos = reparto.reduce((s, m) => s + (m.valor ?? 0), 0);
    // La Marca de la tormenta ya no reparte nada; las demás, lo mismo que antes
    const quedan = x.eleccion ? reparto : [];
    if (x.eleccion && puntos !== x.eleccion.puntos) return null;
    // Las marcas de Eberron tampoco tienen las habilidades de su raza (Skill Versatility, Menacing)
    const sinHabs = !x.eligeHabilidades && !x.modificadores.some((m) => m.objetivo === 'compHab');
    const nuevos = [...x.modificadores.filter(esCar), ...quedan, ...mods.filter((m) => !esCar(m) && !(sinHabs && m.objetivo === 'compHab'))];
    return { habilidadId: h.id, raza: x.nombre, antes: suma(mods), ahora: suma(nuevos), h: { ...h, modificadores: nuevos } };
  }
  return null;
}

/** El personaje corregido, sin pasar de sus PV máximos si le baja la CON. */
export function corregirAumento(e: Estado, p: Personaje, x: AumentoDeMas): Personaje {
  const r = { ...p, habilidades: p.habilidades!.map((h) => (h.id === x.habilidadId ? x.h : h)) };
  const max = hoja({ ...e, personajes: e.personajes.map((y) => (y.id === p.id ? r : y)) }, r).pvMax.total;
  return r.pvActual > max ? { ...r, pvActual: max } : r;
}

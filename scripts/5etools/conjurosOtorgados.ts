// `additionalSpells` de 5etools (razas, dotes) → `ConjurosOtorgados[]` del compendio (src/domain/conjurosOtorgados.ts).
// El formato de 5etools: cada bloque tiene `ability`, y `known` / `innate` / `prepared` por nivel de personaje
// («1», «3», «_» = siempre); dentro, listas de conjuros («poison spray#c», «hellish rebuke#2») o de huecos a elegir
// ({ choose: "level=0|class=Wizard", count }), o bien `will`, `daily` {"1": […], "1e": […], "pb": […]}, `rest` y `ritual`.

import type { ConjuroOtorgado, ConjurosOtorgados, FiltroConjuros, UsoOtorgado } from '../../src/domain/conjurosOtorgados';
import type { Caracteristica } from '../../src/domain/tipos';

const CAR: Record<string, Caracteristica> = { str: 'fue', dex: 'des', con: 'con', int: 'int', wis: 'sab', cha: 'car' };
const ESCUELA: Record<string, string> = { A: 'Abjuración', C: 'Conjuración', D: 'Adivinación', E: 'Encantamiento', V: 'Evocación', I: 'Ilusión', N: 'Nigromancia', T: 'Transmutación' };
const CLASE: Record<string, string> = {
  artificer: 'Artífice', bard: 'Bardo', cleric: 'Clérigo', druid: 'Druida', paladin: 'Paladín', ranger: 'Explorador', sorcerer: 'Hechicero', warlock: 'Brujo', wizard: 'Mago',
};

type Bloque = { name?: string; ability?: string | { choose?: string[] }; known?: unknown; innate?: unknown; prepared?: unknown; resourceName?: string };
type Hueco = { choose: string | { from: string[]; count?: number }; count?: number };

/** «level=0;1|class=Cleric;Wizard|school=E;D|components & miscellaneous=ritual|spell attack=m;r» → filtro. */
export function filtroDe(choose: string): FiltroConjuros {
  const f: FiltroConjuros = { niveles: [] };
  for (const parte of choose.split('|')) {
    const [k, v = ''] = parte.split('=');
    const vals = v.split(';').map((s) => s.trim()).filter(Boolean);
    if (k === 'level') f.niveles = vals.map(Number);
    else if (k === 'class') f.clases = vals.map((c) => CLASE[c.toLowerCase()] ?? c);
    else if (k === 'school') f.escuelas = vals.map((e) => ESCUELA[e] ?? e);
    else if (/miscellaneous/.test(k) && vals.includes('ritual')) f.ritual = true;
    else if (k === 'spell attack') f.ataque = true;
  }
  return f;
}

/** «hellish rebuke|xphb#2» → nombre y nivel al que se lanza; «#c» es un truco. */
const nombreDe = (s: string) => {
  const [base, marca] = s.split('#');
  const nombre = base.split('|')[0].trim().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/'S\b/g, "'s");
  return { nombre, ...(marca && /^\d+$/.test(marca) ? { aNivel: Number(marca) } : {}) };
};

/** Un conjuro o un hueco de una lista, con el uso y el nivel en que se gana. */
function itemsDe(lista: unknown, desde: number, uso: UsoOtorgado, usos?: number | 'pb'): ConjuroOtorgado[] {
  const r: ConjuroOtorgado[] = [];
  for (const x of ([] as unknown[]).concat(lista ?? [])) {
    const extra = { desde, uso, ...(usos != null ? { usos } : {}) };
    if (typeof x === 'string') r.push({ ...nombreDe(x), ...extra });
    else if (x && typeof x === 'object' && 'choose' in x) {
      const h = x as Hueco;
      if (typeof h.choose === 'string') r.push({ elige: { ...filtroDe(h.choose), cuantos: h.count ?? 1 }, ...extra });
      else r.push({ elige: { niveles: [], de: h.choose.from.map((n) => nombreDe(n).nombre), cuantos: h.choose.count ?? h.count ?? 1 }, ...extra });
    }
  }
  return r;
}

/** Lo que cuelga de un nivel: una lista, o { will, daily, rest, ritual, _ }. */
function deNivel(v: unknown, desde: number, base: UsoOtorgado, recurso = 'recurso'): ConjuroOtorgado[] {
  if (Array.isArray(v)) return itemsDe(v, desde, base);
  if (!v || typeof v !== 'object') return [];
  const r: ConjuroOtorgado[] = [];
  for (const [k, w] of Object.entries(v as Record<string, unknown>)) {
    if (k === '_') r.push(...deNivel(w, desde, base, recurso));
    else if (k === 'will') r.push(...itemsDe(w, desde, 'voluntad'));
    else if (k === 'ritual') r.push(...itemsDe(w, desde, 'ritual'));
    else if (k === 'resource') {
      // Se paga con un recurso de la clase (ki): la clave es lo que cuesta
      for (const [coste, l] of Object.entries(w as Record<string, unknown>)) r.push(...itemsDe(l, desde, 'recurso').map((c) => ({ ...c, recurso: { coste: Number(coste) || 1, nombre: recurso } })));
    } else if (k === 'daily' || k === 'rest') {
      for (const [veces, l] of Object.entries(w as Record<string, unknown>)) {
        const usos = veces === 'pb' ? 'pb' : Number.parseInt(veces, 10) || 1;
        r.push(...itemsDe(l, desde, k === 'daily' ? 'largo' : 'corto', usos));
      }
    }
  }
  return r;
}

/** `known` / `innate` / `prepared` por nivel de personaje («_» es desde el principio; «s2» es por nivel de conjuro). */
function porNiveles(v: unknown, base: UsoOtorgado, recurso?: string): ConjuroOtorgado[] {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [];
  return Object.entries(v as Record<string, unknown>).flatMap(([k, w]) => {
    const desde = k === '_' ? 1 : /^s(\d)$/.test(k) ? Math.max(1, Number(k.slice(1)) * 2 - 1) : Number(k) || 1;
    return deNivel(w, desde, base, recurso);
  });
}

/** Los conjuros que da una raza o dote, o undefined si no da ninguno que se pueda estructurar. */
export function conjurosOtorgadosDe(lista: Bloque[] | undefined): ConjurosOtorgados[] | undefined {
  if (!lista?.length) return undefined;
  const r = lista.map((b): ConjurosOtorgados => {
    // `known` con un conjuro de nivel es conocido de siempre; lo innato sin usos es a voluntad
    const conjuros = [...porNiveles(b.known, 'conocido'), ...porNiveles(b.innate, 'voluntad', b.resourceName), ...porNiveles(b.prepared, 'preparado')];
    const car: ConjurosOtorgados['car'] = b.ability === 'inherit' ? 'heredada'
      : typeof b.ability === 'string' ? (CAR[b.ability] ? [CAR[b.ability]] : undefined)
        : b.ability?.choose?.map((k) => CAR[k]).filter(Boolean);
    return { ...(b.name ? { lista: b.name } : {}), ...(car && (car === 'heredada' || car.length) ? { car } : {}), conjuros: conjuros.sort((a, c) => a.desde - c.desde) };
  }).filter((b) => b.conjuros.length);
  return r.length ? r : undefined;
}

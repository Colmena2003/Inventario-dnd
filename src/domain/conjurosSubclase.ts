// Las listas de conjuros que da una subclase, sacadas de las tablas que trae el texto de sus rasgos en el compendio:
//   «Fiend Expanded Spells / Spell Level | Spells / 1st | burning hands, command»  → lista ampliada: se suman a la
//     lista de la clase y se eligen como cualquier otro (la fila es el nivel de conjuro);
//   «Life Domain Spells / Cleric Level | Spells / 1st | bless, cure wounds»          → siempre preparados al llegar a
//     ese nivel de clase (dominios, juramentos, círculos, subclases de 2024…).
// Puro: el texto entra y salen las filas con los nombres, y aparte se buscan sus fichas en el catálogo.

import { rasgoDeEntrada, type EntradaClase, type EntradaConjuro, type SubclaseCompendio } from './compendio';
import type { Edicion } from './ediciones';
import { claseDelCompendio } from './subclases';
import type { FuenteConjuro, HabilidadPj, Personaje } from './tipos';

export interface TablaConjuros {
  /** «Fiend Expanded Spells», «Arctic»: la línea que la encabeza, si la hay. */
  titulo?: string;
  /** Lista ampliada (se eligen) o conjuros que se tienen siempre preparados. */
  ampliada: boolean;
  /** «Spell», «Cleric», «Warlock»…: de qué es el nivel de cada fila. */
  columna: string;
  /** Cada fila: su nivel (de conjuro en la ampliada, de clase en la otra) y los nombres en inglés. */
  filas: { nivel: number; nombres: string[] }[];
  /** Primera y última línea del texto que ocupa (con el título), para pintarla en su sitio. */
  desde: number;
  hasta: number;
}

const CABECERA = /^\s*(.+?) Level\s*\|\s*(.*Spells?.*)$/i;
const FILA = /^\s*(\d+)(?:st|nd|rd|th)?\s*\|\s*(.+)$/i;

/** Las tablas de conjuros de un texto, con las líneas que ocupan. */
export function tablasDeConjuros(texto: string): TablaConjuros[] {
  const lineas = texto.split('\n');
  const r: TablaConjuros[] = [];
  for (let i = 0; i < lineas.length; i++) {
    const cab = CABECERA.exec(lineas[i]);
    if (!cab) continue;
    const filas: TablaConjuros['filas'] = [];
    let j = i + 1;
    for (; j < lineas.length; j++) {
      const f = FILA.exec(lineas[j]);
      if (!f) break;
      filas.push({ nivel: Number(f[1]), nombres: f[2].split(',').map((s) => s.trim()).filter(Boolean) });
    }
    if (!filas.length) continue;
    // El título es la línea de antes si es corta y no es un párrafo («Fiend Expanded Spells», «Arctic»)
    const previa = lineas[i - 1]?.trim();
    const conTitulo = !!previa && previa.length <= 60 && !previa.includes('|') && !/[.:]$/.test(previa);
    const columna = cab[1].trim();
    r.push({
      ...(conTitulo ? { titulo: previa } : {}),
      ampliada: /^spell$/i.test(columna) || (conTitulo && /expanded/i.test(previa)),
      columna, filas, desde: conTitulo ? i - 1 : i, hasta: j - 1,
    });
    i = j - 1;
  }
  return r;
}

const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '');

/** La ficha de un conjuro por su nombre en inglés («blindness/deafness»), o undefined si el catálogo no lo tiene. */
export function conjuroPorNombre(conjuros: EntradaConjuro[], nombre: string): EntradaConjuro | undefined {
  const k = clave(nombre);
  return conjuros.find((x) => clave(x.nombre) === k);
}

/** Las tablas de los rasgos de la subclase que ya tiene a ese nivel de clase. */
function tablasDeSubclase(sub: SubclaseCompendio | undefined, nivelClase: number): TablaConjuros[] {
  // Si un rasgo trae varias tablas sin título de «Spells» (las tierras del círculo del druida), son alternativas: no se suman
  return (sub?.rasgos ?? []).filter((r) => r.nivel <= nivelClase).flatMap((r) => {
    const t = tablasDeConjuros(r.descripcion);
    return t.length > 1 ? t.filter((x) => /spells/i.test(x.titulo ?? '')) : t;
  });
}

const fichas = (conjuros: EntradaConjuro[], nombres: string[]) =>
  [...new Set(nombres.map((n) => conjuroPorNombre(conjuros, n)).filter((x): x is EntradaConjuro => !!x))];

/** Los conjuros de la lista ampliada de la subclase hasta ese nivel de conjuro, para añadirlos a los elegibles. */
export function listaAmpliada(conjuros: EntradaConjuro[], sub: SubclaseCompendio | undefined, nivelClase: number, nivelMax: number): EntradaConjuro[] {
  return fichas(conjuros, tablasDeSubclase(sub, nivelClase).filter((t) => t.ampliada).flatMap((t) => t.filas.filter((f) => f.nivel <= nivelMax).flatMap((f) => f.nombres)));
}

/** Los que la subclase da siempre preparados hasta ese nivel de clase. */
export function siemprePreparados(conjuros: EntradaConjuro[], sub: SubclaseCompendio | undefined, nivelClase: number): EntradaConjuro[] {
  return fichas(conjuros, tablasDeSubclase(sub, nivelClase).filter((t) => !t.ampliada).flatMap((t) => t.filas.filter((f) => f.nivel <= nivelClase).flatMap((f) => f.nombres)));
}

const esDeConjuro = (h: HabilidadPj) => !!h.conjuro || h.tipo === 'conjuro';

/** La ficha del compendio de un conjuro de la ficha: por su id o, si no, por su nombre. */
const entradaDe = (conjuros: EntradaConjuro[], h: HabilidadPj) => conjuros.find((x) => x.id === h.compendioId) ?? conjuroPorNombre(conjuros, h.nombre);

/** Lanzamientos gratis que da un rasgo junto a su conjuro siempre preparado. */
export type GratisRasgo = { usos: number; descanso: 'largo' | 'corto' };

const SIEMPRE = /always (?:have|has) (?:the )?([^.;]+?)(?: spells?)? prepared/gi;
const GRATIS = /cast (?:it|the spell|this spell)(?: (once|twice))?[^.]*?without (?:expending )?a spell slot[^.]*\.([^.]*\.)?/i;

/**
 * [5.5e] Los conjuros que un rasgo dice en una frase que se tienen siempre preparados («You always have the Hunter's
 * Mark spell prepared», «You always have Counterspell prepared», «the Power Word Heal and Power Word Kill spells»), con
 * los lanzamientos sin espacio que da («You can cast it twice without expending a spell slot… Long Rest»). Lo que no
 * es un nombre del catálogo («certain spells», «the listed spells», «these spells») no cuenta.
 */
export function conjurosDeFrase(conjuros: EntradaConjuro[], texto: string): { fichas: EntradaConjuro[]; gratis?: GratisRasgo } {
  const fichas: EntradaConjuro[] = [];
  let gratis: GratisRasgo | undefined;
  for (const m of texto.matchAll(SIEMPRE)) {
    const nombres = m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
    const suyas = nombres.map((n) => conjuroPorNombre(conjuros, n)).filter((x): x is EntradaConjuro => !!x);
    if (!suyas.length) continue;
    fichas.push(...suyas.filter((x) => !fichas.includes(x)));
    const g = GRATIS.exec(texto.slice(m.index! + m[0].length, m.index! + m[0].length + 400));
    if (g) gratis = { usos: g[1] === 'twice' ? 2 : 1, descanso: /short or long rest/i.test(g[0]) ? 'corto' : 'largo' };
  }
  return { fichas, ...(gratis ? { gratis } : {}) };
}

/**
 * [2024] Conjuros del vestigio (brujo): el dominio de clérigo que eligió (decisiones.ts, «Dominio del vestigio») da su
 * tabla de conjuros por nivel de brujo. Clave: «subclase del brujo|rasgo|nivel».
 */
export const DOMINIO_VESTIGIO = { sub: 'subclase:warlock-vestige-2024-au', rasgo: 'Vestige Spells', nivel: 3 } as const;

/** El dominio de clérigo de 2024 que eligió para su vestigio, o undefined. */
function dominioDelVestigio(clases: EntradaClase[], p: Personaje): SubclaseCompendio | undefined {
  const eleccion = (p.habilidades ?? []).find((h) => h.compendioId?.startsWith(`${DOMINIO_VESTIGIO.sub}:vestige-spells:`));
  const dominio = eleccion?.compendioId?.split(':').pop();
  return dominio ? clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === `subclase:cleric-${dominio}-2024`) : undefined;
}

type Concesion = { origen: string; fuente: FuenteConjuro; ficha: EntradaConjuro; gratis?: GratisRasgo };

/** Lo que dan siempre preparado la clase y la subclase de cada clase del personaje, hasta su nivel. */
function concesiones(cat: { edicion: Edicion; clases: EntradaClase[]; conjuros: EntradaConjuro[] }, p: Personaje): { lista: Concesion[]; vigentes: Set<string> } {
  const lista: Concesion[] = [];
  const vigentes = new Set<string>();
  const poner = (origen: string, fuente: FuenteConjuro, ficha: EntradaConjuro, gratis?: GratisRasgo) => {
    if (!lista.some((x) => x.ficha.id === ficha.id)) lista.push({ origen, fuente, ficha, ...(gratis ? { gratis } : {}) });
  };
  for (const c of p.clases) {
    const clase = claseDelCompendio(cat.clases, c.clase, cat.edicion);
    if (!clase) continue;
    vigentes.add(clase.id);
    const deClase: FuenteConjuro = { tipo: 'clase', nombre: clase.nombre };
    for (const r of (clase.rasgos ?? []).filter((x) => x.nivel <= c.nivel)) {
      const { fichas, gratis } = conjurosDeFrase(cat.conjuros, r.descripcion);
      fichas.forEach((x) => poner(clase.id, deClase, x, gratis));
    }
    const sub = c.subclaseId ? clase.subclases?.find((s) => s.id === c.subclaseId) : undefined;
    if (!sub) continue;
    vigentes.add(sub.id);
    const deSub: FuenteConjuro = { tipo: 'subclase', nombre: sub.nombre };
    siemprePreparados(cat.conjuros, sub, c.nivel).forEach((x) => poner(sub.id, deSub, x));
    if (sub.id === DOMINIO_VESTIGIO.sub && c.nivel >= DOMINIO_VESTIGIO.nivel) siemprePreparados(cat.conjuros, dominioDelVestigio(cat.clases, p), c.nivel).forEach((x) => poner(sub.id, deSub, x));
    for (const r of sub.rasgos.filter((x) => x.nivel <= c.nivel)) {
      const { fichas, gratis } = conjurosDeFrase(cat.conjuros, r.descripcion);
      fichas.forEach((x) => poner(sub.id, deSub, x, gratis));
    }
  }
  return { lista, vigentes };
}

const esDeClase = (h: HabilidadPj) => h.fuente?.tipo === 'clase' || h.fuente?.tipo === 'subclase';

/**
 * Pone en la ficha los conjuros que su clase y su subclase dan siempre preparados hasta su nivel: las tablas de
 * dominios, juramentos, círculos y patrones, y las frases de los rasgos (el Hunter's Mark del explorador de 2024, el
 * Divine Smite del paladín…), con sus lanzamientos gratis. Van marcados con su `fuente`, así que no ocupan cupo de
 * preparados ni se pueden quitar. Si ya los tenía elegidos a mano, los marca en vez de duplicarlos; los de una clase o
 * subclase que ya no tiene, se quitan. Devuelve el mismo personaje si no hay nada que cambiar. Puro.
 */
export function conConjurosDeSubclase(cat: { edicion: Edicion; clases: EntradaClase[]; conjuros: EntradaConjuro[] }, p: Personaje, ids: () => string): Personaje {
  const { lista, vigentes } = concesiones(cat, p);
  let cambia = false;
  // Lo de una clase o subclase que ya no tiene se va
  let habilidades = (p.habilidades ?? []).filter((h) => {
    const fuera = esDeClase(h) && !!h.origen && !vigentes.has(h.origen);
    if (fuera) cambia = true;
    return !fuera;
  });
  // Los que cambió por otros al subir de nivel (Psionic Spells, Clockwork Magic) no vuelven
  const cambiados = new Set(habilidades.map((h) => h.enLugarDe));
  for (const { origen, fuente, ficha: x, gratis } of lista) {
    if (cambiados.has(x.id)) continue;
    const i = habilidades.findIndex((h) => esDeConjuro(h) && entradaDe(cat.conjuros, h)?.id === x.id);
    const h = i >= 0 ? habilidades[i] : undefined;
    // Ya lo da otra cosa (la raza, una dote, otra clase): se queda como está
    if (h?.origen && h.origen !== origen) continue;
    const usos = gratis && x.conjuro.nivel > 0
      ? { usosMax: gratis.usos, usos: Math.min(gratis.usos, h?.usosMax != null ? h.usos ?? h.usosMax : gratis.usos), recarga: gratis.descanso === 'corto' ? 'Descanso corto' : 'Descanso largo', usosGratis: true }
      : {};
    const marca = { origen, fuente, ...(x.conjuro.nivel > 0 ? { preparado: true } : {}), ...usos };
    if (!h) {
      habilidades = [...habilidades, { ...rasgoDeEntrada(x, ids()), ...marca }];
      cambia = true;
      continue;
    }
    const nuevo = { ...h, ...marca };
    if (JSON.stringify(nuevo) === JSON.stringify(h)) continue;
    habilidades = habilidades.map((y, j) => (j === i ? nuevo : y));
    cambia = true;
  }
  return cambia ? { ...p, habilidades } : p;
}

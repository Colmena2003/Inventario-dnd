// Espacios de conjuro [5e]: cuántos tiene cada personaje por nivel según sus clases (con las reglas de
// multiclase), cuántos ha gastado y la magia del pacto del brujo, que va aparte y vuelve con un descanso corto.

import { claseCaseraDe, esIdCasero, preparadosCaseros } from './rasgosCaseros';
import { claseEnRegla } from './catalogo';
import { clasesDeRegla } from './reglas';
import { gastarPagoDote, pagosDeDote, type PagoDote } from './pagosDote';
import { norm } from './texto';
import { espaciosDeObjetos, gastarGratisObjeto, rasgoDe } from './conjurosObjeto';
import { EDICION_DEFECTO, edicionPj, type Edicion } from './ediciones';
import { deIdHabilidadObjeto, usarHabilidadObjeto } from './habilidadesObjeto';
import type { DatosConjuro, Estado, HabilidadPj, Personaje, TiradaHab } from './tipos';
import { conPersonaje as fijar } from './conPersonaje';
import { quitarEfecto } from './uso';
import { guardaAlLanzar } from './guardas';
import { gastaJuntos } from './conjurosGratis';
import { gastarReserva, precioDe, reservaParaConjuro, topeDePrecio, type ReservaConjuro } from './conjurosPagados';

/** Espacios por nivel de conjuro de un lanzador completo, por nivel de lanzador (1–20). */
const TABLA: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

type Lanzador = 'completo' | 'medio' | 'artifice' | 'pacto' | 'tercio';

/** [5e] Espacios de un lanzador de un tercio (Caballero Sobrenatural, Embaucador Arcano) que lo es en una sola clase, por nivel de clase. */
const TABLA_TERCIO: number[][] = [
  [], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1],
];

/** Las subclases que dan magia a una clase que no lanza: el guerrero y el pícaro de un tercio. */
const SUBCLASE_TERCIO = /eldritch|caballero (m[aá]gico|sobrenatural|arcano)|arcane trickster|embaucador arcano|truh[aá]n arcano/i;

const CLASES: [RegExp, Lanzador][] = [
  [/^(bard|cl[eé]rig|druid|hechicer|mag[oa])/i, 'completo'],
  [/^(palad|explorador|guardabosque)/i, 'medio'],
  [/^art[ií]fic/i, 'artifice'],
  [/^(brujo|bruja)/i, 'pacto'],
];

const lanzador = (clase: string, subclase?: string, subclaseId?: string): Lanzador | undefined =>
  CLASES.find(([re]) => re.test(clase.trim()))?.[1] ?? (/^(guerrero|fighter|p[ií]caro|rogue)/i.test(clase.trim()) && SUBCLASE_TERCIO.test(`${subclase ?? ''} ${subclaseId ?? ''}`) ? 'tercio'
    // [AU] El Guerrero de las artes místicas (monje) también lanza como un tercio
    : /^(monje|monk)/i.test(clase.trim()) && /mystic[- ]arts|artes m[ií]sticas/i.test(`${subclase ?? ''} ${subclaseId ?? ''}`) ? 'tercio' : undefined);

type Clase = Personaje['clases'][number];
/** Cómo lanza una de sus clases; la casera, como diga su ficha. */
const tipoLanzador = (p: Partial<Pick<Personaje, 'clasesCaseras'>>, c: Clase): Lanzador | 'propia' | undefined =>
  // Una casera que cuenta como Guerrero y elige una subclase del manual que lanza (Eldritch Knight) lanza como ella
  (c.casera ? claseCaseraDe(p, c)?.magia?.progresion ?? (c.cuentaComo && c.subclaseId && !esIdCasero(c.subclaseId) && lanzador(c.cuentaComo, c.subclase, c.subclaseId) === 'tercio' ? 'tercio' : undefined) : lanzador(claseEnRegla(c.clase), esIdCasero(c.subclaseId) ? undefined : c.subclase, c.subclaseId));

/** La edición con la que cuenta sus espacios: la suya; si no la trae, la que se pase (la de la campaña). */
const edDe = (p: Personaje, ed?: Edicion): Edicion => p.edicion ?? ed ?? EDICION_DEFECTO;

/**
 * Nivel de lanzador para la tabla común: completos enteros, medios la mitad (artífice redondeando hacia arriba).
 * [5e] Paladín y explorador: en 2014 empiezan a nivel 2 y en multiclase cuentan la mitad hacia abajo; en 2024 lanzan
 * desde nivel 1 y cuentan la mitad hacia arriba, como el artífice.
 */
function nivelLanzador(p: Personaje, ed: Edicion): number {
  const medio = (nivel: number) => (ed === '2024' ? Math.ceil(nivel / 2) : Math.floor(nivel / 2));
  const lanzan = p.clases.map((c) => ({ ...c, t: tipoLanzador(p, c) })).filter((c) => c.t && c.t !== 'pacto' && c.t !== 'propia');
  if (lanzan.length === 1) {
    // Con una sola clase lanzadora, un paladín o explorador de 2014 empieza a nivel 2 (el de 2024, a nivel 1)
    const c = lanzan[0];
    if (c.t === 'completo') return c.nivel;
    if (c.t === 'artifice') return Math.ceil(c.nivel / 2);
    // El tercio con una sola clase tiene su propia tabla (se resuelve en espaciosMax): aquí solo su nivel de lanzador equivalente
    if (c.t === 'tercio') return Math.floor(c.nivel / 3);
    return ed === '2014' && c.nivel < 2 ? 0 : Math.ceil(c.nivel / 2);
  }
  return lanzan.reduce((s, c) => s + (c.t === 'completo' ? c.nivel : c.t === 'artifice' ? Math.ceil(c.nivel / 2) : c.t === 'tercio' ? Math.floor(c.nivel / 3) : medio(c.nivel)), 0);
}

/**
 * Espacios máximos por nivel de conjuro (índice 0 = nivel 1), sin contar el pacto. `ed`: la edición de la campaña, para
 * un personaje que no trae la suya (con el estado a mano, `edicionPj(e, p)`).
 */
export function espaciosMax(p: Personaje, ed?: Edicion): number[] {
  if (p.espaciosMax?.some((n) => n > 0)) return p.espaciosMax.map((n) => Math.max(0, Math.floor(n || 0)));
  // Un único lanzador de un tercio usa su tabla propia; si comparte magia con otras clases, suman sus niveles entre tres
  const lanza = p.clases.filter((c) => { const t = tipoLanzador(p, c); return t && t !== 'pacto' && t !== 'propia'; });
  if (lanza.length === 1 && tipoLanzador(p, lanza[0]) === 'tercio') return conPropios(p, TABLA_TERCIO[Math.min(20, Math.floor(lanza[0].nivel)) - 1] ?? []);
  const nivel = Math.min(20, Math.floor(nivelLanzador(p, edDe(p, ed))));
  return conPropios(p, nivel > 0 ? TABLA[nivel - 1] : []);
}

/** Una clase casera con su propia tabla de espacios los suma aparte de los de las demás. */
function conPropios(p: Personaje, base: number[]): number[] {
  const filas = p.clases.flatMap((c) => { const m = claseCaseraDe(p, c)?.magia; return m?.progresion === 'propia' ? [m.espacios?.[Math.min(20, c.nivel) - 1] ?? []] : []; });
  if (!filas.length) return base;
  const r = Array.from({ length: 9 }, (_, i) => [base, ...filas].reduce((s, f) => s + Math.max(0, Math.floor(f[i] || 0)), 0));
  while (r.length && !r[r.length - 1]) r.pop();
  return r;
}

/** [5e] Magia del pacto: cuántos espacios y de qué nivel, según el nivel de brujo. */
export function pacto(p: Personaje): { espacios: number; nivel: number } | null {
  const brujo = p.clases.filter((c) => tipoLanzador(p, c) === 'pacto').reduce((s, c) => s + c.nivel, 0);
  if (!brujo) return null;
  return {
    espacios: brujo >= 17 ? 4 : brujo >= 11 ? 3 : brujo >= 2 ? 2 : 1,
    nivel: Math.min(5, Math.ceil(brujo / 2)),
  };
}

/**
 * Los espacios de la clase más los que dan sus objetos (`extra`, de conjurosObjeto.ts: `espaciosDeObjetos`) y los
 * creados con puntos de hechicería (`espaciosCreados`).
 */
export function espaciosConExtra(p: Personaje, extra: readonly number[] = [], ed?: Edicion): number[] {
  const base = espaciosMax(p, ed);
  const creados = p.espaciosCreados ?? [];
  if (!extra.some((n) => n > 0) && !creados.some((n) => n > 0)) return base;
  return Array.from({ length: Math.max(base.length, extra.length, creados.length) }, (_, i) => (base[i] ?? 0) + (extra[i] ?? 0) + (creados[i] ?? 0));
}

/**
 * `extra`: cuántos de esos espacios son de objetos; `creados`: cuántos se crearon con puntos de hechicería. Los dos se
 * pintan aparte.
 */
export type EspaciosNivel = { nivel: number; max: number; usados: number; extra?: number; creados?: number };

/** Lo que enseña la ficha: los niveles con espacios, con los gastados y los que dan sus objetos. */
export function espaciosDe(p: Personaje, extra: readonly number[] = [], ed?: Edicion): { niveles: EspaciosNivel[]; pacto: (EspaciosNivel & { espacios: number }) | null } {
  const max = espaciosConExtra(p, extra, ed);
  const niveles = max.map((m, i) => ({
    nivel: i + 1, max: m, usados: Math.min(m, p.espaciosUsados?.[i] ?? 0),
    ...(extra[i] ? { extra: extra[i] } : {}), ...(p.espaciosCreados?.[i] ? { creados: p.espaciosCreados[i] } : {}),
  })).filter((x) => x.max > 0);
  const pc = pacto(p);
  return { niveles, pacto: pc ? { nivel: pc.nivel, max: pc.espacios, espacios: pc.espacios, usados: Math.min(pc.espacios, p.pactoUsados ?? 0) } : null };
}


/**
 * Gasta (+1) o recupera (−1) un espacio de ese nivel (los de sus objetos cuentan). Lanza un error si no quedan. Un
 * espacio creado con puntos de hechicería se gasta el primero y deja de existir.
 */
export function gastarEspacio(e: Estado, personajeId: string, nivel: number, delta: 1 | -1): Estado {
  return fijar(e, personajeId, (p) => {
    const creados = p.espaciosCreados?.[nivel - 1] ?? 0;
    if (delta > 0 && creados > 0) {
      const resto = [...p.espaciosCreados!];
      resto[nivel - 1] = creados - 1;
      return { ...p, espaciosCreados: resto.some((n) => n > 0) ? resto : undefined };
    }
    // La edición de la campaña, por si el personaje no trae la suya (un estado de prueba puede venir sin campaña)
    const max = espaciosConExtra(p, espaciosDeObjetos(e, p), e.party ? edicionPj(e, p) : undefined)[nivel - 1] ?? 0;
    const usados = [...(p.espaciosUsados ?? [])];
    while (usados.length < nivel) usados.push(0);
    const nuevo = usados[nivel - 1] + delta;
    if (nuevo > max) throw new Error(`No quedan espacios de nivel ${nivel}`);
    usados[nivel - 1] = Math.max(0, nuevo);
    return { ...p, espaciosUsados: usados };
  });
}

/** Le da un espacio de ese nivel: vuelve uno gastado o, si no tiene ninguno gastado, se crea uno de más (dura hasta el descanso largo). */
export function darEspacio(e: Estado, personajeId: string, nivel: number): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p) return e;
  if (p.espaciosUsados?.[nivel - 1]) return gastarEspacio(e, personajeId, nivel, -1);
  const creados = [...(p.espaciosCreados ?? [])];
  while (creados.length < nivel) creados.push(0);
  creados[nivel - 1] += 1;
  return { ...e, personajes: e.personajes.map((x) => (x.id === personajeId ? { ...x, espaciosCreados: creados } : x)) };
}

export function gastarPacto(e: Estado, personajeId: string, delta: 1 | -1): Estado {
  return fijar(e, personajeId, (p) => {
    const pc = pacto(p);
    const nuevo = (p.pactoUsados ?? 0) + delta;
    if (!pc || nuevo > pc.espacios) throw new Error('No quedan espacios de pacto');
    return { ...p, pactoUsados: Math.max(0, nuevo) };
  });
}

// ── Conjuros aprendidos y preparados ───────────────────────────────

/** Los rasgos que se gestionan como conjuros: los del compendio y los escritos a mano de tipo conjuro. */
export const esConjuro = (h: Pick<HabilidadPj, 'tipo' | 'conjuro'>) => h.tipo === 'conjuro' || !!h.conjuro;

/** Su nivel; en uno escrito a mano sin datos, el que diga su coste («Nivel 3»). 0 = truco. */
export function nivelDeConjuro(h: Pick<HabilidadPj, 'conjuro' | 'coste'>): number {
  if (h.conjuro) return h.conjuro.nivel;
  if (h.coste && /truco/i.test(h.coste)) return 0;
  const m = h.coste?.match(/nivel\s*([1-9])/i);
  return m ? Number(m[1]) : 1;
}

/** [5.5e] Conjuros preparados por nivel de clase, de las tablas de cada clase. */
const PREPARADOS_2024: [RegExp, number[]][] = [
  [/^(bard|cl[eé]rig|druid)/i, [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]],
  [/^hechicer/i, [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]],
  [/^mag[oa]/i, [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25]],
  [/^(palad|explorador|guardabosque|art[ií]fic)/i, [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15]],
  [/^(brujo|bruja)/i, [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]],
];

/** [5e] Cuánto de su nivel cuenta para preparar: el resto de lanzadores conoce sus conjuros y no los prepara. */
const PREPARAN_2014: [RegExp, number][] = [[/^(cl[eé]rig|druid|mag[oa])/i, 1], [/^(palad|art[ií]fic)/i, 0.5]];

/**
 * Cuántos conjuros puede tener preparados, sumando sus clases, o null si no prepara (un bardo de 2014: sus
 * conjuros aprendidos están siempre listos). Es una guía: la ficha avisa al pasarse, no lo impide. `modificador`, uno para todas o el
 * de cada clase (`modDeClase`).
 */
export function preparadosMax(p: Pick<Personaje, 'clases'> & Partial<Pick<Personaje, 'clasesCaseras'>>, edicion: Edicion, modificador: number | ((c: Personaje['clases'][number]) => number)): number | null {
  const modDe = typeof modificador === 'number' ? () => modificador : modificador;
  let total: number | null = null;
  for (const c of p.clases) {
    const nivel = Math.max(1, Math.min(20, Math.floor(c.nivel)));
    if (c.casera) {
      const x = claseCaseraDe(p, c), m = x?.magia;
      if (m && m.modo !== 'conocidos' && m.conjuros) total = (total ?? 0) + preparadosCaseros(x, nivel, modDe(c));
      continue;
    }
    if (edicion === '2024') {
      const tabla = PREPARADOS_2024.find(([re]) => re.test(c.clase.trim()))?.[1];
      if (tabla) total = (total ?? 0) + tabla[nivel - 1];
      continue;
    }
    const parte = PREPARAN_2014.find(([re]) => re.test(c.clase.trim()))?.[1];
    // [5e] El paladín de 2014 no tiene Spellcasting hasta el nivel 2: antes, 0 preparados
    if (parte && /^palad/i.test(c.clase.trim()) && nivel < 2) { total = total ?? 0; continue; }
    if (parte) total = (total ?? 0) + Math.max(1, modDe(c) + Math.floor(nivel * parte));
  }
  return total;
}

/** Marca o desmarca un conjuro como preparado. */
export function prepararConjuro(e: Estado, personajeId: string, habilidadId: string, si: boolean): Estado {
  return fijar(e, personajeId, (p) => ({
    ...p,
    habilidades: (p.habilidades ?? []).map((h) => {
      if (h.id !== habilidadId) return h;
      if (si) return { ...h, preparado: true };
      const { preparado: _p, ...resto } = h;
      return resto;
    }),
  }));
}

const esDeConjuro = (h: HabilidadPj) => !!h.conjuro || h.tipo === 'conjuro';

/**
 * Añade y quita conjuros de la ficha de una vez (el selector de conjuros de la ficha: una sola acción para deshacer).
 * No duplica los que ya tiene por su entrada del compendio, y solo quita conjuros.
 */
export function aprenderConjuros(e: Estado, personajeId: string, anadir: HabilidadPj[], quitar: string[]): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p) throw new Error('El personaje ya no existe');
  if (anadir.some((h) => !h.conjuro)) throw new Error('Solo se pueden añadir conjuros');
  const fuera = new Set(quitar);
  const antes = p.habilidades ?? [];
  const quedan = antes.filter((h) => !fuera.has(h.id) || !esDeConjuro(h));
  const tiene = new Set(quedan.filter((h) => !vaAparte(h)).map((h) => h.compendioId).filter(Boolean));
  const nuevos = anadir.filter((h, i) => !h.compendioId || (!tiene.has(h.compendioId) && anadir.findIndex((y) => y.compendioId === h.compendioId) === i));
  if (!nuevos.length && quedan.length === antes.length) throw new Error('No hay cambios en los conjuros');
  return fijar(e, personajeId, (x) => ({ ...x, habilidades: [...quedan, ...nuevos] }));
}

// ── Lanzar un conjuro de la ficha ──────────────────────────────────

/**
 * Con qué se puede lanzar: `pacto` gasta magia del pacto (que siempre va a su único nivel), `ritual` no gasta
 * nada y `innato` gasta los usos del rasgo (`usos`: cuántos, si con más sube de nivel).
 */
export type OpcionLanzamiento = { nivel: number; pacto: boolean; libres: number; ritual?: boolean; innato?: boolean; gratis?: boolean; usos?: number; /** Lo paga una dote (pagosDote.ts). */ dote?: PagoDote; /** Lo paga una reserva de la clase (conjurosPagados.ts). */ pago?: { reserva: ReservaConjuro; cuesta: number; quedan: number; foco?: true } };

/**
 * [5e] Los espacios libres de su nivel o superior (con los que dan sus objetos, `extra`), y el pacto si llega a ese
 * nivel. Un truco no gasta nada: su única opción es el nivel 0.
 */
export function opcionesLanzamiento(p: Personaje, nivelConjuro: number, extra: readonly number[] = [], ed?: Edicion): OpcionLanzamiento[] {
  if (nivelConjuro <= 0) return [{ nivel: 0, pacto: false, libres: Infinity }];
  const { niveles, pacto: pc } = espaciosDe(p, extra, ed);
  const r: OpcionLanzamiento[] = niveles
    .filter((n) => n.nivel >= nivelConjuro && n.max > n.usados)
    .map((n) => ({ nivel: n.nivel, pacto: false, libres: n.max - n.usados }));
  if (pc && pc.nivel >= nivelConjuro && pc.max > pc.usados) r.push({ nivel: pc.nivel, pacto: true, libres: pc.max - pc.usados });
  return r;
}

/** El nivel al que sale como poco: el suyo o, si es un innato que se lanza a más, ese. */
export const nivelDeLanzar = (h: Pick<HabilidadPj, 'conjuro'>) => Math.max(h.conjuro?.nivel ?? 0, h.conjuro?.innato ? h.conjuro.aNivel ?? 0 : 0);


const MARCA_MAYOR: [RegExp, RegExp][] = [[/^dote:mark-of-making/, /^greater mark of making$/], [/^dote:mark-of-shadow/, /^greater mark of shadow$/]];
/** [2024] Greater Mark of Making (Magic Weapon) y of Shadow (Invisibility): «you cast the spell as its level 3 version» al lanzarlo gratis. */
function nivelGratis(p: Personaje, h: Partial<Pick<HabilidadPj, 'origen' | 'conjuro' | 'nombre'>>): number {
  const n = h.conjuro!.nivel, m = n === 2 && /^(?:magic weapon|invisibility)$/i.test(h.nombre ?? '') ? MARCA_MAYOR.find(([de]) => de.test(h.origen ?? '')) : undefined;
  return m && p.habilidades?.some((x) => x.tipo === 'dote' && m[1].test(x.nombre.toLowerCase())) ? 3 : n;
}

const TIENE_LIBRO_2014 = /^(mag[oa]|bard)/i;
const PREPARADO_2014 = /^(cl[eé]rig|druid|art[ií]fic)/i;
/**
 * Lo tiene solo para rituales: lo dice su ficha, o viene de Ritual Caster (2014), Strixhaven Mascot o Book of Ancient Secrets
 * («You can't cast the spells except as rituals»).
 */
const soloRitual = (h: Partial<Pick<HabilidadPj, 'origen' | 'conjuro'>>) =>
  !!h.conjuro?.soloRitual || /^(?:dote:ritual-caster$|dote:strixhaven-mascot|opcion:book-of-ancient-secrets)/.test(h.origen ?? '');

/**
 * Ese conjuro no se lanza con espacios: el que da la raza, una dote o un rasgo una vez al día (el Darkness del tiefling de 2014) o
 * solo como ritual. Aprenderlo con la clase, o que lo dé la subclase, no es repetirlo: va aparte, y ese sí gasta espacios.
 */
export const vaAparte = (h: Pick<HabilidadPj, 'origen' | 'conjuro'>) => !!h.origen && !!h.conjuro?.nivel && (!!h.conjuro.innato || soloRitual(h));

/**
 * ¿Puede lanzarlo como ritual? [2014] Solo con Ritual Casting: el mago desde su libro y el bardo los que conoce; clérigo,
 * druida y artífice, si lo tienen preparado; el brujo, con Book of Ancient Secrets; y lo que lo dice él mismo (la dote Ritual Caster, Spirit Seeker,
 * el Find Familiar de Pact of the Chain: «can cast it as a ritual»). [2024] «If you
 * have a spell prepared that has the Ritual tag, you can cast it as a ritual»; el mago (Ritual Adept), desde su libro.
 * Preparado: marcado, o siempre preparado porque lo da algo (`origen`). Una clase casera hace rituales con lo que tenga listo.
 */
export function puedeRitual(p: Pick<Personaje, 'clases' | 'habilidades'> & Partial<Pick<Personaje, 'clasesCaseras'>>, h: Pick<HabilidadPj, 'conjuro'> & Partial<Pick<HabilidadPj, 'origen' | 'preparado'>>, ed: Edicion): boolean {
  const c = h.conjuro;
  if (!c?.ritual || c.nivel <= 0 || c.innato) return false;
  if (soloRitual(h) || /^(?:dote:ritual-caster|opcion:pact-of-the-chain)/.test(h.origen ?? '')) return true;
  const listo = !!h.preparado || !!h.origen;
  const clases = clasesDeRegla(p).map((x) => x.clase.trim());
  const casera = p.clases.some((x) => x.casera && !x.cuentaComo && claseCaseraDe(p, x)?.magia?.conjuros);
  if (casera && listo) return true;
  if (ed === '2024') return listo || clases.some((x) => /^mag[oa]/i.test(x));
  if (clases.some((x) => TIENE_LIBRO_2014.test(x))) return true;
  if (listo && clases.some((x) => PREPARADO_2014.test(x))) return true;
  return clases.some((x) => /^bruj/i.test(x)) && !!p.habilidades?.some((x) => !x.conjuro && norm(x.nombre) === 'book of ancient secrets');
}

/**
 * Con qué puede lanzar ESE conjuro: sus usos o la reserva que lo paga si es innato; si no, sus lanzamientos gratis (los de
 * un objeto), sus espacios (con los de sus objetos, `extra`) y, si lo admite, como ritual.
 */
export function opcionesDe(p: Personaje, h: Pick<HabilidadPj, 'conjuro' | 'usos' | 'usosMax' | 'usosGratis'> & Partial<Pick<HabilidadPj, 'coste' | 'nombre' | 'origen' | 'preparado'>>, extra: readonly number[] = [], ed?: Edicion): OpcionLanzamiento[] {
  const c = h.conjuro;
  if (!c) return [];
  if (c.innato) {
    const precio = precioDe(h), reserva = precio && reservaParaConjuro(p, precio.reserva);
    // Se paga con ki, Canalizar o hechicería: cada punto de más, un nivel más si el rasgo lo permite
    if (precio && reserva) {
      const base = nivelDeLanzar(h), libres = Math.floor(reserva.quedan / precio.cuesta);
      const max = c.nivel > 0 ? Math.min(topeDePrecio(p, h, precio.cuesta), reserva.quedan) - precio.cuesta + 1 : 1;
      return libres < 1 ? [] : Array.from({ length: Math.min(max, 10 - base) }, (_, i) => ({ nivel: base + i, pacto: false, libres, innato: true, pago: { reserva: precio.reserva, cuesta: precio.cuesta + i, quedan: reserva.quedan, ...(precio.foco ? { foco: true as const } : {}) } }));
    }
    const libres = h.usosMax == null ? Infinity : h.usos ?? h.usosMax;
    if (libres <= 0) return [];
    // Una varita: cada carga de más, un nivel más (hasta el 9)
    const base = nivelDeLanzar(h);
    const max = c.subeConUsos && c.nivel > 0 ? Math.min(c.subeConUsos, libres, 10 - base) : 1;
    return Array.from({ length: max }, (_, i) => ({ nivel: base + i, pacto: false, libres, innato: true, ...(max > 1 ? { usos: i + 1 } : {}) }));
  }
  if (soloRitual(h)) return c.nivel > 0 ? [{ nivel: c.nivel, pacto: false, libres: Infinity, ritual: true }] : [];
  const gratis = h.usosGratis && h.usosMax != null ? h.usos ?? h.usosMax : 0;
  const conDote = pagosDeDote(p, h, !h.preparado && !h.origen && preparadosMax(p, '2024', 0) != null).map((x) => ({ nivel: x.nivel, pacto: false, libres: 1, dote: x.dote }));
  return [
    ...(gratis > 0 ? [{ nivel: nivelGratis(p, h), pacto: false, libres: gratis, gratis: true }] : []),
    ...conDote.filter((x) => x.dote !== 'psionica'),
    // Los puntos de hechicería, detrás de sus espacios: por defecto se gasta un espacio, como siempre
    ...opcionesLanzamiento(p, c.nivel, extra, ed), ...conDote.filter((x) => x.dote === 'psionica'), ...(puedeRitual(p, h, edDe(p, ed)) ? [{ nivel: c.nivel, pacto: false, libres: Infinity, ritual: true }] : []),
  ];
}

/** Un uso de lo que deja hacer un conjuro (una de las estrellas de Corona de estrellas); con el último, el conjuro se acaba. */
export function gastarAccionActiva(e: Estado, personajeId: string, h: HabilidadPj): Estado {
  const quedan = (h.usos ?? h.usosMax ?? 0) - 1;
  if (quedan < 0) throw new Error(`${h.nombre}: no quedan`);
  const { efectoId: id, fijo } = h.conjuro!.repite!;
  // Gastado el último de sus botones, el conjuro se acaba (la Corona de estrellas, sin estrellas)
  const otros = e.personajes.find((q) => q.id === personajeId)?.efectos?.find((ef) => ef.id === id)?.acciones?.filter((x) => x.id !== h.id) ?? [];
  if (!fijo && quedan === 0 && (h.conjuro!.repite!.acaba || (!otros.length && !h.conjuro!.repite!.sigue))) return quitarEfecto(e, personajeId, id);
  if (!fijo && quedan === 0) return fijar(e, personajeId, (q) => ({ ...q, efectos: q.efectos?.map((ef) => (ef.id === id ? { ...ef, acciones: otros } : ef)) }));
  return fijar(e, personajeId, (q) => ({
    ...q, efectos: q.efectos?.map((ef) => (ef.id === id ? { ...ef, acciones: ef.acciones?.map((x) => (x.id === h.id ? { ...x, usos: quedan } : x)) } : ef)),
  }));
}

/**
 * Gasta lo que cuesta lanzar el rasgo con ese espacio. Lanza un error si no se puede; un truco devuelve el mismo
 * estado. Se apoya en gastarEspacio y gastarPacto, así que los descansos lo recuperan como cualquier otro. Vale
 * también para los conjuros que enseña un objeto (`gratis`: gasta uno de sus lanzamientos sin espacio).
 */
function gastarLanzamiento(e: Estado, personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean; gratis?: boolean; dote?: PagoDote }): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p && rasgoDe(e, p, habilidadId);
  if (!p || !h?.conjuro) throw new Error('Ese conjuro ya no está en la ficha');
  if (con.gratis && !h.conjuro.innato) {
    if (!h.usosGratis || (h.usos ?? h.usosMax ?? 0) <= 0) throw new Error(`${h.nombre}: no quedan usos gratis`);
    if (h.origen?.startsWith('objeto:')) return gastarGratisObjeto(e, h.id, 1);
    return fijar(e, personajeId, (q) => ({ ...q, habilidades: (q.habilidades ?? []).map((x) => (x.id === h.id ? { ...x, usos: (h.usos ?? h.usosMax ?? 1) - 1 } : x)) }));
  }
  if (h.conjuro.innato) {
    if (h.usosMax == null) {
      const precio = precioDe(h);
      if (!precio) return e;
      const cuesta = precio.cuesta + Math.max(0, con.nivel - nivelDeLanzar(h));
      if (cuesta > topeDePrecio(p, h, precio.cuesta)) throw new Error(`${h.nombre} no puede subir tanto de nivel`);
      return fijar(e, personajeId, (q) => gastarReserva(q, precio.reserva, cuesta));
    }
    const gasta = h.conjuro.subeConUsos ? Math.max(1, con.nivel - h.conjuro.nivel + 1) : 1;
    if (gasta > (h.conjuro.subeConUsos ?? 1)) throw new Error(`${h.nombre} no puede subir tanto de nivel`);
    // El de un objeto gasta sus cargas o sus usos, que se guardan en el propio objeto
    if (h.conjuro.repite) return gastarAccionActiva(e, personajeId, h);
    if (deIdHabilidadObjeto(h.id)) return usarHabilidadObjeto(e, personajeId, h.id, -gasta);
    const quedan = h.usos ?? h.usosMax;
    if (quedan < gasta) throw new Error(`${h.nombre}: sin usos`);
    return fijar(e, personajeId, (q) => ({ ...q, habilidades: (q.habilidades ?? []).map((x) => (x.id === h.id ? { ...x, usos: quedan - gasta } : x)) }));
  }
  if (con.dote) {
    if (!pagosDeDote(p, h, false).some((x) => x.dote === con.dote && x.nivel === con.nivel)) throw new Error(`${h.nombre}: esa dote no puede pagarlo ahora`);
    return fijar(e, personajeId, (q) => gastarPagoDote(q, con.dote!, con.nivel));
  }
  if (con.ritual) {
    if (!puedeRitual(p, h, edicionPj(e, p))) throw new Error(`${h.nombre}: no puedes lanzarlo como ritual`);
    return e;
  }
  const nivelConjuro = h.conjuro.nivel;
  if (nivelConjuro <= 0) return e;
  if (con.nivel < nivelConjuro) throw new Error(`${h.nombre} necesita un espacio de nivel ${nivelConjuro} o superior`);
  if (con.pacto) {
    const pc = pacto(p);
    if (!pc || pc.nivel !== con.nivel) throw new Error(`No tienes magia del pacto de nivel ${con.nivel}`);
    return gastarPacto(e, personajeId, 1);
  }
  return gastarEspacio(e, personajeId, con.nivel, 1);
}

/** Lo que comparte el uso con el que ha lanzado gratis se gasta con él (conjurosGratis.ts). */
const conJuntos = (e: Estado, personajeId: string, h: HabilidadPj, con: { gratis?: boolean }): Estado => (h.conjuro?.innato || con.gratis ? fijar(e, personajeId, (q) => gastaJuntos(q, h)) : e);

/** Lanza un conjuro: gasta lo suyo y, si es una abjuración, levanta o repone el Arcane Ward de quien lo tenga (guardas.ts). */
export function lanzarConjuro(e: Estado, personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean; gratis?: boolean; dote?: PagoDote }): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p && rasgoDe(e, p, habilidadId);
  const gastado = gastarLanzamiento(e, personajeId, habilidadId, con), r = h ? conJuntos(gastado, personajeId, h, con) : gastado;
  return h ? reponeAlLanzar(guardaAlLanzar(r, personajeId, h, con), personajeId, h, con) : r;
}

/** Los rasgos que se reponen al lanzar un conjuro de su escuela. */
const REPONE_ESCUELA: { nombre: RegExp; ed: Edicion; escuela: RegExp; conEspacio?: true }[] = [
  // «You can also restore your use of it by casting an Enchantment spell with a spell slot»
  { nombre: /^(?:instinctive charm|encanto instintivo)$/, ed: '2024', escuela: /encantamiento|enchant/i, conEspacio: true },
  // «…until you finish a long rest or you cast a conjuration spell of 1st level or higher»
  { nombre: /^benign transposition$/, ed: '2014', escuela: /conjuraci|conjuration/i },
];

function reponeAlLanzar(e: Estado, personajeId: string, h: HabilidadPj, con: { ritual?: boolean; gratis?: boolean; dote?: PagoDote }): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || !h.conjuro?.nivel) return e;
  const sinEspacio = h.conjuro.innato || con.ritual || con.gratis || con.dote === 'ritual' || con.dote === 'psionica';
  const reglas = REPONE_ESCUELA.filter((r) => r.escuela.test(h.conjuro!.escuela ?? '') && r.ed === edicionPj(e, p) && !(r.conEspacio && sinEspacio));
  const x = p.habilidades?.find((y) => y.usosMax && (y.usos ?? y.usosMax) < y.usosMax && reglas.some((r) => r.nombre.test(norm(y.nombre))));
  return x ? fijar(e, personajeId, (q) => ({ ...q, habilidades: q.habilidades!.map((y) => (y.id === x.id ? { ...y, usos: y.usosMax } : y)) })) : e;
}

const DADOS_FORMULA = /^(\d+)d(\d+)([+-]\d+)?$/;

/** «2d8+1d6» (Chaos Bolt): sube el dado que dice su texto. */
function conDadosDeMas(formula: string, c: DatosConjuro, nivelEspacio: number): string {
  const veces = Math.floor(Math.max(0, nivelEspacio - c.nivel) / (c.porNivelCada ?? 1)), extra = c.porNivel?.match(/^(\d+)(d\d+)$/);
  if (!c.nivel || !veces || !extra || !/^\d+d\d+(\+\d+d\d+)+$/.test(formula)) return formula;
  const partes = formula.split('+'), mas = Number(extra[1]) * veces, i = partes.findIndex((x) => x.slice(x.indexOf('d')) === extra[2]);
  if (i < 0) return `${formula}+${mas}${extra[2]}`;
  partes[i] = `${parseInt(partes[i], 10) + mas}${extra[2]}`;
  return partes.join('+');
}

/**
 * Los dados de una tirada con el espacio usado: suma `porNivel` por cada nivel de más, y en los trucos que
 * escalan multiplica por el tramo del personaje ([5e] niveles 5, 11 y 17). Lo que no sea una fórmula sencilla
 * se queda tal cual.
 */
export function formulaLanzada(h: { conjuro?: DatosConjuro }, t: Pick<TiradaHab, 'tipo' | 'formula' | 'sinEscala'>, nivelEspacio: number, nivelPersonaje: number): string {
  const c = h.conjuro;
  if (!c || t.tipo === 'ataque' || t.sinEscala) return t.formula;
  const f = t.formula.match(DADOS_FORMULA);
  if (!f) return conDadosDeMas(t.formula, c, nivelEspacio);
  let n = Number(f[1]);
  if (c.nivel === 0) {
    if (c.escalaTruco) n *= nivelPersonaje >= 17 ? 4 : nivelPersonaje >= 11 ? 3 : nivelPersonaje >= 5 ? 2 : 1;
    return `${n}d${f[2]}${f[3] ?? ''}`;
  }
  const veces = Math.floor(Math.max(0, nivelEspacio - c.nivel) / (c.porNivelCada ?? 1));
  const extra = c.porNivel?.match(DADOS_FORMULA);
  if (!veces || !extra) return t.formula;
  // «1d4+1» con «1d4+1» por nivel (Proyectil mágico): suben los dados y también el número fijo
  const fijo = Number(f[3] || 0) + Number(extra[3] || 0) * veces;
  const conFijo = fijo ? `${fijo > 0 ? '+' : ''}${fijo}` : '';
  if (extra[2] === f[2]) return `${n + Number(extra[1]) * veces}d${f[2]}${conFijo}`;
  return `${n}d${f[2]}+${Number(extra[1]) * veces}d${extra[2]}${conFijo}`;
}

/** Un descanso largo devuelve todos los espacios; uno corto, solo los del pacto. */
export function descansarEspacios(e: Estado, ids: string[], descanso: 'corto' | 'largo'): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p) => {
      if (!ids.includes(p.id)) return p;
      const r = { ...p, pactoUsados: 0 };
      // [5e] Los espacios creados con puntos de hechicería desaparecen con el descanso largo
      if (descanso === 'largo') { r.espaciosUsados = []; r.espaciosCreados = undefined; }
      return r;
    }),
  };
}

/** Si recupera algo con ese descanso, para el aviso. */
export function recuperaEspacios(p: Personaje, descanso: 'corto' | 'largo'): boolean {
  return (p.pactoUsados ?? 0) > 0 || (descanso === 'largo' && (p.espaciosUsados ?? []).some((n) => n > 0));
}

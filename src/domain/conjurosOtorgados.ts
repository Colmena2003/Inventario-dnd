// Conjuros que da una raza, una dote o un rasgo, aparte de los de la clase: el truco del yuan-ti, la lista del
// Iniciado en la magia, el «Misty Step + uno de adivinación o encantamiento» del Tocado por los feéricos… El compendio
// los trae estructurados (`conjuros` de la raza o la dote, importados de `additionalSpells` de 5etools); aquí se decide
// qué falta por elegir, entre qué conjuros se elige y qué rasgos de conjuro llegan a la ficha. Lo elegido se guarda en
// la misma `Eleccion` de la raza o la dote (`conjuros`). Puro; los ids se dan desde fuera.

import { conjuroPorNombre } from './conjurosSubclase';
import type { EntradaConjuro } from './compendio';
import { bonoCompetencia, nivelTotal } from './reglas';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';

/**
 * Cómo se tiene el conjuro: `conocido` (un truco o un conjuro aprendido de siempre), `preparado` (siempre preparado,
 * gasta espacios), `voluntad` (sin límite), `largo`/`corto` (sin espacio unas veces por descanso) o `ritual` (solo
 * como ritual).
 */
export type UsoOtorgado = 'conocido' | 'preparado' | 'voluntad' | 'largo' | 'corto' | 'ritual' | 'recurso';

/** Entre qué conjuros se elige. Las clases van en español, como `EntradaConjuro.clases`. */
export interface FiltroConjuros {
  niveles: number[];
  clases?: string[];
  escuelas?: string[];
  ritual?: boolean;
  /** Solo los que hacen tirada de ataque. */
  ataque?: boolean;
  /** Una lista cerrada de nombres en inglés. */
  de?: string[];
  /** Otros que valen aunque no cumplan lo demás, por su nombre en inglés (el Wish del genio en su Arcano místico). */
  tambien?: string[];
}

export interface ConjuroOtorgado {
  /** Un conjuro fijo, por su nombre en inglés. */
  nombre?: string;
  /** O un hueco a elegir. */
  elige?: FiltroConjuros & { cuantos: number };
  /** Nivel de personaje desde el que se tiene. */
  desde: number;
  uso: UsoOtorgado;
  /** Veces por descanso (`largo` o `corto`); `pb` es el bonificador por competencia. */
  usos?: number | 'pb';
  /** Se lanza como si fuera de ese nivel (Hellish Rebuke a nivel 2). */
  aNivel?: number;
  /** Con `recurso`: lo que cuesta lanzarlo (las disciplinas del monje: 6 de ki). */
  recurso?: { coste: number; nombre: string };
}

/** Una lista de conjuros: la raza tiene una; el Iniciado en la magia, una por clase, y se elige cuál. */
export interface ConjurosOtorgados {
  /** «Wizard Spells»: el nombre con el que se elige entre varias. */
  lista?: string;
  /** Con qué característica se lanzan: una fija, a elegir entre varias o la que sube la dote (`heredada`). */
  car?: Caracteristica[] | 'heredada';
  conjuros: ConjuroOtorgado[];
}

/** Lo decidido sobre los conjuros de una raza o una dote (va dentro de su `Eleccion`). */
export interface EleccionConjuros {
  /** Índice de la lista elegida, si hay varias. */
  lista?: number;
  car?: Caracteristica;
  /** Ids del compendio elegidos para cada hueco (la clave es el índice del hueco en su lista). */
  elegidos?: Record<string, string[]>;
}

/** Lo que tiene conjuros que dar. */
export interface ConConjuros {
  id: string;
  nombre: string;
  conjuros?: ConjurosOtorgados[];
}

/** Lo elegido de una raza o dote que cuenta para sus conjuros. */
export type ConEleccion = { reparto?: Partial<Record<Caracteristica, number>>; conjuros?: EleccionConjuros } | undefined;

/** «Wizard Spells» → «Conjuros de mago»; si no se reconoce, tal cual. */
export function nombreLista(l: string): string {
  const CLASE: Record<string, string> = { Artificer: 'artífice', Bard: 'bardo', Cleric: 'clérigo', Druid: 'druida', Paladin: 'paladín', Ranger: 'explorador', Sorcerer: 'hechicero', Warlock: 'brujo', Wizard: 'mago' };
  const m = /^(\w+) Spells$/.exec(l);
  return m && CLASE[m[1]] ? `Conjuros de ${CLASE[m[1]]}` : l;
}

/** La lista que vale: la única, o la elegida. */
export function listaDe(x: ConConjuros, el: EleccionConjuros | undefined): ConjurosOtorgados | undefined {
  const l = x.conjuros ?? [];
  if (l.length <= 1) return l[0];
  return el?.lista != null ? l[el.lista] : undefined;
}

/** Las características entre las que se elige (vacío si es fija o heredada). */
export const carsAElegir = (l: ConjurosOtorgados | undefined): Caracteristica[] => (Array.isArray(l?.car) && l.car.length > 1 ? l.car : []);

/**
 * La característica con la que lanza: la fija, la elegida o, si es heredada, la que sube la dote (la del reparto con
 * más puntos). Sin ninguna, la de conjuros del personaje.
 */
export function caracteristicaDe(l: ConjurosOtorgados | undefined, el: ConEleccion): Caracteristica | undefined {
  if (!l?.car) return undefined;
  if (l.car === 'heredada') {
    const r = Object.entries(el?.reparto ?? {}).filter(([, n]) => (n ?? 0) > 0).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    return r[0]?.[0] as Caracteristica | undefined;
  }
  if (l.car.length === 1) return l.car[0];
  return el?.conjuros?.car && l.car.includes(el.conjuros.car) ? el.conjuros.car : undefined;
}

/** Si ese conjuro del compendio entra en el filtro. */
export function cumpleFiltro(x: EntradaConjuro, f: FiltroConjuros): boolean {
  if (f.de?.length) return f.de.some((n) => !!conjuroPorNombre([x], n));
  if (f.tambien?.some((n) => !!conjuroPorNombre([x], n))) return true;
  if (!f.niveles.includes(x.conjuro.nivel)) return false;
  if (f.clases?.length && !f.clases.some((c) => x.clases.includes(c))) return false;
  if (f.escuelas?.length && !f.escuelas.includes(x.conjuro.escuela ?? '')) return false;
  if (f.ritual && !x.conjuro.ritual) return false;
  if (f.ataque && !x.tiradas?.some((t) => t.tipo === 'ataque')) return false;
  return true;
}

/** Los conjuros entre los que se elige un hueco, ordenados por nivel y nombre. */
export const candidatos = (conjuros: EntradaConjuro[], f: FiltroConjuros): EntradaConjuro[] =>
  conjuros.filter((x) => cumpleFiltro(x, f)).sort((a, b) => a.conjuro.nivel - b.conjuro.nivel || a.nombre.localeCompare(b.nombre, 'en'));

const plural = (n: number, s: string, p: string) => (n === 1 ? s : p);

/** «2 trucos de mago», «1 conjuro de nivel 1 de adivinación o encantamiento». */
export function textoHueco(f: FiltroConjuros & { cuantos: number }): string {
  if (f.de?.length) return `${f.cuantos} de: ${f.de.join(', ')}`;
  const soloTrucos = f.niveles.length === 1 && f.niveles[0] === 0;
  const niveles = f.niveles.length === 1 ? `nivel ${f.niveles[0]}` : `nivel ${f.niveles[0]} a ${f.niveles[f.niveles.length - 1]}`;
  const que = soloTrucos ? plural(f.cuantos, 'truco', 'trucos') : `${plural(f.cuantos, 'conjuro', 'conjuros')} de ${niveles}`;
  const de = [
    f.clases?.length ? `de ${f.clases.map((c) => c.toLowerCase()).join(' o ')}` : '',
    f.escuelas?.length ? `de ${f.escuelas.map((c) => c.toLowerCase()).join(' o ')}` : '',
    f.ritual ? 'con la etiqueta ritual' : '', f.ataque ? 'con tirada de ataque' : '',
  ].filter(Boolean).join(' ');
  return `${f.cuantos} ${que}${de ? ` ${de}` : ''}`;
}

/** «1/descanso largo», «a voluntad»… para enseñar junto al conjuro. */
export function textoUso(c: Pick<ConjuroOtorgado, 'uso' | 'usos' | 'aNivel' | 'recurso'>): string {
  const veces = c.usos === 'pb' ? 'competencia' : String(c.usos ?? 1);
  const t: Record<UsoOtorgado, string> = {
    conocido: 'conocido', preparado: 'siempre preparado', voluntad: 'a voluntad', ritual: 'solo como ritual', recurso: `gastando ${c.recurso?.coste ?? 1} de ${c.recurso?.nombre ?? 'su recurso'}`,
    largo: `${veces}/descanso largo sin espacio`, corto: `${veces}/descanso corto sin espacio`,
  };
  return `${t[c.uso]}${c.aNivel ? ` (a nivel ${c.aNivel})` : ''}`;
}

/** Lo que falta por decidir de los conjuros de esa raza o dote para un personaje de ese nivel. Vacío: listo. */
export function faltaConjuros(x: ConConjuros, el: ConEleccion, nivelPj: number, conjuros: EntradaConjuro[]): string[] {
  if (!x.conjuros?.length) return [];
  const l = listaDe(x, el?.conjuros);
  if (!l) return [`${x.nombre}: elige la lista de conjuros`];
  const falta: string[] = [];
  if (carsAElegir(l).length && !caracteristicaDe(l, el)) falta.push(`${x.nombre}: elige la característica para lanzar sus conjuros`);
  const usados = new Set<string>();
  l.conjuros.forEach((c, i) => {
    if (!c.elige || c.desde > nivelPj) return;
    const ids = el?.conjuros?.elegidos?.[String(i)] ?? [];
    const validos = ids.filter((id) => { const s = conjuros.find((y) => y.id === id); return !!s && cumpleFiltro(s, c.elige!) && !usados.has(id); });
    validos.forEach((id) => usados.add(id));
    if (validos.length !== c.elige.cuantos || ids.length !== c.elige.cuantos) falta.push(`${x.nombre}: elige ${textoHueco(c.elige)}`);
  });
  return falta;
}

/** El rasgo de ficha de un conjuro otorgado: con su característica, sus usos y de dónde viene. */
function rasgoDeConjuro(s: EntradaConjuro, c: ConjuroOtorgado, origen: ConConjuros, car: Caracteristica | undefined, nivelPj: number, id: string): HabilidadPj {
  // Lo que se paga con ki o con otro recurso no gasta espacios: se lanza sin límite y la mesa descuenta el recurso
  const innato = c.uso === 'voluntad' || c.uso === 'largo' || c.uso === 'corto' || c.uso === 'recurso';
  const usosMax = c.uso === 'largo' || c.uso === 'corto' ? (c.usos === 'pb' ? bonoCompetencia(nivelPj) : c.usos ?? 1) : undefined;
  const concentracion = s.conjuro.concentracion ? ['concentración'] : [];
  return {
    id, nombre: s.nombre.slice(0, 80), tipo: 'conjuro', compendioId: s.id, origen: origen.id, mecanica: s.mecanica,
    descripcion: `${origen.nombre}: ${textoUso(c)}.\n\n${s.descripcion}`.slice(0, 4000),
    coste: [s.coste, ...concentracion, c.recurso ? `${c.recurso.coste} ${c.recurso.nombre}` : '', origen.nombre].filter(Boolean).join(' · '),
    ...(s.iconoUrl ? { iconoUrl: s.iconoUrl } : {}),
    conjuro: {
      ...s.conjuro, ...(s.alcance ? { alcance: s.alcance } : {}), ...(car ? { caracteristica: car } : {}),
      ...(innato ? { innato: true } : {}), ...(c.uso === 'ritual' ? { ritual: true } : {}),
    },
    ...(s.tiradas?.length ? { tiradas: s.tiradas } : {}), ...(s.salvacion ? { salvacion: s.salvacion } : {}),
    ...(usosMax ? { usosMax, usos: usosMax, recarga: c.uso === 'corto' ? 'Descanso corto' : 'Descanso largo' } : {}),
    ...((c.uso === 'preparado' || c.uso === 'conocido' || c.uso === 'ritual') && s.conjuro.nivel > 0 ? { preparado: true } : {}),
  };
}

/**
 * Los conjuros que esa raza o dote da a un personaje de ese nivel y que aún no tiene (por su origen). Los huecos sin
 * elegir se saltan: `faltaConjuros` ya avisa de ellos.
 */
/** La misma entrada con la característica de sus conjuros fijada (la que pide la dote que la da: Eldritch Adept). */
export const conCaracteristica = <T extends ConConjuros>(x: T, car?: Caracteristica): T =>
  (car && x.conjuros ? { ...x, conjuros: x.conjuros.map((l) => ({ ...l, car: [car] })) } : x);

export function rasgosDeConjuros(x: ConConjuros, el: ConEleccion, nivelPj: number, conjuros: EntradaConjuro[], ids: () => string, ya: HabilidadPj[] = []): HabilidadPj[] {
  const l = listaDe(x, el?.conjuros);
  if (!l) return [];
  const car = caracteristicaDe(l, el);
  const tiene = new Set(ya.filter((h) => h.origen === x.id).map((h) => h.compendioId));
  const r: HabilidadPj[] = [];
  l.conjuros.forEach((c, i) => {
    if (c.desde > nivelPj) return;
    const fichas = c.nombre ? [conjuroPorNombre(conjuros, c.nombre)] : (el?.conjuros?.elegidos?.[String(i)] ?? []).map((id) => conjuros.find((s) => s.id === id));
    for (const s of fichas) {
      if (!s || tiene.has(s.id)) continue;
      tiene.add(s.id);
      r.push(rasgoDeConjuro(s, c, x, car, nivelPj, ids()));
    }
  });
  return r;
}

/** La lista y la característica que ya usó un personaje con esa raza o dote, sacadas de los conjuros que tiene de ella. */
function eleccionPrevia(x: ConConjuros, habilidades: HabilidadPj[], conjuros: EntradaConjuro[]): EleccionConjuros {
  const suyos = habilidades.filter((h) => h.origen === x.id && h.conjuro);
  const car = suyos.find((h) => h.conjuro?.caracteristica)?.conjuro?.caracteristica;
  const lista = (x.conjuros ?? []).findIndex((l) => l.conjuros.some((c) => {
    if (c.nombre) return suyos.some((h) => h.compendioId === conjuroPorNombre(conjuros, c.nombre!)?.id);
    return suyos.some((h) => { const s = conjuros.find((y) => y.id === h.compendioId); return !!s && cumpleFiltro(s, c.elige!); });
  }));
  return { ...(lista >= 0 ? { lista } : {}), ...(car ? { car } : {}) };
}

/**
 * Al subir de nivel: los conjuros fijos de la raza y de las dotes del personaje que se desbloquean ahora (el Suggestion
 * del yuan-ti a nivel 3), con la característica que ya eligió, y los usos que dependen de la competencia, al día.
 */
export function conjurosAlDia(p: Personaje, entradas: ConConjuros[], conjuros: EntradaConjuro[], ids: () => string): Personaje {
  const nivel = nivelTotal(p);
  let habilidades = p.habilidades ?? [];
  for (const x of entradas) {
    if (!x.conjuros?.length || !habilidades.some((h) => h.compendioId === x.id && h.tipo !== 'conjuro')) continue;
    const previa = eleccionPrevia(x, habilidades, conjuros);
    const l = listaDe(x, previa);
    if (!l) continue;
    const soloFijos: ConConjuros = { ...x, conjuros: (x.conjuros ?? []).map((y) => ({ ...y, conjuros: y.conjuros.map((c) => (c.nombre ? c : { ...c, desde: 99 })) })) };
    const car = previa.car ?? (Array.isArray(l.car) ? l.car[0] : undefined);
    habilidades = [...habilidades, ...rasgosDeConjuros(soloFijos, { conjuros: { ...previa, ...(car ? { car } : {}) } }, nivel, conjuros, ids, habilidades)];
    // Los usos «tantas veces como tu competencia» crecen con el nivel
    const pb = l.conjuros.filter((c) => c.usos === 'pb' && c.nombre);
    if (!pb.length) continue;
    const max = bonoCompetencia(nivel);
    habilidades = habilidades.map((h) => {
      if (h.origen !== x.id || h.usosMax == null || h.usosMax === max) return h;
      if (!pb.some((y) => conjuroPorNombre(conjuros, y.nombre!)?.id === h.compendioId)) return h;
      return { ...h, usosMax: max, usos: Math.min(max, (h.usos ?? h.usosMax) + (max - h.usosMax)) };
    });
  }
  return habilidades === p.habilidades ? p : { ...p, habilidades };
}

/** Un conjuro de la tabla: el otorgado y, si es un hueco, su índice en la lista (la clave de `elegidos`). */
export type ConjuroDeFila = ConjuroOtorgado & { hueco?: string };

/**
 * Los conjuros que da una raza, por el nivel de personaje al que llegan, para enseñarlos en una tabla antes de elegirla.
 * Con varias listas entre las que se elige y ninguna elegida (el truco del elfo astral), van todas juntas y `alternativas`.
 */
export function tablaOtorgados(x: ConConjuros, el?: EleccionConjuros): { filas: { nivel: number; conjuros: ConjuroDeFila[] }[]; alternativas: boolean } {
  const elegida = listaDe(x, el);
  const conjuros = (elegida ? [elegida] : x.conjuros ?? []).flatMap((l) => l.conjuros.map((c, i): ConjuroDeFila => (c.elige ? { ...c, hueco: String(i) } : c)));
  const niveles = [...new Set(conjuros.map((c) => c.desde))].sort((a, b) => a - b);
  return { filas: niveles.map((nivel) => ({ nivel, conjuros: conjuros.filter((c) => c.desde === nivel) })), alternativas: !elegida && (x.conjuros?.length ?? 0) > 1 };
}

// Conjuros que da una raza, una dote o un rasgo, aparte de los de la clase: el truco del yuan-ti, la lista del
// Iniciado en la magia, el «Misty Step + uno de adivinación o encantamiento» del Tocado por los feéricos… El compendio
// los trae estructurados (`conjuros` de la raza o la dote, importados de `additionalSpells` de 5etools); aquí se decide
// qué falta por elegir, entre qué conjuros se elige y qué rasgos de conjuro llegan a la ficha. Lo elegido se guarda en
// la misma `Eleccion` de la raza o la dote (`conjuros`). Puro; los ids se dan desde fuera.

import { norm } from './texto';
import { conjuroPorNombre, tablasDeConjuros } from './conjurosSubclase';
import { caracteristica, modsHabilidades } from './efectos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { varianteSinConjuros } from './elegirRaza';
import { doteQuePaga, nivelDeMarca } from './pagosDote';
import { bonoCompetencia, clasesDeRegla, nivelTotal } from './reglas';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';

/**
 * Cómo se tiene el conjuro: `conocido` (un truco o un conjuro aprendido de siempre), `preparado` (siempre preparado,
 * gasta espacios), `voluntad` (sin límite), `largo`/`corto` (sin espacio unas veces por descanso) o `ritual` (solo
 * como ritual).
 */
export type UsoOtorgado = 'conocido' | 'libro' | 'preparado' | 'voluntad' | 'largo' | 'corto' | 'ritual' | 'recurso';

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
  /** Gastado lo gratis, se sigue pudiendo lanzar con sus espacios («You can also cast it using any spell slots you have»). */
  espacios?: true;
  /** Esos usos lo lanzan como acción adicional, aparte del conjuro normal (el Blade Ward del genasi de tierra). */
  adicional?: true;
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
  const ultimo = f.niveles[f.niveles.length - 1];
  const niveles = f.niveles.length === 1 ? `nivel ${f.niveles[0]}` : `nivel ${f.niveles[0]} a ${ultimo}`;
  const que = soloTrucos ? plural(f.cuantos, 'truco', 'trucos') : f.niveles[0] === 0 ? `${plural(f.cuantos, 'truco o conjuro', 'trucos o conjuros')} hasta nivel ${ultimo}` : `${plural(f.cuantos, 'conjuro', 'conjuros')} de ${niveles}`;
  const de = [
    f.clases?.length ? `de ${f.clases.map((c) => c.toLowerCase()).join(' o ')}` : '',
    f.escuelas?.length ? `de ${f.escuelas.map((c) => c.toLowerCase()).join(' o ')}` : '',
    f.ritual ? 'con la etiqueta ritual' : '', f.ataque ? 'con tirada de ataque' : '',
  ].filter(Boolean).join(' ');
  return `${f.cuantos} ${que}${de ? ` ${de}` : ''}`;
}

/** «1/descanso largo», «a voluntad»… para enseñar junto al conjuro. */
export function textoUso(c: Pick<ConjuroOtorgado, 'uso' | 'usos' | 'aNivel' | 'recurso' | 'espacios' | 'adicional'>): string {
  const veces = c.usos === 'pb' ? 'competencia' : String(c.usos ?? 1);
  const t: Record<UsoOtorgado, string> = {
    conocido: 'conocido', libro: 'en su libro', preparado: 'siempre preparado', voluntad: 'a voluntad', ritual: 'solo como ritual', recurso: `gastando ${c.recurso?.coste ?? 1} de ${c.recurso?.nombre ?? 'su recurso'}`,
    largo: `${veces}/descanso largo sin espacio`, corto: `${veces}/descanso corto sin espacio`,
  };
  return `${t[c.uso]}${c.aNivel ? ` (a nivel ${c.aNivel})` : ''}${c.espacios ? ', y con tus espacios' : ''}${c.adicional ? ', como acción adicional' : ''}`;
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

/** La primera línea de su texto en la ficha: de dónde viene y cómo se lanza. Con ella se reconoce el que puso una versión anterior. */
const prefijoDe = (origen: Pick<ConConjuros, 'nombre'>, c: ConjuroOtorgado) => `${origen.nombre}: ${textoUso(c)}.`;
/** Un mismo conjuro puede estar dos veces: el normal y el que se lanza como acción adicional. */
const claveOtorgado = (compendioId: string | undefined, adicional: boolean) => `${compendioId}${adicional ? '+' : ''}`;
const esAdicional = (h: HabilidadPj) => /^[^\n]*, como acción adicional\./.test(h.descripcion ?? '');

/** El rasgo de ficha de un conjuro otorgado: con su característica, sus usos y de dónde viene. */
function rasgoDeConjuro(s: EntradaConjuro, c: ConjuroOtorgado, origen: ConConjuros, car: Caracteristica | undefined, nivelPj: number, id: string): HabilidadPj {
  // Lo que se paga con ki o con otro recurso no gasta espacios: se lanza sin límite y la mesa descuenta el recurso
  // Si además se puede lanzar con espacios, no es innato: lleva sus lanzamientos gratis, como los de la subclase
  const conEspacios = !!c.espacios && s.conjuro.nivel > 0;
  const innato = !conEspacios && (c.uso === 'voluntad' || c.uso === 'largo' || c.uso === 'corto' || c.uso === 'recurso');
  const usosMax = c.uso === 'largo' || c.uso === 'corto' ? (c.usos === 'pb' ? bonoCompetencia(nivelPj) : c.usos ?? 1) : undefined;
  const concentracion = s.conjuro.concentracion ? ['concentración'] : [];
  return {
    id, nombre: s.nombre.slice(0, 80), tipo: 'conjuro', compendioId: s.id, origen: origen.id, mecanica: s.mecanica,
    descripcion: `${prefijoDe(origen, c)}\n\n${s.descripcion}`.slice(0, 4000),
    coste: [c.adicional ? 'Acción adicional' : s.coste, ...concentracion, c.recurso ? `${c.recurso.coste} ${c.recurso.nombre}` : '', origen.nombre].filter(Boolean).join(' · '),
    ...(s.iconoUrl ? { iconoUrl: s.iconoUrl } : {}),
    conjuro: {
      ...s.conjuro, ...(s.alcance ? { alcance: s.alcance } : {}), ...(car ? { caracteristica: car } : {}),
      ...(innato ? { innato: true } : {}), ...(innato && c.aNivel ? { aNivel: c.aNivel } : {}), ...(c.uso === 'ritual' ? { ritual: true } : {}),
    },
    ...(s.tiradas?.length ? { tiradas: s.tiradas } : {}), ...(s.salvacion ? { salvacion: s.salvacion } : {}),
    ...(usosMax ? { usosMax, usos: usosMax, recarga: c.uso === 'corto' ? 'Descanso corto' : 'Descanso largo' } : {}),
    ...(conEspacios ? { usosGratis: true } : {}),
    ...((conEspacios || c.uso === 'preparado' || c.uso === 'conocido' || c.uso === 'ritual') && s.conjuro.nivel > 0 ? { preparado: true } : {}),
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
  const tiene = new Set(ya.filter((h) => h.origen === x.id && h.conjuro).map((h) => claveOtorgado(h.compendioId, esAdicional(h))));
  const r: HabilidadPj[] = [];
  l.conjuros.forEach((c, i) => {
    if (c.desde > nivelPj) return;
    const fichas = c.nombre ? [conjuroPorNombre(conjuros, c.nombre)] : (el?.conjuros?.elegidos?.[String(i)] ?? []).map((id) => conjuros.find((s) => s.id === id));
    for (const s of fichas) {
      if (!s || tiene.has(claveOtorgado(s.id, !!c.adicional))) continue;
      tiene.add(claveOtorgado(s.id, !!c.adicional));
      r.push(rasgoDeConjuro(s, c, x, car, nivelPj, ids()));
    }
  });
  return r;
}

/** El rasgo de la ficha que da esos conjuros: el de la raza o el de la dote. */
export const rasgoQueDa = (habilidades: HabilidadPj[], x: ConConjuros) => habilidades.find((h) => h.compendioId === x.id && h.tipo !== 'conjuro' && !h.conjuro);

/** La lista y la característica que ya usó un personaje con esa raza o dote: las guardadas en su rasgo o, si no, las de los conjuros que tiene de ella. */
export function eleccionPrevia(x: ConConjuros, habilidades: HabilidadPj[], conjuros: EntradaConjuro[]): EleccionConjuros {
  const suyos = habilidades.filter((h) => h.origen === x.id && h.conjuro);
  const car = rasgoQueDa(habilidades, x)?.carConjuros?.elegida ?? suyos.find((h) => h.conjuro?.caracteristica)?.conjuro?.caracteristica;
  const lista = (x.conjuros ?? []).findIndex((l) => l.conjuros.some((c) => {
    if (c.nombre) return suyos.some((h) => h.compendioId === conjuroPorNombre(conjuros, c.nombre!)?.id);
    return suyos.some((h) => { const s = conjuros.find((y) => y.id === h.compendioId); return !!s && cumpleFiltro(s, c.elige!); });
  }));
  return { ...(lista >= 0 ? { lista } : {}), ...(car ? { car } : {}) };
}

/** La mejor de esas características para él: la que se usa mientras nadie haya elegido. */
function mejorCar(p: Personaje, de: Caracteristica[]): Caracteristica {
  const mods = modsHabilidades(p);
  return [...de].sort((a, b) => caracteristica(p, mods, b).total - caracteristica(p, mods, a).total)[0];
}

/**
 * Si a ese personaje le falta decir con qué característica lanza los conjuros de esa raza o dote a ese nivel: se hizo antes
 * de que la ficha lo guardara y no tiene ninguno de nivel 1 que lo diga (el duergar o el aarakocra, que empiezan en el 3).
 */
export function faltaCarConjuros(p: Personaje, x: ConConjuros, nivelPj: number, conjuros: EntradaConjuro[]): { de: Caracteristica[]; ahora: Caracteristica } | null {
  const habilidades = p.habilidades ?? [], rasgo = rasgoQueDa(habilidades, x);
  if (!rasgo || rasgo.carConjuros?.elegida) return null;
  const previa = eleccionPrevia(x, habilidades, conjuros), l = listaDe(x, previa), de = carsAElegir(l);
  if (!l || !de.length || !l.conjuros.some((c) => c.desde <= nivelPj) || dichaPorNivel1(l, habilidades, x, conjuros)) return null;
  return { de, ahora: previa.car ?? mejorCar(p, de) };
}

/** Los conjuros de nivel 1 se eligieron al crear, con su característica: si tiene uno, esa es la elegida. */
function dichaPorNivel1(l: ConjurosOtorgados, habilidades: HabilidadPj[], x: ConConjuros, conjuros: EntradaConjuro[]): Caracteristica | undefined {
  const deUno = l.conjuros.filter((c) => c.desde <= 1);
  return habilidades.find((h) => h.origen === x.id && h.conjuro?.caracteristica && deUno.some((c) => {
    if (c.nombre) return conjuroPorNombre(conjuros, c.nombre)?.id === h.compendioId;
    const s = conjuros.find((y) => y.id === h.compendioId);
    return !!s && cumpleFiltro(s, c.elige!);
  }))?.conjuro?.caracteristica;
}

/** Cambia la característica con la que lanza los conjuros de ese rasgo: la guarda y la pone en todos los que ya tiene de él. */
export function elegirCarConjuros(p: Personaje, origenId: string, car: Caracteristica, de?: Caracteristica[]): Personaje {
  return {
    ...p, habilidades: (p.habilidades ?? []).map((h) => {
      if (h.origen === origenId && h.conjuro) return h.conjuro.caracteristica === car ? h : { ...h, conjuro: { ...h.conjuro, caracteristica: car } };
      if (h.compendioId !== origenId || h.conjuro) return h;
      const opciones = de ?? h.carConjuros?.de;
      return opciones?.includes(car) ? { ...h, carConjuros: { de: opciones, elegida: car } } : h;
    }),
  };
}

/**
 * El conjuro que puso una versión anterior con otra regla (el Gust of Wind del aarakocra a voluntad, los del tiefling de 2024
 * sin poder gastar espacios), con la de ahora. Se reconoce por la primera línea de su texto; si alguien la ha cambiado, o ya
 * dice lo de ahora, no se toca.
 */
function conSuRegla(h: HabilidadPj, x: ConConjuros, l: ConjurosOtorgados, nivelPj: number, conjuros: EntradaConjuro[]): HabilidadPj {
  if (h.origen !== x.id || !h.conjuro || esAdicional(h)) return h;
  const s = conjuros.find((y) => y.id === h.compendioId);
  const c = s && l.conjuros.find((y) => !y.adicional && (y.nombre ? conjuroPorNombre(conjuros, y.nombre)?.id === s.id : cumpleFiltro(s, y.elige!)));
  if (!s || !c) return h;
  const [primera, ...resto] = (h.descripcion ?? '').split('\n\n');
  if (!primera.startsWith(`${x.nombre}: `) || primera === prefijoDe(x, c)) {
    return c.aNivel && h.conjuro.innato && !h.conjuro.aNivel ? { ...h, conjuro: { ...h.conjuro, aNivel: c.aNivel } } : h;
  }
  const fija = Array.isArray(l.car) && l.car.length === 1 ? l.car[0] : h.conjuro.caracteristica;
  const bien = rasgoDeConjuro(s, c, x, fija, nivelPj, h.id);
  const { innato: _i, aNivel: _a, ...conjuro } = h.conjuro;
  const { usos, usosMax: _m, recarga: _r, usosGratis: _g, preparado: _p, ...sin } = h;
  return {
    ...sin, descripcion: [prefijoDe(x, c), ...resto].join('\n\n'),
    conjuro: { ...conjuro, ...(fija ? { caracteristica: fija } : {}), ...(bien.conjuro!.innato ? { innato: true } : {}), ...(bien.conjuro!.aNivel ? { aNivel: bien.conjuro!.aNivel } : {}) },
    ...(bien.usosMax ? { usosMax: bien.usosMax, usos: Math.min(bien.usosMax, usos ?? bien.usosMax), recarga: bien.recarga } : {}),
    ...(bien.usosGratis ? { usosGratis: true } : {}), ...(bien.preparado ? { preparado: true } : {}),
  };
}

/**
 * Los conjuros fijos de la raza y de las dotes que le tocan a su nivel y no tiene (el Suggestion del yuan-ti a nivel 3), con
 * la característica que ya eligió, y los que tiene, con sus usos al día. Se llama al subir de nivel y al abrir la ficha, así
 * que vale también para personajes de antes. Sin nada que cambiar, devuelve el mismo.
 */
export function conjurosAlDia(p: Personaje, entradas: ConConjuros[], conjuros: EntradaConjuro[], ids: () => string): Personaje {
  const nivel = nivelTotal(p);
  let habilidades = p.habilidades ?? [];
  const poner = (f: (h: HabilidadPj) => HabilidadPj) => { const r = habilidades.map(f); if (r.some((h, i) => h !== habilidades[i])) habilidades = r; };
  for (const x of entradas) {
    if (!x.conjuros?.length || !habilidades.some((h) => h.compendioId === x.id && h.tipo !== 'conjuro')) continue;
    // El semielfo que eligió Swim o Fleet of Foot en vez de Drow Magic o Cantrip: sin esos conjuros
    if (varianteSinConjuros(rasgoQueDa(habilidades, x) ?? { id: '' })) {
      if (habilidades.some((h) => h.origen === x.id && h.conjuro)) habilidades = habilidades.filter((h) => h.origen !== x.id || !h.conjuro);
      continue;
    }
    const previa = eleccionPrevia(x, habilidades, conjuros);
    const l = listaDe(x, previa);
    if (!l) continue;
    const de = carsAElegir(l), dicha = de.length ? dichaPorNivel1(l, habilidades, x, conjuros) : undefined;
    // El rasgo recuerda la elegida, para los conjuros que lleguen después
    if (de.length) poner((h) => (h !== rasgoQueDa(habilidades, x) || h.carConjuros?.elegida || (h.carConjuros && !dicha) ? h : { ...h, carConjuros: { de, ...(dicha && de.includes(dicha) ? { elegida: dicha } : {}) } }));
    const soloFijos: ConConjuros = { ...x, conjuros: (x.conjuros ?? []).map((y) => ({ ...y, conjuros: y.conjuros.map((c) => (c.nombre ? c : { ...c, desde: 99 })) })) };
    const car = previa.car ?? (de.length ? mejorCar(p, de) : Array.isArray(l.car) ? l.car[0] : undefined);
    poner((h) => conSuRegla(h, x, l, nivel, conjuros));
    const nuevos = rasgosDeConjuros(soloFijos, { conjuros: { ...previa, ...(car ? { car } : {}) } }, nivel, conjuros, ids, habilidades);
    if (nuevos.length) habilidades = [...habilidades, ...nuevos];
    // Los usos «tantas veces como tu competencia» crecen con el nivel
    const pb = l.conjuros.filter((c) => c.usos === 'pb' && c.nombre);
    if (!pb.length) continue;
    const max = bonoCompetencia(nivel);
    poner((h) => {
      if (h.origen !== x.id || h.usosMax == null || h.usosMax === max) return h;
      if (!pb.some((y) => conjuroPorNombre(conjuros, y.nombre!)?.id === h.compendioId)) return h;
      return { ...h, usosMax: max, usos: Math.min(max, (h.usos ?? h.usosMax) + (max - h.usosMax)) };
    });
  }
  // [2024] Greater Mark of Healing: «cast Cure Wounds without using a spell slot a number of times equal to your Proficiency Bonus»
  if (habilidades.some((h) => h.tipo === 'dote' && norm(h.nombre) === 'greater mark of healing')) {
    const max = bonoCompetencia(nivel);
    poner((h) => (h.origen?.startsWith('dote:mark-of-healing') && norm(h.nombre) === 'cure wounds' && h.usosGratis && h.usosMax !== max ? { ...h, usosMax: max, usos: Math.min(max, (h.usos ?? h.usosMax ?? 0) + max - (h.usosMax ?? 0)) } : h));
  }
  return conPreparadosDeMarca(habilidades === (p.habilidades ?? habilidades) ? p : { ...p, habilidades }, conjuros, ids);
}

const LANZADORAS = /^(?:bardo|bard|clerigo|cleric|druida|druid|paladin|explorador|ranger|hechicero|sorcerer|brujo|warlock|mago|wizard|artifice|artificer)/;
/**
 * «You always have the spells on your Spells of the Mark list (if any) prepared.» Los pone según puede pagarlos el espacio de
 * la marca. Los que ya había elegido con su clase dejan de ocupar sitio; los que le da otra cosa, no se tocan.
 */
export function conPreparadosDeMarca(p: Personaje, conjuros: EntradaConjuro[], ids: () => string): Personaje {
  const potente = doteQuePaga(p, 'marca'), marca = p.habilidades?.find((h) => h.tipo === 'dote' && /^dote:mark-of-/.test(h.compendioId ?? ''));
  if (!potente?.compendioId || !marca) return p;
  const nombres = tablasDeConjuros(marca.descripcion ?? '').flatMap((t) => t.filas.filter((f) => f.nivel <= nivelDeMarca(p)).flatMap((f) => f.nombres));
  // Quien no lanza por su clase usa la característica de su marca
  const car = p.habilidades!.find((h) => h.origen === marca.compendioId && h.conjuro?.caracteristica)?.conjuro?.caracteristica;
  let habilidades = p.habilidades!;
  for (const n of nombres) {
    const x = conjuroPorNombre(conjuros, n);
    if (!x) continue;
    const h = habilidades.find((y) => y.conjuro && (y.compendioId === x.id || norm(y.nombre) === norm(x.nombre)));
    if (h?.origen) continue;
    const pone = { origen: potente.compendioId, preparado: true };
    if (h) { habilidades = habilidades.map((y) => (y === h ? { ...y, ...pone } : y)); continue; }
    const nueva = rasgoDeEntrada(x, ids());
    habilidades = [...habilidades, { ...nueva, ...pone, ...(car && nueva.conjuro && !clasesDeRegla(p).some((c) => LANZADORAS.test(norm(c.clase))) ? { conjuro: { ...nueva.conjuro, caracteristica: car } } : {}) }];
  }
  return habilidades === p.habilidades ? p : { ...p, habilidades };
}

/** Sin los conjuros de la raza y las dotes que llegan más allá de su nivel: al bajar, se van. */
export function sinConjurosDeMasNivel(p: Personaje, entradas: ConConjuros[], conjuros: EntradaConjuro[]): Personaje {
  const nivel = nivelTotal(p), habs = p.habilidades ?? [];
  const sobra = new Set<string>();
  for (const x of entradas) {
    if (!x.conjuros?.length || !habs.some((h) => h.origen === x.id)) continue;
    const l = listaDe(x, eleccionPrevia(x, habs, conjuros));
    const ids = (c: ConjuroOtorgado) => conjuroPorNombre(conjuros, c.nombre ?? '')?.id;
    const quedan = new Set(l?.conjuros.filter((c) => c.nombre && c.desde <= nivel).map(ids));
    const lejos = new Set(l?.conjuros.filter((c) => c.nombre && c.desde > nivel).map(ids).filter((id) => id && !quedan.has(id)));
    for (const h of habs) if (h.origen === x.id && h.conjuro && lejos.has(h.compendioId)) sobra.add(h.id);
  }
  return sobra.size ? { ...p, habilidades: habs.filter((h) => !sobra.has(h.id)) } : p;
}

// ── El truco que se cambia al acabar un descanso largo (alto elfo y Lorwyn de 2024, khoravar) ──

/** Si ese rasgo de raza deja cambiar su truco al acabar un descanso largo. */
export const cambiaSuTruco = (h: Pick<HabilidadPj, 'tipo' | 'descripcion'>) => h.tipo === 'raza' && /finish a long rest, you can replace that cantrip/i.test(h.descripcion ?? '');

/** El hueco del truco de esa raza: de dónde se elige y el que tiene ahora. */
export function trucoDeRaza(p: Personaje, x: ConConjuros, conjuros: EntradaConjuro[]): { filtro: FiltroConjuros; actual?: HabilidadPj } | null {
  const c = listaDe(x, eleccionPrevia(x, p.habilidades ?? [], conjuros))?.conjuros.find((y) => y.elige && y.desde === 1);
  if (!c) return null;
  const actual = p.habilidades?.find((h) => h.origen === x.id && conjuros.some((s) => s.id === h.compendioId && cumpleFiltro(s, c.elige!)));
  return { filtro: c.elige!, ...(actual ? { actual } : {}) };
}

/** Cambia el truco de la raza por otro de su lista, con la misma característica y en el mismo sitio de la barra. */
export function cambiarTrucoRaza(p: Personaje, x: ConConjuros, nuevo: string, conjuros: EntradaConjuro[], ids: () => string): Personaje {
  const t = trucoDeRaza(p, x, conjuros), s = conjuros.find((y) => y.id === nuevo);
  if (!t || !s || !cumpleFiltro(s, t.filtro)) throw new Error('Ese truco no está en la lista de su raza');
  if (t.actual?.compendioId === nuevo) return p;
  const habs = p.habilidades ?? [], previa = eleccionPrevia(x, habs, conjuros), l = listaDe(x, previa)!;
  const de = carsAElegir(l), car = previa.car ?? (de.length ? mejorCar(p, de) : Array.isArray(l.car) ? l.car[0] : undefined);
  const puesto = rasgoDeConjuro(s, l.conjuros.find((y) => y.elige === t.filtro)!, x, car, nivelTotal(p), t.actual?.id ?? ids());
  return { ...p, habilidades: t.actual ? habs.map((h) => (h === t.actual ? puesto : h)) : [...habs, puesto] };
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

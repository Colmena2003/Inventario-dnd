// El actor común del combate (docs/vtt/ANALISIS.md, A2.1): un personaje y una criatura del encuentro (encuentro.ts)
// comparten lo que el combate necesita: PV y temporales, CA, condiciones con su detalle, agotamiento, efectos,
// salvaciones, velocidades y defensas ante el daño. `actorDe` lo lee de cualquiera de los dos (del personaje, a
// través de su hoja; de la instancia, de ella y de su plantilla del bestiario) y las operaciones de abajo cambian
// cualquiera de los dos por su id: dañar con resistencias, curar, PV temporales y condiciones (A2.4).

import { recibirDano } from './automatizacion';
import { plantillaDe } from './plantilla';
import { conDanoCriatura } from './formaSalvaje';
import { AGOTAMIENTO_MAX, cambiarCondiciones, condicionDe, conDerribado, efectosCondiciones, reglaDe } from './condiciones';
import { modsEfectos, type ModActivo } from './efectos';
import { modDe, modsPasivas, salvacionesDeFicha } from './fichaCriatura';
import { noCaeDeEfecto } from './pasivasNivel';
import { conTurno } from './duracionTurno';
import { alMorir } from './rafagaTexto';
import { absorbido, cdAguante, noSeCura, sigueEnPie, trasHerida, type ParteDano, type Rasgos } from './rasgosCriatura';
import { edicionDe, edicionPj } from './ediciones';
import { hoja } from './hoja';
import { cambiarPv, fijarPvTemporales, sinCuracion } from './personajes';
import { trasDano } from './uso';
import { espacioDe, espacioDeTexto, TAMANOS, tamanoDe, type Espacio } from './distancias';
import type { Caracteristica, Criatura, DetalleCondicion, EfectoTemporal, Estado, Instancia, Movimiento5e, Tamano } from './tipos';
import { CARACTERISTICA_DE_NOMBRE, norm as normTexto } from './texto';

export type TipoActor = 'personaje' | 'criatura';

export interface Actor {
  tipo: TipoActor;
  id: string;
  nombre: string;
  imagenUrl?: string;
  /** La imagen de su token (aparte del retrato); sin ella, el token lleva sus iniciales. */
  tokenUrl?: string;
  pvActual: number;
  pvMax: number;
  pvTemporales: number;
  /** Sin dato (una criatura sin CA apuntada), undefined. */
  ca?: number;
  /** CA de más solo contra ataques a distancia (Arrow-Catching Shield). */
  caDistancia?: number;
  condiciones: string[];
  detalleCondiciones: Record<string, DetalleCondicion>;
  agotamiento: number;
  efectos: EfectoTemporal[];
  /** Bono a cada salvación (con competencia, si la tiene). */
  salvaciones: Partial<Record<Caracteristica, number>>;
  /** Velocidades en pies. */
  velocidad: Partial<Record<Movimiento5e, number>>;
  /** Su tamaño, si se sabe. */
  tamano: Tamano | null;
  /** Lo que ocupa en el suelo, en pies (el propio, que puede pasar del 20 × 20 del gargantuesco, o el de su tamaño). */
  espacio: Espacio;
  resistencias: string[];
  inmunidades: string[];
  vulnerabilidades: string[];
  /** A 0 PV: el personaje cae (salvaciones de muerte); la criatura, derrotada. */
  caido: boolean;
  /** La criatura del bestiario de la que sale una instancia. */
  plantilla?: Criatura;
  /** Condiciones a las que es inmune (las de su ficha y sus pasivas): no se le pueden poner. */
  inmuneCondiciones?: string[];
  /** Lo de cada turno ya resuelto (porTurno.ts): clave → turnoDesde en que se resolvió. */
  turnoHecho?: Record<string, number>;
}

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
/** Para comparar textos: sin espacios a los lados, en minúsculas y sin tildes («Línea » → «linea»). */
export const normalizar = normTexto;
const norm = normalizar;

/** Clave con la que se guarda el detalle de una condición. */
export const claveCondicion = (c: string) => norm(c);

/** «fuego, frío; contundente de ataques no mágicos» → cada parte por separado. */
export const lista = (texto?: string): string[] => (texto ?? '').split(/[,;]/).map((x) => x.trim()).filter(Boolean);

export const instancia = (e: Estado, id: string) => (e.instancias ?? []).find((x) => x.id === id);
export { plantillaDe };
export const esActor = (e: Estado, id: string) => e.personajes.some((p) => p.id === id) || !!instancia(e, id);

const modCar = (v?: number) => (v === undefined ? 0 : Math.floor((v - 10) / 2));


/** Salvaciones de una criatura: el modificador de cada característica y, encima, las de su línea «Des +5, Sab +3». */
export function salvacionesCriatura(c?: Criatura): Partial<Record<Caracteristica, number>> {
  // Con la ficha estructurada (fichaCriatura.ts), sus números; si no, el texto de siempre
  const ficha = salvacionesDeFicha(c);
  if (ficha) return ficha;
  const r: Partial<Record<Caracteristica, number>> = {};
  for (const k of CARS) if (c?.caracteristicas?.[k] !== undefined) r[k] = modCar(c.caracteristicas[k]);
  for (const m of (c?.salvaciones ?? '').matchAll(/(\p{L}+)\.?\s*([+\-−])\s*(\d+)/gu)) {
    const k = CARACTERISTICA_DE_NOMBRE[norm(m[1])];
    if (k) r[k] = (m[2] === '+' ? 1 : -1) * Number(m[3]);
  }
  return r;
}

const MOVIMIENTOS: [RegExp, Movimiento5e][] = [[/vol|fly/, 'volar'], [/nad|swim/, 'nadar'], [/trep|climb/, 'trepar'], [/exc|burrow/, 'excavar']];

/** «30 pies, volar 60 pies, nadar 30» → { caminar: 30, volar: 60, nadar: 30 }. */
export function velocidadesDeTexto(texto?: string): Partial<Record<Movimiento5e, number>> {
  const r: Partial<Record<Movimiento5e, number>> = {};
  for (const parte of lista(texto)) {
    const n = Number(parte.match(/\d+/)?.[0]);
    if (!Number.isFinite(n)) continue;
    const t = norm(parte);
    r[MOVIMIENTOS.find(([re]) => re.test(t))?.[1] ?? 'caminar'] = n;
  }
  return r;
}

/**
 * El espacio de una criatura del bestiario: el apuntado en su campo o, si no, el que diga uno de sus rasgos
 * («occupies a 30-by-30-foot space»). null si ninguno lo dice (entonces manda su tamaño).
 */
export function espacioCriatura(c?: Pick<Criatura, 'espacio' | 'habilidades'>): Espacio | null {
  const propio = espacioDeTexto(c?.espacio);
  if (propio) return propio;
  for (const h of c?.habilidades ?? []) {
    const t = `${h.detalle ?? ''} ${h.descripcion ?? ''}`;
    // La medida pegada a «occupies/ocupa», no otra anterior del texto («5 by 30 ft. line… occupies a 20-by-20…»).
    for (const m of t.matchAll(/\b(?:occupies|ocupa)\b[^.]*/gi)) {
      const e = espacioDeTexto(m[0]);
      if (e) return e;
    }
  }
  return null;
}

/** Las velocidades de una criatura con lo que le hacen sus efectos, sus condiciones y su agotamiento (a un personaje se lo cuenta su hoja). */
function velocidadCon(v0: Partial<Record<Movimiento5e, number>>, cond: ReturnType<typeof efectosCondiciones>, mods: ModActivo[]): Partial<Record<Movimiento5e, number>> {
  const hay = (o: ModActivo['objetivo']) => mods.some((m) => m.objetivo === o);
  if (cond.velocidadCero.length || hay('velocidadCero')) return { caminar: 0 };
  let v = v0;
  if (mods.some((m) => m.objetivo.startsWith('vel'))) {
    const tope = Math.min(...mods.filter((m) => m.objetivo === 'velocidadMax').map((m) => m.valor ?? Infinity));
    const todas: Partial<Record<Movimiento5e, number>> = { caminar: 30, ...v0 };
    // Y las que no tenía y le da un efecto: Fly a un lobo, Spider Climb, Freedom of Movement
    for (const m of mods) if (m.objetivo.startsWith('vel:')) todas[m.objetivo.slice(4) as Movimiento5e] ??= 0;
    /** Su velocidad en ese modo: con lo que suma, la que fija («a flying speed of 60 feet») y la que iguala a la de caminar. */
    const suya = (k: Movimiento5e, n: number): number => {
      const conModo = Math.max(n + sumaMods(mods, `vel:${k}`), ...fijosDe(mods, `vel:${k}`));
      const igual = k === 'caminar' ? undefined : mods.find((m) => m.objetivo === `vel:${k}` && /^caminar(?: ×2)?$/.test(m.texto ?? ''));
      const base = conModo > 0 ? conModo + sumaMods(mods, 'velocidad') : conModo;
      return igual ? Math.max(base, suya('caminar', todas.caminar!) * (igual.texto === 'caminar' ? 1 : 2)) : base;
    };
    v = Object.fromEntries((Object.entries(todas) as [Movimiento5e, number][]).map(([k, n]) => {
      const conSuma = suya(k, n);
      const doble = hay('velocidadDoble') ? conSuma * 2 : conSuma;
      return [k, Math.max(0, Math.min(tope, hay('velocidadMitad') ? Math.floor(doble / 2) : doble))];
    }));
  }
  if (!cond.velocidadMitad.length && !cond.penVelocidad) return v;
  return Object.fromEntries(Object.entries({ caminar: 30, ...v }).map(([k, n]) => [k, Math.max(0, (cond.velocidadMitad.length ? Math.floor(n / 2) : n) - Math.abs(cond.penVelocidad))]));
}

/** El actor de un personaje o de una instancia, o undefined si ese id no es ninguno. */
export function actorDe(e: Estado, id: string): Actor | undefined {
  const p = e.personajes.find((x) => x.id === id);
  if (p) {
    const h = hoja(e, p);
    const velocidad: Partial<Record<Movimiento5e, number>> = {};
    // Andar, también a 0 (agarrado, apresado…): sin el dato, quien lo lee pone los 30 pies de siempre
    for (const [k, v] of Object.entries(h.velocidad) as [Movimiento5e, { total: number }][]) if (v.total > 0 || k === 'caminar') velocidad[k] = v.total;
    // En forma salvaje (formaSalvaje.ts): el token de la bestia, y sus defensas además de las suyas
    const f = p.forma?.ficha;
    // Las suyas (Aura of Courage, su raza, un objeto) y las de la bestia
    const inmunes = [...new Set([...h.inmuneCondiciones.map((x) => x.texto), ...(f?.inmuneCondiciones ?? [])].map((x) => condicionDe(x) ?? norm(x)))];
    return {
      tipo: 'personaje', id, nombre: p.nombre, imagenUrl: p.imagenUrl, tokenUrl: f?.tokenUrl ?? p.tokenUrl,
      ...(inmunes.length ? { inmuneCondiciones: inmunes } : {}),
      pvActual: h.pvActual, pvMax: h.pvMax.total, pvTemporales: p.pvTemporales ?? 0, ca: h.ca.total, ...(h.caDistancia ? { caDistancia: h.caDistancia.valor } : {}),
      condiciones: p.condiciones, detalleCondiciones: p.detalleCondiciones ?? {}, agotamiento: p.agotamiento ?? 0, efectos: p.efectos ?? [], ...(p.turnoHecho ? { turnoHecho: p.turnoHecho } : {}),
      salvaciones: Object.fromEntries(CARS.map((k) => [k, h.salvaciones[k].total])), velocidad,
      tamano: h.tamano, espacio: espacioDe(h.tamano, espacioDeTexto(p.espacio)),
      resistencias: [...h.resistencias.map((x) => x.texto), ...listaDefensas(f?.resistencias)],
      inmunidades: [...h.inmunidades.map((x) => x.texto), ...listaDefensas(f?.inmunidades)],
      vulnerabilidades: [...h.vulnerabilidades.map((x) => x.texto), ...listaDefensas(f?.vulnerabilidades)],
      caido: p.pvActual <= 0,
    };
  }
  const i = instancia(e, id);
  if (!i) return undefined;
  const c = plantillaDe(e, i);
  const mods = modsCriatura(c, i);
  const inmuneCondiciones = inmunesCriatura(c, mods);
  const cond = efectosCondiciones(i, edicionDe(e), inmuneCondiciones);
  const caBase = i.forma ? c?.ca : i.ca ?? c?.ca;
  // Cada vez que se parte en dos pierde un tamaño (divide.ts)
  const entero = tamanoDe(c?.tamano), menos = i.forma ? 0 : i.dividida?.veces ?? 0;
  const tamano = entero && menos ? TAMANOS[Math.max(0, TAMANOS.indexOf(entero) - menos)] : entero;
  return {
    tipo: 'criatura', id, nombre: i.nombre, imagenUrl: c?.imagenUrl, tokenUrl: c?.tokenUrl,
    pvActual: i.pvActual, pvMax: i.pvMax, pvTemporales: i.pvTemporales ?? 0, ca: caBase === undefined ? undefined : caCon(caBase, c, mods),
    condiciones: i.condiciones, detalleCondiciones: i.detalleCondiciones ?? {}, agotamiento: i.agotamiento ?? 0, efectos: i.efectos ?? [], ...(i.turnoHecho ? { turnoHecho: i.turnoHecho } : {}),
    salvaciones: salvacionesCriatura(c), velocidad: velocidadCon(velocidadesDeTexto(c?.velocidad), cond, mods),
    tamano, espacio: espacioDe(tamano, (i.forma ? null : espacioDeTexto(i.espacio)) ?? (menos ? null : espacioCriatura(c))),
    // Las condiciones que dan resistencia a todo (Petrificado [5e]) cuentan como en un personaje; la criatura es de la mesa:
    // con la edición de la campaña
    // Las de su ficha, las de sus pasivas y las de los efectos que lleva (un conjuro que le da resistencia), una vez
    // cada una: ajustarDano mira si alguna cubre el daño, así que repetirla no la aplica dos veces
    resistencias: [...listaDefensas(c?.resistencias), ...textosMods(mods, 'resistencia'), ...(cond.resistenciaTodo.length ? [TODO_EL_DANO] : [])],
    inmunidades: [...listaDefensas(c?.inmunidades), ...textosMods(mods, 'inmunidad'), ...cond.inmuneDano.map((x) => x.tipo)],
    vulnerabilidades: [...listaDefensas(c?.vulnerabilidades), ...textosMods(mods, 'vulnerabilidad')],
    caido: i.pvActual <= 0, plantilla: c, ...(inmuneCondiciones.length ? { inmuneCondiciones } : {}),
  };
}

/** Por qué un actor no puede realizar acciones o reacciones ahora. */
export function motivoActorNoPuedeActuar(e: Estado, id: string): string | null {
  const a = actorDe(e, id);
  if (!a) return 'Ese actor ya no está en la mesa';
  if (a.pvActual <= 0) return `${a.nombre} está a 0 PV y no puede actuar`;
  // Un personaje, con la suya; una criatura, con la de la campaña
  const ed = edicionPj(e, e.personajes.find((p) => p.id === id));
  const activas = efectosCondiciones(a, ed, a.inmuneCondiciones).activas;
  if (activas.some((c) => reglaDe(c, ed).mecanica.incapacitado)) return `${a.nombre} está incapacitado y no puede actuar`;
  return null;
}

/**
 * Las líneas de defensa de un texto de bestiario. Lo de «no mágico» se reparte a cada tipo de su línea: «contundente,
 * perforante y cortante de ataques no mágicos» son tres líneas, las tres con «no mágico» (antes solo lo llevaba la última).
 */
export function listaDefensas(texto?: string): string[] {
  return (texto ?? '').split(';').flatMap((linea) => {
    const n = norm(linea);
    const noMagico = /non.?magical|no magico/.test(n);
    const noPlateado = /aren['’]?t silvered|are not silvered|not silvered|no platead[oa]s?|no sean platead[oa]s?|no esten platead[oa]s?/.test(n);
    const tipos = linea
      .replace(/\bfrom\s+(?:(?:non-?magical|magical)\s+)?attacks?\b.*$/i, '')
      .replace(/\bde\s+ataques\b.*$/i, '')
      .replace(/\bthat (?:aren't|are not) silvered\b.*$/i, '')
      .replace(/\bque no (?:sean|esten) platead[oa]s?\b.*$/i, '')
      .split(/,|\by\b|\band\b/i).map((x) => x.trim()).filter(Boolean);
    const reconocidas = tipos.map(tipoDano);
    if (reconocidas.length && reconocidas.every((x) => !!x && Object.hasOwn(TIPOS_DANO, x))) {
      const sufijo = [noMagico ? 'no mágico' : '', noPlateado ? 'no plateado' : ''].filter(Boolean).join('; ');
      return reconocidas.map((x) => `${x}${sufijo ? ` (${sufijo})` : ''}`);
    }
    return [linea.trim()].filter(Boolean);
  });
}

/** Lo que cambia a una criatura: sus pasivas automáticas (de la plantilla) y los efectos que lleva (la instancia). */
export const modsCriatura = (c: Criatura | undefined, i: Pick<Instancia, 'efectos'>): ModActivo[] => [...modsPasivas(c), ...modsEfectos(i)];
const textosMods = (mods: ModActivo[], objetivo: ModActivo['objetivo']) => [...new Set(mods.filter((m) => m.objetivo === objetivo && m.texto?.trim()).map((m) => m.texto!.trim()))];
const fijosDe = (mods: ModActivo[], objetivo: ModActivo['objetivo']) => mods.flatMap((m) => (m.objetivo === objetivo && m.fijar && m.valor != null ? [m.valor] : []));
/**
 * Su CA con lo que lleva encima, como en un personaje (hoja.ts): otra forma de calcularla si sale mejor (Mage Armor: 13 más su
 * Destreza), lo que suma y la que no baja de un número (Barkskin: 16, o 17 en 2024).
 */
const caCon = (base: number, c: Criatura | undefined, mods: ModActivo[]): number => {
  const otras = mods.flatMap((m) => (m.objetivo === 'caBase' && m.valor != null
    ? [Math.min(m.hasta ?? Infinity, [...(m.sumaCar ? [m.sumaCar] : []), ...(m.sumaCars ?? [])].reduce((s, k) => s + (c ? modDe(c, k) : 0), m.valor))] : []));
  return Math.max(Math.max(base, ...otras) + sumaMods(mods, 'ca'), ...fijosDe(mods, 'ca'));
};
const sumaMods = (mods: ModActivo[], objetivo: ModActivo['objetivo']) => mods.filter((m) => m.objetivo === objetivo && !m.fijar).reduce((s, m) => s + (m.valor ?? 0), 0);

/** Las condiciones a las que es inmune una criatura: las de su ficha y las de sus pasivas o efectos. */
function inmunesCriatura(c: Criatura | undefined, mods: ModActivo[]): string[] {
  return [...new Set([...(c?.inmuneCondiciones ?? []), ...textosMods(mods, 'inmuneCondicion')].map((x) => condicionDe(x) ?? norm(x)))];
}

// ── Daño con resistencias ─────────────────────────────────────────

/** Tipos de daño [5e], con su nombre en inglés (las fichas importadas de 5etools vienen así). */
const TIPOS_DANO: Record<string, string[]> = {
  acido: ['acid'], contundente: ['bludgeoning'], cortante: ['slashing'], perforante: ['piercing'], fuego: ['fire'], frio: ['cold'],
  relampago: ['lightning', 'rayo'], trueno: ['thunder'], veneno: ['poison'], necrotico: ['necrotic'], radiante: ['radiant'],
  psiquico: ['psychic'], fuerza: ['force'],
};

const PATRONES_DANO = Object.fromEntries(Object.entries(TIPOS_DANO).map(([tipo, otros]) => [
  tipo, [tipo, ...otros].map((x) => new RegExp(`(^|[^\\p{L}])${x}`, 'u')),
])) as Record<string, RegExp[]>;

/** El tipo de daño en su forma de siempre («Fire», «fuego» → «fuego»). */
export function tipoDano(t?: string): string | undefined {
  if (!t?.trim()) return undefined;
  const n = norm(t);
  return Object.entries(TIPOS_DANO).find(([es, otros]) => n.startsWith(es) || otros.some((o) => n.startsWith(o)))?.[0] ?? n;
}

/** ¿Esta línea de defensa («cortante de ataques no mágicos») cubre ese daño? */
function cubre(linea: string, tipo: string, magico: boolean, plateado: boolean): boolean {
  const n = norm(linea);
  if (!PATRONES_DANO[tipo]?.some((x) => x.test(n))) return false;
  // [5e] «de ataques no mágicos»: el daño mágico la atraviesa
  if (magico && /no magic|non.?magical|no magico/.test(n)) return false;
  // [5e] «que no sean plateados»: basta con que el ataque sea mágico o plateado para atravesar la resistencia
  if (plateado && /aren['’]?t silvered|are not silvered|not silvered|no platead[oa]s?|no sean platead[oa]s?|no esten platead[oa]s?/.test(n)) return false;
  return true;
}

export type Defensa = 'inmune' | 'resistente' | 'vulnerable' | null;

/** La resistencia a todo el daño (Petrificado [5e]), tal como la escribe la hoja. */
export const TODO_EL_DANO = 'todo el daño';
/** ¿Esta línea de defensa es a todo el daño, sea del tipo que sea (también sin tipo)? */
const esTodo = (linea: string) => /(^|[^\p{L}])(todo el dano|all damage)([^\p{L}]|$)/u.test(norm(linea));

/** Cómo se escribe la resistencia a lo que hacen los conjuros (Spell Resistance del abjurador, Aura of Warding de 2014). */
export const DANO_CONJUROS = 'daño de los conjuros';
const esDeConjuros = (linea: string) => /(?:dano de los conjuros|damage (?:of|from) spells)/.test(norm(linea));

/**
 * El daño que de verdad recibe [5e]: inmune, 0; resistente, la mitad hacia abajo; vulnerable, el doble; las dos, primero
 * la mitad y luego el doble (11 → 5 → 10: 2014, «resistance and then vulnerability»; 2024, el orden y su ejemplo en
 * Playing the Game). Es el único cálculo: también el de los conjuros (lanzamiento.ts). La resistencia a todo el daño cubre también el daño sin tipo (el que se pone a mano), y se aplica una sola vez
 * aunque haya otras resistencias. `conjuro`: lo hace un conjuro. `ignora`: los tipos cuya resistencia no le vale de nada
 * a quien lo recibe (Elemental Adept, Poisoner…: pasivasDote.ts); la inmunidad sigue valiendo.
 */
export function ajustarDano(a: Pick<Actor, 'resistencias' | 'inmunidades' | 'vulnerabilidades'>, n: number, tipo?: string, magico = false, plateado = false, conjuro = false, ignora: readonly string[] = []): { dano: number; defensa: Defensa } {
  const t = tipoDano(tipo);
  const total = Math.max(0, Math.floor(n));
  const aTodo = a.resistencias.some((x) => esTodo(x) || (conjuro && esDeConjuros(x)));
  if (!t) return aTodo ? { dano: Math.floor(total / 2), defensa: 'resistente' } : { dano: total, defensa: null };
  if (a.inmunidades.some((x) => cubre(x, t, magico, plateado))) return { dano: 0, defensa: 'inmune' };
  const res = !ignora.includes(t) && (aTodo || a.resistencias.some((x) => cubre(x, t, magico, plateado)));
  const vul = a.vulnerabilidades.some((x) => cubre(x, t, magico, plateado));
  if (res && vul) return { dano: Math.floor(total / 2) * 2, defensa: null };
  if (res) return { dano: Math.floor(total / 2), defensa: 'resistente' };
  if (vul) return { dano: total * 2, defensa: 'vulnerable' };
  return { dano: total, defensa: null };
}

// ── Cambiar un actor por su id ────────────────────────────────────

function fijarInstancia(e: Estado, id: string, f: (i: Instancia) => Instancia): Estado {
  return { ...e, instancias: (e.instancias ?? []).map((i) => (i.id === id ? f(i) : i)) };
}

const sinActor = () => new Error('Esa criatura o ese personaje ya no está');

/** Los rasgos del cuerpo que tiene ahora: los de su ficha si es una criatura; los de la bestia, si alguien va en su forma. */
export function rasgosDe(e: Estado, id: string): Rasgos {
  const i = instancia(e, id);
  return i ? plantillaDe(e, i)?.habilidades : e.personajes.find((p) => p.id === id)?.forma?.ficha.habilidades;
}

/** Lo que recupera al recibir ese daño, si lo absorbe (rasgosCriatura.ts). `partes`: antes de sus defensas. */
export const absorbe = (e: Estado, id: string, partes: readonly ParteDano[]) => (instancia(e, id) ? absorbido(rasgosDe(e, id), partes) : null);

/** El trol quemado que no regenera y el yeti con miedo al fuego: un efecto suyo hasta el final de su próximo turno. Solo en combate. */
function conTrasHerida(e: Estado, i: Instancia, tipos: readonly (string | undefined)[]): Instancia {
  if (!e.encuentro?.activo || !e.encuentro.orden.some((x) => x.id === i.id) || i.forma) return i;
  const nuevos = trasHerida(plantillaDe(e, i)?.habilidades, tipos).map((x): EfectoTemporal => ({
    id: x.id, nombre: x.nombre, duracion: conTurno({ tipo: 'turno', momento: 'fin' }, e),
    modificadores: [x.frena ? { objetivo: 'velocidad', valor: -x.frena } : x.torpe ? { objetivo: 'desventaja', texto: x.texto, aplicaA: ['ataque', 'pruebas:todas'] } : { objetivo: 'nota', texto: x.texto }],
  }));
  return nuevos.length ? { ...i, efectos: [...(i.efectos ?? []).filter((x) => !nuevos.some((y) => y.id === x.id)), ...nuevos] } : i;
}

/**
 * El golpe a una criatura, con lo que hace al caer: quedarse a 1 PV si el golpe es flojo (Relentless) o apuntar la CD de la
 * salvación que le queda por tirar (Undead Fortitude: la tira la ventana del Máster, aguante.ts).
 */
function herir(e: Estado, id: string, dano: number, o: { tipos?: readonly (string | undefined)[]; critico?: boolean }): Estado {
  return fijarInstancia(e, id, (i0) => {
    const i = conTrasHerida(e, i0, o.tipos ?? []);
    const { aguanta: _a, explota: _x, ...r } = conDanoCriatura(i, dano);
    if (i.pvActual <= 0 || r.pvActual > 0 || i.forma) return r;
    // Death Ward: «the target instead drops to 1 Hit Point, and the spell ends»
    const lleva = noCaeDeEfecto(e, i);
    if (lleva) return { ...r, pvActual: lleva.pv, efectos: (r.efectos ?? []).filter((x) => x.id !== lleva.efecto.id) };
    const hs = plantillaDe(e, i)?.habilidades;
    const h = sigueEnPie(hs, dano, i.usosGastados);
    if (h) return { ...r, pvActual: 1, usosGastados: { ...i.usosGastados, [h.id]: (i.usosGastados?.[h.id] ?? 0) + 1 } };
    const cd = cdAguante(hs, dano, o);
    if (cd !== null) return { ...r, aguanta: cd };
    const estalla = alMorir(hs);
    return estalla ? { ...r, explota: estalla.id } : r;
  });
}

/** Daño a cualquier actor, con sus defensas si se sabe el tipo. Devuelve también cuánto ha entrado. */
export function danarActor(e: Estado, id: string, n: number, o: { tipo?: string; magico?: boolean; plateado?: boolean; conjuro?: boolean; ignora?: readonly string[]; /** Es un golpe crítico: a 0 PV, dos fallos. */ critico?: boolean; /** De qué tipos era, si el daño ya viene con sus defensas. */ tipos?: readonly (string | undefined)[] } = {}): { estado: Estado; dano: number; defensa: Defensa } {
  const a = actorDe(e, id);
  if (!a) throw sinActor();
  const { dano, defensa } = ajustarDano(a, n, o.tipo, o.magico, o.plateado, o.conjuro, o.ignora);
  const cura = o.tipo ? absorbe(e, id, [{ tipo: o.tipo, n }]) : null;
  if (cura) return { estado: curarActor(e, id, cura.n), dano: 0, defensa };
  if (dano <= 0) return { estado: e, dano: 0, defensa };
  if (a.tipo === 'personaje') return { estado: trasDano(recibirDano(e, id, dano, !!o.critico), id), dano, defensa };
  const estado = trasDano(herir(e, id, dano, { tipos: o.tipos ?? [o.tipo], ...(o.critico ? { critico: true } : {}) }), id);
  return { estado, dano, defensa };
}

/**
 * Daño ya ajustado a sus defensas (lo ha calculado quien lo prepara, objetivo a objetivo): se aplica tal cual. En un
 * personaje pasa por lo de siempre (PV temporales, concentración, 0 PV; un crítico a 0 PV son dos fallos).
 */
export function danarAjustado(e: Estado, id: string, n: number, critico = false, tipos: readonly (string | undefined)[] = []): Estado {
  const dano = Math.max(0, Math.floor(n));
  if (!dano) return e;
  if (e.personajes.some((p) => p.id === id)) return trasDano(recibirDano(e, id, dano, critico), id);
  if (!instancia(e, id)) throw sinActor();
  return trasDano(herir(e, id, dano, { tipos, critico }), id);
}

/** Curación a cualquier actor (sin pasar de sus PV máximos). */
export function curarActor(e: Estado, id: string, n: number): Estado {
  if (e.personajes.some((p) => p.id === id)) return cambiarPv(e, id, Math.max(0, n)).estado;
  if (!instancia(e, id)) throw sinActor();
  return fijarInstancia(e, id, (i) => (sinCuracion(i) || (!i.forma && noSeCura(plantillaDe(e, i)?.habilidades)) ? i : { ...i, pvActual: Math.min(i.pvMax, i.pvActual + Math.max(0, Math.floor(n))) }));
}

/** PV temporales a cualquier actor [5e: no se suman, se quedan los nuevos]. */
export function fijarPvTemporalesActor(e: Estado, id: string, n: number): Estado {
  if (e.personajes.some((p) => p.id === id)) return fijarPvTemporales(e, id, n);
  if (!instancia(e, id)) throw sinActor();
  const temp = noSeCura(rasgosDe(e, id)) ? 0 : Math.max(0, Math.floor(n || 0));
  return fijarInstancia(e, id, (i) => { const { pvTemporales: _t, ...resto } = i; return temp ? { ...resto, pvTemporales: temp } : resto; });
}

function conDetalle<T extends { detalleCondiciones?: Record<string, DetalleCondicion> }>(x: T, d: Record<string, DetalleCondicion> | undefined): T {
  const { detalleCondiciones: _d, ...resto } = x;
  return (d && Object.keys(d).length ? { ...resto, detalleCondiciones: d } : resto) as T;
}

/** Deja en el detalle solo las condiciones que siguen puestas. */
function podar(detalle: Record<string, DetalleCondicion>, condiciones: string[]): Record<string, DetalleCondicion> {
  const siguen = new Set(condiciones.map(claveCondicion));
  return Object.fromEntries(Object.entries(detalle).filter(([k]) => siguen.has(k)));
}

/** Cambia el detalle de una condición de un actor (la clave es la de `claveCondicion`). */
export function cambiarDetalleCondicion(e: Estado, id: string, clave: string, f: (d: DetalleCondicion) => DetalleCondicion): Estado {
  return enTodos(e, (x) => {
    const d = x.id === id ? x.detalleCondiciones?.[clave] : undefined;
    return d ? conDetalle(x, { ...x.detalleCondiciones, [clave]: f(d) }) : x;
  });
}

/** Pone los PV y los temporales tal cual (deshacer una aplicación, aplicar.ts). Las consecuencias, las de siempre. */
export function fijarPvActor(e: Estado, id: string, pv: number, temp: number): Estado {
  const t = Math.max(0, Math.floor(temp));
  const poner = <T extends { pvActual: number; pvTemporales?: number }>(x: T): T => {
    const { pvTemporales: _t, ...resto } = x;
    return { ...resto, pvActual: Math.max(0, Math.floor(pv)), ...(t ? { pvTemporales: t } : {}) } as T;
  };
  if (e.personajes.some((p) => p.id === id)) return { ...e, personajes: e.personajes.map((p) => (p.id === id ? poner(p) : p)) };
  if (!instancia(e, id)) throw sinActor();
  return fijarInstancia(e, id, poner);
}

/** Las que se van con esas: «Until this grapple ends, the target is restrained». */
function conLoQueCuelga(detalle: Record<string, DetalleCondicion> | undefined, fuera: Set<string>): Set<string> {
  for (let n = -1; n !== fuera.size;) {
    n = fuera.size;
    for (const [k, d] of Object.entries(detalle ?? {})) if (d.mientras && fuera.has(claveCondicion(d.mientras))) fuera.add(k);
  }
  return fuera;
}

export interface CambioCondiciones {
  anadir?: string[];
  quitar?: string[];
  /** Lo que se sabe de las que se añaden (quién, cuánto dura, salvación). */
  detalle?: DetalleCondicion;
  agotamiento?: number;
}

/**
 * Añade y quita condiciones de cualquier actor (no la lista entera: dos que marcan a la vez conservan las dos) y lleva
 * su detalle: el de las nuevas, si viene, y se borra el de las que se quitan.
 */
export function cambiarCondicionesActor(e: Estado, id: string, c: CambioCondiciones): Estado {
  const a = actorDe(e, id);
  if (!a) throw sinActor();
  const fuera = conLoQueCuelga(a.detalleCondiciones, new Set((c.quitar ?? []).map(claveCondicion)));
  const lista = [...a.condiciones.filter((x) => !fuera.has(claveCondicion(x))), ...(c.anadir ?? [])];
  const detalle = { ...a.detalleCondiciones };
  for (const k of fuera) delete detalle[k];
  if (c.detalle) for (const x of c.anadir ?? []) detalle[claveCondicion(x)] = c.detalle;

  if (a.tipo === 'personaje') {
    const r = cambiarCondiciones(e, id, { condiciones: lista, ...(c.agotamiento !== undefined ? { agotamiento: c.agotamiento } : {}) });
    return { ...r, personajes: r.personajes.map((p) => (p.id === id ? conDetalle(p, podar(detalle, p.condiciones)) : p)) };
  }
  // Una criatura inmune a una condición no la recibe (su ficha lo dice: «Inmunidad a estados: envenenado»)
  const inmunes = new Set(a.inmuneCondiciones ?? []);
  const vale = (x: string) => !inmunes.has(condicionDe(x) ?? norm(x));
  return fijarInstancia(e, id, (i) => {
    const vistas = new Set<string>();
    const condiciones = conDerribado(i.condiciones, lista.filter((x) => i.condiciones.includes(x) || vale(x)).map((x) => x.trim()).filter((x) => x && !vistas.has(claveCondicion(x)) && (vistas.add(claveCondicion(x)), true))).filter((x) => i.condiciones.includes(x) || vale(x));
    const sig: Instancia = { ...i, condiciones };
    if (c.agotamiento !== undefined) {
      const n = Math.max(0, Math.min(AGOTAMIENTO_MAX, Math.round(c.agotamiento)));
      if (n) sig.agotamiento = n; else delete sig.agotamiento;
    }
    return conDetalle(sig, podar(detalle, condiciones));
  });
}

type ConCondiciones = { id: string; nombre: string; condiciones: string[]; detalleCondiciones?: Record<string, DetalleCondicion> };

/** Aplica `f` a personajes e instancias por igual. */
function enTodos(e: Estado, f: <T extends ConCondiciones>(x: T) => T): Estado {
  return { ...e, personajes: e.personajes.map(f), ...(e.instancias ? { instancias: e.instancias.map(f) } : {}) };
}

/**
 * Pasa el tiempo para las condiciones con duración de tiempo: les resta los segundos y quita las que acaban. Devuelve
 * cuáles han acabado («Envenenado (Goblin 2)»).
 */
export function pasarTiempoCondiciones(e: Estado, segundos: number): { estado: Estado; terminadas: string[]; de: string[] } {
  // [5e] Fuera de combate, una ronda (6 s) o más acaba también lo de «hasta su próximo turno»: ese turno ya ha pasado
  const previo = segundos >= 6 && !e.encuentro?.activo ? acabarCondicionesDeTurno(e) : { estado: e, terminadas: [], de: [] };
  e = previo.estado;
  const terminadas: string[] = [...previo.terminadas];
  const de: string[] = [...previo.de];
  const estado = enTodos(e, (x) => {
    if (!x.detalleCondiciones) return x;
    const acaban = new Set<string>();
    const detalle: Record<string, DetalleCondicion> = {};
    for (const [k, d] of Object.entries(x.detalleCondiciones)) {
      if (d.duracion?.tipo !== 'tiempo') { detalle[k] = d; continue; }
      const quedan = d.duracion.segundos - segundos;
      if (quedan <= 0) acaban.add(k);
      else detalle[k] = { ...d, duracion: { tipo: 'tiempo', segundos: quedan } };
    }
    for (const k of conLoQueCuelga(x.detalleCondiciones, acaban)) delete detalle[k];
    if (segundos <= 0 || Object.values(x.detalleCondiciones).every((d) => d.duracion?.tipo !== 'tiempo')) return x;
    for (const c of x.condiciones) if (acaban.has(claveCondicion(c))) { terminadas.push(`${c} (${x.nombre})`); de.push(x.id); }
    return conDetalle({ ...x, condiciones: x.condiciones.filter((c) => !acaban.has(claveCondicion(c))) }, detalle);
  });
  return { estado, terminadas, de };
}

/**
 * Acaba las condiciones que duran turnos («hasta el final de su próximo turno»): al terminar el combate, o al pasar
 * una ronda o más fuera de él, ese turno ya no llega (una ronda son 6 s).
 */
export function acabarCondicionesDeTurno(e: Estado): { estado: Estado; terminadas: string[]; de: string[] } {
  const terminadas: string[] = [];
  const de: string[] = [];
  const estado = enTodos(e, (x) => {
    if (!x.detalleCondiciones) return x;
    const acaban = conLoQueCuelga(x.detalleCondiciones, new Set(Object.entries(x.detalleCondiciones)
      .filter(([, d]) => d.duracion?.tipo === 'turno').map(([k]) => k)));
    if (!acaban.size) return x;
    for (const c of x.condiciones) if (acaban.has(claveCondicion(c))) { terminadas.push(`${c} (${x.nombre})`); de.push(x.id); }
    const condiciones = x.condiciones.filter((c) => !acaban.has(claveCondicion(c)));
    return conDetalle({ ...x, condiciones }, podar(x.detalleCondiciones, condiciones));
  });
  return { estado, terminadas, de };
}

/** Un descanso acaba con las condiciones «hasta un descanso» de esos actores (corto: las de corto; largo: todas). */
export function descansarCondiciones(e: Estado, ids: string[], descanso: 'corto' | 'largo'): Estado {
  return enTodos(e, (x) => {
    if (!ids.includes(x.id) || !x.detalleCondiciones) return x;
    const acaban = conLoQueCuelga(x.detalleCondiciones, new Set(Object.entries(x.detalleCondiciones)
      .filter(([, d]) => d.duracion?.tipo === 'descanso' && (descanso === 'largo' || d.duracion.descanso === 'corto')).map(([k]) => k)));
    if (!acaban.size) return x;
    const condiciones = x.condiciones.filter((c) => !acaban.has(claveCondicion(c)));
    return conDetalle({ ...x, condiciones }, podar(x.detalleCondiciones, condiciones));
  });
}

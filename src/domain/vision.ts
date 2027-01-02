// Visión y luz del tablero (M-7, B6.3–B6.5 de docs/vtt/ANALISIS.md). Con la visión encendida en una escena, cada jugador
// ve lo que ven sus fichas: lo que no tapan los muros (muros.ts) y que está iluminado, o que alcanzan sus sentidos.
//
//   · Sentidos, de la hoja de siempre (hoja.ts → `sentidos`) o del texto de la criatura («darkvision 60 ft.»):
//     visión en la oscuridad (ve en la oscuridad como en penumbra, en gris), vista ciega y visión verdadera (ven sin
//     luz) y sentido de la vibración (nota lo que pisa el suelo, aunque no lo vea).
//   · Luces: las que pone el Máster en la escena y las que lleva cada ficha. Las de la ficha salen solas del
//     inventario (una antorcha, una lámpara o una linterna equipadas) y de los efectos activos (*Luz*, *Luz del día*,
//     *Llama continua*…): solo se leen, nunca se cambian. Nadie más une así el inventario y el tablero.
//   · La luz de la escena: de día, en penumbra, a oscuras o la que diga el reloj de la campaña (reloj.ts).
//
// Todo en casillas (1 casilla = 5 pies). Puro: el lienzo (tablero/Lienzo.ts) pinta lo que esto calcula.

import { algunPuntoDeFicha } from './niebla';
import { actorDe, instancia, modsCriatura, plantillaDe } from './actor';
import { hoja } from './hoja';
import { leerReloj, segundosDe } from './reloj';
import { objetosDe } from './reglas';
import { bloqueado, poligonoVisible, type Abiertas, type Caja, type Muro, type Punto } from './muros';
import type { Estado, Objeto } from './tipos';

export const PIES_CASILLA = 5;
const aCasillas = (pies: number) => pies / PIES_CASILLA;

// ── La luz de la escena ───────────────────────────────────────

/** Cómo está de iluminada la escena sin contar las luces: «reloj» la saca de la hora de la campaña. */
export type Ambiente = 'dia' | 'penumbra' | 'oscuridad' | 'reloj';
export type Nivel = 'brillante' | 'tenue' | 'oscuridad';

export const AMBIENTES: { id: Ambiente; texto: string; ayuda: string }[] = [
  { id: 'dia', texto: 'Luz del día', ayuda: 'Todo iluminado: solo tapan los muros' },
  { id: 'penumbra', texto: 'Penumbra', ayuda: 'Se ve, pero Percepción con desventaja' },
  { id: 'oscuridad', texto: 'Oscuridad', ayuda: 'Solo se ve con luz o visión en la oscuridad' },
  { id: 'reloj', texto: 'Según la hora', ayuda: 'Día de 7:00 a 19:00, penumbra al amanecer y al anochecer, de noche a oscuras' },
];

/** La luz de la escena a esta hora: de 7 a 19, día; a las 6 y a las 19, penumbra; el resto, oscuridad. */
export function nivelAmbiente(a: Ambiente | undefined, segundos: number): Nivel {
  switch (a ?? 'dia') {
    case 'dia': return 'brillante';
    case 'penumbra': return 'tenue';
    case 'oscuridad': return 'oscuridad';
    case 'reloj': {
      const { hora } = leerReloj(segundos);
      if (hora >= 7 && hora < 19) return 'brillante';
      if (hora === 6 || hora === 19) return 'tenue';
      return 'oscuridad';
    }
  }
}

// ── Luces ─────────────────────────────────────────────────────

/** Una luz: radios en pies (luz brillante hasta `brillante`; tenue desde ahí hasta `tenue`). */
/** El color de una luz que no dice otro: cálido, como el de una llama (el «Cálida» de las luces del Máster). */
export const COLOR_LUZ_DEFECTO = '#ffb45a';

export interface Luz {
  brillante: number;
  tenue: number;
  /** Un cono (la linterna de ojo de buey): su abertura en grados. Sin él, alrededor. */
  angulo?: number;
  /** «#rrggbb»; sin él, cálida (`COLOR_LUZ_DEFECTO`). */
  color?: string;
}

/** Una luz que pone el Máster en la escena (una hoguera, un brasero). En casillas. */
export interface LuzEscena extends Luz {
  id: string;
  x: number;
  y: number;
  /** Grados hacia donde apunta un cono (0: a la derecha). */
  giro?: number;
  /** Apagada: no alumbra, pero el Máster la sigue viendo para encenderla. */
  apagada?: true;
}

/** Las luces hechas de la paleta del Máster, con los radios del Manual del jugador (los mismos en 2014 y en 2024). */
export const LUCES_HECHAS: { id: string; texto: string; luz: Luz }[] = [
  { id: 'vela', texto: 'Vela', luz: { brillante: 5, tenue: 10 } },
  { id: 'antorcha', texto: 'Antorcha', luz: { brillante: 20, tenue: 40 } },
  { id: 'lampara', texto: 'Lámpara', luz: { brillante: 15, tenue: 45 } },
  { id: 'linterna', texto: 'Linterna', luz: { brillante: 30, tenue: 60 } },
  { id: 'ojo-de-buey', texto: 'Ojo de buey', luz: { brillante: 60, tenue: 120, angulo: 60 } },
  { id: 'luz-del-dia', texto: 'Luz del día', luz: { brillante: 60, tenue: 120 } },
];

/** Cuál de las luces hechas es esta, por sus radios y su forma (undefined: una a medida). */
export const luzHecha = (l: Luz) => LUCES_HECHAS.find((h) => h.luz.brillante === l.brillante && h.luz.tenue === l.tenue && h.luz.angulo === l.angulo);

/** Una luz cambiada a una de las hechas: se queda su sitio, su color y si está apagada; el cono, solo si la hecha lo tiene. */
export function conLuzHecha(l: LuzEscena, h: Luz): LuzEscena {
  const { angulo: _a, giro, ...resto } = l;
  return { ...resto, brillante: h.brillante, tenue: h.tenue, ...(h.angulo ? { angulo: h.angulo, giro: giro ?? 0 } : {}) };
}

/** La escena con una luz en otro sitio, para ver lo que alumbra mientras se arrastra (aún sin guardar). */
export function conLuzMovida(luces: readonly LuzEscena[], id: string, p: Punto): LuzEscena[] {
  return luces.map((l) => (l.id === id ? { ...l, x: p.x, y: p.y } : l));
}

export const LUCES_MAX = 300;
export const RADIO_LUZ_MAX = 600;

/** Por qué no vale una luz de la escena (null si vale). */
export function motivoLuz(l: LuzEscena | null | undefined): string | null {
  const mal = 'Esa luz no es válida';
  if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !l.id || l.id.length > 64) return mal;
  const num = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  if (!num(l.x, -1000, 1000) || !num(l.y, -1000, 1000)) return mal;
  if (!num(l.brillante, 0, RADIO_LUZ_MAX) || !num(l.tenue, 0, RADIO_LUZ_MAX)) return `Una luz llega como mucho a ${RADIO_LUZ_MAX} pies`;
  if (l.tenue < l.brillante) return 'La luz tenue tiene que llegar al menos hasta donde llega la brillante';
  if (l.tenue === 0) return 'Esa luz no alumbra nada';
  if (l.angulo !== undefined && !num(l.angulo, 1, 360)) return mal;
  if (l.giro !== undefined && !num(l.giro, -360, 360)) return mal;
  if (l.color !== undefined && !/^#[0-9a-f]{6}$/i.test(l.color)) return mal;
  if (l.apagada !== undefined && l.apagada !== true) return mal;
  return null;
}

export function motivoLuces(luces: readonly LuzEscena[] | null | undefined): string | null {
  if (!luces) return null;
  if (!Array.isArray(luces) || luces.length > LUCES_MAX) return `Una escena aguanta ${LUCES_MAX} luces`;
  const ids = new Set<string>();
  for (const l of luces) {
    const m = motivoLuz(l);
    if (m) return m;
    if (ids.has(l.id)) return 'Hay dos luces con el mismo id';
    ids.add(l.id);
  }
  return null;
}

/**
 * Las luces de siempre, por su nombre en inglés (el compendio) o en español. Los radios son los del Manual del jugador
 * (2014 y 2024 coinciden): brillante y hasta dónde llega la tenue.
 */
const LUCES_CONOCIDAS: { re: RegExp; luz: Luz }[] = [
  { re: /\b(torch|antorcha)/i, luz: { brillante: 20, tenue: 40 } },
  { re: /\b(candle|vela)\b/i, luz: { brillante: 5, tenue: 10 } },
  { re: /\b(bullseye lantern|linterna (de )?ojo de buey)/i, luz: { brillante: 60, tenue: 120, angulo: 60 } },
  { re: /\b(hooded lantern|linterna (sorda|de capucha|con capucha))/i, luz: { brillante: 30, tenue: 60 } },
  { re: /\b(lamp|l[aá]mpara)\b/i, luz: { brillante: 15, tenue: 45 } },
  // Conjuros
  { re: /^(daylight|luz del d[ií]a)\b/i, luz: { brillante: 60, tenue: 120 } },
  { re: /^(continual flame|llama (continua|permanente))\b/i, luz: { brillante: 20, tenue: 40 } },
  { re: /^(produce flame|producir llama|crear llama)\b/i, luz: { brillante: 10, tenue: 20 } },
  { re: /^(light|luz)\b/i, luz: { brillante: 20, tenue: 40 } },
  { re: /^revelaci[oó]n celestial: resplandor/i, luz: { brillante: 10, tenue: 20 } },
  { re: /^(starry form|forma estelar)\b/i, luz: { brillante: 10, tenue: 20 } },
];

/**
 * La luz que describe un texto: «bright light in a 20-foot radius and dim light for an additional 20 feet» (el de
 * 5etools) o «luz brillante en un radio de 20 pies y luz tenue otros 20 pies». Así sirven también los objetos caseros y
 * los mágicos del SRD sin una lista aparte.
 */
export function luzDeTexto(texto: string | undefined): Luz | null {
  if (!texto) return null;
  const en = /bright light in an? (\d+)[- ]f(?:oo|ee)t[- ](radius|cone)[^.]*?dim light for an additional (\d+) f(?:ee|oo)t/i.exec(texto);
  if (en) {
    const b = Number(en[1]), extra = Number(en[3]);
    return { brillante: b, tenue: b + extra, ...(en[2].toLowerCase() === 'cone' ? { angulo: 60 } : {}) };
  }
  const es = /luz brillante en un (radio|cono) de (\d+) pies[^.]*?luz tenue (?:durante |en |a )?(?:otros |unos )?(\d+) pies/i.exec(texto);
  if (es) {
    const b = Number(es[2]), extra = Number(es[3]);
    return { brillante: b, tenue: b + extra, ...(es[1].toLowerCase() === 'cono' ? { angulo: 60 } : {}) };
  }
  return null;
}

/** La luz de un objeto, si da luz: por su nombre (los de siempre) o por lo que dice su descripción. */
export function luzDeObjeto(o: Pick<Objeto, 'nombre' | 'descripcion' | 'efectos'>): Luz | null {
  const conocida = LUCES_CONOCIDAS.slice(0, 5).find((x) => x.re.test(o.nombre));
  return conocida ? { ...conocida.luz } : luzDeTexto(o.descripcion) ?? luzDeTexto(o.efectos);
}

/** La luz de un efecto activo (un conjuro): por su nombre. */
export function luzDeEfecto(nombre: string): Luz | null {
  const conocida = LUCES_CONOCIDAS.slice(5).find((x) => x.re.test(nombre.trim()));
  return conocida ? { ...conocida.luz } : null;
}

/** Una luz que lleva un actor y de dónde sale (para enseñarlo: «Antorcha», «Luz»). */
export interface LuzDeActor extends Luz { origen: string }

/**
 * Las luces que lleva un actor: los objetos que tiene equipados (en la mano o puestos) que dan luz, y sus efectos
 * activos de luz. Una antorcha en la mochila no alumbra: hay que equiparla. Si lleva varias, todas.
 */
export function lucesDeActor(e: Estado, actorId: string): LuzDeActor[] {
  const a = actorDe(e, actorId);
  if (!a) return [];
  const out: LuzDeActor[] = [];
  if (a.tipo === 'personaje') {
    for (const o of objetosDe(e, { tipo: 'personaje', id: actorId })) {
      // Equipada y encendida: una antorcha apagada en la mano no alumbra (luzMano.ts)
      if (!o.equipadoEn || o.apagada) continue;
      const l = luzDeObjeto(o);
      if (l) out.push({ ...l, origen: o.nombre });
    }
  }
  for (const ef of a.efectos) {
    const l = luzDeEfecto(ef.nombre);
    if (l) out.push({ ...l, origen: ef.nombre });
  }
  return out;
}

// ── Sentidos ──────────────────────────────────────────────────

/** Los sentidos de un actor, en pies (0: no lo tiene). */
export interface Sentidos { oscuridad: number; ciega: number; temblor: number; verdadera: number }
const SIN_SENTIDOS: Sentidos = { oscuridad: 0, ciega: 0, temblor: 0, verdadera: 0 };

/** Los sentidos que dice un texto de criatura: «darkvision 60 ft., blindsight 10 ft.» o «visión en la oscuridad 60 pies». */
export function sentidosDeTexto(texto: string | undefined): Sentidos {
  const s = { ...SIN_SENTIDOS };
  if (!texto) return s;
  const leer = (re: RegExp) => { const m = re.exec(texto); return m ? Number(m[1]) : 0; };
  s.oscuridad = leer(/(?:darkvision|visi[oó]n en la oscuridad)\s*(\d+)/i);
  s.ciega = leer(/(?:blindsight|vista ciega)\s*(\d+)/i);
  s.temblor = leer(/(?:tremorsense|sentido de la vibraci[oó]n|sentir vibraciones)\s*(\d+)/i);
  s.verdadera = leer(/(?:truesight|visi[oó]n verdadera)\s*(\d+)/i);
  return s;
}

const NOMBRES_SENTIDO: Record<keyof Sentidos, RegExp> = {
  oscuridad: /oscuridad/i, ciega: /ciega/i, temblor: /vibraci/i, verdadera: /verdadera/i,
};

/** Los sentidos de un actor: los de la hoja (personajes) o los de la ficha de su criatura. */
export function sentidosDe(e: Estado, actorId: string): Sentidos {
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    const s = { ...SIN_SENTIDOS };
    for (const x of hoja(e, p).sentidos) {
      for (const k of Object.keys(NOMBRES_SENTIDO) as (keyof Sentidos)[]) if (NOMBRES_SENTIDO[k].test(x.nombre)) s[k] = Math.max(s[k], x.pies);
    }
    return s;
  }
  const i = instancia(e, actorId);
  if (!i) return { ...SIN_SENTIDOS };
  const c = plantillaDe(e, i), s = sentidosDeTexto(c?.sentidos);
  // Y los que le da un conjuro: Darkvision, True Seeing
  for (const m of modsCriatura(c, i)) {
    const k = m.objetivo.startsWith('sentido:') ? (m.objetivo.slice(8) as keyof Sentidos) : null;
    if (k && m.valor) s[k] = m.fijar ? Math.max(s[k], m.valor) : s[k] + m.valor;
  }
  return s;
}

// ── Lo que ve cada uno ────────────────────────────────────────

/** Un ojo: una ficha que ve (en casillas), lo que ve sin contar la luz y sus sentidos (en casillas). */
export interface Ojo {
  actorId: string;
  o: Punto;
  /** Lo que no tapan los muros, hasta el borde de la escena. */
  vista: number[];
  /** Hasta donde llega su visión en la oscuridad (lo que no tapan los muros, a ese radio). */
  oscuridad?: number[];
  /** Vista ciega o visión verdadera: ve sin luz hasta ese radio (sin pasar muros). */
  sinLuz?: number[];
  /** Sentido de la vibración, en casillas (nota lo que pisa el suelo, aunque no lo vea). */
  temblor: number;
}

/** Una luz ya puesta en el mapa: dónde, sus radios en casillas y lo que alumbra (sin pasar muros). */
export interface LuzPuesta {
  id: string;
  o: Punto;
  brillante: number;
  tenue: number;
  color?: string;
  /** Lo que alumbra la luz tenue (el polígono hasta `tenue`). */
  zona: number[];
  /** Cono: de qué ángulo a qué ángulo, en radianes. */
  cono?: [number, number];
}

export interface Campo {
  ambiente: Nivel;
  ojos: Ojo[];
  luces: LuzPuesta[];
}

/** Lo que el campo necesita de cada ficha: su actor, su centro (casillas) y su giro (para los conos). */
export interface FichaQueVe { actorId: string; centro: Punto; giro?: number }

/** Lo que el campo necesita de la escena. */
export interface EscenaVision {
  muros?: readonly Muro[];
  abiertas?: Abiertas;
  luces?: readonly LuzEscena[];
  ambiente?: Ambiente;
}

const cono = (l: Luz, giro = 0): [number, number] | undefined => {
  if (!l.angulo || l.angulo >= 360) return undefined;
  const c = (giro * Math.PI) / 180, m = (l.angulo * Math.PI) / 360;
  return [c - m, c + m];
};

/**
 * El campo de visión de una escena para unos ojos (las fichas de un jugador o, con la visión compartida, las de todo el
 * grupo) y todas las luces (las de la escena y las que llevan las fichas que hay en ella).
 */
export function campoDeVision(e: Estado, x: EscenaVision, caja: Caja, ojos: readonly FichaQueVe[], todas: readonly FichaQueVe[]): Campo {
  const muros = x.muros ?? [];
  const ambiente = nivelAmbiente(x.ambiente, segundosDe(e));
  const luces: LuzPuesta[] = [];
  const poner = (id: string, o: Punto, l: Luz, giro?: number) => {
    const tenue = aCasillas(l.tenue);
    if (tenue <= 0) return;
    luces.push({
      id, o, brillante: aCasillas(l.brillante), tenue, ...(l.color ? { color: l.color } : {}),
      zona: poligonoVisible(o, muros, 'luz', caja, tenue, x.abiertas), ...(cono(l, giro) ? { cono: cono(l, giro) } : {}),
    });
  };
  for (const l of x.luces ?? []) if (!l.apagada) poner(l.id, { x: l.x, y: l.y }, l, l.giro);
  for (const f of todas) lucesDeActor(e, f.actorId).forEach((l, i) => poner(`${f.actorId}:${i}`, f.centro, l, f.giro));

  return {
    ambiente, luces,
    ojos: ojos.map((f) => {
      const s = sentidosDe(e, f.actorId);
      const sinLuz = Math.max(s.ciega, s.verdadera);
      return {
        actorId: f.actorId, o: f.centro, temblor: aCasillas(s.temblor),
        vista: poligonoVisible(f.centro, muros, 'vista', caja, undefined, x.abiertas),
        ...(s.oscuridad ? { oscuridad: poligonoVisible(f.centro, muros, 'vista', caja, aCasillas(s.oscuridad), x.abiertas) } : {}),
        ...(sinLuz ? { sinLuz: poligonoVisible(f.centro, muros, 'vista', caja, aCasillas(sinLuz), x.abiertas) } : {}),
      };
    }),
  };
}

/** Qué luz hay en un punto: la de la escena o la de la luz más fuerte que llega hasta él sin pasar muros. */
export function luzEn(c: Pick<Campo, 'ambiente' | 'luces'>, x: EscenaVision, p: Punto): Nivel {
  let nivel: Nivel = c.ambiente;
  if (nivel === 'brillante') return nivel;
  for (const l of c.luces) {
    const d = Math.hypot(p.x - l.o.x, p.y - l.o.y);
    if (d > l.tenue + 1e-9) continue;
    if (l.cono && d > 1e-9 && !enCono(l.cono, Math.atan2(p.y - l.o.y, p.x - l.o.x))) continue;
    if (bloqueado(l.o, p, x.muros ?? [], 'luz', x.abiertas)) continue;
    if (d <= l.brillante + 1e-9) return 'brillante';
    nivel = 'tenue';
  }
  return nivel;
}

function enCono([a0, a1]: [number, number], a: number): boolean {
  const norm = (v: number) => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ancho = norm(a1 - a0), dentro = norm(a - a0);
  return dentro <= ancho + 1e-9;
}

/**
 * Cómo ve un jugador este punto: 'no' (no lo ve), 'gris' (solo con visión en la oscuridad: sin colores), 'tenue' o
 * 'brillante'. Ve un punto si alguna de sus fichas lo ve sin muros en medio y hay luz, o lo alcanzan sus sentidos.
 */
export type Visto = 'no' | 'gris' | 'tenue' | 'brillante';

export function vistoEn(c: Campo, x: EscenaVision, p: Punto): Visto {
  const muros = x.muros ?? [];
  let mejor: Visto = 'no';
  const orden: Record<Visto, number> = { no: 0, gris: 1, tenue: 2, brillante: 3 };
  const subir = (v: Visto) => { if (orden[v] > orden[mejor]) mejor = v; };
  let luz: Nivel | null = null;
  for (const ojo of c.ojos) {
    if (bloqueado(ojo.o, p, muros, 'vista', x.abiertas)) continue;
    const d = Math.hypot(p.x - ojo.o.x, p.y - ojo.o.y);
    luz ??= luzEn(c, x, p);
    if (luz !== 'oscuridad') subir(luz);
    // En penumbra, la visión en la oscuridad ve como con luz brillante (en la oscuridad, como en penumbra)
    if (ojo.oscuridad && d <= radioDe(ojo.oscuridad, ojo.o)) subir(luz === 'tenue' ? 'brillante' : luz === 'oscuridad' ? 'gris' : luz);
    if (ojo.sinLuz && d <= radioDe(ojo.sinLuz, ojo.o)) subir('tenue');
    // (TypeScript no ve que `subir` lo cambia)
    if ((mejor as Visto) === 'brillante') break;
  }
  return mejor;
}

/** El radio de un polígono de visión hecho con radio (el punto más lejano): así no hay que guardarlo aparte. */
function radioDe(poli: readonly number[], o: Punto): number {
  let r = 0;
  for (let i = 0; i + 1 < poli.length; i += 2) r = Math.max(r, Math.hypot(poli[i] - o.x, poli[i + 1] - o.y));
  return r;
}

/**
 * ¿Ve (o nota) un jugador una ficha de estas casillas? Sí en cuanto ve un trozo de ella (como con la niebla: una décima
 * de casilla basta), o la nota con el sentido de la vibración (si está en el suelo). Lo que queda a oscuras no se le
 * pinta (`mascaraVision`, visionMesa.ts).
 */
export function fichaVista(c: Campo, x: EscenaVision, esquina: Punto, tam: { ancho: number; alto: number }, enElSuelo = true): boolean {
  return algunPuntoDeFicha(esquina.x, esquina.y, tam, (px, py) => {
    const p = { x: px, y: py };
    if (vistoEn(c, x, p) !== 'no') return true;
    return enElSuelo && c.ojos.some((o) => o.temblor && Math.hypot(p.x - o.o.x, p.y - o.o.y) <= o.temblor);
  });
}

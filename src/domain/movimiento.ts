// Movimiento y medición en el tablero (M-3, B3 de docs/vtt/ANALISIS.md). Todo puro: la ruta de una ficha por la
// cuadrícula, lo que cuesta en pies según la regla de diagonales de la mesa y el terreno difícil, lo que le queda de
// movimiento y a quién deja atrás con la reacción libre (aviso de ataque de oportunidad). La pantalla dibuja esto; nada
// de aquí impide jugar: el coste se pasa en rojo y el aviso es un aviso.

import { plantillaDe } from './plantilla';
import { actorDe, instancia, rasgosDe } from './actor';
import { saleSinProvocar } from './rasgosCriatura';
import { llevaPresa } from './agarres';
import { condicionDe, reglaDe } from './condiciones';
import { economiaDe } from './economia';
import { edicionDeActor } from './ediciones';
import type { ZonaDificil } from './escenas';
import { casillasDe, enOtroPlano, ficha, fichaALaVista, fichasDeEscena, fichasVivas } from './fichas';
import { hoja } from './hoja';
import { delLadoDeLaParty } from './hudMesa';
import { atacadoPorMobile, correSinEstorbos, retiradaSinEstorbos } from './pasivasDote';
import { rasgoRacial } from './pasivasRaza';
import { puedeAtaqueOportunidad } from './reacciones';
import { leVe } from './visionMesa';
import { areasEnEscena, plantillaViva, sinLosSuyos, tocaCasilla, type Plantilla } from './areasMesa';
import { piesEntreCasillas, reglasMesaDe, type ReglaDiagonal, type ReglaPlantilla } from './reglasMesa';
import type { Estado, Movimiento5e } from './tipos';

/** Una posición de ficha en casillas (la esquina de arriba a la izquierda; múltiplos de media casilla). */
export interface Punto { x: number; y: number }

export type { ZonaDificil };

/** Un paso de la ruta: una casilla (o media) a un lado, en diagonal o recto. */
export interface Paso extends Punto {
  /** Lo que cuesta este paso, en pies (5, 10 con la diagonal par en 5-10-5, y el doble en terreno difícil). */
  pies: number;
  /** Los pies que lleva al llegar aquí. */
  total: number;
  diagonal: boolean;
  dificil: boolean;
}

export interface Ruta {
  pasos: Paso[];
  pies: number;
  /** Los puntos por los que pasa (el origen, los intermedios y el final), como los marcó quien mueve. */
  puntos: Punto[];
}

const signo = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
const entero = (n: number) => Math.abs(n - Math.round(n)) < 1e-9;

/** ¿La huella de la ficha en (x, y) pisa algo de terreno difícil? */
export function pisaDificil(x: number, y: number, tam: { ancho: number; alto: number }, zonas: readonly ZonaDificil[]): boolean {
  const eps = 1e-9;
  return zonas.some((z) => x < z.x + z.ancho - eps && x + tam.ancho > z.x + eps && y < z.y + z.alto - eps && y + tam.alto > z.y + eps);
}

/** Lo que le frena a cada paso: va derribado (se arrastra) o lleva a alguien agarrado. */
export interface Lastre { arrastra?: boolean; carga?: boolean }

/** [5e] Lo que cuesta cada pie: 1, y uno más en terreno difícil, otro si va arrastrándose y otro si lleva a alguien (todo suma). */
export const costePie = (dificil: boolean, l: Lastre = {}) => 1 + (dificil ? 1 : 0) + (l.arrastra ? 1 : 0) + (l.carga ? 1 : 0);

/**
 * La ruta de una ficha que pasa por `puntos` (el primero, donde está). Entre dos puntos va por la cuadrícula como lo
 * cuenta `piesEntreCasillas`: las diagonales primero y luego recto. Cada paso que entra en terreno difícil cuesta el
 * doble ([5e] 1 pie más por cada pie). Con '5-10-5', la cuenta de diagonales sigue entre tramos. Las fichas en media
 * casilla (las diminutas) dan pasos de media casilla, que cuestan lo mismo que uno entero.
 */
export function rutaPor(puntos: readonly Punto[], o: { regla: ReglaDiagonal; tam?: { ancho: number; alto: number }; dificil?: readonly ZonaDificil[] } & Lastre): Ruta {
  const tam = o.tam ?? { ancho: 1, alto: 1 }, zonas = o.dificil ?? [];
  const pasos: Paso[] = [];
  let total = 0, diagonales = 0;
  for (let i = 1; i < puntos.length; i++) {
    let { x, y } = puntos[i - 1];
    const fin = puntos[i];
    const d = entero(x) && entero(y) && entero(fin.x) && entero(fin.y) ? 1 : 0.5;
    const fx = Math.round(fin.x / d) * d, fy = Math.round(fin.y / d) * d;
    let guarda = 0;
    while ((Math.abs(fx - x) > 1e-9 || Math.abs(fy - y) > 1e-9) && guarda++ < 4000) {
      const sx = signo(Math.round((fx - x) / d)), sy = signo(Math.round((fy - y) / d));
      const diagonal = sx !== 0 && sy !== 0;
      x += sx * d; y += sy * d;
      let pies = diagonal ? piesEntreCasillas(1, 1, o.regla, diagonales) : 5;
      if (diagonal) diagonales++;
      const dificil = pisaDificil(x, y, tam, zonas);
      pies *= costePie(dificil, o);
      total += pies;
      pasos.push({ x, y, pies, total, diagonal, dificil });
    }
  }
  return { pasos, pies: total, puntos: [...puntos] };
}

/** Las casillas de un área puesta, en tiras de una fila. */
function tirasDe(p: Plantilla, regla: ReglaPlantilla): ZonaDificil[] {
  const caja = p.forma === 'circulo' ? { x0: p.c.x - p.r, y0: p.c.y - p.r, x1: p.c.x + p.r, y1: p.c.y + p.r }
    : p.forma === 'cuadrado' ? { x0: p.c.x - p.lado / 2, y0: p.c.y - p.lado / 2, x1: p.c.x + p.lado / 2, y1: p.c.y + p.lado / 2 }
      : { x0: p.o.x - p.largo, y0: p.o.y - p.largo, x1: p.o.x + p.largo, y1: p.o.y + p.largo };
  const r: ZonaDificil[] = [];
  for (let y = Math.floor(caja.y0); y < caja.y1; y++) {
    let desde: number | null = null;
    for (let x = Math.floor(caja.x0); x <= Math.ceil(caja.x1); x++) {
      const toca = tocaCasilla(p, x, y, regla);
      if (toca && desde === null) desde = x;
      if (!toca && desde !== null) { r.push({ x: desde, y, ancho: x - desde, alto: 1 }); desde = null; }
    }
  }
  return r;
}

/**
 * El terreno difícil de una escena: el que pinta el Máster y el de las áreas de los conjuros (Enmarañar, Telaraña). `quien`:
 * el actor que se mueve, para las que solo frenan a los enemigos de quien las lanza (Guardianes espirituales).
 */
export function dificilDe(e: Estado, escenaId: string | undefined, quien?: string): ZonaDificil[] {
  // [5e] Earth Walk (genasí de tierra): «You can move across difficult terrain without expending extra movement if you are using your walking speed»
  const pj = quien ? e.personajes.find((p) => p.id === quien) : undefined;
  if (pj && rasgoRacial(pj, /^earth walk$/)) return [];
  if (pj && economiaDe(e, pj.id).carreras && correSinEstorbos(pj)) return [];
  if (pj && economiaDe(e, pj.id).retirado && retiradaSinEstorbos(pj)) return [];
  // [2014] Land's Stride (explorador 8, druida de la tierra 6): «moving through nonmagical difficult terrain costs you no extra
  // movement». El de las áreas de los conjuros es mágico y le sigue frenando
  const zancada = !!pj?.habilidades?.some((h) => !h.conjuro && /^land's stride$/i.test(h.nombre));
  const pintado = zancada ? [] : (escenaId ? (e.escenas ?? []).find((s) => s.id === escenaId)?.dificil : undefined) ?? [];
  const areas = areasEnEscena(e, escenaId).filter((x) => x.area.dificil && !(x.area.sigue && x.actorId === quien)
    && (x.area.dificil === 'todos' || (!!quien && sinLosSuyos(e, x.actorId, [quien]).length > 0)));
  const criaturas = quien && !zancada ? espaciosDeCriaturas(e, escenaId, quien) : [];
  return areas.length || criaturas.length
    ? [...pintado, ...areas.flatMap((x) => tirasDe(plantillaViva(e, x.actorId, x.area), reglasMesaDe(e).plantillas)), ...criaturas] : pintado;
}

/**
 * Los espacios de las demás criaturas que son terreno difícil para quien se mueve (con su edición):
 * [2014] PHB, Moving Around Other Creatures: «Remember that another creature's space is difficult terrain for you».
 * [2024] PHB, Moving Around Other Creatures: «Another creature's space is Difficult Terrain for you unless that creature
 * is Tiny or your ally». (Ese capítulo no está en el compendio local: es la regla del PHB.)
 * No cuentan las que no están en el mapa (otro plano), las escondidas, las criaturas muertas (ya son un objeto) ni las
 * que están a otra altura (una que vuela por encima no estorba).
 */
export function espaciosDeCriaturas(e: Estado, escenaId: string | undefined, quien: string): ZonaDificil[] {
  const ed = edicionDeActor(e, quien);
  const vivas = fichasVivas(e, escenaId);
  const altura = vivas.find((f) => f.actorId === quien)?.altura ?? 0;
  return vivas.filter((f) => {
    if (f.actorId === quien || f.oculta || (f.altura ?? 0) !== altura) return false;
    const i = e.instancias?.find((x) => x.id === f.actorId);
    if (i && (i.oculta || (actorDe(e, f.actorId)?.pvActual ?? 0) <= 0)) return false;
    if (ed === '2014') return true;
    return actorDe(e, f.actorId)?.tamano !== 'diminuto' && hostiles(e, quien, f.actorId);
  }).map((f) => ({ x: f.x, y: f.y, ...casillasDe(e, f) }));
}

/** La ruta de una ficha de la campaña hasta `destino`, por `intermedios`, con la regla de la mesa y su escena. */
export function rutaDeFicha(e: Estado, fichaId: string, intermedios: readonly Punto[], destino: Punto): Ruta | null {
  const f = ficha(e, fichaId);
  if (!f) return null;
  return rutaPor([{ x: f.x, y: f.y }, ...intermedios, destino], {
    regla: reglasMesaDe(e).diagonales, tam: casillasDe(e, f), dificil: dificilDe(e, f.escenaId, f.actorId), ...lastreDe(e, f.actorId),
  });
}

// ── Lo que le queda ───────────────────────────────────────────────

export const NOMBRE_VELOCIDAD: Record<Movimiento5e, string> = {
  caminar: 'Andar', volar: 'Volar', nadar: 'Nadar', trepar: 'Trepar', excavar: 'Excavar',
};

const ORDEN_VELOCIDADES: Movimiento5e[] = ['caminar', 'volar', 'nadar', 'trepar', 'excavar'];

/** Las velocidades que tiene (andar siempre), en el orden de siempre. */
export function velocidadesDe(e: Estado, actorId: string): { modo: Movimiento5e; pies: number }[] {
  const v = actorDe(e, actorId)?.velocidad ?? {};
  return ORDEN_VELOCIDADES.filter((m) => m === 'caminar' || (v[m] ?? 0) > 0)
    .map((m) => ({ modo: m, pies: v[m] ?? (m === 'caminar' ? 30 : 0) }));
}

/** Con cuál se mueve si nadie ha dicho otra: andando, salvo que apenas ande (el contemplador, 0 pies y volar 20; el murciélago, 5 y volar 30). */
export function modoHabitual(e: Estado, actorId: string | undefined): Movimiento5e {
  if (!actorId) return 'caminar';
  const vs = velocidadesDe(e, actorId), anda = vs[0].pies;
  const mejor = vs.filter((v) => v.modo === 'volar' || anda === 0).reduce((a, b) => (b.pies > a.pies ? b : a), vs[0]);
  return anda <= 5 ? mejor.modo : 'caminar';
}

export interface Restante {
  /** Lo que tiene en este turno: su velocidad, una vez más por cada vez que ha corrido. */
  velocidad: number;
  /** Lo que lleva gastado. */
  gastado: number;
  /** Lo que le queda (no baja de 0). */
  queda: number;
}

/**
 * [5e] Lo que le queda de movimiento en este turno con una velocidad: la velocidad (por cada vez que ha corrido,
 * otra más) menos los pies que ya lleva (`economia.pies`, que se recupera al empezar su turno). Cambiar de velocidad
 * a media ruta resta lo ya movido de la nueva, como dice el manual.
 */
export function restanteDe(e: Estado, actorId: string, modo: Movimiento5e = 'caminar', carreras = economiaDe(e, actorId).carreras ?? 0): Restante {
  const base = velocidadesDe(e, actorId).find((v) => v.modo === modo)?.pies ?? 0;
  const velocidad = base * (1 + Math.max(0, carreras));
  const gastado = economiaDe(e, actorId).pies ?? 0;
  return { velocidad, gastado, queda: Math.max(0, velocidad - gastado) };
}

/** Hasta qué paso llega con `queda` pies: lo de después va en rojo. -1 si no llega ni al primero. */
export function ultimoPasoAlcanzable(r: Ruta, queda: number): number {
  let i = -1;
  for (const p of r.pasos) { if (p.total > queda) break; i++; }
  return i;
}

// ── En el suelo ───────────────────────────────────────────────────

const esDerribado = (c: string) => condicionDe(c) === 'derribado';
export const derribado = (e: Estado, actorId: string) => !!actorDe(e, actorId)?.condiciones.some(esDerribado);

/** Lo que frena a un actor ahora mismo. */
export const lastreDe = (e: Estado, actorId: string): Lastre => ({ arrastra: derribado(e, actorId), carga: llevaPresa(e, actorId) });

export interface Levantarse {
  /** Lo que cuesta, en pies. */
  pies: number;
  /** Las condiciones que se van al hacerlo (como las tenga escritas). */
  quitar: string[];
  /** Por qué ahora no puede (null: puede). */
  motivo: string | null;
}

/**
 * [5e, las dos ediciones] Levantarse del suelo cuesta la mitad de la velocidad (5 pies con Athlete, Order's Resilience o Tipsy Sway). No se puede
 * sin ese movimiento, con velocidad 0 o incapacitado. null si no está derribado.
 */
export function levantarse(e: Estado, actorId: string, modo: Movimiento5e = 'caminar'): Levantarse | null {
  const a = actorDe(e, actorId);
  const quitar = a?.condiciones.filter(esDerribado) ?? [];
  if (!a || !quitar.length) return null;
  const base = velocidadesDe(e, actorId).find((v) => v.modo === modo)?.pies ?? 0;
  const atleta = e.personajes.find((p) => p.id === actorId)?.habilidades?.some((h) => /^(atleta|athlete|order's resilience|tipsy sway)$/i.test(h.nombre.trim()));
  // [2024] Prone: «half your Speed (round down)»; [2014] «half your speed». Con 25, 12 pies: le quedan 13, que en casillas
  // de 5 son las mismas 2 casillas que da la regla (por eso el movimiento gastado se guarda en pies enteros, no de 5 en 5)
  const pies = atleta ? Math.min(5, base) : Math.floor(base / 2);
  const ed = edicionDeActor(e, actorId);
  const incapaz = a.pvActual <= 0 || a.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
  const motivo = incapaz ? 'Ahora mismo no puede moverse' : base <= 0 ? 'Con velocidad 0 no puede levantarse'
    : restanteDe(e, actorId, modo).queda < pies ? `Levantarse cuesta ${pies} pies y no le quedan` : null;
  return { pies, quitar, motivo };
}

// ── Ataques de oportunidad ────────────────────────────────────────

/** Alcance cuerpo a cuerpo en pies de lo que diga un texto de bloque («reach 10 ft.», «alcance 10 pies», «alcance 3 m»). */
export function alcanceDeTexto(t: string): number | null {
  const s = t.toLowerCase();
  const pies = s.match(/(?:reach|alcance)\s*(?:de\s*)?(\d+)\s*(?:ft|pies|feet)/);
  if (pies) return Number(pies[1]);
  const m = s.match(/alcance\s*(?:de\s*)?(\d+(?:[.,]\d+)?)\s*m\b/);
  if (m) return Math.round(Number(m[1].replace(',', '.')) / 1.5) * 5;
  return null;
}

/** [5e] Hasta dónde golpea cuerpo a cuerpo: lo más largo de sus armas o ataques (5 pies como poco). */
export function alcanceCuerpo(e: Estado, actorId: string): number {
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    const h = hoja(e, p);
    return Math.max(5, ...[...h.ataques, h.desarmado].map((a) => (a.bloqueo ? 0 : a.alcancePies?.cuerpo ?? 0)));
  }
  const i = instancia(e, actorId);
  const c = i && plantillaDe(e, i);
  const alcances = (c?.habilidades ?? []).filter((h) => h.tipo === 'accion' || h.tipo === 'legendaria')
    .map((h) => alcanceDeTexto(`${h.detalle ?? ''} ${h.descripcion ?? ''}`) ?? 0);
  return Math.max(5, ...alcances);
}

type Huella = Punto & { ancho: number; alto: number };

/**
 * La distancia en pies entre dos huellas de la cuadrícula, como se mide el alcance: 5 si se tocan (también en
 * diagonal), y 5 más por cada casilla que las separa, con la regla de diagonales. Una encima de otra: 0.
 */
export function distanciaEntre(a: Huella, b: Huella, regla: ReglaDiagonal): number {
  const solapan = a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;
  if (solapan) return 0;
  const gx = Math.max(0, b.x - (a.x + a.ancho), a.x - (b.x + b.ancho));
  const gy = Math.max(0, b.y - (a.y + a.alto), a.y - (b.y + b.alto));
  return 5 + piesEntreCasillas(Math.ceil(gx - 1e-9), Math.ceil(gy - 1e-9), regla);
}

/**
 * ¿Son enemigos? Dos bandos: la party con sus aliados (los «no agresivos» del Máster y lo invocado) contra el resto.
 * El bando sale de `afiliacionDe` (hudMesa.ts), el mismo color que se ve en la iniciativa y en el mapa.
 */
export const hostiles = (e: Estado, a: string, b: string) => delLadoDeLaParty(e, a) !== delLadoDeLaParty(e, b);

/** Los personajes y lo que han traído con un conjuro, salvo lo que ataca a todos desde el principio (invocaciones.ts). */
export function deLaParty(e: Pick<Estado, 'personajes' | 'instancias'>, id: string): boolean {
  if (e.personajes.some((p) => p.id === id)) return true;
  const x = e.instancias?.find((i) => i.id === id)?.invocada;
  return !!x && !x.enemiga;
}

export interface AvisoOportunidad {
  /** Quien podría atacar. */
  fichaId: string;
  actorId: string;
  nombre: string;
  /** El paso de la ruta en que sale de su alcance (índice en `ruta.pasos`). */
  paso: number;
  alcance: number;
  /** Escondida: el aviso es solo para el Máster. */
  oculta: boolean;
}

/**
 * [5e, las dos ediciones] A quién deja atrás: cada enemigo en pie, con la reacción libre, de cuyo alcance sale en algún
 * paso de la ruta (estaba dentro y deja de estarlo). Retirarse (Destrabarse) los quita todos. Para un jugador, las
 * fichas escondidas no avisan (no sabe que están).
 */
export function avisosOportunidad(e: Estado, fichaId: string, ruta: Ruta, o: { retirado?: boolean; esDm?: boolean; /** Con qué velocidad se mueve. */ modo?: Movimiento5e } = {}): AvisoOportunidad[] {
  const f = ficha(e, fichaId);
  if (!f || o.retirado || !ruta.pasos.length) return [];
  // Flyby y Agile (rasgosCriatura.ts)
  if (saleSinProvocar(rasgosDe(e, f.actorId), { modo: o.modo, altura: f.altura, velocidad: actorDe(e, f.actorId)?.velocidad ?? {} })) return [];
  const regla = reglasMesaDe(e).diagonales, tam = casillasDe(e, f);
  const res: AvisoOportunidad[] = [];
  for (const otra of fichasDeEscena(e, f.escenaId)) {
    if (otra.id === f.id || !hostiles(e, f.actorId, otra.actorId) || enOtroPlano(e, otra.actorId)) continue;
    if (!o.esDm && !fichaALaVista(e, otra)) continue;
    // [5e] «A hostile creature that you can see»: si no le ve (cegado, invisible, escondido o fuera de su vista), nada
    if (!puedeAtaqueOportunidad(e, otra.actorId) || !leVe(e, otra.actorId, f.actorId, { escenaId: f.escenaId }) || atacadoPorMobile(e, f.actorId, otra.actorId)) continue;
    const alcance = alcanceCuerpo(e, otra.actorId);
    const suya = { x: otra.x, y: otra.y, ...casillasDe(e, otra) };
    const dentro = (p: Punto) => distanciaEntre({ x: p.x, y: p.y, ...tam }, suya, regla) <= alcance;
    let antes = dentro(f);
    for (let i = 0; i < ruta.pasos.length; i++) {
      const ahora = dentro(ruta.pasos[i]);
      if (antes && !ahora) {
        res.push({ fichaId: otra.id, actorId: otra.actorId, nombre: actorDe(e, otra.actorId)?.nombre ?? '¿?', paso: i, alcance, oculta: !!otra.oculta });
        break;
      }
      antes = ahora;
    }
  }
  return res.sort((a, b) => a.paso - b.paso);
}

/** ¿Se ha retirado este turno? (Entonces su movimiento no provoca ataques de oportunidad.) */
export const retirado = (e: Estado, actorId: string) => !!economiaDe(e, actorId).retirado
  // O lleva algo por lo que nunca los provoca (Golpe del céfiro)
  || !!actorDe(e, actorId)?.efectos.some((ef) => ef.modificadores.some((m) => m.objetivo === 'noProvoca'));

// ── Pintar el terreno difícil ─────────────────────────────────────

const claveCelda = (x: number, y: number) => `${x},${y}`;

/** Las casillas enteras que tocan unas zonas. */
export function celdasDe(zonas: readonly ZonaDificil[]): Set<string> {
  const s = new Set<string>();
  for (const z of zonas) {
    for (let y = Math.floor(z.y); y < Math.ceil(z.y + z.alto); y++) {
      for (let x = Math.floor(z.x); x < Math.ceil(z.x + z.ancho); x++) s.add(claveCelda(x, y));
    }
  }
  return s;
}

/** Junta casillas sueltas en rectángulos: tiras por fila y, las tiras iguales de filas seguidas, en uno. */
export function zonasDeCeldas(celdas: Iterable<string>): ZonaDificil[] {
  const filas = new Map<number, number[]>();
  for (const k of celdas) {
    const [x, y] = k.split(',').map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    (filas.get(y) ?? filas.set(y, []).get(y)!).push(x);
  }
  const tiras: ZonaDificil[] = [];
  for (const y of [...filas.keys()].sort((a, b) => a - b)) {
    const xs = [...new Set(filas.get(y)!)].sort((a, b) => a - b);
    let ini = xs[0], fin = xs[0];
    for (let i = 1; i <= xs.length; i++) {
      if (i < xs.length && xs[i] === fin + 1) { fin = xs[i]; continue; }
      tiras.push({ x: ini, y, ancho: fin - ini + 1, alto: 1 });
      ini = fin = xs[i];
    }
  }
  // Tiras iguales una debajo de otra: un rectángulo
  const res: ZonaDificil[] = [];
  for (const t of tiras) {
    const arriba = res.find((r) => r.x === t.x && r.ancho === t.ancho && r.y + r.alto === t.y);
    if (arriba) arriba.alto++;
    else res.push({ ...t });
  }
  return res;
}

/** El terreno con unas casillas más (o menos, si `borrar`). */
export function pintarDificil(zonas: readonly ZonaDificil[], celdas: readonly Punto[], borrar = false): ZonaDificil[] {
  const s = celdasDe(zonas);
  for (const c of celdas) {
    const k = claveCelda(Math.floor(c.x), Math.floor(c.y));
    if (borrar) s.delete(k); else s.add(k);
  }
  return zonasDeCeldas(s);
}

/**
 * El dibujo de unas zonas de casillas enteras como un solo trazado: `relleno`, todas juntas (lo que se pisa no se pinta dos
 * veces), y `borde`, solo por fuera, sin las rayas de dentro. En casillas, con `g` a píxeles. Si alguna no cae en casillas
 * enteras, `borde` es el de cada una.
 */
export function trazadoZonas(zonas: readonly ZonaDificil[], g: { ox: number; oy: number; px: number }): { relleno: string; borde: string } {
  const X = (n: number) => +(g.ox + n * g.px).toFixed(2), Y = (n: number) => +(g.oy + n * g.px).toFixed(2);
  const relleno = zonas.map((z) => `M${X(z.x)} ${Y(z.y)}H${X(z.x + z.ancho)}V${Y(z.y + z.alto)}H${X(z.x)}Z`).join('');
  if (!zonas.every((z) => [z.x, z.y, z.ancho, z.alto].every(Number.isInteger))) return { relleno, borde: relleno };
  const hay = new Set<string>();
  for (const z of zonas) for (let y = z.y; y < z.y + z.alto; y++) for (let x = z.x; x < z.x + z.ancho; x++) hay.add(`${x},${y}`);
  // Los lados sin vecina, por su línea: las seguidas se juntan en un solo trazo
  const lados = new Map<string, number[]>();
  const lado = (eje: 'h' | 'v', linea: number, en: number) => { const k = `${eje}${linea}`, l = lados.get(k); if (l) l.push(en); else lados.set(k, [en]); };
  for (const c of hay) {
    const [x, y] = c.split(',').map(Number);
    if (!hay.has(`${x},${y - 1}`)) lado('h', y, x);
    if (!hay.has(`${x},${y + 1}`)) lado('h', y + 1, x);
    if (!hay.has(`${x - 1},${y}`)) lado('v', x, y);
    if (!hay.has(`${x + 1},${y}`)) lado('v', x + 1, y);
  }
  let borde = '';
  for (const [k, l] of lados) {
    const linea = Number(k.slice(1));
    l.sort((a, b) => a - b);
    for (let i = 0; i < l.length;) {
      let j = i;
      while (j + 1 < l.length && l[j + 1] <= l[j] + 1) j++;
      borde += k[0] === 'h' ? `M${X(l[i])} ${Y(linea)}H${X(l[j] + 1)}` : `M${X(linea)} ${Y(l[i])}V${Y(l[j] + 1)}`;
      i = j + 1;
    }
  }
  return { relleno, borde };
}

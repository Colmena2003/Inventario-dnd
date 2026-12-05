// Probabilidad de acertar un ataque en el tablero (B5, docs/vtt/ANALISIS.md; docs/hoja-de-ruta/PC1-MESA.md, M-6). Al
// pasar el ratón por un objetivo con un ataque elegido, la Mesa enseña el % y sus motivos, como BG3. Lo ve solo el
// Máster cuando el objetivo es una criatura (decisión de la dueña, 2026-12-05: el % deja adivinar la CA).
//
// Reglas [5e, las dos ediciones]:
//   · un 20 natural (o el rango de crítico del arma) impacta siempre; un 1 natural falla siempre;
//   · ventaja: el mejor de dos d20; desventaja: el peor; si hay de las dos, se anulan (combinarModos);
//   · alcance: cuerpo a cuerpo hasta su alcance; a distancia sin desventaja hasta el normal y con ella hasta el largo;
//     más allá, fuera de alcance;
//   · a distancia con un enemigo a 5 pies que pueda actuar: desventaja;
//   · condiciones del objetivo: cegado, apresado, aturdido, paralizado, petrificado e inconsciente dan ventaja;
//     derribado, ventaja a 5 pies y desventaja más lejos; invisible, desventaja (no se miran sentidos especiales);
//     paralizado e inconsciente: a 5 pies, todo impacto es crítico;
//   · cobertura: media +2 a la CA, tres cuartos +5, total no se puede apuntar. Sin muros (llegan con M-7), la calcula
//     con las fichas que hay en medio (una criatura da cobertura media) y el Máster la puede cambiar a mano.
// Puro.

import { actorDe, instancia, type Actor } from './actor';
import type { Alcance, AlcanceArma } from './alcances';
import { condicionDe, efectosCondiciones } from './condiciones';
import { combinarModos, type Modo } from './dados';
import { edicionDe } from './ediciones';
import type { Valor } from './efectos';
import { casillasPorEspacio, fichaDeActor, fichasDeEscena, type Ficha } from './fichas';
import { distanciaEntre, hostiles } from './movimiento';
import { piesEntreCasillas, reglasMesaDe, type ReglaDiagonal } from './reglasMesa';
import type { Estado } from './tipos';

export type Cobertura = 'ninguna' | 'media' | 'tresCuartos' | 'total';
export const BONO_COBERTURA: Record<Cobertura, number> = { ninguna: 0, media: 2, tresCuartos: 5, total: 0 };
export const NOMBRE_COBERTURA: Record<Cobertura, string> = {
  ninguna: 'Sin cobertura', media: 'Cobertura media', tresCuartos: 'Cobertura de tres cuartos', total: 'Cobertura total',
};

/** Un motivo que cambia la tirada, para la lista que acompaña al %. */
export interface MotivoAtaque {
  texto: string;
  efecto: 'ventaja' | 'desventaja' | 'cobertura' | 'critico' | 'fuera';
}

// ── El cálculo puro ───────────────────────────────────────────────

/** Las caras de un dado de bono («1d4» → [1, 2, 3, 4]); varios dados se suman. Lo que no se entiende, nada. */
function repartoDados(dados: readonly string[]): Map<number, number> {
  let reparto = new Map<number, number>([[0, 1]]);
  for (const d of dados) {
    const m = d.replace(/\s/g, '').match(/^([+-])?(\d*)d(\d+)$/i);
    if (!m) continue;
    const signo = m[1] === '-' ? -1 : 1, n = Number(m[2] || 1), caras = Number(m[3]);
    for (let i = 0; i < n; i++) {
      const sig = new Map<number, number>();
      for (const [v, p] of reparto) for (let c = 1; c <= caras; c++) sig.set(v + signo * c, (sig.get(v + signo * c) ?? 0) + p / caras);
      reparto = sig;
    }
  }
  return reparto;
}

/**
 * La probabilidad (0 a 1) de impactar con `bono` contra `ca`: el 1 natural falla y del `critico` (20) para arriba
 * impacta siempre. `dados`: bonos con dados (Bendición: «1d4»).
 */
export function probabilidadImpacto(bono: number, ca: number, o: { modo?: Modo; critico?: number; dados?: readonly string[] } = {}): number {
  const critico = Math.min(20, Math.max(2, o.critico ?? 20));
  // El dado de bono se tira una vez: la ventaja solo repite el d20, así que se aplica dentro de cada resultado del bono
  let total = 0;
  for (const [extra, p] of repartoDados(o.dados ?? [])) {
    let caras = 0;
    for (let d = 2; d <= 20; d++) if (d >= critico || d + bono + extra >= ca) caras++;
    const uno = caras / 20;
    total += p * (o.modo === 'ventaja' ? 1 - (1 - uno) ** 2 : o.modo === 'desventaja' ? uno ** 2 : uno);
  }
  return total;
}

/** Lo mismo en un % redondeado para enseñar: si se puede acertar (o fallar), nunca sale 0 ni 100. */
export const porcentaje = (p: number) => (p <= 0 ? 0 : p >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(p * 100))));

/**
 * El alcance de un ataque de conjuro (Rayo de fuego, Toque helado) como el de un arma: toque, cuerpo a cuerpo a 5
 * pies; a distancia, hasta sus pies sin distancia larga (los conjuros no la tienen); a la vista o sin límite, sin tope.
 */
export function alcanceAtaqueConjuro(a: Alcance): AlcanceArma {
  if (a.tipo === 'toque' || a.tipo === 'personal') return { cuerpo: 5 };
  if (a.tipo === 'distancia' && a.pies !== undefined) return { normal: a.pies };
  if (a.tipo === 'vista' || a.tipo === 'ilimitado') return { normal: Number.POSITIVE_INFINITY };
  return {};
}

// ── Cobertura con las fichas en medio ─────────────────────────────

type Caja = { x: number; y: number; ancho: number; alto: number };
const centro = (c: Caja) => ({ x: c.x + c.ancho / 2, y: c.y + c.alto / 2 });

/**
 * Leer un actor cuesta (el de un personaje calcula su hoja entera), y al pasar el ratón por las fichas se miran todas
 * las de la escena: se leen una sola vez por estado.
 */
const actoresPorEstado = new WeakMap<Estado, Map<string, Actor | undefined>>();
function lector(e: Estado) {
  // Por estado (no se cambian, se sustituyen): al pasar el ratón de una ficha a otra no se vuelve a leer nada
  let actores = actoresPorEstado.get(e);
  if (!actores) { actores = new Map(); actoresPorEstado.set(e, actores); }
  const actor = (id: string) => { if (!actores!.has(id)) actores!.set(id, actorDe(e, id)); return actores!.get(id); };
  const caja = (f: Ficha): Caja => ({ x: f.x, y: f.y, ...casillasPorEspacio(f, f.tam ? undefined : actor(f.actorId)?.espacio) });
  return { actor, caja };
}

/**
 * Los pies entre dos fichas contando la altura (una criatura que vuela a 30 pies no está al alcance de una espada):
 * la diferencia de altura cuenta como otro eje de la cuadrícula, con la misma regla de diagonales.
 */
export function distanciaFichas(a: Caja & { altura?: number }, b: Caja & { altura?: number }, regla: ReglaDiagonal): number {
  const plana = distanciaEntre(a, b, regla);
  const alto = Math.abs((a.altura ?? 0) - (b.altura ?? 0));
  if (alto < 5) return plana;
  return piesEntreCasillas(plana / 5, Math.round(alto / 5), regla);
}

/** ¿El segmento de a a b pasa por dentro de la caja? (Liang-Barsky, encogida un poco: rozar una esquina no tapa.) */
export function cruzaCaja(a: { x: number; y: number }, b: { x: number; y: number }, c: Caja, margen = 0.1): boolean {
  const x0 = c.x + margen, y0 = c.y + margen, x1 = c.x + c.ancho - margen, y1 = c.y + c.alto - margen;
  const dx = b.x - a.x, dy = b.y - a.y;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]] as const) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t0 <= t1;
}

/**
 * [5e] La cobertura que dan las fichas entre el atacante y el objetivo: una criatura en medio da cobertura media (sin
 * muros no hay más). Las fichas escondidas solo cuentan para el Máster.
 */
export function coberturaPorFichas(e: Estado, escenaId: string, atacanteId: string, objetivoId: string, esDm = true, lee = lector(e)): { cobertura: Cobertura; tapan: string[] } {
  const fa = fichaDeActor(e, escenaId, atacanteId), fo = fichaDeActor(e, escenaId, objetivoId);
  if (!fa || !fo) return { cobertura: 'ninguna', tapan: [] };
  const a = centro(lee.caja(fa)), b = centro(lee.caja(fo));
  // Primero la geometría (barata) y solo después el actor de las que quedan en medio
  const tapan = fichasDeEscena(e, escenaId)
    .filter((f) => f.id !== fa.id && f.id !== fo.id && (esDm || !f.oculta) && cruzaCaja(a, b, lee.caja(f)))
    .filter((f) => { const x = lee.actor(f.actorId); return !!x && !x.caido; })
    .map((f) => f.actorId);
  return { cobertura: tapan.length ? 'media' : 'ninguna', tapan };
}

// ── El análisis de un ataque en el mapa ───────────────────────────

/** Las condiciones que impiden actuar (y por tanto amenazar al que dispara a su lado). */
const NO_ACTUA = new Set(['incapacitado', 'aturdido', 'paralizado', 'inconsciente', 'petrificado']);
const DAN_VENTAJA = ['cegado', 'apresado', 'aturdido', 'paralizado', 'petrificado', 'inconsciente'] as const;
const NOMBRE: Record<string, string> = {
  cegado: 'Cegado', apresado: 'Apresado', aturdido: 'Aturdido', paralizado: 'Paralizado', petrificado: 'Petrificado',
  inconsciente: 'Inconsciente', derribado: 'Derribado', invisible: 'Invisible',
};

const condicionesDe = (a: Actor | undefined): Set<string> =>
  new Set((a?.condiciones ?? []).map((c) => condicionDe(c)).filter((c): c is NonNullable<typeof c> => !!c));

export interface AtaqueEnMapa {
  atacanteId: string;
  objetivoId: string;
  escenaId: string;
  /** El bono de ataque; con un Valor (el de la hoja) se leen también su ventaja, su desventaja y sus dados. */
  bono: number | Valor;
  alcance: AlcanceArma;
  /** Desde qué tirada es crítico (20 por defecto). */
  critico?: number;
  /** La ventaja o desventaja que el arma lleva siempre. */
  modoBase?: Modo;
  /** La cobertura que ha puesto el Máster a mano; sin ella, la de las fichas en medio. */
  cobertura?: Cobertura;
  esDm?: boolean;
}

export interface AnalisisAtaque {
  /** Pies entre los dos (null si alguno no está en la escena). */
  distancia: number | null;
  /** Cómo llega: cuerpo a cuerpo o a distancia (null si no llega). */
  como: 'cuerpo' | 'distancia' | null;
  fueraDeAlcance: boolean;
  modo?: Modo;
  cobertura: Cobertura;
  /** La CA con la cobertura (undefined si no se sabe). */
  ca?: number;
  /** De 0 a 1; null si no se puede calcular (sin CA, fuera de alcance o con cobertura total). */
  probabilidad: number | null;
  /** Un impacto es crítico (paralizado o inconsciente a 5 pies). */
  criticoSeguro: boolean;
  motivos: MotivoAtaque[];
}

/** Cómo le iría un ataque contra ese objetivo desde donde está el atacante: alcance, ventaja, cobertura y %. */
export function analizarAtaque(e: Estado, at: AtaqueEnMapa): AnalisisAtaque {
  const motivos: MotivoAtaque[] = [];
  const lee = lector(e);
  const fa = fichaDeActor(e, at.escenaId, at.atacanteId), fo = fichaDeActor(e, at.escenaId, at.objetivoId);
  const objetivo = lee.actor(at.objetivoId);
  const regla = reglasMesaDe(e).diagonales;
  const distancia = fa && fo ? distanciaFichas({ ...lee.caja(fa), altura: fa.altura }, { ...lee.caja(fo), altura: fo.altura }, regla) : null;

  // Alcance
  let como: AnalisisAtaque['como'] = null;
  const modos: (Modo | undefined)[] = [at.modoBase];
  if (distancia === null) como = at.alcance.cuerpo !== undefined ? 'cuerpo' : 'distancia';
  else if (at.alcance.cuerpo !== undefined && distancia <= at.alcance.cuerpo) como = 'cuerpo';
  else if (at.alcance.normal !== undefined && distancia <= (at.alcance.largo ?? at.alcance.normal)) {
    como = 'distancia';
    if (distancia > at.alcance.normal) { modos.push('desventaja'); motivos.push({ texto: 'Distancia larga', efecto: 'desventaja' }); }
  }
  const fueraDeAlcance = como === null;
  if (fueraDeAlcance) motivos.push({ texto: `Fuera de alcance (${distancia} pies)`, efecto: 'fuera' });

  // A distancia con un enemigo pegado que puede actuar
  if (como === 'distancia' && fa) {
    const yo = { ...lee.caja(fa), altura: fa.altura };
    const pegado = fichasDeEscena(e, at.escenaId).find((f) => {
      if (f.id === fa.id || !hostiles(e, at.atacanteId, f.actorId) || (!at.esDm && f.oculta)) return false;
      if (distanciaFichas(yo, { ...lee.caja(f), altura: f.altura }, regla) > 5) return false;
      const a = lee.actor(f.actorId);
      return !!a && !a.caido && ![...condicionesDe(a)].some((c) => NO_ACTUA.has(c));
    });
    if (pegado) { modos.push('desventaja'); motivos.push({ texto: `${lee.actor(pegado.actorId)?.nombre ?? 'Un enemigo'} a 5 pies`, efecto: 'desventaja' }); }
  }

  // Lo del atacante: lo de su hoja (si viene un Valor) o sus condiciones
  if (typeof at.bono === 'object') {
    for (const v of at.bono.vent ?? []) { modos.push('ventaja'); motivos.push({ texto: v, efecto: 'ventaja' }); }
    for (const d of at.bono.desv ?? []) { modos.push('desventaja'); motivos.push({ texto: d, efecto: 'desventaja' }); }
  } else {
    const a = lee.actor(at.atacanteId);
    if (a) {
      const ef = efectosCondiciones(a, edicionDe(e), a.inmuneCondiciones);
      for (const v of ef.ventAtaques) { modos.push('ventaja'); motivos.push({ texto: v, efecto: 'ventaja' }); }
      for (const d of ef.desvAtaques) { modos.push('desventaja'); motivos.push({ texto: d, efecto: 'desventaja' }); }
    }
  }

  // Lo del objetivo
  const conds = condicionesDe(objetivo);
  for (const c of DAN_VENTAJA) if (conds.has(c)) { modos.push('ventaja'); motivos.push({ texto: `Objetivo ${NOMBRE[c].toLowerCase()}`, efecto: 'ventaja' }); }
  const cerca = distancia !== null && distancia <= 5;
  if (conds.has('derribado')) {
    const m: Modo = cerca ? 'ventaja' : 'desventaja';
    modos.push(m);
    motivos.push({ texto: cerca ? 'Objetivo derribado a 5 pies' : 'Objetivo derribado, lejos', efecto: m });
  }
  if (conds.has('invisible')) { modos.push('desventaja'); motivos.push({ texto: 'Objetivo invisible', efecto: 'desventaja' }); }
  const criticoSeguro = cerca && (conds.has('paralizado') || conds.has('inconsciente'));
  if (criticoSeguro) motivos.push({ texto: 'A 5 pies, todo impacto es crítico', efecto: 'critico' });

  // Cobertura
  const cobertura = at.cobertura ?? (fa && fo ? coberturaPorFichas(e, at.escenaId, at.atacanteId, at.objetivoId, at.esDm, lee).cobertura : 'ninguna');
  if (cobertura !== 'ninguna') motivos.push({ texto: cobertura === 'total' ? NOMBRE_COBERTURA.total : `${NOMBRE_COBERTURA[cobertura]} (+${BONO_COBERTURA[cobertura]} CA)`, efecto: 'cobertura' });

  const modo = combinarModos(...modos);
  const ca = objetivo?.ca === undefined ? undefined : objetivo.ca + BONO_COBERTURA[cobertura];
  const bono = typeof at.bono === 'object' ? at.bono.total : at.bono;
  const dados = typeof at.bono === 'object' ? (at.bono.dados ?? []).map((d) => d.dado) : [];
  const probabilidad = fueraDeAlcance || cobertura === 'total' || ca === undefined
    ? null
    : probabilidadImpacto(bono, ca, { ...(modo ? { modo } : {}), critico: at.critico ?? 20, dados });
  return { distancia, como, fueraDeAlcance, ...(modo ? { modo } : {}), cobertura, ...(ca !== undefined ? { ca } : {}), probabilidad, criticoSeguro, motivos };
}

/** ¿Puede ver el % quien mira? El Máster siempre; un jugador, solo contra un personaje (la CA de una criatura no se enseña). */
export const veProbabilidad = (e: Estado, objetivoId: string, esDm: boolean) => esDm || !instancia(e, objetivoId);

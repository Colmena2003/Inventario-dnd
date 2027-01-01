// Tiradas de habilidad en las tiendas, con control del Máster (2026-12-25). Decidido con la dueña:
//   · el Máster pone en cada tienda una o varias tiradas («Regatear: Persuasión», «Intimidar al tendero»…), cada una con
//     su habilidad y su criterio: d20 + la habilidad del personaje (de `hoja()`, con su ventaja o desventaja) contra una
//     CD, o regla casera de porcentaje (d100: se supera si sale igual o menos que el % que pone el Máster);
//   · para el éxito y para el fallo, un descuento (+) o recargo (−) en % para ESE personaje en ESA tienda y un texto que
//     ve el jugador; 0 % y solo texto también vale;
//   · el jugador solo ve la tirada si el Máster la habilita (para toda la party o para personajes elegidos) y la tira
//     tantas veces como diga el Máster (1 por defecto); el Máster puede reiniciar los intentos.
//
// Dónde vive cada cosa (sin SQL nuevo: el servidor deja al jugador escribir solo filas `tratos` de su personaje):
//   · lo público, en la tienda (`Tienda.tiradas`): nombre, habilidad, criterio, habilitada, para quién, intentos y la
//     «ronda» de intentos (reiniciar = ronda nueva); y los descuentos o recargos ya ganados (`Tienda.efectos`), que
//     cuenta `pctPara` para todos los precios;
//   · lo secreto (la CD o el %, lo que pasa en el éxito y en el fallo, y las tiradas ya resueltas), en una fila de tienda
//     aparte que nunca se abre (`idSecretoTiradas`), como la trastienda: el servidor no la manda a los jugadores;
//   · cada tirada del jugador, en un Trato suyo (`Trato.tiradaTienda`) con los dados ya tirados (preparar y aplicar);
//   · la app del Máster (`resolver-tiradas-tienda`, montada en ui/tiendas/AvisoTiradas.tsx) la resuelve: comprueba otra
//     vez permisos e intentos (solo cuentan las primeras N válidas de cada ronda, por orden de llegada), apunta el
//     resultado en el trato del jugador, el efecto en la tienda y una línea en el registro.
// Puro.

import { modoDeValor, tiradaDeValor } from './ataques';
import { HABILIDADES, NOMBRE_HAB } from './catalogo';
import { azar, carasDe, generadorCon, MAX_DADOS, MAX_MODIFICADOR, tirar, total as totalDados, type Modo, type TipoDado } from './dados';
import { hoja } from './hoja';
import type { Tienda, Trato } from './tiendas';
import type { Estado, Habilidad } from './tipos';

export type CriterioTirada = 'cd' | 'pct';
export const NOMBRE_CRITERIO: Record<CriterioTirada, string> = { cd: 'd20 + habilidad contra CD', pct: 'Porcentaje (d100)' };

/** Lo público de una tirada de tienda: lo ve el jugador. */
export interface TiradaTienda {
  id: string;
  /** «Regatear», «Intimidar al tendero». */
  nombre: string;
  habilidad: Habilidad;
  criterio: CriterioTirada;
  /** Ventaja o desventaja que pone el Máster (se junta con la de la ficha: si chocan, se anulan). */
  modo?: Modo;
  /** Solo se puede tirar si está habilitada. */
  habilitada?: boolean;
  /** Para quién (ids de personaje); sin ella, toda la party. */
  para?: string[];
  /** Cuántas veces puede tirar cada personaje (por ronda). */
  intentos: number;
  /** Reiniciar los intentos de todos sube la ronda; los de uno, su `rondaPj`. Lo pone `reiniciar-tiradas-tienda`. */
  ronda?: number;
  rondaPj?: Record<string, number>;
}

/** Lo que pasa al superar o fallar la tirada: descuento (+) o recargo (−) en % y un texto para el jugador. */
export interface DesenlaceTirada {
  descuento: number;
  texto?: string;
}

/** Lo secreto de una tirada: solo en la fila secreta, que no llega al jugador. */
export interface SecretoTirada {
  id: string;
  /** CD (criterio «cd»). */
  cd?: number;
  /** % para superarla (criterio «pct»). */
  porcentaje?: number;
  exito: DesenlaceTirada;
  fallo: DesenlaceTirada;
}

/** Cómo quedó una tirada: superada o no (con la CD o el % solo en la fila secreta del Máster, y lo que pasó), o rechazada y por qué. */
export interface ResultadoTirada {
  exito?: boolean;
  objetivo?: number;
  descuento?: number;
  texto?: string;
  /** No cuenta (sin habilitar, sin intentos, tienda cerrada…): por qué. */
  rechazo?: string;
}

/** Una tirada ya resuelta, como la apunta la app del Máster en la fila secreta (para no contarla dos veces). */
export interface HechaTirada {
  tratoId: string;
  tiradaId: string;
  personajeId: string;
  ronda: string;
  resultado: ResultadoTirada;
}

/** Un descuento o recargo ganado con una tirada: se suma a las rebajas de la tienda para ese personaje. */
export interface EfectoTirada {
  /** El trato de la tirada que lo dio. */
  id: string;
  tiradaId: string;
  personajeId: string;
  /** + descuento, − recargo, en %. */
  descuento: number;
}

/** La tirada que hace un jugador (va en su Trato): los dados ya tirados y, cuando llegue, el resultado. */
export interface TiradaHecha {
  tiradaId: string;
  /** El nombre y la habilidad al tirar (por si el Máster la cambia o la quita). */
  nombre: string;
  habilidad: Habilidad;
  criterio: CriterioTirada;
  ronda: string;
  dados: { tipo: TipoDado; valor: number }[];
  modificador: number;
  modo?: Modo;
  total: number;
  /** Lo pone la app del Máster al resolverla; sin él, «esperando al Máster». */
  resultado?: ResultadoTirada;
}

/** Lo que edita el Máster: lo público y lo secreto juntos. */
export type ConfigTirada = TiradaTienda & Omit<SecretoTirada, 'id'>;

export const TIRADAS_MAX = 10;
export const INTENTOS_MAX = 20;
export const DESCUENTO_MAX = 90;
export const RECARGO_MAX = 200;
export const CD_TIRADA = 15;
export const PCT_TIRADA = 50;
const HECHAS_MAX = 300;
const EFECTOS_MAX = 100;
/** Las tiradas que resuelve la app del Máster de una vez (lo que sobre, en la siguiente). */
const RESOLVER_MAX = 40;

/** Id de la fila secreta de las tiradas de una tienda. */
export const idSecretoTiradas = (tiendaId: string) => `${tiendaId}~tiradas`;
export const esFilaSecreta = (t: Pick<Tienda, 'id' | 'de'>) => !!t.de && t.id === idSecretoTiradas(t.de);
/** La fila secreta de una tienda (solo la tiene el Máster). */
export const filaSecreta = (l: Tienda[], tiendaId: string) => l.find((x) => x.id === idSecretoTiradas(tiendaId) && x.de === tiendaId);

/** La ronda de intentos de un personaje en una tirada: reiniciar la cambia y lo de antes ya no cuenta. */
export const rondaDe = (x: Pick<TiradaTienda, 'ronda' | 'rondaPj'>, personajeId: string) => `${x.ronda ?? 0}.${x.rondaPj?.[personajeId] ?? 0}`;

/** Si el Máster la tiene habilitada para ese personaje. */
export const habilitadaPara = (x: Pick<TiradaTienda, 'habilitada' | 'para'>, personajeId: string) => !!x.habilitada && (!x.para?.length || x.para.includes(personajeId));

/** Las tiradas que ve un personaje en una tienda: las habilitadas para él. */
export const tiradasPara = (t: Pick<Tienda, 'tiradas'>, personajeId: string) => (t.tiradas ?? []).filter((x) => habilitadaPara(x, personajeId));

/** Las tiradas de un personaje en una tienda (sus tratos de tirada), de la más vieja a la más nueva. */
export const tiradasDe = (tratos: Trato[], tiendaId: string, personajeId: string, tiradaId?: string) =>
  tratos.filter((x) => x.tiradaTienda && x.tiendaId === tiendaId && x.personajeId === personajeId && (!tiradaId || x.tiradaTienda.tiradaId === tiradaId))
    .sort((a, b) => a.creada - b.creada || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Los intentos que lleva un personaje en esta ronda (las rechazadas no cuentan; `sin`: sin contar ese trato). */
export function intentosUsados(tratos: Trato[], tiendaId: string, x: TiradaTienda, personajeId: string, sin?: string): number {
  const ronda = rondaDe(x, personajeId);
  return tiradasDe(tratos, tiendaId, personajeId, x.id).filter((y) => y.id !== sin && y.tiradaTienda!.ronda === ronda && y.estado !== 'rechazado').length;
}

export const intentosQuedan = (tratos: Trato[], tiendaId: string, x: TiradaTienda, personajeId: string) => Math.max(0, x.intentos - intentosUsados(tratos, tiendaId, x, personajeId));

/** Los descuentos (+) o recargos (−) ganados con tiradas por un personaje en una tienda, sumados. */
export const descuentoTiradas = (t: Pick<Tienda, 'efectos'>, personajeId?: string) =>
  personajeId ? (t.efectos ?? []).filter((x) => x.personajeId === personajeId).reduce((s, x) => s + x.descuento, 0) : 0;

/** «10 % de descuento», «5 % de recargo», o nada. */
export const textoDescuento = (d: number | undefined) => (!d ? '' : d > 0 ? `${d} % de descuento` : `${-d} % de recargo`);

export const nombreHabilidad = (h: string) => NOMBRE_HAB[h as Habilidad] ?? h;
const esHabilidad = (h: unknown): h is Habilidad => typeof h === 'string' && HABILIDADES.some(([k]) => k === h);

// ── Lo que edita el Máster ──

const texto = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const entero = (v: unknown, min: number, max: number, si: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : si);
const limpiarDesenlace = (d: Partial<DesenlaceTirada> | undefined): DesenlaceTirada => {
  const t = texto(d?.texto, 300);
  return { descuento: entero(d?.descuento, -RECARGO_MAX, DESCUENTO_MAX, 0), ...(t ? { texto: t } : {}) };
};

/** La configuración entera de una tienda (lo público con lo secreto) para el editor del Máster. Lo secreto que falte
 *  (un jugador nunca lo tiene) sale con los valores por defecto. */
export function configDe(e: Pick<Estado, 'tiendas'>, t: Pick<Tienda, 'id' | 'tiradas'>): ConfigTirada[] {
  const sec = filaSecreta(e.tiendas ?? [], t.id)?.secretoTiradas ?? [];
  return (t.tiradas ?? []).map((x) => {
    const s = sec.find((y) => y.id === x.id);
    return { ...x, ...(s?.cd != null ? { cd: s.cd } : {}), ...(s?.porcentaje != null ? { porcentaje: s.porcentaje } : {}), exito: s?.exito ?? { descuento: 0 }, fallo: s?.fallo ?? { descuento: 0 } };
  });
}

/** Una tirada nueva, con los valores por defecto (Persuasión contra CD 15, un intento, sin habilitar). */
export const tiradaNueva = (id: string, nombre = 'Regatear'): ConfigTirada => ({
  id, nombre, habilidad: 'persuasion', criterio: 'cd', intentos: 1, cd: CD_TIRADA, exito: { descuento: 10, texto: 'El tendero sonríe y te rebaja el precio.' }, fallo: { descuento: 0, texto: 'El tendero no se deja convencer.' },
});

/**
 * La configuración limpia y repartida: lo público (para la tienda) y lo secreto (para su fila aparte). Las rondas de
 * intentos no las pone el editor: se quedan las que había (`antes`). Lanza Error con el motivo si algo no vale.
 */
export function repartirConfig(l: ConfigTirada[], antes: TiradaTienda[] = []): { publico: TiradaTienda[]; secreto: SecretoTirada[] } {
  const vistos = new Set<string>();
  const publico: TiradaTienda[] = [];
  const secreto: SecretoTirada[] = [];
  for (const x of (Array.isArray(l) ? l : []).slice(0, TIRADAS_MAX)) {
    if (!x || typeof x.id !== 'string' || !x.id || vistos.has(x.id)) continue;
    vistos.add(x.id);
    const nombre = texto(x.nombre, 60);
    if (!nombre) throw new Error('Ponle un nombre a cada tirada');
    if (!esHabilidad(x.habilidad)) throw new Error(`Elige la habilidad de «${nombre}»`);
    const criterio: CriterioTirada = x.criterio === 'pct' ? 'pct' : 'cd';
    const ya = antes.find((y) => y.id === x.id);
    const para = Array.isArray(x.para) ? [...new Set(x.para.filter((p) => typeof p === 'string' && p))].slice(0, 30) : [];
    const rondaPj = ya?.rondaPj && Object.keys(ya.rondaPj).length ? ya.rondaPj : undefined;
    publico.push({
      id: x.id, nombre, habilidad: x.habilidad, criterio, ...(x.modo === 'ventaja' || x.modo === 'desventaja' ? { modo: x.modo } : {}),
      ...(x.habilitada ? { habilitada: true } : {}), ...(para.length ? { para } : {}), intentos: entero(x.intentos, 1, INTENTOS_MAX, 1),
      ...(ya?.ronda ? { ronda: ya.ronda } : {}), ...(rondaPj ? { rondaPj } : {}),
    });
    secreto.push({
      id: x.id, ...(criterio === 'cd' ? { cd: entero(x.cd, 1, 40, CD_TIRADA) } : { porcentaje: entero(x.porcentaje, 1, 100, PCT_TIRADA) }),
      exito: limpiarDesenlace(x.exito), fallo: limpiarDesenlace(x.fallo),
    });
  }
  return { publico, secreto };
}

/** Reiniciar intentos: de una tirada o de todas, de un personaje o de todos. */
export function reiniciarRondas(l: TiradaTienda[], tiradaId?: string, personajeId?: string): TiradaTienda[] {
  return l.map((x) => {
    if (tiradaId && x.id !== tiradaId) return x;
    if (personajeId) return { ...x, rondaPj: { ...(x.rondaPj ?? {}), [personajeId]: (x.rondaPj?.[personajeId] ?? 0) + 1 } };
    const { rondaPj: _r, ...sin } = x;
    return { ...sin, ronda: (x.ronda ?? 0) + 1 };
  });
}

// ── Tirar (preparar y aplicar) ──

/** El cuerpo de la acción de tirar, con los dados ya tirados. */
export type CuerpoTirarEnTienda = {
  tipo: 'tirar-en-tienda';
  tratoId: string;
  tiendaId: string;
  tiradaId: string;
  personajeId: string;
  dados: { tipo: TipoDado; valor: number }[];
  modificador: number;
  modo?: Modo;
};

/**
 * Prepara la tirada de un personaje: con el criterio de CD, d20 + su habilidad de `hoja()` (la de su edición, con su
 * ventaja o desventaja, los dados que suman como Guía y lo que hace a su d20 Talento fiable), junto con la ventaja o
 * desventaja que ponga el Máster; con el de porcentaje, un d100 solo. Null si la tirada ya no está.
 */
export function prepararTiradaTienda(e: Estado, t: Tienda, tiradaId: string, personajeId: string, tratoId: string, generar: (caras: number) => number = azar): CuerpoTirarEnTienda | null {
  const x = (t.tiradas ?? []).find((y) => y.id === tiradaId);
  const pj = e.personajes.find((p) => p.id === personajeId);
  if (!x || !pj) return null;
  const base = { tipo: 'tirar-en-tienda' as const, tratoId, tiendaId: t.id, tiradaId, personajeId };
  if (x.criterio === 'pct') return { ...base, dados: [{ tipo: 'd100', valor: generar(100) }], modificador: 0 };
  const v = hoja(e, pj).habilidades[x.habilidad];
  const prep = tiradaDeValor(v, nombreHabilidad(x.habilidad));
  const modo = modoDeValor(v, x.modo);
  const dados = tirar({ ...prep.seleccion, d20: modo ? 2 : 1 }, generadorCon(prep.ajusteDados, generar));
  return { ...base, dados, modificador: prep.modificador, ...(modo ? { modo } : {}) };
}

/** Si los dados de una tirada son los que tocan: un d100, o uno o dos d20 (dos con ventaja o desventaja) y lo que sume. */
export function dadosValidos(criterio: CriterioTirada, a: Pick<CuerpoTirarEnTienda, 'dados' | 'modificador' | 'modo'>): boolean {
  if (!Array.isArray(a.dados) || !Number.isFinite(a.modificador) || Math.abs(a.modificador) > MAX_MODIFICADOR * 2) return false;
  const bien = a.dados.every((d) => d && typeof d.tipo === 'string' && /^-?d\d+$/.test(d.tipo) && Number.isInteger(d.valor) && Math.abs(d.valor) >= 1 && Math.abs(d.valor) <= carasDe(d.tipo));
  if (!bien || a.dados.length > MAX_DADOS) return false;
  if (criterio === 'pct') return a.dados.length === 1 && a.dados[0].tipo === 'd100' && a.modificador === 0 && !a.modo;
  if (a.modo && a.modo !== 'ventaja' && a.modo !== 'desventaja') return false;
  return a.dados.filter((d) => d.tipo === 'd20').length === (a.modo ? 2 : 1) && !a.dados.some((d) => d.tipo === 'd100');
}

/** El total de una tirada (con ventaja o desventaja, cuenta el d20 que toca). En la de porcentaje, el d100. */
export const totalTirada = (a: Pick<CuerpoTirarEnTienda, 'dados' | 'modificador' | 'modo'>) => totalDados({ dados: a.dados, modificador: a.modificador, modo: a.modo });

/** El d20 que cuenta (o el d100). */
export function dadoQueCuenta(a: Pick<TiradaHecha, 'dados' | 'modo' | 'criterio'>): number {
  const tipo = a.criterio === 'pct' ? 'd100' : 'd20';
  const l = a.dados.filter((d) => d.tipo === tipo).map((d) => d.valor);
  if (!l.length) return 0;
  return a.modo === 'ventaja' ? Math.max(...l) : a.modo === 'desventaja' ? Math.min(...l) : l[0];
}

/**
 * Por qué no se puede tirar (null si se puede). El mismo para la pantalla, el reductor y, con `hechas`, la app del Máster
 * al resolver. Repetir la misma acción (el mismo trato) no cuenta dos veces.
 */
export function motivoTirar(e: Pick<Estado, 'tiendas' | 'tratos' | 'personajes'>, a: Pick<CuerpoTirarEnTienda, 'tratoId' | 'tiendaId' | 'tiradaId' | 'personajeId'>): string | null {
  const t = (e.tiendas ?? []).find((y) => y.id === a.tiendaId);
  if (!t || t.de) return 'Esa tienda ya no existe';
  if (!t.abierta) return 'Esa tienda está cerrada';
  if (!e.personajes.some((p) => p.id === a.personajeId)) return 'Ese personaje ya no está en la party';
  const x = (t.tiradas ?? []).find((y) => y.id === a.tiradaId);
  if (!x) return 'El Máster ha quitado esa tirada';
  if (!habilitadaPara(x, a.personajeId)) return 'El Máster no ha habilitado esa tirada para ti';
  if (intentosUsados(e.tratos ?? [], t.id, x, a.personajeId, a.tratoId) >= x.intentos) return x.intentos === 1 ? 'Ya has hecho esta tirada' : 'Ya no te quedan intentos';
  return null;
}

/** El trato de una tirada recién hecha (aún sin resolver). */
export function tratoDeTirada(e: Pick<Estado, 'tiendas'>, a: CuerpoTirarEnTienda, fecha: number): Trato {
  const t = (e.tiendas ?? []).find((y) => y.id === a.tiendaId)!;
  const x = (t.tiradas ?? []).find((y) => y.id === a.tiradaId)!;
  const tirada: TiradaHecha = {
    tiradaId: x.id, nombre: x.nombre, habilidad: x.habilidad, criterio: x.criterio, ronda: rondaDe(x, a.personajeId),
    dados: a.dados.map((d) => ({ tipo: d.tipo, valor: d.valor })), modificador: Math.round(a.modificador), ...(a.modo ? { modo: a.modo } : {}), total: totalTirada(a),
  };
  return { id: a.tratoId, tiendaId: t.id, personajeId: a.personajeId, pagaCon: 'personaje', compra: [], vende: [], justoPc: 0, ofertaPc: 0, tiradaTienda: tirada, estado: 'propuesto', creada: fecha, actualizada: fecha };
}

// ── La app del Máster: resolver ──

/** Hay tiradas esperando al Máster. */
export const hayTiradasPorResolver = (e: Pick<Estado, 'tratos'>) => (e.tratos ?? []).some((x) => x.tiradaTienda && x.estado === 'propuesto');

/** Una línea para el registro de la partida, de lo que resolvió la app del Máster. */
export interface NotaTirada { tratoId: string; personajeId: string; texto: string; rechazada: boolean }

const igualResultado = (a: ResultadoTirada | undefined, b: ResultadoTirada) => !!a && a.exito === b.exito && a.descuento === b.descuento && a.texto === b.texto && a.rechazo === b.rechazo;

/**
 * Resuelve las tiradas que esperan al Máster (lo hace su app, la única que sabe la CD): para cada una, de la más vieja a
 * la más nueva, vuelve a mirar que se pueda (tienda abierta, tirada habilitada para ese personaje, de esta ronda, sin
 * pasarse de intentos, dados que valen) con lo que el Máster tiene puesto AHORA; si vale, la compara con la CD o el %, y
 * apunta el resultado en el trato del jugador, el descuento o recargo en la tienda y la tirada en la fila secreta. Si
 * no vale, la marca rechazada y dice por qué. Una tirada ya resuelta que alguien vuelve a poner a la espera recupera
 * su resultado (no cuenta dos veces). Devuelve el mismo estado si no hay nada que hacer.
 */
export function resolverTiradas(e: Estado, fecha: number): { estado: Estado; notas: NotaTirada[] } {
  const pendientes = (e.tratos ?? []).filter((x) => x.tiradaTienda && x.estado === 'propuesto')
    .sort((a, b) => a.creada - b.creada || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, RESOLVER_MAX);
  if (!pendientes.length) return { estado: e, notas: [] };
  let tiendas = e.tiendas ?? [];
  let tratos = e.tratos ?? [];
  const notas: NotaTirada[] = [];
  const nombrePj = (id: string) => e.personajes.find((p) => p.id === id)?.nombre.split(' ')[0] ?? 'Alguien';
  const ponerTienda = (t: Tienda) => { tiendas = tiendas.some((y) => y.id === t.id) ? tiendas.map((y) => (y.id === t.id ? t : y)) : [...tiendas, t]; };
  const ponerTrato = (x: Trato) => { tratos = tratos.map((y) => (y.id === x.id ? x : y)); };
  // Al jugador le llega si lo consigue y qué pasa, no la CD ni el %: esos se quedan en la fila secreta del Máster
  const resolver = (x: Trato, { objetivo: _cd, ...resultado }: ResultadoTirada) =>
    ponerTrato({ ...x, estado: resultado.rechazo ? 'rechazado' : 'cerrado', tiradaTienda: { ...x.tiradaTienda!, resultado }, actualizada: fecha });

  for (const x0 of pendientes) {
    const x = tratos.find((y) => y.id === x0.id)!;
    const th = x.tiradaTienda!;
    const t = tiendas.find((y) => y.id === x.tiendaId && !y.de);
    const sec = t ? filaSecreta(tiendas, t.id) : undefined;
    // Ya resuelta: recupera su resultado (no se cuenta otra vez)
    const ya = sec?.hechas?.find((h) => h.tratoId === x.id);
    if (ya) {
      if (!igualResultado(th.resultado, ya.resultado) || x.estado === 'propuesto') resolver(x, ya.resultado);
      continue;
    }
    const cfg = t?.tiradas?.find((y) => y.id === th.tiradaId);
    const s = sec?.secretoTiradas?.find((y) => y.id === th.tiradaId);
    const hechas = sec?.hechas ?? [];
    const rechazo = !t ? 'Esa tienda ya no existe'
      : !t.abierta ? 'La tienda está cerrada'
      : !cfg || !s ? 'El Máster ha quitado esa tirada'
      : !e.personajes.some((p) => p.id === x.personajeId) ? 'Ese personaje ya no está en la party'
      : !habilitadaPara(cfg, x.personajeId) ? 'La tirada no está habilitada para este personaje'
      : th.ronda !== rondaDe(cfg, x.personajeId) ? 'Es de antes de reiniciar los intentos'
      : th.criterio !== cfg.criterio || !dadosValidos(cfg.criterio, th) ? 'Esos dados no valen para esta tirada'
      : hechas.filter((h) => h.tiradaId === cfg.id && h.personajeId === x.personajeId && h.ronda === th.ronda && !h.resultado.rechazo).length >= cfg.intentos ? 'Ya no le quedaban intentos'
      : null;
    const tituloT = t?.nombre ?? 'una tienda';
    let resultado: ResultadoTirada;
    if (rechazo) {
      resultado = { rechazo };
      notas.push({ tratoId: x.id, personajeId: x.personajeId, rechazada: true, texto: `La tirada de ${nombrePj(x.personajeId)} («${th.nombre}») en ${tituloT} no cuenta: ${rechazo.charAt(0).toLowerCase()}${rechazo.slice(1)}` });
    } else {
      const total = totalTirada(th);
      const objetivo = cfg!.criterio === 'pct' ? s!.porcentaje ?? PCT_TIRADA : s!.cd ?? CD_TIRADA;
      const exito = cfg!.criterio === 'pct' ? dadoQueCuenta(th) <= objetivo : total >= objetivo;
      const d = exito ? s!.exito : s!.fallo;
      resultado = { exito, objetivo, descuento: d.descuento, ...(d.texto ? { texto: d.texto } : {}) };
      const saca = cfg!.criterio === 'pct' ? `saca ${dadoQueCuenta(th)} en el d100` : `saca ${total} en ${nombreHabilidad(th.habilidad)}`;
      const efecto = textoDescuento(d.descuento);
      notas.push({ tratoId: x.id, personajeId: x.personajeId, rechazada: false, texto: `intenta «${cfg!.nombre}» en ${tituloT}: ${saca} y ${exito ? 'lo consigue' : 'no lo consigue'}${efecto ? ` (${efecto})` : ''}` });
      if (d.descuento) {
        const efectos = [...(t!.efectos ?? []).filter((y) => y.id !== x.id), { id: x.id, tiradaId: cfg!.id, personajeId: x.personajeId, descuento: d.descuento }].slice(-EFECTOS_MAX);
        ponerTienda({ ...t!, efectos, actualizada: fecha });
      }
    }
    resolver(x, resultado);
    // Apuntada en la fila secreta (si la tienda sigue: sin tienda no hay dónde)
    if (t) {
      const fila = filaSecreta(tiendas, t.id) ?? { id: idSecretoTiradas(t.id), nombre: `${t.nombre} · tiradas`, de: t.id, articulos: [], creada: fecha, actualizada: fecha };
      ponerTienda({ ...fila, hechas: [...(fila.hechas ?? []), { tratoId: x.id, tiradaId: th.tiradaId, personajeId: x.personajeId, ronda: th.ronda, resultado }], actualizada: fecha });
    }
  }
  // Lo de rondas pasadas o de tiradas que ya no están no hace falta guardarlo (lo que se vuelva a poner a la espera se rechaza)
  tiendas = tiendas.map((f) => {
    if (!esFilaSecreta(f) || !f.hechas) return f;
    const t = tiendas.find((y) => y.id === f.de);
    const hechas = f.hechas.filter((h) => { const c = t?.tiradas?.find((y) => y.id === h.tiradaId); return c && h.ronda === rondaDe(c, h.personajeId); }).slice(-HECHAS_MAX);
    if (hechas.length === f.hechas.length) return f;
    const { hechas: _h, ...sin } = f;
    return hechas.length ? { ...sin, hechas } : sin;
  });
  return { estado: { ...e, tiendas, tratos }, notas };
}

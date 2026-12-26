// Cofres de botín (docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md, fase 2). El Máster prepara un cofre con líneas de
// contenido (objetos fijos de la biblioteca, objetos al azar de una carpeta, etiqueta o categoría, y monedas), tira
// el azar al prepararlo (decisión D2: lo ve, relanza o fija cada línea) y lo enseña a la party. Al abrirlo, lo que
// sale va al alijo y a la Crónica del registro, y todos ven la misma apertura.
//
// Lo que guarda un cofre (sus líneas, lo ya sorteado y la nota del Máster) va en los campos del Máster de su fila
// (acceso.ts, CAMPOS_DM.cofres): el servidor no se lo manda a nadie más (riesgo R1). Por eso un jugador no abre el
// cofre él mismo: lo pide (`pide`) y la app del Máster lo resuelve en cuanto lo ve (CofresEnJuego.tsx).
//
// Funciones puras: el azar entra como `rng` (0 ≤ x < 1) para que las pruebas sean fijas.

import { enCarpeta } from './bibliotecaMaster';
import { HABILIDADES } from './catalogo';
import type { SitioMapa } from './cosasMapa';
import { CERO, CLAVES, NOMBRE_MONEDA, VALOR_PC, type ClaveMoneda } from './monedas';
import { RAREZAS } from './reglas';
import type { Categoria, Estado, FichaObjeto, Habilidad, Monedas, Rareza } from './tipos';
import { tirar } from './uso';
import { norm } from './texto';

export type TierCofre = 1 | 2 | 3 | 4 | 5;

export interface DefTier {
  n: TierCofre;
  nombre: string;
  romano: string;
  /** El tinte con el que nace. */
  color: string;
  /** Lo que lo distingue a la vista, para quien no ve el dibujo. */
  forma: string;
  /** Pesos por rareza de sus líneas al azar (D3: 5 tiers, desacoplados de las 6 rarezas). Suman 100. */
  pesos: Record<Rareza, number>;
}

const p = (c: number, pc: number, r: number, mr: number, l: number, a: number): Record<Rareza, number> =>
  ({ común: c, 'poco común': pc, raro: r, 'muy raro': mr, legendario: l, artefacto: a });

export const TIERS: DefTier[] = [
  { n: 1, nombre: 'Arcón de madera', romano: 'I', color: '#8a5a2b', forma: 'tablas y cuerda', pesos: p(70, 25, 5, 0, 0, 0) },
  { n: 2, nombre: 'Cofre herrado', romano: 'II', color: '#6d6a66', forma: 'bandas de hierro', pesos: p(45, 40, 13, 2, 0, 0) },
  { n: 3, nombre: 'Cofre de plata', romano: 'III', color: '#aeb8c0', forma: 'esquinas labradas', pesos: p(20, 40, 30, 9, 1, 0) },
  { n: 4, nombre: 'Relicario dorado', romano: 'IV', color: '#d9b05a', forma: 'tapa abovedada y gemas', pesos: p(5, 25, 40, 25, 5, 0) },
  { n: 5, nombre: 'Arca rúnica', romano: 'V', color: '#5b4a73', forma: 'piedra con runas y cadenas', pesos: p(0, 10, 35, 35, 18, 2) },
];

export const tierDe = (n: number | undefined): DefTier => TIERS.find((t) => t.n === n) ?? TIERS[0];

/**
 * Pesos por rareza según el nivel de la party (fase 3). La Guía del Dungeon Master sitúa lo raro hacia el nivel 5, lo
 * muy raro hacia el 11 y lo legendario hacia el 17: así un Máster no tiene que pensar los porcentajes.
 */
export const PESOS_NIVEL: { nombre: string; pesos: Record<Rareza, number> }[] = [
  { nombre: 'Nivel 1–4', pesos: p(60, 30, 9, 1, 0, 0) },
  { nombre: 'Nivel 5–10', pesos: p(25, 40, 27, 7, 1, 0) },
  { nombre: 'Nivel 11–16', pesos: p(5, 20, 35, 30, 9, 1) },
  { nombre: 'Nivel 17–20', pesos: p(0, 10, 25, 35, 25, 5) },
];

/** Tintes para el cofre: en los tonos de cuero, metal y oro del proyecto (el tier lo dice la forma, no el color). */
export const TINTES: { nombre: string; color: string }[] = [
  { nombre: 'Roble', color: '#8a5a2b' },
  { nombre: 'Hierro', color: '#6d6a66' },
  { nombre: 'Plata', color: '#aeb8c0' },
  { nombre: 'Oro', color: '#d9b05a' },
  { nombre: 'Obsidiana', color: '#5b4a73' },
  { nombre: 'Musgo', color: '#4f7350' },
  { nombre: 'Sangre', color: '#8e3a32' },
  { nombre: 'Hueso', color: '#d8ccb0' },
];

/** El id con el que se guardan los retoques de una categoría de serie (tier I a V). */
export const idTipoTier = (n: TierCofre) => `tier-${n}`;

/**
 * Una categoría de cofre del Máster: una suya, o los retoques de una de serie (`idTipoTier`). Va en la misma lista y la misma
 * tabla que los cofres, como los mapas y las marcas del Atlas; nunca está a la vista, así que el servidor no se la manda a
 * los jugadores: lo que ven de ella (nombre e imagen) se copia en cada cofre (`aspecto`).
 */
export interface TipoCofre {
  clase: 'tipo';
  id: string;
  nombre: string;
  /** El dibujo que lleva si no tiene imagen (o si no llega). */
  tier: TierCofre;
  color?: string;
  imagenUrl?: string;
  /** La imagen una vez abierto; sin ella, la misma. */
  imagenAbiertaUrl?: string;
  /** Porcentaje de cada rareza en sus líneas al azar. */
  pesos: Record<Rareza, number>;
  /** Lo que llevan siempre sus cofres, además de lo de cada uno. */
  lineas?: LineaCofre[];
  /** No va en el mapa: aquí para recorrer la lista con los cofres. */
  mapa?: undefined;
  creada: number;
  actualizada: number;
}

/** Lo que se ve de la categoría de un cofre, copiado en él (la party no recibe las categorías). */
export interface AspectoCofre { nombre: string; color?: string; imagenUrl?: string; imagenAbiertaUrl?: string }

/** De dónde salen los objetos al azar; sin nada, de toda la biblioteca. */
export interface FuenteAzar { carpeta?: string; etiqueta?: string; categoria?: Categoria }

/** `prob`: en cuántos cofres de cada cien sale la línea (sin ella, siempre). */
export type LineaCofre = { prob?: number } & (
  | { id: string; tipo: 'fija'; fichaId: string; cantidad: number }
  /** `cuantos`: «2», «1d3», «1d4+1». `pesos`: los suyos (si no, los del tier). `repetir`: puede salir dos veces lo mismo. */
  | { id: string; tipo: 'azar'; fuente: FuenteAzar; cuantos: string; pesos?: Record<Rareza, number>; repetir?: boolean;
      /** «Al menos uno de rareza X o mejor» (§5.2: una garantía honesta, no un contador oculto). */
      garantia?: Rareza;
      /** Que no salga nada que la party ya tenga. */
      nuevo?: boolean }
  /** `formula`: «35», «4d6», «4d6 × 10». */
  | { id: string; tipo: 'monedas'; moneda: ClaveMoneda; formula: string });

/** Lo que ha salido en una línea al prepararlo. `fijada`: «Relanzar todo» no la toca. */
export interface SacadoLinea {
  lineaId: string;
  fijada?: boolean;
  objetos: { fichaId: string; cantidad: number }[];
  monedas?: Partial<Monedas>;
}

/** Lo que salió al abrirlo, ya público: lo que enseña la apertura y la Crónica. */
export interface SalidaCofre {
  objetos: { objetoId: string; fichaId?: string; nombre: string; rareza: Rareza; icono: string; imagenUrl?: string; cantidad: number }[];
  monedas: Monedas;
}

/** Con qué se fuerza una cerradura: una habilidad o las herramientas de ladrón (DES + competencia si la tiene). */
export type QuePrueba = Habilidad | 'herramientas';

/** Una vez que alguien intentó forzarlo (a la vista de todos). */
export interface IntentoCofre { fecha: number; actor: string; personajeId?: string; total: number; exito: boolean }

export interface Cofre {
  clase?: undefined;
  id: string;
  nombre: string;
  /** Su categoría de serie; si es de una del Máster (`tipoId`), el dibujo que esta lleva. */
  tier: TierCofre;
  /** La categoría del Máster de la que es (TipoCofre). */
  tipoId?: string;
  /** Lo que se ve de su categoría, si es del Máster o está retocada (lo pone el reductor). */
  aspecto?: AspectoCofre;
  /** Una imagen solo para este cofre, y la de cuando está abierto. */
  imagenUrl?: string;
  imagenAbiertaUrl?: string;
  /** Tinte (TINTES); sin él, el del tier. */
  color?: string;
  /** A la vista de la party (si no, solo lo ve el Máster). */
  visible?: boolean;
  /** Cerrado con llave: lo abre el Máster, quien lleve la llave (`llave`) o quien lo fuerce (`prueba`). */
  cerrado?: boolean;
  /** La ficha de la llave: si alguien de la party la lleva, puede abrirlo. */
  llave?: string;
  /** Se puede forzar con esta prueba (la CD solo la sabe el Máster: `cd`). */
  prueba?: QuePrueba;
  intentos?: IntentoCofre[];
  /** Una plantilla (§5.6): no se enseña ni se abre; de ella salen cofres nuevos. */
  plantilla?: boolean;
  /** «Sorpresa también para mí» (D2): el azar se tira al abrirlo, no al prepararlo. */
  sorpresa?: boolean;
  /** Puesto en el mapa (cosasMapa.ts): se abre con un clic en él y no sale en el aviso. */
  mapa?: SitioMapa;
  // ── Solo el Máster (acceso.ts, CAMPOS_DM.cofres) ──
  lineas?: LineaCofre[];
  preparado?: SacadoLinea[];
  notaDm?: string;
  /** La CD para forzarlo (sin ella, 15). */
  cd?: number;
  /** Probabilidad (%) de que al abrirlo resulte ser un tier mejor (§5.4, mejora sorpresa). */
  mejora?: number;
  /** Ya sorteado: esta vez sí sube (lo preparado se tiró con los pesos del tier de arriba). */
  sube?: boolean;
  // ── La apertura ──
  /** Alguien de la party ha pedido abrirlo; lo resuelve la app del Máster. */
  pide?: { fecha: number; actor: string; personajeId?: string; metodo?: 'llave' | 'forzar'; total?: number };
  /** `tier`: el que resultó ser, si subió. `metodo`: si se abrió con la llave o forzándolo. */
  abierto?: { fecha: number; actor: string; personajeId?: string; salio: SalidaCofre; tier?: TierCofre; aspecto?: AspectoCofre; metodo?: 'llave' | 'forzar' };
  creada: number;
  actualizada: number;
}

export const COFRES_MAX = 200;
export const LINEAS_MAX = 30;
export const TIPOS_MAX = 60;
/** Las que puede llevar siempre una categoría. */
export const LINEAS_TIPO_MAX = 15;
export const POR_LINEA_MAX = 20;
export const NOMBRE_MAX = 80;

export type ElementoCofre = Cofre | TipoCofre;

export const esTipoCofre = (x: ElementoCofre): x is TipoCofre => x.clase === 'tipo';
export const cofresDe = (e: Pick<Estado, 'cofres'>): Cofre[] => (e.cofres ?? []).filter((x): x is Cofre => !esTipoCofre(x));
export const tiposCofreDe = (e: Pick<Estado, 'cofres'>): TipoCofre[] => (e.cofres ?? []).filter(esTipoCofre);

// ── Las categorías ─────────────────────────────────────────────────

/** Una categoría lista para usar: la de serie, la de serie con los retoques del Máster o una suya. */
export interface CategoriaCofre extends AspectoCofre {
  id: string;
  tier: TierCofre;
  /** Solo las de serie. */
  romano?: string;
  color: string;
  pesos: Record<Rareza, number>;
  lineas: LineaCofre[];
  /** De serie, pero con algo cambiado por el Máster. */
  retocada?: boolean;
}

type DeCategoria = Pick<Cofre, 'tier' | 'tipoId'>;
export const idCategoria = (c: DeCategoria) => c.tipoId ?? idTipoTier(c.tier);

const deTipo = (x: TipoCofre): CategoriaCofre => ({
  id: x.id, nombre: x.nombre, tier: x.tier, color: x.color ?? tierDe(x.tier).color, pesos: x.pesos, lineas: x.lineas ?? [],
  ...(x.imagenUrl ? { imagenUrl: x.imagenUrl } : {}), ...(x.imagenAbiertaUrl ? { imagenAbiertaUrl: x.imagenAbiertaUrl } : {}),
});

export function categoriaDe(c: DeCategoria, tipos: TipoCofre[] = []): CategoriaCofre {
  const propia = c.tipoId ? tipos.find((x) => x.id === c.tipoId) : undefined;
  if (propia) return deTipo(propia);
  const t = tierDe(c.tier);
  const retocada = tipos.find((x) => x.id === idTipoTier(t.n));
  return retocada
    ? { ...deTipo(retocada), romano: t.romano, retocada: true }
    : { id: idTipoTier(t.n), nombre: t.nombre, tier: t.n, romano: t.romano, color: t.color, pesos: t.pesos, lineas: [] };
}

/** Todas: las cinco de serie y, detrás, las del Máster. */
export const categoriasCofre = (tipos: TipoCofre[]): CategoriaCofre[] => [
  ...TIERS.map((t) => categoriaDe({ tier: t.n }, tipos)),
  ...tipos.filter((x) => !esDeSerie(x.id)).map(deTipo),
];
export const esDeSerie = (id: string) => TIERS.some((t) => idTipoTier(t.n) === id);

/** Lo que copia un cofre de su categoría para que lo vea la party (nada si es de serie sin tocar). */
export function aspectoDe(c: DeCategoria, tipos: TipoCofre[]): AspectoCofre | undefined {
  const x = tipos.find((y) => y.id === idCategoria(c));
  return x && {
    nombre: x.nombre, ...(x.color ? { color: x.color } : {}), ...(x.imagenUrl ? { imagenUrl: x.imagenUrl } : {}), ...(x.imagenAbiertaUrl ? { imagenAbiertaUrl: x.imagenAbiertaUrl } : {}),
  };
}

/** Cómo se ve un cofre. `antes`: como era antes de abrirse, si resultó ser de una categoría mejor. */
export function vistaCofre(c: Pick<Cofre, 'tier' | 'tipoId' | 'aspecto' | 'color' | 'imagenUrl' | 'imagenAbiertaUrl' | 'abierto'>, { antes = false } = {}) {
  const subio = !antes && !!c.abierto?.tier;
  const t = tierDe(subio ? c.abierto!.tier : c.tier);
  const a = subio ? c.abierto!.aspecto : c.aspecto;
  // Las dos imágenes van juntas: la cerrada de este cofre no se abre con la de su categoría
  const de = c.imagenUrl ? c : a;
  return {
    tier: t.n, nombre: a?.nombre ?? t.nombre, ...(c.tipoId ? {} : { romano: t.romano }), color: c.color ?? a?.color ?? t.color,
    imagen: de?.imagenUrl, imagenAbierta: de?.imagenAbiertaUrl,
  };
}
/** «Cofre de plata · III», «Baúl del pirata». */
export const textoCategoria = (v: { nombre: string; romano?: string }) => (v.romano ? `${v.nombre} · ${v.romano}` : v.nombre);

/** Todo lo que lleva un cofre: lo de siempre de su categoría y lo suyo. */
export const lineasDe = (c: DeCategoria & Pick<Cofre, 'lineas'>, tipos: TipoCofre[] = []): LineaCofre[] => [...categoriaDe(c, tipos).lineas, ...(c.lineas ?? [])];

// ── El azar ────────────────────────────────────────────────────────

const RE_CUANTOS = /^\s*(\d*\s*d\s*\d+(?:\s*[+\-−]\s*\d+)?|\d+)\s*(?:[x×*]\s*(\d+))?\s*$/i;

/** Si el texto se entiende: «2», «1d3», «1d4+1», «4d6 × 10». */
export const formulaValida = (texto: string) => RE_CUANTOS.test(texto);

/** Lo que vale la fórmula con este azar (0 si no se entiende). */
export function valorFormula(texto: string, rng: () => number = Math.random): number {
  const m = RE_CUANTOS.exec(texto);
  if (!m) return 0;
  const base = /d/i.test(m[1]) ? tirar(m[1], rng)?.total ?? 0 : Number(m[1]);
  return Math.max(0, Math.floor(base * (m[2] ? Number(m[2]) : 1)));
}

/** Lo mínimo y lo máximo que puede dar la fórmula. */
export function rangoFormula(texto: string): [number, number] {
  return [valorFormula(texto, () => 0), valorFormula(texto, () => 0.999999)];
}

/** Las fichas de las que sale una línea al azar. */
export function fichasDeFuente(biblioteca: FichaObjeto[], f: FuenteAzar): FichaObjeto[] {
  const etiqueta = f.etiqueta ? norm(f.etiqueta) : '';
  return biblioteca.filter((x) => (!f.carpeta || enCarpeta(x, f.carpeta))
    && (!etiqueta || (x.etiquetas ?? []).some((t) => norm(t) === etiqueta))
    && (!f.categoria || x.categoria === f.categoria));
}

/** Cómo se lee la fuente: «Arco 2/Cripta», «#hueso», «Pociones», «Toda la biblioteca». */
export function textoFuente(f: FuenteAzar): string {
  const partes = [f.carpeta ? f.carpeta.split('/').join(' › ') : '', f.etiqueta ? `#${f.etiqueta}` : '', f.categoria ?? ''].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Toda la biblioteca';
}

/** Los pesos con los que se tira: los de la línea o los de la categoría (un tier de serie, o los suyos). */
type PesosBase = TierCofre | Record<Rareza, number>;
export const pesosDe = (l: Extract<LineaCofre, { tipo: 'azar' }>, base: PesosBase) => l.pesos ?? (typeof base === 'number' ? tierDe(base).pesos : base);
/** Los de un cofre: los de su categoría o, si esta vez sube, los de la siguiente. */
export const pesosBase = (c: Pick<Cofre, 'tier' | 'tipoId' | 'sube'>, tipos: TipoCofre[] = []) => categoriaDe({ ...c, tier: tierEfectivo(c) }, tipos).pesos;

// Las fichas de cada fuente por rarezas y cada ficha por su id, guardadas mientras la biblioteca sea la misma: calcular lo
// que se puede esperar de un cofre lo tira cientos de veces.
type PorRareza = ReadonlyMap<Rareza, readonly FichaObjeto[]>;
interface Indice { porId: ReadonlyMap<string, FichaObjeto>; fuentes: Map<string, { tiene?: ReadonlySet<string>; rarezas: PorRareza }> }
const indices = new WeakMap<FichaObjeto[], Indice>();
function indiceDe(bib: FichaObjeto[]): Indice {
  let i = indices.get(bib);
  if (!i) indices.set(bib, i = { porId: new Map(bib.map((f) => [f.id, f])), fuentes: new Map() });
  return i;
}
function agrupar(fichas: FichaObjeto[]): PorRareza {
  const r = new Map<Rareza, FichaObjeto[]>();
  for (const f of fichas) { const l = r.get(f.rareza); if (l) l.push(f); else r.set(f.rareza, [f]); }
  return r;
}
/** De dónde sale una línea al azar, por rarezas (sin lo que ya tiene la party, si la línea lo pide). */
function fuenteDe(l: Extract<LineaCofre, { tipo: 'azar' }>, bib: FichaObjeto[], tiene?: ReadonlySet<string>): PorRareza {
  const { fuentes } = indiceDe(bib);
  const sinLoSuyo = l.nuevo ? tiene : undefined;
  const k = JSON.stringify([l.fuente.carpeta, l.fuente.etiqueta, l.fuente.categoria, !!sinLoSuyo]);
  const ya = fuentes.get(k);
  if (ya && ya.tiene === sinLoSuyo) return ya.rarezas;
  const rarezas = agrupar(fichasDeFuente(bib, l.fuente).filter((f) => !sinLoSuyo?.has(f.id)));
  fuentes.set(k, { tiene: sinLoSuyo, rarezas });
  return rarezas;
}

/**
 * Elige con pesos: primero la rareza y luego una de sus fichas, así «legendario 5 %» es un 5 % haya una o cincuenta (lo que
 * pesa una rareza de la que no hay nada se reparte entre las demás). Si nada pesa (una carpeta de comunes en un arca rúnica),
 * todas las fichas pesan lo mismo: una línea con fuente nunca sale vacía por los pesos.
 */
function elegir(fuente: PorRareza, pesos: Record<Rareza, number>, rng: () => number): FichaObjeto | undefined {
  const hay = RAREZAS.map((r) => ({ fichas: fuente.get(r) ?? [], peso: Math.max(0, pesos[r] ?? 0) })).filter((x) => x.fichas.length);
  if (!hay.length) return undefined;
  if (!hay.some((x) => x.peso > 0)) for (const x of hay) x.peso = x.fichas.length;
  const deLasQue = hay.filter((x) => x.peso > 0);
  let r = rng() * deLasQue.reduce((s, x) => s + x.peso, 0);
  let x = deLasQue[deLasQue.length - 1];
  for (const y of deLasQue) { if (r < y.peso) { x = y; break; } r -= y.peso; }
  // Lo que sobra de la tirada, dentro de su rareza, dice cuál
  return x.fichas[Math.max(0, Math.min(x.fichas.length - 1, Math.floor((r / x.peso) * x.fichas.length)))];
}

/** Lo que hace falta saber de la partida para sortear: lo que ya tiene la party (las líneas «nuevo» no lo repiten) y las categorías del Máster. */
export interface ContextoSorteo { tiene?: ReadonlySet<string>; tipos?: TipoCofre[] }
export const contextoSorteo = (e: Pick<Estado, 'objetos' | 'cofres'>): ContextoSorteo => ({ tiene: fichasDeLaParty(e), tipos: tiposCofreDe(e) });

/** Las fichas de las que la party ya tiene algo (en sus personajes o en el alijo). */
export function fichasDeLaParty(e: Pick<Estado, 'objetos'>): Set<string> {
  return new Set(e.objetos.filter((o) => o.fichaId && (o.propietario.tipo === 'personaje' || o.propietario.tipo === 'alijo')).map((o) => o.fichaId!));
}

const nivelRareza = (r: Rareza) => RAREZAS.indexOf(r);

/** Tira una línea. */
export function sortearLinea(l: LineaCofre, biblioteca: FichaObjeto[], base: PesosBase, rng: () => number = Math.random, ctx: ContextoSorteo = {}): SacadoLinea {
  if (l.prob !== undefined && l.prob < 100 && rng() * 100 >= l.prob) return { lineaId: l.id, objetos: [] };
  switch (l.tipo) {
    case 'fija':
      return { lineaId: l.id, objetos: indiceDe(biblioteca).porId.has(l.fichaId) ? [{ fichaId: l.fichaId, cantidad: Math.max(1, Math.floor(l.cantidad)) }] : [] };
    case 'monedas':
      return { lineaId: l.id, objetos: [], monedas: { [l.moneda]: valorFormula(l.formula, rng) } };
    case 'azar': {
      let n = Math.min(POR_LINEA_MAX, valorFormula(l.cuantos, rng));
      if (l.garantia && n < 1) n = 1;
      const { porId } = indiceDe(biblioteca);
      const fuente = fuenteDe(l, biblioteca, ctx.tiene);
      const quedan = new Map(fuente);
      const pesos = pesosDe(l, base);
      const salen = new Map<string, number>();
      for (let i = 0; i < n; i++) {
        const f = elegir(quedan, pesos, rng);
        if (!f) break;
        salen.set(f.id, (salen.get(f.id) ?? 0) + 1);
        if (!l.repetir) quedan.set(f.rareza, quedan.get(f.rareza)!.filter((x) => x !== f));
      }
      // La garantía: si no ha salido nada de esa rareza o mejor, lo menos raro que salió se cambia por algo que sí
      if (l.garantia) {
        const min = nivelRareza(l.garantia);
        const rareza = (id: string) => nivelRareza(porId.get(id)?.rareza ?? 'común');
        if (![...salen.keys()].some((id) => rareza(id) >= min)) {
          // Lo que ya ha salido es menos raro: no hay que quitarlo
          const buenas = new Map([...fuente].filter(([r]) => nivelRareza(r) >= min));
          const g = elegir(buenas, pesos, rng);
          if (g) {
            const peor = [...salen.keys()].sort((a, b) => rareza(a) - rareza(b))[0];
            if (peor) { const q = salen.get(peor)! - 1; if (q > 0) salen.set(peor, q); else salen.delete(peor); }
            salen.set(g.id, (salen.get(g.id) ?? 0) + 1);
          }
        }
      }
      return { lineaId: l.id, objetos: [...salen].map(([fichaId, cantidad]) => ({ fichaId, cantidad })) };
    }
  }
}

/** Tira todas las líneas; las fijadas de `previo` se quedan como estaban (y las que ya no existen se van). */
export function sortearCofre(c: Pick<Cofre, 'lineas' | 'tier' | 'tipoId' | 'sube'>, biblioteca: FichaObjeto[], rng: () => number = Math.random, previo: SacadoLinea[] = [], ctx: ContextoSorteo = {}): SacadoLinea[] {
  const base = pesosBase(c, ctx.tipos);
  return lineasDe(c, ctx.tipos).map((l) => {
    const antes = previo.find((x) => x.lineaId === l.id);
    return antes?.fijada ? antes : sortearLinea(l, biblioteca, base, rng, ctx);
  });
}

/** Una línea que trae algo siempre y se quedó en nada porque entonces no había de dónde sacarlo (la biblioteca, vacía). */
export const seQuedoSinNada = (l: LineaCofre, s: SacadoLinea) => l.tipo === 'azar' && l.prob === undefined && !s.fijada && !s.objetos.length && (!!l.garantia || rangoFormula(l.cuantos)[0] >= 1);

/**
 * Lo sorteado al día: se tiran las líneas que faltan, las que se quedaron sin nada por no haber de dónde y la `cambiada`; las
 * demás se quedan como estaban, y las que ya no están se van.
 */
export function alDia(c: Pick<Cofre, 'lineas' | 'tier' | 'tipoId' | 'sube'>, biblioteca: FichaObjeto[], previo: SacadoLinea[], ctx: ContextoSorteo = {}, cambiada?: string, rng: () => number = Math.random): SacadoLinea[] {
  const base = pesosBase(c, ctx.tipos);
  return lineasDe(c, ctx.tipos).map((l) => {
    const antes = previo.find((s) => s.lineaId === l.id);
    return antes && l.id !== cambiada && !seQuedoSinNada(l, antes) ? antes : sortearLinea(l, biblioteca, base, rng, ctx);
  });
}

/**
 * Al cambiar lo que lleva siempre una categoría, lo que les toca a sus cofres sin abrir: solo las líneas nuevas o distintas
 * (lo demás, ya visto por el Máster, no se vuelve a tirar) y, si han llegado fichas a la biblioteca (`tambien`), la línea que
 * antes no tenía de dónde salir. Por id de cofre.
 */
export function sorteosDeTipo(e: Pick<Estado, 'objetos' | 'cofres' | 'biblioteca'>, tipoId: string, nuevo: Pick<TipoCofre, 'tier' | 'pesos' | 'nombre' | 'lineas'>, rng: () => number = Math.random, tambien?: string): Record<string, SacadoLinea[]> {
  const ctx = contextoSorteo(e);
  const antes = ctx.tipos!.find((x) => x.id === tipoId)?.lineas ?? [];
  const cambian = (nuevo.lineas ?? []).filter((l) => l.id === tambien || JSON.stringify(antes.find((x) => x.id === l.id)) !== JSON.stringify(l));
  if (!cambian.length) return {};
  const tipos = [...ctx.tipos!.filter((x) => x.id !== tipoId), { ...nuevo, clase: 'tipo' as const, id: tipoId, creada: 0, actualizada: 0 }];
  return Object.fromEntries(cofresDe(e).filter((c) => idCategoria(c) === tipoId && !c.plantilla && !c.abierto && !c.sorpresa)
    .map((c) => [c.id, cambian.map((l) => sortearLinea(l, e.biblioteca ?? [], pesosBase(c, tipos), rng, { ...ctx, tipos }))]));
}

/** El tier con el que se tira: uno más si esta vez sube (y no pasa del V). Los de una categoría del Máster no suben. */
export const tierEfectivo = (c: Pick<Cofre, 'tier' | 'sube' | 'tipoId'>): TierCofre => (c.sube && !c.tipoId && c.tier < 5 ? (c.tier + 1) as TierCofre : c.tier);

/** Si esta vez sube de tier (mejora sorpresa). */
export const tirarMejora = (c: Pick<Cofre, 'tier' | 'mejora' | 'tipoId'>, rng: () => number = Math.random) => !c.tipoId && c.tier < 5 && (c.mejora ?? 0) > 0 && rng() * 100 < (c.mejora ?? 0);

/** Prepara el cofre entero: si sube y lo que sale (con los pesos del tier que le toca). */
export function prepararCofre(c: Pick<Cofre, 'lineas' | 'tier' | 'mejora' | 'tipoId'>, biblioteca: FichaObjeto[], rng: () => number = Math.random, previo: SacadoLinea[] = [], ctx: ContextoSorteo = {}): { preparado: SacadoLinea[]; sube: boolean } {
  const sube = tirarMejora(c, rng);
  return { sube, preparado: sortearCofre({ ...c, sube }, biblioteca, rng, previo, ctx) };
}

/** Un azar fijo y repetible (mulberry32), para que las estadísticas no bailen en cada pintado. */
export function azarFijo(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Qué se puede esperar del cofre (§5.2, riesgo R6): el valor medio en po y la probabilidad de que salga al menos un
 * objeto raro o mejor. Se calcula tirándolo muchas veces (cuenta las garantías, los «sin repetir» y la mejora).
 */
export function estadisticasCofre(c: Pick<Cofre, 'lineas' | 'tier' | 'mejora' | 'tipoId'>, biblioteca: FichaObjeto[], ctx: ContextoSorteo = {}, veces = 400): { valorMedio: number; probRaro: number; probSube: number } {
  const rng = azarFijo(12345);
  const { porId } = indiceDe(biblioteca);
  let valor = 0; let raros = 0; let suben = 0;
  for (let i = 0; i < veces; i++) {
    const { preparado, sube } = prepararCofre(c, biblioteca, rng, [], ctx);
    valor += valorPoSacado(preparado, biblioteca);
    if (sube) suben++;
    if (preparado.some((s) => s.objetos.some((o) => nivelRareza(porId.get(o.fichaId)?.rareza ?? 'común') >= nivelRareza('raro')))) raros++;
  }
  return { valorMedio: Math.round(valor / veces), probRaro: raros / veces, probSube: suben / veces };
}

// ── Lo que hay dentro ──────────────────────────────────────────────

/** Todo lo sorteado junto: los objetos sumados por ficha y las monedas. */
export function juntar(sacado: SacadoLinea[]): { objetos: { fichaId: string; cantidad: number }[]; monedas: Monedas } {
  const objetos = new Map<string, number>();
  const monedas: Monedas = { ...CERO };
  for (const s of sacado) {
    for (const o of s.objetos) objetos.set(o.fichaId, (objetos.get(o.fichaId) ?? 0) + o.cantidad);
    for (const k of CLAVES) monedas[k] += s.monedas?.[k] ?? 0;
  }
  return { objetos: [...objetos].map(([fichaId, cantidad]) => ({ fichaId, cantidad })), monedas };
}

/** Lo que vale lo sorteado, en po (para ver de un vistazo si se ha ido de la mano: riesgo R6). */
export function valorPoSacado(sacado: SacadoLinea[], biblioteca: FichaObjeto[]): number {
  const j = juntar(sacado);
  const { porId } = indiceDe(biblioteca);
  const objetos = j.objetos.reduce((s, o) => s + (porId.get(o.fichaId)?.valorPo ?? 0) * o.cantidad, 0);
  return Math.round((objetos + CLAVES.reduce((s, k) => s + j.monedas[k] * VALOR_PC[k], 0) / 100) * 100) / 100;
}

/** La rareza más alta de lo que salió (la luz que sale por la rendija al abrirlo). */
export function mejorRareza(s: Pick<SalidaCofre, 'objetos'>): Rareza | null {
  let mejor = -1;
  for (const o of s.objetos) mejor = Math.max(mejor, RAREZAS.indexOf(o.rareza));
  return mejor < 0 ? null : RAREZAS[mejor];
}

/** Los objetos de menos a más raro: el mejor sale el último (el remate de la apertura). */
export const ordenApertura = <T extends { rareza: Rareza; nombre: string }>(l: T[]) =>
  [...l].sort((a, b) => RAREZAS.indexOf(a.rareza) - RAREZAS.indexOf(b.rareza) || a.nombre.localeCompare(b.nombre, 'es'));

/** «2 × Poción de curación, Espada larga +1 y 230 po». */
export function textoSalida(s: SalidaCofre): string {
  const partes = [
    ...s.objetos.map((o) => `${o.cantidad > 1 ? `${o.cantidad} × ` : ''}${o.nombre}`),
    ...CLAVES.filter((k) => s.monedas[k] > 0).map((k) => `${s.monedas[k]} ${k}`),
  ];
  if (!partes.length) return 'nada';
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}

/** «4d6 × 10 de oro». */
export const textoMonedas = (l: Extract<LineaCofre, { tipo: 'monedas' }>) => `${l.formula.trim()} de ${NOMBRE_MONEDA[l.moneda].toLocaleLowerCase('es')}`;

/** Lo que ve la party de un cofre: en qué está. */
export function estadoCofre(c: Cofre): 'plantilla' | 'oculto' | 'cerrado' | 'listo' | 'abriendo' | 'abierto' {
  if (c.plantilla) return 'plantilla';
  if (c.abierto) return 'abierto';
  if (!c.visible) return 'oculto';
  if (c.cerrado) return 'cerrado';
  return c.pide ? 'abriendo' : 'listo';
}

/** La CD para forzarlo si el Máster no puso otra. */
export const CD_POR_DEFECTO = 15;

/** El tier que se ve: el que resultó ser al abrirlo, si subió. */
export const tierVisto = (c: Pick<Cofre, 'tier' | 'abierto'>): TierCofre => c.abierto?.tier ?? c.tier;

/**
 * Lo que decide la app del Máster cuando alguien pide abrir (CofresEnJuego.tsx): si no tiene llave, se abre; si la
 * tiene, se abre con la llave si alguien de la party la lleva, o forzándolo si el total llega a la CD.
 */
export function resolverPeticion(e: Pick<Estado, 'objetos'>, c: Cofre): { abre: true } | { abre: false; motivo: string } {
  if (!c.cerrado) return { abre: true };
  const p = c.pide;
  if (p?.metodo === 'llave' && c.llave) {
    const la = e.objetos.some((o) => o.fichaId === c.llave && (o.propietario.tipo === 'personaje' || o.propietario.tipo === 'alijo'));
    return la ? { abre: true } : { abre: false, motivo: 'la party no lleva la llave' };
  }
  if (p?.metodo === 'forzar' && c.prueba) {
    return (p.total ?? 0) >= (c.cd ?? CD_POR_DEFECTO) ? { abre: true } : { abre: false, motivo: 'la cerradura resiste' };
  }
  return { abre: false, motivo: 'está cerrado con llave' };
}

/** Quién de la party lleva la llave (para enseñar «Abrir con la llave» solo a quien puede). */
export const tieneLaLlave = (e: Pick<Estado, 'objetos'>, c: Pick<Cofre, 'llave'>, personajeId?: string) =>
  !!c.llave && e.objetos.some((o) => o.fichaId === c.llave
    && ((o.propietario.tipo === 'personaje' && (!personajeId || o.propietario.id === personajeId)) || o.propietario.tipo === 'alijo'));

/** Con qué se fuerza una cerradura: las herramientas de ladrón primero (lo más habitual), luego las habilidades. */
export const PRUEBAS_COFRE: { id: QuePrueba; nombre: string }[] = [
  { id: 'herramientas', nombre: 'Herramientas de ladrón' },
  ...HABILIDADES.map(([id, nombre]) => ({ id, nombre })),
];
export const nombrePrueba = (q: QuePrueba) => PRUEBAS_COFRE.find((x) => x.id === q)?.nombre ?? q;

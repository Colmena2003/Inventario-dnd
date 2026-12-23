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

/** De dónde salen los objetos al azar; sin nada, de toda la biblioteca. */
export interface FuenteAzar { carpeta?: string; etiqueta?: string; categoria?: Categoria }

export type LineaCofre =
  | { id: string; tipo: 'fija'; fichaId: string; cantidad: number }
  /** `cuantos`: «2», «1d3», «1d4+1». `pesos`: los suyos (si no, los del tier). `repetir`: puede salir dos veces lo mismo. */
  | { id: string; tipo: 'azar'; fuente: FuenteAzar; cuantos: string; pesos?: Record<Rareza, number>; repetir?: boolean;
      /** «Al menos uno de rareza X o mejor» (§5.2: una garantía honesta, no un contador oculto). */
      garantia?: Rareza;
      /** Que no salga nada que la party ya tenga. */
      nuevo?: boolean }
  /** `formula`: «35», «4d6», «4d6 × 10». */
  | { id: string; tipo: 'monedas'; moneda: ClaveMoneda; formula: string };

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
  id: string;
  nombre: string;
  tier: TierCofre;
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
  abierto?: { fecha: number; actor: string; personajeId?: string; salio: SalidaCofre; tier?: TierCofre; metodo?: 'llave' | 'forzar' };
  creada: number;
  actualizada: number;
}

export const COFRES_MAX = 200;
export const LINEAS_MAX = 30;
export const POR_LINEA_MAX = 20;
export const NOMBRE_MAX = 80;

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

export const pesosDe = (l: Extract<LineaCofre, { tipo: 'azar' }>, tier: TierCofre) => l.pesos ?? tierDe(tier).pesos;

/**
 * Elige con pesos: cada ficha pesa lo que su rareza. Si nada pesa (una carpeta de comunes en un arca rúnica), todas
 * pesan lo mismo: una línea con fuente nunca sale vacía por los pesos.
 */
function elegir(fichas: FichaObjeto[], pesos: Record<Rareza, number>, rng: () => number): FichaObjeto | undefined {
  if (!fichas.length) return undefined;
  const ps = fichas.map((f) => Math.max(0, pesos[f.rareza] ?? 0));
  const total = ps.reduce((s, x) => s + x, 0);
  const lista = total > 0 ? ps : fichas.map(() => 1);
  let r = rng() * (total > 0 ? total : fichas.length);
  for (let i = 0; i < fichas.length; i++) { r -= lista[i]; if (r < 0) return fichas[i]; }
  return fichas[fichas.length - 1];
}

/** Lo que hace falta saber de la partida para sortear: lo que ya tiene la party (las líneas «nuevo» no lo repiten). */
export interface ContextoSorteo { tiene?: ReadonlySet<string> }

/** Las fichas de las que la party ya tiene algo (en sus personajes o en el alijo). */
export function fichasDeLaParty(e: Pick<Estado, 'objetos'>): Set<string> {
  return new Set(e.objetos.filter((o) => o.fichaId && (o.propietario.tipo === 'personaje' || o.propietario.tipo === 'alijo')).map((o) => o.fichaId!));
}

const nivelRareza = (r: Rareza) => RAREZAS.indexOf(r);

/** Tira una línea. */
export function sortearLinea(l: LineaCofre, biblioteca: FichaObjeto[], tier: TierCofre, rng: () => number = Math.random, ctx: ContextoSorteo = {}): SacadoLinea {
  switch (l.tipo) {
    case 'fija':
      return { lineaId: l.id, objetos: biblioteca.some((f) => f.id === l.fichaId) ? [{ fichaId: l.fichaId, cantidad: Math.max(1, Math.floor(l.cantidad)) }] : [] };
    case 'monedas':
      return { lineaId: l.id, objetos: [], monedas: { [l.moneda]: valorFormula(l.formula, rng) } };
    case 'azar': {
      let n = Math.min(POR_LINEA_MAX, valorFormula(l.cuantos, rng));
      if (l.garantia && n < 1) n = 1;
      const fuente = fichasDeFuente(biblioteca, l.fuente).filter((f) => !l.nuevo || !ctx.tiene?.has(f.id));
      let quedan = fuente;
      const pesos = pesosDe(l, tier);
      const salen = new Map<string, number>();
      for (let i = 0; i < n; i++) {
        const f = elegir(quedan, pesos, rng);
        if (!f) break;
        salen.set(f.id, (salen.get(f.id) ?? 0) + 1);
        if (!l.repetir) quedan = quedan.filter((x) => x.id !== f.id);
      }
      // La garantía: si no ha salido nada de esa rareza o mejor, lo menos raro que salió se cambia por algo que sí
      if (l.garantia) {
        const min = nivelRareza(l.garantia);
        const rareza = (id: string) => nivelRareza(biblioteca.find((f) => f.id === id)?.rareza ?? 'común');
        if (![...salen.keys()].some((id) => rareza(id) >= min)) {
          const buenas = fuente.filter((f) => nivelRareza(f.rareza) >= min && (l.repetir || !salen.has(f.id)));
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
export function sortearCofre(c: Pick<Cofre, 'lineas' | 'tier'>, biblioteca: FichaObjeto[], rng: () => number = Math.random, previo: SacadoLinea[] = [], ctx: ContextoSorteo = {}): SacadoLinea[] {
  return (c.lineas ?? []).map((l) => {
    const antes = previo.find((x) => x.lineaId === l.id);
    return antes?.fijada ? antes : sortearLinea(l, biblioteca, c.tier, rng, ctx);
  });
}

/** El tier con el que se tira: uno más si esta vez sube (y no pasa del V). */
export const tierEfectivo = (c: Pick<Cofre, 'tier' | 'sube'>): TierCofre => (c.sube && c.tier < 5 ? (c.tier + 1) as TierCofre : c.tier);

/** Si esta vez sube de tier (mejora sorpresa). */
export const tirarMejora = (c: Pick<Cofre, 'tier' | 'mejora'>, rng: () => number = Math.random) => c.tier < 5 && (c.mejora ?? 0) > 0 && rng() * 100 < (c.mejora ?? 0);

/** Prepara el cofre entero: si sube y lo que sale (con los pesos del tier que le toca). */
export function prepararCofre(c: Pick<Cofre, 'lineas' | 'tier' | 'mejora'>, biblioteca: FichaObjeto[], rng: () => number = Math.random, previo: SacadoLinea[] = [], ctx: ContextoSorteo = {}): { preparado: SacadoLinea[]; sube: boolean } {
  const sube = tirarMejora(c, rng);
  return { sube, preparado: sortearCofre({ lineas: c.lineas, tier: tierEfectivo({ tier: c.tier, sube }) }, biblioteca, rng, previo, ctx) };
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
export function estadisticasCofre(c: Pick<Cofre, 'lineas' | 'tier' | 'mejora'>, biblioteca: FichaObjeto[], ctx: ContextoSorteo = {}, veces = 400): { valorMedio: number; probRaro: number; probSube: number } {
  const rng = azarFijo(12345);
  let valor = 0; let raros = 0; let suben = 0;
  for (let i = 0; i < veces; i++) {
    const { preparado, sube } = prepararCofre(c, biblioteca, rng, [], ctx);
    valor += valorPoSacado(preparado, biblioteca);
    if (sube) suben++;
    if (juntar(preparado).objetos.some((o) => nivelRareza(biblioteca.find((f) => f.id === o.fichaId)?.rareza ?? 'común') >= nivelRareza('raro'))) raros++;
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
  const objetos = j.objetos.reduce((s, o) => s + (biblioteca.find((f) => f.id === o.fichaId)?.valorPo ?? 0) * o.cantidad, 0);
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

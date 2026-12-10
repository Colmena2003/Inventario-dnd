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
import { CERO, CLAVES, NOMBRE_MONEDA, VALOR_PC, type ClaveMoneda } from './monedas';
import { RAREZAS } from './reglas';
import type { Categoria, FichaObjeto, Monedas, Rareza } from './tipos';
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
  | { id: string; tipo: 'azar'; fuente: FuenteAzar; cuantos: string; pesos?: Record<Rareza, number>; repetir?: boolean }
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

export interface Cofre {
  id: string;
  nombre: string;
  tier: TierCofre;
  /** Tinte (TINTES); sin él, el del tier. */
  color?: string;
  /** A la vista de la party (si no, solo lo ve el Máster). */
  visible?: boolean;
  /** Cerrado con llave: solo lo abre el Máster (fase 3: llaves y pruebas para forzarlo). */
  cerrado?: boolean;
  /** «Sorpresa también para mí» (D2): el azar se tira al abrirlo, no al prepararlo. */
  sorpresa?: boolean;
  // ── Solo el Máster (acceso.ts, CAMPOS_DM.cofres) ──
  lineas?: LineaCofre[];
  preparado?: SacadoLinea[];
  notaDm?: string;
  // ── La apertura ──
  /** Alguien de la party ha pedido abrirlo; lo resuelve la app del Máster. */
  pide?: { fecha: number; actor: string; personajeId?: string };
  abierto?: { fecha: number; actor: string; personajeId?: string; salio: SalidaCofre };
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

/** Tira una línea. */
export function sortearLinea(l: LineaCofre, biblioteca: FichaObjeto[], tier: TierCofre, rng: () => number = Math.random): SacadoLinea {
  switch (l.tipo) {
    case 'fija':
      return { lineaId: l.id, objetos: biblioteca.some((f) => f.id === l.fichaId) ? [{ fichaId: l.fichaId, cantidad: Math.max(1, Math.floor(l.cantidad)) }] : [] };
    case 'monedas':
      return { lineaId: l.id, objetos: [], monedas: { [l.moneda]: valorFormula(l.formula, rng) } };
    case 'azar': {
      const n = Math.min(POR_LINEA_MAX, valorFormula(l.cuantos, rng));
      let quedan = fichasDeFuente(biblioteca, l.fuente);
      const pesos = pesosDe(l, tier);
      const salen = new Map<string, number>();
      for (let i = 0; i < n; i++) {
        const f = elegir(quedan, pesos, rng);
        if (!f) break;
        salen.set(f.id, (salen.get(f.id) ?? 0) + 1);
        if (!l.repetir) quedan = quedan.filter((x) => x.id !== f.id);
      }
      return { lineaId: l.id, objetos: [...salen].map(([fichaId, cantidad]) => ({ fichaId, cantidad })) };
    }
  }
}

/** Tira todas las líneas; las fijadas de `previo` se quedan como estaban (y las que ya no existen se van). */
export function sortearCofre(c: Pick<Cofre, 'lineas' | 'tier'>, biblioteca: FichaObjeto[], rng: () => number = Math.random, previo: SacadoLinea[] = []): SacadoLinea[] {
  return (c.lineas ?? []).map((l) => {
    const antes = previo.find((x) => x.lineaId === l.id);
    return antes?.fijada ? antes : sortearLinea(l, biblioteca, c.tier, rng);
  });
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
export function estadoCofre(c: Cofre): 'oculto' | 'cerrado' | 'listo' | 'abriendo' | 'abierto' {
  if (c.abierto) return 'abierto';
  if (!c.visible) return 'oculto';
  if (c.cerrado) return 'cerrado';
  return c.pide ? 'abriendo' : 'listo';
}

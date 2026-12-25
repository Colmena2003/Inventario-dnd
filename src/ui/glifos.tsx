// El catálogo de iconos propios de la Mesa para lo que no es un conjuro: las acciones básicas (atacar, correr, saltar,
// retirarse, esquivar…), los rasgos de clase y de raza (Imposición de manos, Canalizar divinidad, Oleada de acción, la
// Furia…), las categorías genéricas (racial, de objeto, pasiva, reacción, beneficio, perjuicio…), los tipos de daño y
// las propiedades de las ventanas informativas (alcance, duración, salvación…).
//
// Todos son dibujos originales con el mismo lenguaje que los iconos de conjuro (fuentes/iconos, hechos a lo Baldur's
// Gate 3): trazos de pincel luminosos de un solo color sobre transparente, sin baldosa ni relleno detrás. Se pintan en
// SVG (nítidos a cualquier tamaño) con un núcleo claro y un halo del color del icono (styles/hudInfo.css, `.glifo`).
// Nunca se cae a las iniciales: lo que no tiene icono propio toma el de su categoría.
//
// Desde diciembre de 2026 manda el icono de Baldur's Gate 3 (iconosBg3.ts): cada glifo con equivalente en el juego (daño,
// acciones, rasgos con receta, propiedades) se pinta con él, y los dibujos de aquí quedan solo para lo que BG3 no tiene.
// Los rasgos, dotes y opciones del compendio se buscan antes por su nombre.

import type { CSSProperties } from 'react';
import { esIdCasero } from '../domain/rasgosCaseros';
import { ICONOS, type ClaveIcono } from './iconos';
import { iconoBg3, iconoBg3Archivo, iconoBg3DeNombre, iconoElegido } from './iconosBg3';
import { iconoDeAccion } from './criatura/iconosAccion';
import { iconoSubclase } from './iconosSubclase';
import { Icono } from './piezas';
import { Imagen } from './Imagen';

/** Un círculo como trazo de ruta (para meterlo en la misma lista que el resto). */
const o = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** Trazos (`t`) y, si los hay, partes rellenas (`f`) en un lienzo de 48 × 48. */
interface Dibujo { t: string[]; f?: string[] }

const MANO = 'M15 41V27c0-3 4-3 4 0v-9c0-3 4-3 4 0v-2c0-3 4-3 4 0v2c0-3 4-3 4 0v11c3-4 8-2 5 3l-7 9z';
const CORAZON = 'M24 41C9 30 6 20 12 14c5-4 10-1 12 3 2-4 7-7 12-3 6 6 3 16-12 27z';
const ESCUDO = 'M24 5l14 6v11c0 10-6 17-14 21-8-4-14-11-14-21V11z';
const LLAMA = 'M24 44c-11-2-14-12-9-22 2 5 5 6 6 5-2-9 3-16 8-22 0 9 9 13 9 24 0 9-6 15-14 15z';
const RAYO = 'M27 4L14 26h10l-4 18 15-26H25z';
const CALAVERA = 'M13 22c0-11 22-11 22 0 0 6-4 8-4 12H17c0-4-4-6-4-12zM18 34v5M24 34v5M30 34v5';
const OJO = 'M5 24c9-11 29-11 38 0-9 11-29 11-38 0z';
const ESTRELLA = 'M24 5l4.4 13.2H42l-11 8.2 4.2 13.4L24 31.6l-11.2 8.2L17 26.4 6 18.2h13.6z';

export const GLIFOS = {
  // ── Acciones básicas ──
  atacar: { t: ['M37 8l3-1-1 3-21 21', 'M14 27l7 7', 'M17 31l-7 7', 'M7 20c7-10 21-14 33-9'], f: [o(9.5, 38.5, 1.8)] },
  correr: { t: ['M6 16h14', 'M4 24h18', 'M6 32h14', 'M25 11l11 13-11 13', 'M32 11l11 13-11 13'] },
  saltar: { t: ['M9 38C14 9 34 9 39 38', 'M34 34l5 4 2-6', 'M3 41h12', 'M33 41h12'] },
  retirarse: { t: ['M38 24H11', 'M18 16l-8 8 8 8', 'M33 10c9 6 9 22 0 28'] },
  esquivar: { t: ['M15 6c16 8-6 22 13 36', 'M32 10c6 4 6 10 0 14', 'M37 20c6 4 6 10 0 14', 'M8 30l-3 6'] },
  ayudar: { t: [MANO, 'M37 5v9', 'M32.5 9.5h9'] },
  esconderse: { t: ['M8 26c8 8 24 8 32 0', 'M14 31l-3 5', 'M24 34v5', 'M34 31l3 5', 'M9 21C12 6 36 6 39 21'] },
  empujar: { t: ['M6 24h22', 'M22 15l9 9-9 9', 'M36 13l5-5', 'M38 24h7', 'M36 35l5 5'] },
  derribar: { t: ['M6 41h36', 'M24 6v22', 'M15 20l9 9 9-9', 'M10 35h28'] },
  agarrar: { t: ['M8 18c0-7 13-7 13 0v12c0 7-13 7-13 0z', 'M27 18c0-7 13-7 13 0v12c0 7-13 7-13 0z', 'M15 24h18'] },
  preparar: { t: ['M13 6h22', 'M13 42h22', 'M16 6c0 11 8 13 8 18s-8 7-8 18', 'M32 6c0 11-8 13-8 18s8 7 8 18', 'M20 38h8'] },
  buscar: { t: [o(20, 20, 11), 'M28 28l13 13', 'M14 16c2-4 6-5 9-4'] },
  objeto: { t: ['M19 5h10', 'M21 5v11l-9 18c-2 5 1 9 6 9h12c5 0 8-4 6-9l-9-18V5', 'M14 31h20'] },
  oportunidad: { t: ['M9 9l30 30', 'M39 9L9 39', 'M29 35l6-6', 'M13 29l6 6'], f: [o(24, 24, 2.6)] },
  otraMano: { t: ['M24 5l4 20-4 4-4-4z', 'M15 27h18', 'M24 29v10'], f: [o(24, 41.5, 2.2)] },
  desarmado: { t: ['M12 21c0-5 6-5 6 0', 'M18 19c0-5 6-5 6 0', 'M24 19c0-5 6-5 6 0', 'M30 21c0-5 6-5 6 0v10c0 7-6 11-12 11-7 0-12-5-12-11z', 'M12 29c6-2 10 0 12 4'] },
  lanzar: { t: ['M6 38C14 16 28 10 38 13', 'M6 38l3-7', 'M6 38l7-2'], f: [o(41, 14, 3.4)] },
  estabilizar: { t: [CORAZON, 'M11 25h7l3-5 4 10 3-6h9'] },
  // ── Rasgos de clase y de raza ──
  imposicion: { t: [MANO, 'M24 3v6', 'M12 7l3 4', 'M36 7l-3 4'] },
  canalizar: { t: [o(24, 24, 8), o(24, 24, 2.5), 'M24 4v7', 'M24 37v7', 'M4 24h7', 'M37 24h7', 'M10 10l5 5', 'M33 33l5 5', 'M38 10l-5 5', 'M15 33l-5 5'] },
  castigo: { t: ['M24 4v26', 'M17 28h14', 'M24 30v8', 'M13 39l11 6 11-6', 'M9 31l-6 4', 'M39 31l6 4', 'M16 9l3 3', 'M32 9l-3 3'] },
  oleada: { t: [RAYO, 'M37 30l5-5 5 5', 'M37 38l5-5 5 5'] },
  segundoAliento: { t: ['M7 20C7 9 26 8 28 16c2 6-8 8-10 2', 'M5 30h25c9 0 11-8 5-10', 'M9 38h17c6 0 8 6 2 6'] },
  indomable: { t: [ESCUDO, 'M24 35c-6-3-5-9 0-15 2 6 6 7 4 12-1 2-2 3-4 3z'] },
  furtivo: { t: ['M37 7L21 23l-2 6 6-2L41 11z', 'M19 29l-9 9', 'M14 7C5 12 5 24 14 29c-4-6-4-16 0-22'] },
  astuta: { t: ['M5 21c6-5 14-5 19-1 5-4 13-4 19 1 0 8-9 10-15 6l-4-2-4 2c-6 4-15 2-15-6z', 'M14 22h4', 'M30 22h4', 'M24 30v8', 'M20 41l4-3 4 3'] },
  esquivaAsombrosa: { t: ['M4 10l17 13', 'M21 23l19-9', 'M34 11l6 3-4 5', 'M21 17c6 5 6 12 0 17'] },
  furia: { t: [LLAMA, 'M24 40c-4-2-4-8 0-12 4 4 4 10 0 12z'] },
  temerario: { t: ['M9 41L32 14', 'M27 9c8-6 18 0 14 11l-9-4z', 'M24 21l4 4'] },
  inspiracion: { t: ['M18 35c0 4-8 4-8 0s8-4 8 0V10l18-4v24', 'M36 30c0 4-8 4-8 0s8-4 8 0', 'M18 16l18-4', 'M42 40l2-4 2 4-2 4z'] },
  formaSalvaje: { t: ['M24 41c-9 0-11-9-6-13 3-3 9-3 12 0 5 4 3 13-6 13z', o(13, 21, 3), o(20, 14, 3), o(28, 14, 3), o(35, 21, 3)] },
  ki: { t: [o(24, 24, 17), 'M24 7c9 0 9 17 0 17s-9 17 0 17'], f: [o(24, 15.5, 2.2)] },
  golpeAturdidor: { t: [ESTRELLA, o(24, 24, 3)] },
  metamagia: { t: ['M24 4l12 20-12 20-12-20z', 'M24 12l6 12-6 12-6-12z', 'M6 10l3 3', 'M42 38l-3-3'] },
  recuperacionArcana: { t: ['M6 12c8-2 14 0 18 4 4-4 10-6 18-4v26c-8-2-14 0-18 4-4-4-10-6-18-4z', 'M24 16v26', 'M24 3v6', 'M21 6h6'] },
  expulsar: { t: [CALAVERA, 'M24 2v4', 'M9 7l3 3', 'M39 7l-3 3', 'M4 18h4', 'M40 18h4'], f: [o(19.5, 22, 2.2), o(28.5, 22, 2.2)] },
  maniobra: { t: [ESCUDO, 'M24 11v24', 'M19 30h10', 'M24 35v4'] },
  sentidoDivino: { t: [OJO, o(24, 24, 5), 'M24 5v5', 'M11 9l3 4', 'M37 9l-3 4'] },
  aura: { t: [o(24, 24, 19), o(24, 24, 12), 'M24 17l6 3v4c0 4-3 6-6 8-3-2-6-4-6-8v-4z'] },
  aliento: { t: ['M7 24L41 9', 'M7 24l34 15', 'M18 22c6-4 10 0 15-4', 'M18 27c6 3 10-1 17 3', 'M7 24h-3'] },
  aguante: { t: [CORAZON, 'M24 17l-4 8 7 4-3 8'] },
  suerte: { t: ['M24 4l17 10v20L24 44 7 34V14z', 'M24 4L14 30h20z', 'M7 14l7 16', 'M41 14l-7 16', 'M14 30l10 14 10-14'] },
  vision: { t: [OJO, o(24, 24, 5), 'M38 6c-4 2-5 7-2 10 2 2 5 2 7 0'] },
  invocacion: { t: ['M24 4l20 36H4z', 'M12 30c6-8 18-8 24 0-6 8-18 8-24 0z'], f: [o(24, 30, 3)] },
  cazador: { t: [o(24, 24, 14), o(24, 24, 6), 'M24 3v9', 'M24 36v9', 'M3 24h9', 'M36 24h9'] },
  marca: { t: [o(24, 24, 15), 'M24 13v22', 'M13 24h22', 'M17 17l14 14', 'M31 17L17 31'] },
  defensa: { t: [ESCUDO, 'M17 20l7 7 7-7'] },
  pasoViento: { t: ['M6 14h22c5 0 7-7 1-8', 'M4 24h32c6 0 7 8 1 8', 'M8 34h16c5 0 6 7 1 7'] },
  curar: { t: [CORAZON, 'M24 18v14', 'M17 25h14'] },
  // ── Categorías genéricas (lo que no tiene icono propio) ──
  racial: { t: ['M24 44V20', 'M24 30c-8 0-12-6-12-12 6 0 12 4 12 12z', 'M24 24c6 0 11-5 11-11-6 0-11 5-11 11z', 'M24 20c0-6 0-11 0-16'] },
  clase: { t: ['M14 5h20v31l-10-6-10 6z', 'M24 11l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z'] },
  deObjeto: { t: ['M14 15l10-9 10 9-10 28z', 'M14 15h20', 'M20 15l4 28 4-28'] },
  pasiva: { t: [o(24, 24, 16), o(24, 24, 8), 'M24 4v4', 'M24 40v4', 'M4 24h4', 'M40 24h4'] },
  reaccionHab: { t: ['M36 14A15 15 0 1 0 39 28', 'M36 7v8h8'], f: [o(24, 24, 2.5)] },
  recurso: { t: [o(24, 27, 13), 'M24 4c3 4 5 7 5 9a5 5 0 0 1-10 0c0-2 2-5 5-9z'] },
  especial: { t: ['M8 40L40 8', 'M33 7h8v8', 'M8 8l32 32', 'M33 41h8v-8', 'M7 33v8h8'] },
  beneficio: { t: [ESCUDO, 'M17 27l7-7 7 7', 'M17 34l7-7 7 7'] },
  perjuicio: { t: [o(24, 24, 18), 'M16 16l8 8 8-8', 'M16 24l8 8 8-8', 'M37 9l-5 7 4 3-4 6'] },
  neutro: { t: ['M24 5l19 19-19 19L5 24z', 'M24 13v22', 'M17 24h14'] },
  conjuro: { t: [ESTRELLA, 'M40 4v6', 'M37 7h6'] },
  rasgo: { t: ['M24 4l18 10v20L24 44 6 34V14z', 'M24 14v20', 'M15 19l18 10', 'M33 19L15 29'] },
  // ── Tipos de daño ──
  acido: { t: ['M24 6c6 10 12 16 12 24a12 12 0 0 1-24 0c0-8 6-14 12-24z', o(20, 31, 3), o(28, 26, 2)] },
  contundente: { t: ['M9 39l18-18', 'M21 10l17 17-6 6-17-17z'] },
  cortante: { t: ['M8 40C20 28 30 18 40 8', 'M15 43c10-10 19-19 28-28', 'M5 33c9-9 18-18 26-27'] },
  perforante: { t: ['M6 42L37 11', 'M27 9h12v12', 'M6 42v-9', 'M6 42h9'] },
  fuego: { t: [LLAMA, 'M24 40c-4-2-4-8 0-12 4 4 4 10 0 12z'] },
  frio: { t: ['M24 5v38', 'M8 14l32 20', 'M8 34l32-20', 'M19 8l5 5 5-5', 'M19 40l5-5 5 5'] },
  relampago: { t: [RAYO] },
  trueno: { t: [o(24, 24, 4), 'M15 15c-5 5-5 13 0 18', 'M33 15c5 5 5 13 0 18', 'M9 9c-8 8-8 22 0 30', 'M39 9c8 8 8 22 0 30'] },
  veneno: { t: ['M24 6c6 10 12 16 12 24a12 12 0 0 1-24 0c0-8 6-14 12-24z', 'M19 27l10 9', 'M29 27l-10 9'] },
  necrotico: { t: [CALAVERA], f: [o(19.5, 22, 2.4), o(28.5, 22, 2.4)] },
  radiante: { t: [o(24, 24, 6), 'M24 4v9', 'M24 35v9', 'M4 24h9', 'M35 24h9', 'M10 10l6 6', 'M32 32l6 6', 'M38 10l-6 6', 'M16 32l-6 6'] },
  psiquico: { t: ['M24 24c0-4 6-4 6 0 0 6-10 6-10 0 0-8 14-8 14 0 0 10-18 10-18 0 0-12 22-12 22 0'] },
  fuerza: { t: [o(24, 24, 5), 'M12 12a17 17 0 0 1 24 0', 'M36 36a17 17 0 0 1-24 0', 'M6 24h5', 'M37 24h5'] },
  // ── Propiedades (ventanas informativas) ──
  alcance: { t: ['M6 42L42 6', 'M13 35l2 2', 'M20 28l2 2', 'M27 21l2 2', 'M34 14l2 2'], f: [o(6, 42, 3), o(42, 6, 3)] },
  duracion: { t: ['M13 5h22', 'M13 43h22', 'M16 5c0 11 8 13 8 19s-8 8-8 19', 'M32 5c0 11-8 13-8 19s8 8 8 19'] },
  salvacion: { t: [ESCUDO, 'M17 23l5 5 9-10'] },
  tiradaAtaque: { t: [o(24, 24, 13), 'M24 4v10', 'M24 34v10', 'M4 24h10', 'M34 24h10'], f: [o(24, 24, 2.5)] },
  area: { t: [o(24, 24, 18), o(24, 24, 3)] },
  descansoCorto: { t: ['M12 42l24-8', 'M12 34l24 8', 'M24 33c-7-3-6-10 0-17 1 6 6 7 4 13-1 3-2 4-4 4z'] },
  descansoLargo: { t: ['M30 6a18 18 0 1 0 12 26A14 14 0 0 1 30 6z'] },
  usos: { t: [o(12, 24, 5), o(24, 24, 5), o(36, 24, 5)] },
  ventaja: { t: ['M12 30l12-12 12 12', 'M12 40l12-12 12 12'] },
  desventaja: { t: ['M12 8l12 12 12-12', 'M12 18l12 12 12-12'] },
} satisfies Record<string, Dibujo>;

export type IdGlifo = keyof typeof GLIFOS;

/** El color de cada familia (como en BG3: rojizo lo de arma, oro lo de clase, verde lo de la naturaleza…). */
export const COLOR = {
  arma: '#ff8b52', movimiento: '#f2c46b', defensa: '#8fc4ff', apoyo: '#ffd77a', sombra: '#c29bff', divino: '#ffe29a',
  guerrero: '#ff9f5a', barbaro: '#ff6a3d', monje: '#7fe0d0', bardo: '#ff9ad5', druida: '#9ad96b', arcano: '#b48cff',
  racial: '#a8d87a', objeto: '#7fd6ff', pasiva: '#d9c08a', reaccion: '#c48bff', beneficio: '#7fdc8f', perjuicio: '#ff6b5a',
  neutro: '#e0c27a', vida: '#ff7d8e',
} as const;

/**
 * Conjuros con su propio color en el tablero, aunque hagan daño: el de Telaraña es solo si arde (2d4 de fuego), y pintarla
 * de naranja la hacía parecer fuego. Por su nombre en el compendio (las dos ediciones se llaman igual).
 */
const COLOR_PROPIO: Record<string, string> = { web: '#e6e1d3', 'telaraña': '#e6e1d3' };
export const colorPropioConjuro = (nombre: string) => COLOR_PROPIO[nombre.trim().toLowerCase()];

/** Tipos de daño → su icono (el de BG3) y su color, el mismo que usa bg3.wiki (MediaWiki:Vector.css, --bg3wiki-damage-colour-*-fg). Claves en castellano y sin tildes: actor.ts, tipoDano. */
export const DANO: Record<string, { glifo: IdGlifo; color: string; nombre: string }> = {
  acido: { glifo: 'acido', color: '#80b000', nombre: 'Ácido' },
  contundente: { glifo: 'contundente', color: '#8c8c8c', nombre: 'Contundente' },
  cortante: { glifo: 'cortante', color: '#8c8c8c', nombre: 'Cortante' },
  perforante: { glifo: 'perforante', color: '#8c8c8c', nombre: 'Perforante' },
  fuego: { glifo: 'fuego', color: '#ee5500', nombre: 'Fuego' },
  frio: { glifo: 'frio', color: '#3399cc', nombre: 'Frío' },
  relampago: { glifo: 'relampago', color: '#3366cc', nombre: 'Relámpago' },
  trueno: { glifo: 'trueno', color: '#8844bb', nombre: 'Trueno' },
  veneno: { glifo: 'veneno', color: '#44bb00', nombre: 'Veneno' },
  necrotico: { glifo: 'necrotico', color: '#40b050', nombre: 'Necrótico' },
  radiante: { glifo: 'radiante', color: '#ccaa00', nombre: 'Radiante' },
  psiquico: { glifo: 'psiquico', color: '#cc77aa', nombre: 'Psíquico' },
  fuerza: { glifo: 'fuerza', color: '#cc3333', nombre: 'Fuerza' },
};

/**
 * Qué icono toca a cada rasgo, acción o efecto por su nombre (en castellano o en inglés, como venga del compendio).
 * El primero que encaja gana: los nombres concretos van antes que los genéricos.
 */
export const CATALOGO: readonly { glifo: IdGlifo; color: string; re: RegExp }[] = [
  // Acciones básicas
  { glifo: 'atacar', color: COLOR.arma, re: /^(atacar|ataque|attack)$/i },
  { glifo: 'correr', color: COLOR.movimiento, re: /^(correr|dash|carrera)\b/i },
  { glifo: 'saltar', color: COLOR.movimiento, re: /^(saltar|salto|jump)\b/i },
  { glifo: 'retirarse', color: COLOR.movimiento, re: /^(retirarse|destrabarse|retirada|disengage)\b/i },
  { glifo: 'esquivar', color: COLOR.defensa, re: /^(esquivar|esquiva|dodge)$/i },
  { glifo: 'ayudar', color: COLOR.apoyo, re: /^(ayudar|ayuda|help)$/i },
  { glifo: 'esconderse', color: COLOR.sombra, re: /^(esconderse|escondido|ocultarse|hide)$/i },
  { glifo: 'empujar', color: COLOR.arma, re: /^(empujar|empuj[oó]n|shove)\b/i },
  { glifo: 'derribar', color: COLOR.arma, re: /^(derribar|topple)\b/i },
  { glifo: 'agarrar', color: COLOR.arma, re: /^(agarrar|presa|grapple)\b/i },
  { glifo: 'preparar', color: COLOR.movimiento, re: /^(preparar|preparada|ready)\b/i },
  { glifo: 'buscar', color: COLOR.apoyo, re: /^(buscar|search)$/i },
  { glifo: 'objeto', color: COLOR.objeto, re: /^(usar un objeto|use an object)$/i },
  { glifo: 'oportunidad', color: COLOR.reaccion, re: /ataque de oportunidad|opportunity attack/i },
  { glifo: 'otraMano', color: COLOR.arma, re: /otra mano|off-?hand|dos armas|two-weapon/i },
  { glifo: 'desarmado', color: COLOR.arma, re: /desarmad|unarmed|pu[ñn]etazo/i },
  { glifo: 'lanzar', color: COLOR.arma, re: /^(lanzar|arrojar|throw)\b/i },
  { glifo: 'estabilizar', color: COLOR.vida, re: /estabilizar|stabili[sz]e/i },
  // Clase y subclase
  { glifo: 'imposicion', color: COLOR.divino, re: /imposici[oó]n de manos|lay on hands/i },
  { glifo: 'castigo', color: COLOR.divino, re: /castigo divino|divine smite|golpe divino|divine strike/i },
  { glifo: 'canalizar', color: COLOR.divino, re: /canalizar divinidad|channel divinity/i },
  { glifo: 'expulsar', color: COLOR.divino, re: /expulsar muertos|turn undead|destruir muertos|destroy undead/i },
  { glifo: 'sentidoDivino', color: COLOR.divino, re: /sentido divino|divine sense/i },
  { glifo: 'aura', color: COLOR.divino, re: /^aura\b|aura of/i },
  { glifo: 'oleada', color: COLOR.guerrero, re: /oleada de acci[oó]n|action surge/i },
  { glifo: 'segundoAliento', color: COLOR.guerrero, re: /segundo aliento|second wind/i },
  { glifo: 'indomable', color: COLOR.guerrero, re: /indomable|indomitable/i },
  { glifo: 'maniobra', color: COLOR.guerrero, re: /maniobra|maneuver|superioridad|superiority/i },
  { glifo: 'furtivo', color: COLOR.sombra, re: /ataque furtivo|sneak attack/i },
  { glifo: 'astuta', color: COLOR.sombra, re: /acci[oó]n astuta|cunning action|manos r[aá]pidas|fast hands/i },
  { glifo: 'esquivaAsombrosa', color: COLOR.sombra, re: /esquiva asombrosa|uncanny dodge|evasi[oó]n|evasion/i },
  { glifo: 'furia', color: COLOR.barbaro, re: /^furia|^rage\b|frenes[ií]|frenzy/i },
  { glifo: 'temerario', color: COLOR.barbaro, re: /ataque temerario|reckless attack/i },
  { glifo: 'inspiracion', color: COLOR.bardo, re: /inspiraci[oó]n b[aá]rdica|bardic inspiration|canci[oó]n de descanso|song of rest/i },
  { glifo: 'formaSalvaje', color: COLOR.druida, re: /forma salvaje|wild shape/i },
  { glifo: 'ki', color: COLOR.monje, re: /^ki\b|r[aá]faga de golpes|flurry of blows|puntos de (ki|disciplina)|focus points?/i },
  { glifo: 'defensa', color: COLOR.monje, re: /defensa paciente|patient defense/i },
  { glifo: 'pasoViento', color: COLOR.monje, re: /paso del viento|step of the wind/i },
  { glifo: 'golpeAturdidor', color: COLOR.monje, re: /golpe aturdidor|stunning strike/i },
  { glifo: 'metamagia', color: COLOR.arcano, re: /metamagia|metamagic|puntos de hechicer[ií]a|sorcery points|fuente de magia|font of magic/i },
  { glifo: 'recuperacionArcana', color: COLOR.arcano, re: /recuperaci[oó]n arcana|arcane recovery/i },
  { glifo: 'invocacion', color: COLOR.arcano, re: /invocaci[oó]n|invocation|pacto|pact/i },
  { glifo: 'cazador', color: COLOR.druida, re: /enemigo predilecto|favou?red (foe|enemy)|presa del cazador|hunter'?s prey|colos/i },
  { glifo: 'curar', color: COLOR.vida, re: /curaci[oó]n|healing|sanaci[oó]n/i },
  // Raza
  { glifo: 'aliento', color: COLOR.racial, re: /arma de aliento|breath weapon/i },
  { glifo: 'aguante', color: COLOR.racial, re: /aguante incansable|relentless endurance|resistencia implacable/i },
  { glifo: 'suerte', color: COLOR.racial, re: /afortunad|^lucky$|suerte/i },
  { glifo: 'vision', color: COLOR.racial, re: /visi[oó]n en la oscuridad|darkvision|visi[oó]n verdadera/i },
];

/** El icono de un rasgo, acción o efecto por su nombre, o null si no tiene uno propio. */
export function glifoDe(nombre: string | undefined): { glifo: IdGlifo; color: string } | null {
  const n = (nombre ?? '').trim();
  if (!n) return null;
  const x = CATALOGO.find((c) => c.re.test(n));
  return x ? { glifo: x.glifo, color: x.color } : null;
}

/** Un icono del catálogo: trazos luminosos de su color con un núcleo claro (styles/hudInfo.css). */
export function Glifo({ id, color = COLOR.neutro, tam = 24, className = '', titulo }: { id: IdGlifo; color?: string; tam?: number; className?: string; titulo?: string }) {
  const bg3 = iconoBg3(id in DANO ? `dano:${id}` : `glifo:${id}`);
  if (bg3) return <img className={`glifo-bg3 ${className}`} src={bg3} alt={titulo ?? ''} title={titulo} width={tam} height={tam} draggable={false} />;
  const d: Dibujo = GLIFOS[id];
  return (
    <svg className={`glifo ${className}`} viewBox="0 0 48 48" width={tam} height={tam} style={{ '--g': color } as CSSProperties}
      role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true} focusable="false">
      <g className="glifo-halo">{d.t.map((p, i) => <path key={i} d={p} />)}</g>
      <g className="glifo-trazo">{d.t.map((p, i) => <path key={i} d={p} />)}</g>
      {d.f && <g className="glifo-relleno">{d.f.map((p, i) => <path key={i} d={p} />)}</g>}
      <g className="glifo-nucleo">{d.t.map((p, i) => <path key={i} d={p} />)}</g>
    </svg>
  );
}

/** Lo que hace falta de un rasgo, un conjuro o una acción para saber su icono. */
export interface ConIcono { nombre: string; iconoUrl?: string; icono?: string; tipo?: string; conjuro?: unknown; coste?: string; /** Es la subclase en sí, no un rasgo suyo: lleva su insignia */ esSubclase?: boolean; casero?: unknown; compendioId?: string }

/** Una imagen subida a mano para un rasgo: se enseña grande, como ilustración. La del compendio y la de uno homebrew son su icono. */
export const esIlustracion = (h: ConIcono) =>
  !!h.iconoUrl && !h.conjuro && h.tipo !== 'conjuro' && !h.casero && !esIdCasero(h.compendioId) && !h.iconoUrl.includes('/imagenes/compendio/');
/** El rasgo sin su ilustración, para pintar su icono pequeño cuando la imagen ya va grande en el cuerpo. */
export const sinIlustracion = <T extends ConIcono>(h: T): T => (esIlustracion(h) ? { ...h, iconoUrl: undefined } : h);

/**
 * El icono de un rasgo, conjuro o acción, igual en la barra de mano, las fichas, el registro y las ventanas informativas:
 * su imagen si la tiene (los conjuros); si no, el del catálogo por su nombre; si no, el de su categoría (racial, de
 * clase, dote, reacción…). Nunca sus iniciales.
 */
export function IconoRasgo({ h, tam: t }: { h: ConIcono; tam?: number }) {
  // Con imagen y sin tamaño, lo mide su casilla (como antes). Si no se puede bajar, el dibujo que tendría sin ella
  if (h.iconoUrl) return <Imagen src={h.iconoUrl} alt="" width={t} height={t} loading="lazy" draggable={false} siFalla={<IconoRasgo h={{ ...h, iconoUrl: undefined }} tam={t} />} />;
  const tam = t ?? 24;
  // Icono general elegido a mano en el editor del rasgo: manda sobre el de BG3
  if (h.icono && h.icono in ICONOS) return <Icono d={ICONOS[h.icono as ClaveIcono]} size={tam} />;
  const bg3 = iconoElegido(h.icono) ?? ((h.esSubclase && iconoSubclase(h.nombre)) || iconoBg3DeNombre(h.nombre)) ?? (h.tipo === 'criatura' ? iconoBg3Archivo(iconoDeAccion(h.nombre) ?? '') : null);
  if (bg3) return <img className="glifo-bg3" src={bg3} alt="" width={t} height={t} loading="lazy" draggable={false} />;
  const g = glifoDe(h.nombre);
  if (g) return <Glifo id={g.glifo} color={g.color} tam={tam} />;
  if (h.conjuro || h.tipo === 'conjuro') return <Glifo id="conjuro" color={COLOR.arcano} tam={tam} />;
  const reaccion = /reacci[oó]n/i.test(h.coste ?? '');
  const [id, color]: [IdGlifo, string] = reaccion ? ['reaccionHab', COLOR.reaccion]
    : h.tipo === 'raza' ? ['racial', COLOR.racial]
    : h.tipo === 'dote' || h.tipo === 'origen' ? ['rasgo', COLOR.apoyo]
    : h.tipo === 'clase' || h.tipo === 'subclase' ? ['clase', COLOR.guerrero]
    : h.tipo === 'homebrew' ? ['especial', COLOR.bardo]
    : ['especial', COLOR.arma];
  return <Glifo id={id} color={color} tam={tam} />;
}

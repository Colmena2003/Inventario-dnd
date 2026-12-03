// Los tipos de daño tal como los pinta Baldur's Gate 3: su icono (bg3.wiki, iconosBg3.ts) y su color (el de la wiki,
// DANO en glifos.tsx). Lo usan todas las pantallas que nombran un tipo de daño: la ficha del tablero (InfoHud), el
// detalle y el tooltip de los objetos, el compendio, el chat, aplicar daño y las resistencias de la hoja.

import type { CSSProperties, ReactNode } from 'react';
import { tipoDano } from '../domain/actor';
import { DANO } from './glifos';
import { iconoDano } from './iconosBg3';

export interface EstiloDano { clave: string; nombre: string; color: string; icono: string | null }

/** Nombre, color e icono de BG3 de un tipo de daño («fuego», «Fire», «relámpago»…), o null si no es uno de los 13. */
export function estiloDano(tipo?: string): EstiloDano | null {
  const clave = tipoDano(tipo);
  const d = clave ? DANO[clave] : undefined;
  return clave && d ? { clave, nombre: d.nombre, color: d.color, icono: iconoDano(clave) } : null;
}

/** El icono de BG3 de un tipo de daño, sin texto. */
export function IconoDanoBg3({ tipo, tam = 16, className = '' }: { tipo?: string; tam?: number; className?: string }) {
  const e = estiloDano(tipo);
  if (!e?.icono) return null;
  return <img className={`ic-dano ${className}`} src={e.icono} alt="" width={tam} height={tam} draggable={false} />;
}

/** «🔥 Fuego» con su color de BG3. Si no es uno de los 13 tipos, el texto tal cual. `minusculas`: dentro de una frase. */
export function TipoDanoBg3({ tipo, tam = 16, minusculas, className = '' }: { tipo?: string; tam?: number; minusculas?: boolean; className?: string }) {
  const e = estiloDano(tipo);
  if (!e) return tipo ? <span className={className}>{tipo}</span> : null;
  return (
    <span className={`tipo-dano ${className}`} style={{ '--dc': e.color } as CSSProperties}>
      {e.icono && <img src={e.icono} alt="" width={tam} height={tam} draggable={false} />}
      {minusculas ? e.nombre.toLowerCase() : e.nombre}
    </span>
  );
}

// ── El daño dentro de un texto ────────────────────────────────────

const ES = 'ácido|acido|contundente|cortante|perforante|fuego|frío|frio|relámpago|relampago|rayo|trueno|veneno|necrótico|necrotico|radiante|psíquico|psiquico|fuerza';
const EN = 'acid|bludgeoning|slashing|piercing|fire|cold|lightning|thunder|poison|necrotic|radiant|psychic|force';
/** Una cantidad delante: «1d6+5», «2d8», «1-4», «10». */
const CANT = String.raw`\d+d\d+(?:\s*[+−-]\s*\d+(?!d))?|\d+(?:\s*[–~-]\s*\d+)?`;
/**
 * «1-4 de daño de frío», «daño de fuego», «daño cortante», «2d6 fire damage», «necrotic damage». Las palabras sueltas
 * no: «Fuerza» también es una característica.
 */
const RE = new RegExp(
  String.raw`(?:(?:${CANT})\s+(?:puntos\s+)?(?:de\s+)?)?daño\s+(?:de\s+)?(${ES})(?![\p{L}])|(?:(?:${CANT})\s+)?(${EN})\s+damage(?![\p{L}])`,
  'giu',
);

/** Los trozos de un texto: el texto llano y cada daño que nombra con su tipo. */
export function trozosDanos(texto: string): (string | { texto: string; tipo: EstiloDano })[] {
  const trozos: (string | { texto: string; tipo: EstiloDano })[] = [];
  let desde = 0;
  for (const m of texto.matchAll(RE)) {
    const e = estiloDano(m[1] ?? m[2]);
    if (!e) continue;
    if (m.index > desde) trozos.push(texto.slice(desde, m.index));
    trozos.push({ texto: m[0], tipo: e });
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) trozos.push(texto.slice(desde));
  return trozos;
}

/**
 * Un texto con cada daño que nombra en el color de su tipo, como las descripciones de BG3 («Tus ataques sin armas
 * infligen 1-4 de daño de frío adicional»: «1-4 de daño de frío» en azul).
 */
export function TextoDanos({ texto }: { texto: string }): ReactNode {
  const t = trozosDanos(texto);
  if (t.every((x) => typeof x === 'string')) return texto;
  return <>{t.map((x, i) => (typeof x === 'string' ? x : <span key={i} className="txt-dano" style={{ color: x.tipo.color }}>{x.texto}</span>))}</>;
}

const UNO = new RegExp(String.raw`(?<![\p{L}])(${ES}|${EN})(?![\p{L}])`, 'iu');

/** El primer tipo de daño que nombra un texto («Resistencia al fuego», «Inmune a veneno»), o null. */
export const danoEnTexto = (texto: string): EstiloDano | null => estiloDano(UNO.exec(texto)?.[1]);

/** Los que en castellano van como adjetivo: «daño radiante», no «daño de radiante». */
const ADJETIVOS = ['contundente', 'cortante', 'perforante', 'radiante', 'necrotico', 'psiquico'];
/** «daño de fuego», «daño radiante»: como se dice en una frase (y como lo colorea TextoDanos). */
export function fraseDano(tipo?: string): string {
  const e = estiloDano(tipo);
  if (!e) return tipo ? `daño de ${tipo}` : 'daño';
  const n = e.nombre.toLowerCase();
  return ADJETIVOS.includes(e.clave) ? `daño ${n}` : `daño de ${n}`;
}

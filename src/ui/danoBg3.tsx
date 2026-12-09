// Los tipos de daño tal como los pinta Baldur's Gate 3: su icono (bg3.wiki, iconosBg3.ts) y su color (el de la wiki,
// DANO en glifos.tsx). Lo usan todas las pantallas que nombran un tipo de daño: la ficha del tablero (InfoHud), el
// detalle y el tooltip de los objetos, el compendio, el chat, aplicar daño y las resistencias de la hoja.

import type { CSSProperties, ReactNode } from 'react';
import { tipoDano } from '../domain/actor';
import { DANO } from './glifos';
import { iconoBg3, iconoDano } from './iconosBg3';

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

// ── Elegir un tipo de daño ────────────────────────────────────────

/** Los 13 tipos, en el orden de BG3, con su clave. */
export const CLAVES_DANO = Object.keys(DANO);

/**
 * El selector de tipo de daño de toda la app: nunca texto libre. Cada opción con su icono y un tinte suave de su color
 * (cálido el fuego, azul el frío, verde el veneno); el elegido tiñe el borde. Un valor que no es de los 13 (de antes,
 * escrito a mano) se conserva y sale como «otro».
 */
export function SelectorDano({ valor, onCambio, vacio = 'Sin tipo', className = '', disabled, titulo = 'Tipo de daño' }: {
  valor?: string; onCambio: (tipo: string | undefined) => void; vacio?: string; className?: string; disabled?: boolean; titulo?: string;
}) {
  const e = estiloDano(valor);
  const otro = valor && !e ? valor : null;
  return (
    <span className={`sel-dano ${e ? 'con' : ''} ${className}`} style={e ? ({ '--dc': e.color } as CSSProperties) : undefined}>
      {e?.icono ? <img src={e.icono} alt="" width={18} height={18} draggable={false} /> : <span className="sel-dano-hueco" />}
      <select aria-label={titulo} title={titulo} disabled={disabled} value={e?.clave ?? otro ?? ''}
        onChange={(ev) => onCambio(ev.target.value || undefined)}>
        <option value="">{vacio}</option>
        {CLAVES_DANO.map((k) => <option key={k} value={k} style={{ color: DANO[k].color }}>{DANO[k].nombre}</option>)}
        {otro && <option value={otro}>{otro} (otro)</option>}
      </select>
    </span>
  );
}

// ── Resistencias, inmunidades y vulnerabilidades (los iconos de BG3) ──

export type EstadoDefensa = 'resistencia' | 'resistenciaNM' | 'inmunidad' | 'inmunidadNM' | 'vulnerabilidad';

const TEXTO_DEFENSA: Record<EstadoDefensa, string> = {
  resistencia: 'Resistente al', resistenciaNM: 'Resistente (no mágico) al', inmunidad: 'Inmune al', inmunidadNM: 'Inmune (no mágico) al', vulnerabilidad: 'Vulnerable al',
};

/** El icono de BG3 de una defensa a un tipo de daño (Template:Resistance de bg3.wiki); si no lo hay, el del tipo. */
export function iconoDefensa(estado: EstadoDefensa, tipo?: string): string | null {
  const e = estiloDano(tipo);
  if (!e) return null;
  return iconoBg3(`defensa:${estado}:${e.clave}`) ?? (estado === 'inmunidadNM' ? iconoBg3(`defensa:inmunidad:${e.clave}`) : null) ?? e.icono;
}

/** Una línea de defensa («fuego», «cortante (no mágico)») tal como sale en la lista del actor, con su estado. */
export function defensaDeLinea(linea: string, base: 'resistencia' | 'inmunidad' | 'vulnerabilidad'): { estado: EstadoDefensa; tipo: string; texto: string } | null {
  const e = danoEnTexto(linea);
  if (!e) return null;
  const nm = /no m[aá]gic|non.?magical/i.test(linea);
  const np = /no platead|not silvered|arent silvered|are not silvered|salvo plata/i.test(linea);
  const estado: EstadoDefensa = base === 'vulnerabilidad' ? 'vulnerabilidad' : nm ? (base === 'resistencia' ? 'resistenciaNM' : 'inmunidadNM') : base;
  return { estado, tipo: e.clave, texto: `${TEXTO_DEFENSA[estado]} ${fraseDano(e.clave)}${np ? ', salvo daño de arma plateada' : ''}` };
}

/**
 * La fila de iconos de defensas de un actor (como en BG3, sobre su retrato): resistencias, inmunidades y, si se
 * pasan (solo el Máster), vulnerabilidades. Las líneas que no son un tipo de daño («daño de armas plateadas») van en
 * texto dentro del título.
 */
export function DefensasBg3({ resistencias = [], inmunidades = [], vulnerabilidades = [], tam = 22, className = '' }: {
  resistencias?: string[]; inmunidades?: string[]; vulnerabilidades?: string[]; tam?: number; className?: string;
}) {
  const filas = [
    ...resistencias.map((l) => defensaDeLinea(l, 'resistencia')),
    ...inmunidades.map((l) => defensaDeLinea(l, 'inmunidad')),
    ...vulnerabilidades.map((l) => defensaDeLinea(l, 'vulnerabilidad')),
  ].filter((x): x is NonNullable<typeof x> => !!x);
  const otras = [
    ...resistencias.map((l) => defensaDeLinea(l, 'resistencia') ? null : `Resistente: ${l}`),
    ...inmunidades.map((l) => defensaDeLinea(l, 'inmunidad') ? null : `Inmune: ${l}`),
    ...vulnerabilidades.map((l) => defensaDeLinea(l, 'vulnerabilidad') ? null : `Vulnerable: ${l}`),
  ].filter((x): x is string => !!x);
  const vistos = new Set<string>();
  const unicas = filas.filter((x) => { const k = `${x.estado}:${x.tipo}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
  if (!unicas.length && !otras.length) return null;
  return (
    <span className={`defensas-bg3 ${className}`} title={otras.length ? otras.join(' · ') : undefined} aria-label={[...unicas.map((x) => x.texto), ...otras].join('; ')}>
      {unicas.map((x) => {
        const src = iconoDefensa(x.estado, x.tipo);
        return src
          ? <img key={`${x.estado}:${x.tipo}`} className={`def-${x.estado}`} src={src} alt={x.texto} title={x.texto} width={tam} height={tam} draggable={false} />
          : null;
      })}
      {otras.length > 0 && <span className="def-otras" title={otras.join(' · ')} aria-label={otras.join('; ')}>{otras.length > 1 ? `+${otras.length}` : '…'}</span>}
    </span>
  );
}

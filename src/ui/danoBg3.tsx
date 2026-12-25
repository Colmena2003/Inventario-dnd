// Los tipos de daño tal como los pinta Baldur's Gate 3: su icono (bg3.wiki, iconosBg3.ts) y su color (el de la wiki,
// DANO en glifos.tsx). Lo usan todas las pantallas que nombran un tipo de daño: la ficha del tablero (InfoHud), el
// detalle y el tooltip de los objetos, el compendio, el chat, aplicar daño y las resistencias de la hoja.

import type { CSSProperties, ReactNode } from 'react';
import { tipoDano } from '../domain/actor';
import { COLOR, DANO } from './glifos';
import { iconoBg3, iconoDano } from './iconosBg3';
import { DADOS } from './iconosJuego';
import { Icono } from './piezas';
import { Imagen } from './Imagen';

export interface EstiloDano { clave: string; nombre: string; color: string; icono: string | null }

// ── El daño de un golpe, como en BG3 ──────────────────────────────

/** Lo que pinta BloqueDano: «25~126 Daño» y una parte por tipo. */
export interface DanoBloque { etiqueta: string; min: number; max: number; partes: { formula: string; tipo?: string }[]; cura?: boolean }

/** Los dados de una fórmula («1d8 + 1d6 + 3» → d8, d6). */
function dadosDe(formula: string): (keyof typeof DADOS)[] {
  return [...formula.matchAll(/d(\d+)/gi)].map((m) => `d${m[1]}`).filter((d): d is keyof typeof DADOS => d in DADOS);
}

/**
 * El daño como en BG3: «42~86 Daño» en grande y, debajo, un montón de dados a la izquierda y una línea por parte con
 * su color: «1d6+5 🔥 Fuego», «+1d4 ❄ Frío»… Lo comparten la ficha del tablero (InfoHud) y las de los objetos
 * (TarjetaObjeto), para que un arma se lea igual en el cofre, en Grupo y en la mesa.
 */
export function BloqueDano({ d }: { d: DanoBloque }) {
  const lineas = d.partes.map((p) => {
    const t = estiloDano(p.tipo);
    return { p, t, color: t?.color ?? (d.cura ? COLOR.vida : '#e9dcc0') };
  });
  // El montón: cada dado distinto una vez, en el color de la primera parte que lo tira (como mucho cuatro)
  const pila: { dado: keyof typeof DADOS; color: string }[] = [];
  for (const l of lineas) for (const dado of dadosDe(l.p.formula)) if (!pila.some((x) => x.dado === dado) && pila.length < 4) pila.push({ dado, color: l.color });
  if (!pila.length) pila.push({ dado: 'd6', color: lineas[0]?.color ?? '#e9dcc0' });
  return (
    <div className="ih-dano">
      <b className="ih-rango">{d.min === d.max ? d.min : <>{d.min}<i>~</i>{d.max}</>} <span>{d.etiqueta}</span></b>
      <div className="ih-dano-cuerpo">
        <span className={`ih-pila n${pila.length}`} aria-hidden="true">
          {pila.map((x, i) => <span key={i} className="ih-dado" style={{ '--dc': x.color } as CSSProperties}><Icono d={DADOS[x.dado]} size={18} /></span>)}
        </span>
        <ul className="ih-partes">
          {lineas.map(({ p, t, color }, i) => (
            <li key={i} style={{ '--dc': color } as CSSProperties}>
              <b>{i > 0 ? '+' : ''}{p.formula.replace(/\s+/g, '')}</b>
              {t ? <>{t.icono && <img src={t.icono} alt="" width={20} height={20} draggable={false} />}<span>{t.nombre}</span></> : p.tipo ? <span>{p.tipo}</span> : d.cura ? <span>Curación</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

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

/**
 * El daño de un ataque en poco sitio (la columna de Grupo): «1d8+3» con el icono y el color de su tipo, y detrás los
 * extras que siempre se suman, cada uno con el suyo. El nombre de cada tipo va en el título.
 */
export function DanoCorto({ a, tam = 15 }: { a: { dano: string; tipo?: string; extras?: { dado: string; tipo?: string; condicion?: string }[] }; tam?: number }) {
  const e = estiloDano(a.tipo);
  const extras = (a.extras ?? []).filter((x) => !x.condicion);
  const titulo = [`${a.dano}${e ? ` ${e.nombre.toLowerCase()}` : a.tipo ? ` ${a.tipo}` : ''}`, ...extras.map((x) => `${x.dado}${x.tipo ? ` ${estiloDano(x.tipo)?.nombre.toLowerCase() ?? x.tipo}` : ''}`)].join(' + ');
  return (
    <span className="dano-corto" title={titulo} aria-label={titulo}>
      <span style={e ? { color: e.color } : undefined}>{a.dano}</span><IconoDanoBg3 tipo={a.tipo} tam={tam} />
      {extras.map((x, i) => {
        const ex = estiloDano(x.tipo);
        return <span key={i} className="dano-corto-extra" style={ex ? { color: ex.color } : undefined}>+{x.dado}<IconoDanoBg3 tipo={x.tipo} tam={tam} /></span>;
      })}
    </span>
  );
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
      <Imagen src={e?.icono} alt="" width={18} height={18} draggable={false} siFalla={<span className="sel-dano-hueco" />} />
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

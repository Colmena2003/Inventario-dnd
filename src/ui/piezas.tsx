// Piezas comunes del sistema visual: icono, esquinas de panel, orla, ranura y monedas.

import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cuantos } from '../domain/texto';
import { CLASE_RAREZA } from '../domain/reglas';
import type { Monedas, Objeto } from '../domain/tipos';
import { ESQUINA, ICONOS, UI, type ClaveIcono } from './iconos';

/** Un icono de game-icons.net (viewBox 512×512), relleno con el color del texto. */
export function Icono({ d, size, className = '', style }: { d: string; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" width={size} height={size} className={`ic-juego ${className}`} style={{ ...style, fill: 'currentColor', stroke: 'none' }}>
      <path d={d} />
    </svg>
  );
}

/** Una pantalla que aún no tiene nada: su icono, qué va ahí y, si se puede, el botón para empezar (el mismo de la cabecera). */
export function PantallaVacia({ icono, titulo, children, accion, otra }: { icono: string; titulo: string; children: ReactNode; accion?: { texto: string; hacer: () => void } | false; /** Un segundo camino, menos destacado. */ otra?: { texto: string; hacer: () => void } | false }) {
  return (
    <div className="bib-vacia primera">
      <Icono d={icono} size={56} />
      <h2>{titulo}</h2>
      <p>{children}</p>
      {accion && <button type="button" className="btn pri" onClick={accion.hacer}>{accion.texto}</button>}
      {otra && <button type="button" className="btn sec" onClick={otra.hacer}>{otra.texto}</button>}
    </div>
  );
}

export function BotonMostrarEnRegistro({ nombre, onMostrar }: { nombre: string; onMostrar: () => void }) {
  return (
    <button type="button" className="rs-icono ojo" title="Mostrar en el registro de partida" aria-label={`Enviar ${nombre} al registro`} onClick={onMostrar}>
      <Icono d={UI.ojo} size={15} />
    </button>
  );
}

/** El icono de un tipo de objeto, con el color de su rareza. */
export const IconoObjeto = ({ icono, size }: { icono?: string; size?: number }) => (
  <Icono d={ICONOS[(icono ?? 'bag') as ClaveIcono] ?? ICONOS.bag} size={size} />
);

/** El dibujo de un objeto: su imagen si la tiene; si no, su icono. */
export function ImagenObjeto({ o, alt = '' }: { o?: { imagenUrl?: string; icono?: string }; alt?: string }) {
  return <Imagen src={o?.imagenUrl} alt={alt} siFalla={<IconoObjeto icono={o?.icono} />} />;
}

export function Esquinas({ solo }: { solo?: 'arriba' }) {
  const pos = solo === 'arriba' ? ['tl', 'tr'] : ['tl', 'tr', 'bl', 'br'];
  return (
    <>
      {pos.map((p) => (
        <svg key={p} className={`cn ${p}`} viewBox="0 0 30 30" aria-hidden="true">
          <path d={ESQUINA} />
          <circle cx="10" cy="10" r="1.8" fill="#b89a55" />
        </svg>
      ))}
    </>
  );
}

export function Orla({ ancho = 330 }: { ancho?: number }) {
  return (
    <svg className="orla" viewBox="0 0 330 10" width={ancho} height="10" aria-hidden="true">
      <path d="M20 5h132M178 5h132" stroke="#4d3e25" strokeWidth="1" />
      <path d="M165 1l4 4-4 4-4-4z" fill="#b89a55" />
      <path d="M156 5h2M172 5h2" stroke="#b89a55" strokeWidth="2" />
    </svg>
  );
}

/** Lo que enseña la casilla de una bolsa: cuántos objetos lleva (null si es privada y no se puede ver). */
export type InfoBolsa = { n: number | null; privada?: boolean; coincide?: boolean };

/** Candado pequeño (bolsa privada). */
export const CANDADO = 'M256 40c-62 0-112 50-112 112v56h-40v264h304V208h-40v-56c0-62-50-112-112-112zm0 52c33 0 60 27 60 60v56H196v-56c0-33 27-60 60-60z';

type RanuraProps = HTMLAttributes<HTMLDivElement> & {
  objeto?: Objeto;
  bolsa?: InfoBolsa;
  fantasma?: ClaveIcono;
  extra?: string;
  etiqueta?: string;
  children?: ReactNode;
};

/** Una ranura de inventario o de equipo. Sin objeto, vacía; con `fantasma`, ranura de equipo libre. */
export function Ranura({ objeto, fantasma, extra = '', etiqueta, bolsa, children, ...resto }: RanuraProps) {
  if (!objeto) {
    return (
      <div className={`slot ${fantasma ? 'ghost' : ''} ${extra}`} role="img" aria-label={etiqueta ?? 'Ranura vacía'} {...resto}>
        {fantasma && <IconoObjeto icono={fantasma} />}
        {children}
      </div>
    );
  }
  const nombre = objeto.nombre + (objeto.cantidad > 1 ? ` ×${objeto.cantidad}` : '');
  const c = objeto.contenedor;
  const enBolsa = c ? `${nombre}: bolsa${bolsa?.n != null ? ` con ${cuantos(bolsa.n, 'objeto', 'objetos')}` : bolsa?.privada ? ' privada' : ''}` : nombre;
  const estilo = c?.color ? { ...resto.style, '--bolsa': c.color } as CSSProperties : resto.style;
  return (
    <div className={`slot has ${CLASE_RAREZA[objeto.rareza]} ${c ? 'bolsa' : ''} ${bolsa?.coincide ? 'coincide' : ''} ${extra}`} aria-label={etiqueta ?? enBolsa} {...resto} style={estilo}>
      <ImagenObjeto o={objeto} />
      {objeto.cantidad > 1 && <span className="qty">{objeto.cantidad}</span>}
      {c && bolsa && (
        <span className={`bolsa-n ${bolsa.n === 0 ? 'vacia' : ''}`} aria-hidden="true">
          {bolsa.privada && bolsa.n == null ? <Icono d={CANDADO} /> : bolsa.n}
        </span>
      )}
      {c && bolsa?.privada && bolsa.n != null && <span className="bolsa-candado" aria-hidden="true"><Icono d={CANDADO} /></span>}
      {objeto.requiereSintonizacion && <span className="attm" title={objeto.sintonizado ? 'Sintonizado' : 'Requiere sintonización'} />}
      {children}
    </div>
  );
}

import platino from '../assets/monedas/ppt.webp';
import oro from '../assets/monedas/po.webp';
import electro from '../assets/monedas/pe.webp';
import plata from '../assets/monedas/pp.webp';
import cobre from '../assets/monedas/pc.webp';
import { Imagen } from './Imagen';

/** Las monedas de la app: su rótulo corto y su dibujo (los únicos iconos de moneda que hay; nada de monedas pintadas aparte). */
export const MONEDAS: { k: keyof Monedas; t: string; nombre: string; img: string }[] = [
  { k: 'ppt', t: 'PPT', nombre: 'Platino', img: platino },
  { k: 'po', t: 'PO', nombre: 'Oro', img: oro },
  { k: 'pe', t: 'PE', nombre: 'Electro', img: electro },
  { k: 'pp', t: 'PP', nombre: 'Plata', img: plata },
  { k: 'pc', t: 'PC', nombre: 'Cobre', img: cobre },
];

const MONEDA_DE: Record<keyof Monedas, (typeof MONEDAS)[number]> = Object.fromEntries(MONEDAS.map((m) => [m.k, m])) as never;

/** El icono de una moneda. Sin `tam` mide 1,2 veces el texto que lo rodea. */
export function Moneda({ k, tam, titulo }: { k: keyof Monedas; tam?: number; titulo?: boolean | string; [resto: string]: unknown }) {
  const m = MONEDA_DE[k];
  const nombre = typeof titulo === 'string' ? titulo : titulo === false ? undefined : m.nombre;
  return <img className="moneda" src={m.img} alt={nombre ?? ''} title={nombre} draggable={false} style={tam ? { width: tam, height: tam } : { width: '1.25em', height: '1.25em' }} />;
}

export { fmtNum, fmtKg as fmt1 } from '../domain/reglas';
/** «Aurora Rosalinda» → «AR»; un número va entero, que «Lobo 1» y «Lobo 12» no se confundan. */
export const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => (/^\d+$/.test(p) ? p : p[0])).join('').toUpperCase();

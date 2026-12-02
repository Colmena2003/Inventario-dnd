// El token de un personaje o una criatura, el mismo en todas partes (el grupo, la iniciativa, la barra de mano, el
// tablero y la vista ampliada): la imagen de SU TOKEN, la que trae el jugador con su propio marco (no es el retrato),
// entera y sin deformar, a la medida de cada sitio. Encima, el velo rojo de la vida que le falta (recortado a la forma
// de la imagen), la cifra y la CA en un escudo. Sin imagen de token, un disco de latón con sus iniciales.
// Qué se ve de la vida lo decide `modoVida` (domain/vidaToken.ts, preparado para el ajuste del Máster) y la CA, si se
// pasa o no.

import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Afiliacion } from '../domain/hudMesa';
import { vidaDelToken, type ModoVida } from '../domain/vidaToken';
import { estadoVida } from './vidaCombate';

export interface PropsToken {
  nombre: string;
  /** La imagen del token (`tokenUrl`), nunca el retrato. */
  token?: string;
  /** El color de quien lo lleva: tiñe el disco cuando no hay imagen de token. */
  color?: string;
  /** Lado en píxeles de diseño (el del lado más corto si se dan `ancho` y `alto`): mide la CA, la cifra y el aro. */
  tam?: number;
  /**
   * Ancho y alto en píxeles, si no es cuadrado (una ficha de 5 × 10 pies en el mapa). La imagen se estira para
   * llenarlo y el disco se hace óvalo; la CA y la cifra siguen midiéndose con `tam`, así no se deforman.
   */
  ancho?: number;
  alto?: number;
  /** La imagen llena todo su hueco (en el mapa), en vez de encajarse entera dentro. */
  llena?: boolean;
  /** Grados que gira la imagen (o el disco); la cifra de la vida y la CA no giran. */
  giro?: number;
  pv: number;
  max: number;
  temp?: number;
  modoVida: ModoVida;
  /** Sin dato o sin permiso para verla, no se pasa y no sale el escudo. */
  ca?: number;
  /** De qué lado está (domain/hudMesa.ts): tiñe el aro del disco; con imagen, nada la tapa (el color va fuera). */
  bando?: Afiliacion;
  /** Le toca: se ilumina. */
  turno?: boolean;
  caido?: boolean;
  /** Elegido (el Máster, para enseñarlo con Mayús + Z). */
  seleccionado?: boolean;
  /** Para encontrarlo (Mayús + Z enseña el que está debajo del ratón). */
  actorId?: string;
  /** Una moneda pequeña arriba a la izquierda (en la iniciativa, su tirada). */
  marca?: ReactNode;
  className?: string;
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export function Token({ nombre, token, color, tam = 64, ancho, alto, llena, giro, pv, max, temp = 0, modoVida, ca, bando = 'aliado', turno, caido, seleccionado, actorId, marca, className = '' }: PropsToken) {
  const v = vidaDelToken(modoVida, pv, max, temp);
  const id = useId();
  const vida = modoVida === 'cifras' ? `${Math.max(0, pv)} de ${max} PV${v.extra ? `, ${v.extra} temporales` : ''}` : modoVida === 'barra' ? estadoVida(pv, max).texto : '';
  const etiqueta = [nombre, vida, ca !== undefined ? `CA ${ca}` : ''].filter(Boolean).join(' · ');
  const estilo = {
    '--t': `${tam}px`, '--tint': color ?? '#6a3a2a', ...(token ? { '--img': `url("${token}")` } : {}),
    ...(giro ? { '--giro': `${giro}deg` } : {}),
    ...(ancho ? { '--tw': `${ancho}px` } : {}), ...(alto ? { '--th': `${alto}px` } : {}),
  } as CSSProperties;
  const clases = ['token', bando, token ? 'con-imagen' : 'disco', llena ? 'llena' : '', turno ? 'turno' : '', caido ? 'caido' : '', seleccionado ? 'sel' : '', v.tono ?? '', className].filter(Boolean).join(' ');
  return (
    <span className={clases} style={estilo} role="img" aria-label={etiqueta} data-actor={actorId}>
      <span className="token-cuerpo">
        {token ? <img className="token-img" src={token} alt="" draggable={false} /> : <span className="token-ini">{iniciales(nombre)}</span>}
        {v.perdida !== null && v.perdida > 0 && <span className="token-velo" style={{ "--p": v.perdida } as CSSProperties} />}
      </span>
      {/* Fuera del cuerpo, que es lo que gira: la cifra se queda siempre derecha */}
      {v.cifra && <span className="token-cifra">{v.cifra}{v.extra > 0 && <small>({v.extra})</small>}</span>}
      {ca !== undefined && (
        <span className="token-ca" aria-hidden="true">
          <svg viewBox="0 0 40 46">
            <defs>
              <linearGradient id={`${id}-acero`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#6d6a64" /><stop offset=".45" stopColor="#3b3935" /><stop offset="1" stopColor="#1b1a18" />
              </linearGradient>
              <linearGradient id={`${id}-laton`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f3dc9a" /><stop offset=".5" stopColor="#b8954f" /><stop offset="1" stopColor="#6f5527" />
              </linearGradient>
            </defs>
            <path d="M20 2 L37 7 V20 C37 32 29.5 40 20 44 C10.5 40 3 32 3 20 V7 Z" fill={`url(#${id}-acero)`} stroke={`url(#${id}-laton)`} strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M20 6.5 L33 10.3 V20 C33 29.6 27.4 36 20 39.4 C12.6 36 7 29.6 7 20 V10.3 Z" fill="none" stroke="#0b0907" strokeOpacity=".7" strokeWidth="1" />
            <path d="M8 9.5 L20 6 L32 9.5" fill="none" stroke="#f6e2a8" strokeOpacity=".35" strokeWidth="1" />
          </svg>
          <b>{ca}</b>
        </span>
      )}
      {marca !== undefined && <span className="token-marca" aria-hidden="true">{marca}</span>}
    </span>
  );
}

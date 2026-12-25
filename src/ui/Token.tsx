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
import { useImagen } from './Imagen';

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
  /** El escudo lo pinta otro (el mapa, en su capa de encima): aquí solo va en la etiqueta. */
  sinEscudo?: boolean;
  /** De qué lado está (domain/hudMesa.ts): tiñe el aro del disco; con imagen, nada la tapa (el color va fuera). */
  bando?: Afiliacion;
  /** Le toca: se ilumina. */
  turno?: boolean;
  caido?: boolean;
  /** A 0 PV: tirando salvaciones de muerte (late), estable o muerto (calavera). */
  muerte?: 'cayendo' | 'estable' | 'muerto';
  /** Elegido: un contorno que sigue la forma de su imagen, sea la que sea (token.css, `.sel`). */
  seleccionado?: boolean;
  /** Para encontrarlo (Mayús + Z enseña el que está debajo del ratón). */
  actorId?: string;
  /** Una moneda pequeña arriba a la izquierda (en la iniciativa, su tirada). */
  marca?: ReactNode;
  className?: string;
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export function Token({ nombre, token: imagen, color, tam = 64, ancho, alto, llena, giro, pv, max, temp = 0, modoVida, ca, sinEscudo, bando = 'aliado', turno, caido, muerte, seleccionado, actorId, marca, className = '' }: PropsToken) {
  // Si su imagen no se puede bajar, el disco con la inicial, como si no la tuviera
  const [token, alFallar] = useImagen(imagen);
  const v = vidaDelToken(modoVida, pv, max, temp);
  const vida = modoVida === 'cifras' ? `${Math.max(0, pv)} de ${max} PV${v.extra ? `, ${v.extra} temporales` : ''}` : modoVida === 'barra' ? estadoVida(pv, max).texto : '';
  const etiqueta = [nombre, vida, ca !== undefined ? `CA ${ca}` : ''].filter(Boolean).join(' · ');
  const estilo = {
    '--t': `${tam}px`, '--tint': color ?? '#6a3a2a', ...(token ? { '--img': `url("${token}")` } : {}),
    ...(giro ? { '--giro': `${giro}deg` } : {}),
    ...(ancho ? { '--tw': `${ancho}px` } : {}), ...(alto ? { '--th': `${alto}px` } : {}),
  } as CSSProperties;
  const clases = ['token', bando, token ? 'con-imagen' : 'disco', llena ? 'llena' : '', turno ? 'turno' : '', caido ? 'caido' : '', muerte ?? '', seleccionado ? 'sel' : '', v.tono ?? '', className].filter(Boolean).join(' ');
  return (
    <span className={clases} style={estilo} role="img" aria-label={etiqueta} data-actor={actorId}>
      <span className="token-cuerpo">
        {token ? <img className="token-img" src={token} alt="" draggable={false} onError={alFallar} /> : <span className="token-ini">{iniciales(nombre)}</span>}
        {v.perdida !== null && v.perdida > 0 && <span className="token-velo" style={{ "--p": v.perdida } as CSSProperties} />}
      </span>
      {muerte && (
        <span className={`token-muerte ${muerte}`} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            {muerte === 'muerto'
              ? <path d="M12 2.5c-5 0-8 3.4-8 7.6 0 2.7 1.3 4.4 3 5.4V19c0 .8.6 1.4 1.4 1.4h7.2c.8 0 1.4-.6 1.4-1.4v-3.5c1.7-1 3-2.7 3-5.4 0-4.2-3-7.6-8-7.6zM8.8 13.4a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zm6.4 0a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM10 20.4v-2.2M14 20.4v-2.2M12 16.2l-1 1.4h2z" />
              : <path d="M12 21s-7.5-4.6-9.3-9.4C1.4 8 3.6 4.5 7.2 4.5c2 0 3.4 1.1 4.8 2.7 1.4-1.6 2.8-2.7 4.8-2.7 3.6 0 5.8 3.5 4.5 7.1C19.5 16.4 12 21 12 21z" />}
          </svg>
        </span>
      )}
      {/* Fuera del cuerpo, que es lo que gira: la cifra se queda siempre derecha */}
      {v.cifra && <span className={`token-cifra${String(v.cifra).length > 5 ? ' larga' : ''}`}>{v.cifra}{v.extra > 0 && <small>({v.extra})</small>}</span>}
      {ca !== undefined && !sinEscudo && <EscudoCa ca={ca} />}
      {marca !== undefined && <span className="token-marca" aria-hidden="true">{marca}</span>}
    </span>
  );
}

/** El escudo de la CA. Se mide con --t: dentro del token o, en el mapa, en la capa que va encima de las fichas vecinas. */
export function EscudoCa({ ca }: { ca: number }) {
  const id = useId();
  return (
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
  );
}

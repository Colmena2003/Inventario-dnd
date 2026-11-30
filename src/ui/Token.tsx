// El token de un personaje o una criatura, el mismo en todas partes (el grupo, la iniciativa, la barra de mano y, cuando
// llegue, el tablero): un retrato redondo con aro de latón donde va integrada la vida (una capa roja translúcida que sube
// desde abajo hasta la parte de vida que queda, con la cifra dentro) y la CA en un escudo engarzado en el borde.
// Solo cambia el tamaño (`tam`) y lo que se enseña: qué se ve de la vida lo decide `modoVida` (domain/vidaToken.ts,
// preparado para que el Máster lo elija en los ajustes de la mesa) y la CA, si se pasa o no.

import { useId, type CSSProperties, type ReactNode } from 'react';
import { vidaDelToken, type ModoVida } from '../domain/vidaToken';
import { estadoVida } from './vidaCombate';

export interface PropsToken {
  nombre: string;
  imagen?: string;
  /** El color de quien lo lleva (el del personaje): tiñe el fondo cuando no hay retrato. */
  color?: string;
  /** Diámetro en píxeles de diseño. */
  tam?: number;
  pv: number;
  max: number;
  temp?: number;
  modoVida: ModoVida;
  /** Sin dato o sin permiso para verla, no se pasa y no sale el escudo. */
  ca?: number;
  bando?: 'aliado' | 'enemigo';
  /** Le toca: el aro se enciende. */
  turno?: boolean;
  caido?: boolean;
  /** Una moneda pequeña arriba a la izquierda (en la iniciativa, su tirada). */
  marca?: ReactNode;
  className?: string;
}

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export function Token({ nombre, imagen, color, tam = 64, pv, max, temp = 0, modoVida, ca, bando = 'aliado', turno, caido, marca, className = '' }: PropsToken) {
  const v = vidaDelToken(modoVida, pv, max, temp);
  const id = useId();
  const vida = modoVida === 'cifras' ? `${Math.max(0, pv)} de ${max} PV${v.extra ? `, ${v.extra} temporales` : ''}` : modoVida === 'barra' ? estadoVida(pv, max).texto : '';
  const etiqueta = [nombre, vida, ca !== undefined ? `CA ${ca}` : ''].filter(Boolean).join(' · ');
  const estilo = { '--t': `${tam}px`, '--tint': color ?? '#6a3a2a' } as CSSProperties;
  return (
    <span className={`token ${bando} ${turno ? 'turno' : ''} ${caido ? 'caido' : ''} ${v.tono ?? ''} ${className}`} style={estilo} role="img" aria-label={etiqueta}>
      <span className="token-disco">
        {imagen ? <img src={imagen} alt="" draggable={false} /> : <span className="token-ini">{iniciales(nombre)}</span>}
        {v.capa !== null && <span className="token-capa" style={{ height: `${v.capa * 100}%` }} />}
        {v.temporales > 0 && <span className="token-temp" style={{ bottom: `${(v.capa ?? 0) * 100}%`, height: `${v.temporales * 100}%` }} />}
        {v.cifra && <span className="token-cifra">{v.cifra}{v.extra > 0 && <small>({v.extra})</small>}</span>}
      </span>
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

// Iconos de línea de la columna izquierda de «Individual» (viewBox 24×24), los del diseño de esa ficha.
// Son de Lucide (lucide.dev, licencia ISC). El resto de la app sigue con los de game-icons.net (iconos.ts).

import { tipoDano } from '../domain/actor';
import { danoEnTexto, estiloDano } from './danoBg3';
import { TIPOS_DANO } from './vidaCombate';

export const LINEA = {
  alerta: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3 M12 9v4 M12 17h.01',
  biohazard: 'M14 11.9a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M6.7 3.4c-.9 2.5 0 5.2 2.2 6.7C6.5 9 3.7 9.6 2 11.6 M8.9 10.1l1.4.8 M17.3 3.4c.9 2.5 0 5.2-2.2 6.7 2.4-1.2 5.2-.6 6.9 1.5 M15.1 10.1l-1.4.8 M16.7 20.8c-2.6-.4-4.6-2.6-4.7-5.3-.2 2.6-2.1 4.8-4.7 5.2 M12 13.9v1.6 M13.5 5.4c-1-.2-2-.2-3 0 M17 16.4c.7-.7 1.2-1.6 1.5-2.5 M5.5 13.9c.3.9.8 1.8 1.5 2.5',
  bloqueo: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M4.929 4.929 19.07 19.071',
  candado: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M7 11V7a5 5 0 0 1 10 0v4',
  caer: 'M12 17V3 M6 11l6 6 6-6 M19 21H5',
  calavera: 'M12.5 17l-.5-1-.5 1h1z M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z M9 12h.01 M15 12h.01',
  cerrarOjo: 'M15 18l-.722-3.25 M2 8a10.645 10.645 0 0 0 20 0 M20 15l-1.726-2.05 M4 15l1.726-2.05 M9 18l.722-3.25',
  check: 'M20 6 9 17l-5-5',
  chispa: 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z',
  chispas: 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z M20 3v4 M22 5h-4 M4 17v2 M5 18H3',
  corazon: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  cruz: 'M18 6 6 18 M6 6l12 12',
  enlace: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  escudo: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
  escudoAlerta: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z M12 8v4 M12 16h.01',
  estrella: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z',
  fantasma: 'M9 10h.01 M15 10h.01 M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z',
  gota: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z',
  lapiz: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z M15 5l4 4',
  llama: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  luna: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  mas: 'M5 12h14 M12 5v14',
  menos: 'M5 12h14',
  montana: 'm8 3 4 8 5-5 5 15H2L8 3z',
  nieve: 'M12 2v20 M3.34 7l17.32 10 M20.66 7 3.34 17 M12 6 9.5 3.5 M12 6l2.5-2.5 M12 18l-2.5 2.5 M12 18l2.5 2.5',
  ojo: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  ojoTachado: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49 M14.084 14.158a3 3 0 0 1-4.242-4.242 M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143 M2 2l20 20',
  rayo: 'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z',
  sinSonido: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z M22 9l-6 6 M16 9l6 6',
  sol: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41',
  tienda: 'M3.5 21 14 3 M20.5 21 10 3 M15.5 21 12 15l-3.5 6 M2 21h20',
} as const;

export function IconoLinea({ d, size = 14, className = '' }: { d: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`fx-ic ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** Icono y color de la etiqueta de una resistencia, según el tipo de daño que nombre su texto. */
const TIPOS_DANO_FICHA: [RegExp, string, string][] = [
  [/fuego/i, LINEA.llama, 'fuego'], [/trueno/i, LINEA.rayo, 'trueno'], [/rayo|rel[aá]mpago|el[eé]ctric/i, LINEA.rayo, 'rayo'], [/fr[ií]o/i, LINEA.nieve, 'frio'],
  [/[aá]cido/i, LINEA.gota, 'acido'], [/veneno/i, LINEA.biohazard, 'veneno'], [/necr[oó]tico/i, LINEA.calavera, 'necrotico'],
  [/radiante/i, LINEA.sol, 'radiante'], [/ps[ií]quico/i, LINEA.ojo, 'psiquico'], [/fuerza/i, LINEA.chispas, 'fuerza'],
];

export function iconoDano(texto: string): { d: string; tipo: string } {
  const t = TIPOS_DANO_FICHA.find(([re]) => re.test(texto));
  return t ? { d: t[1], tipo: t[2] } : { d: LINEA.escudo, tipo: 'fisico' };
}

/**
 * Nombre, icono y color de un tipo de daño («relámpago», «Lightning» → Relámpago, con el color de las resistencias de
 * la ficha). Los físicos no llevan color: el de los dados de quien tira.
 */
export function estiloTipoDano(tipo?: string): { nombre: string; color: string | null; d: string | null; icono: string | null } {
  const k = tipoDano(tipo);
  const nombre = TIPOS_DANO.find(([x]) => x === k)?.[1] ?? (tipo ? tipo.charAt(0).toLocaleUpperCase('es') + tipo.slice(1) : 'Sin tipo');
  const ic = iconoDano(nombre);
  const icono = estiloDano(tipo)?.icono ?? null;
  return ic.tipo === 'fisico' ? { nombre, color: null, d: null, icono } : { nombre, color: ic.tipo, d: ic.d, icono };
}

/**
 * Color de los dados 3D de cada tipo de daño (el mismo tono que .tjd-* en chat.css, algo más hondo para que el número
 * se lea en la cara). Los físicos no están: ruedan con el color de quien tira.
 */
export const COLOR_DADO_DANO: Record<string, string> = {
  fuego: '#c94800', trueno: '#73399e', rayo: '#2b57ad', frio: '#2b82ad', acido: '#6c9500',
  veneno: '#3a9e00', necrotico: '#369544', radiante: '#ad9000', psiquico: '#ad6590', fuerza: '#ad2b2b',
};

/** Icono de la etiqueta de un efecto: el suyo si se reconoce por el nombre; si no, la chispa del diseño. */
export function iconoEfecto(nombre: string): { d: string; ambar: boolean } {
  if (/resisten|protecci[oó]n contra/i.test(nombre)) return { d: LINEA.llama, ambar: true };
  if (/acelerar|prisa|velocidad|rayo/i.test(nombre)) return { d: LINEA.rayo, ambar: false };
  if (/ayuda|escudo|armadura|protec|piel/i.test(nombre)) return { d: LINEA.escudo, ambar: false };
  return { d: LINEA.chispa, ambar: false };
}

/**
 * El icono del tipo de daño que nombra un texto (una resistencia, una etiqueta): el de BG3 si lo hay; si no, el de
 * línea `d` de siempre.
 */
export function IconoDanoTexto({ texto, d, size = 14, className = '' }: { texto: string; d: string; size?: number; className?: string }) {
  const ic = danoEnTexto(texto)?.icono;
  return ic ? <img src={ic} alt="" width={size + 4} height={size + 4} className={`fx-ic ic-dano ${className}`} draggable={false} /> : <IconoLinea d={d} size={size} className={className} />;
}

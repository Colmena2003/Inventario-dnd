// El reloj de la campaña (docs/vtt/ANALISIS.md, A2.5 y A4.4): un único reloj para toda la mesa, en segundos desde el
// principio del día 1. Avanza solo con lo que hace pasar el tiempo: «Pasa el tiempo» (efectos, hambre), los descansos
// (corto, 1 hora; largo, 8) y las rondas de combate (6 segundos). El DM lo puede poner en el día y la hora que quiera.
// Va en su propia fila de la party (`reloj`), que puede cambiar cualquiera que juegue: los jugadores también descansan.

import type { Estado } from './tipos';

export const DIA = 24 * 3600;
/** Si la campaña aún no tiene reloj, empieza el día 1 a las 8 de la mañana. */
export const INICIO = 8 * 3600;

export const segundosDe = (e: Pick<Estado, 'reloj'>) => e.reloj?.segundos ?? INICIO;

export type Franja = 'madrugada' | 'mañana' | 'tarde' | 'noche';

/** «Día 3 · 14:20» y la franja del día (para el icono y, con el tablero, la luz de la escena). */
export function leerReloj(segundos: number): { dia: number; hora: number; minuto: number; texto: string; franja: Franja } {
  const s = Math.max(0, Math.floor(segundos));
  const dia = Math.floor(s / DIA) + 1;
  const enDia = s % DIA;
  const hora = Math.floor(enDia / 3600), minuto = Math.floor((enDia % 3600) / 60);
  const franja: Franja = hora < 6 ? 'madrugada' : hora < 13 ? 'mañana' : hora < 20 ? 'tarde' : 'noche';
  return { dia, hora, minuto, texto: `Día ${dia} · ${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`, franja };
}

/** Hace pasar el tiempo en el reloj (no baja de 0). */
export function avanzarReloj<E extends Pick<Estado, 'reloj'>>(e: E, segundos: number): E {
  if (!segundos) return e;
  return { ...e, reloj: { segundos: Math.max(0, segundosDe(e) + Math.floor(segundos)) } };
}

/** El DM lo pone en un día y una hora. */
export function fijarReloj<E extends Pick<Estado, 'reloj'>>(e: E, dia: number, hora: number, minuto = 0): E {
  const d = Math.max(1, Math.floor(dia)), h = Math.max(0, Math.min(23, Math.floor(hora))), m = Math.max(0, Math.min(59, Math.floor(minuto)));
  return { ...e, reloj: { segundos: (d - 1) * DIA + h * 3600 + m * 60 } };
}

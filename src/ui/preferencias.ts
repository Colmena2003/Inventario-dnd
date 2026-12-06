// Preferencias de cada navegador que no viajan a la party: se guardan en localStorage y se pueden leer desde
// cualquier componente con su hook, que se entera al momento cuando cambian en Ajustes.

import { useSyncExternalStore } from 'react';

const CLAVE_ANIMACIONES = 'cofre:animaciones';

function leerBooleano(clave: string, defecto: boolean) {
  try { const x = JSON.parse(localStorage.getItem(clave) ?? 'null'); return typeof x === 'boolean' ? x : defecto; } catch { return defecto; }
}

let animaciones = leerBooleano(CLAVE_ANIMACIONES, true);
const oyentes = new Set<() => void>();
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

/** ¿Salen las animaciones (crítico y pifia en medio de la pantalla, cifras de daño y estallidos en el tablero)? Por defecto, sí. */
export const animacionesActivas = () => animaciones;

export function useAnimaciones() {
  return useSyncExternalStore(suscribir, animacionesActivas);
}

export function cambiarAnimaciones(si: boolean) {
  animaciones = si;
  try { localStorage.setItem(CLAVE_ANIMACIONES, JSON.stringify(si)); } catch { /* se pierde al recargar */ }
  oyentes.forEach((f) => f());
}

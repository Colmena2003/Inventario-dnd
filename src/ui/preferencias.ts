// Preferencias de cada navegador que no viajan a la party: se guardan en localStorage y se pueden leer desde
// cualquier componente con su hook, que se entera al momento cuando cambian en Ajustes.

import { useSyncExternalStore } from 'react';

const CLAVE_ANIMACIONES = 'cofre:animaciones';

function leerBooleano(clave: string, defecto: boolean) {
  try { const x = JSON.parse(localStorage.getItem(clave) ?? 'null'); return typeof x === 'boolean' ? x : defecto; } catch { return defecto; }
}

const CLAVE_RITMO = 'cofre:dados-ritmo';
export type RitmoDados = 'normal' | 'rapido' | 'sin';
export const RITMOS_DADOS: { id: RitmoDados; texto: string; ayuda: string }[] = [
  { id: 'normal', texto: 'Normal', ayuda: 'Los dados ruedan por la mesa' },
  { id: 'rapido', texto: 'Rápido', ayuda: 'Ruedan el doble de deprisa y el resultado se quita antes' },
  { id: 'sin', texto: 'Al momento', ayuda: 'Sin dados: sale el resultado directamente' },
];
const leerRitmo = (): RitmoDados => {
  try { const x = localStorage.getItem(CLAVE_RITMO); return RITMOS_DADOS.some((r) => r.id === x) ? (x as RitmoDados) : 'normal'; } catch { return 'normal'; }
};
let ritmo = leerRitmo();

let animaciones = leerBooleano(CLAVE_ANIMACIONES, true);
const oyentes = new Set<() => void>();
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

// Se cambia en una ventana y vale en la otra (jugar en dos pantallas)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CLAVE_RITMO) ritmo = leerRitmo();
    else if (e.key === CLAVE_ANIMACIONES) animaciones = leerBooleano(CLAVE_ANIMACIONES, true);
    else return;
    oyentes.forEach((f) => f());
  });
}

/** Lo deprisa que caen los dados en este navegador. */
export const ritmoDados = () => ritmo;
export const useRitmoDados = () => useSyncExternalStore(suscribir, ritmoDados);
export function cambiarRitmoDados(r: RitmoDados) {
  ritmo = r;
  try { localStorage.setItem(CLAVE_RITMO, r); } catch { /* se pierde al recargar */ }
  oyentes.forEach((f) => f());
}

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

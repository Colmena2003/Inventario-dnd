// Las hojas de personaje abiertas sobre el tablero (domain/ventanasHoja.ts), por campaña y en este navegador. Va fuera de
// React para que mover una ventana solo pinte esa ventana, no la Mesa entera. Lo mira ui/mesa/HojasMesa.tsx.

import { useSyncExternalStore } from 'react';
import { leerHojas, SIN_HOJAS, type HojasAbiertas } from '../domain/ventanasHoja';

const clave = (campana: string) => `cofre:hojas-mesa:${campana}`;
/** Al arrastrar llegan decenas de cambios por segundo: se guarda cuando paran. */
const ESPERA_GUARDAR = 300;

let campana: string | null = null;
let actual: HojasAbiertas = SIN_HOJAS;
let espera: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();

function guardar() {
  clearTimeout(espera);
  espera = undefined;
  if (!campana) return;
  try { localStorage.setItem(clave(campana), JSON.stringify(actual)); } catch { /* solo se pierde al recargar */ }
}
// Recargar justo después de soltarla no pierde dónde ha quedado
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (espera) guardar(); });

/** Pasa a las hojas de esa campaña: ninguna abierta y cada una con el sitio que tenía. */
export function hojasDeCampana(id: string | null) {
  if (id === campana) return;
  if (espera) guardar();
  campana = id;
  let texto: string | null = null;
  if (id) try { texto = localStorage.getItem(clave(id)); } catch { /* sin memoria: sitios de siempre */ }
  actual = leerHojas(texto);
  oyentes.forEach((f) => f());
}

export function cambiarHojas(f: (s: HojasAbiertas) => HojasAbiertas) {
  const nuevo = f(actual);
  if (nuevo === actual) return;
  actual = nuevo;
  clearTimeout(espera);
  espera = setTimeout(guardar, ESPERA_GUARDAR);
  oyentes.forEach((g) => g());
}

const leer = () => actual;
export const useHojas = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, leer, leer);

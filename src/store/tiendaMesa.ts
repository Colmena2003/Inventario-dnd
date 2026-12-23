// Qué tienda está abierta encima de la Mesa (mesa/TiendaEnMesa.tsx): la abre un clic en su vendedor del mapa o el aviso
// de un trueque. Va aparte de React porque quien la abre está dentro del mapa y la ventana, fuera: si colgara de él, sus
// clics llegarían al mapa.
import { useSyncExternalStore } from 'react';

export interface TiendaAbierta { id: string; trueque: boolean }

let abierta: TiendaAbierta | null = null;
const oyentes = new Set<() => void>();
const poner = (x: TiendaAbierta | null) => { abierta = x; oyentes.forEach((f) => f()); };

export const abrirTiendaMesa = (id: string, trueque = false) => poner({ id, trueque });
export const cerrarTiendaMesa = () => poner(null);
export const useTiendaMesa = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => abierta);

// La tienda que se está viendo ahora (Tiendas.tsx la pone): la ventanita de tratos en directo (TratoEnDirecto.tsx) no
// enseña los de esa tienda, que ya están en su apartado «Negociar».
import { useSyncExternalStore } from 'react';

let actual: string | null = null;
const oyentes = new Set<() => void>();

export function ponerTiendaEnPantalla(id: string | null) {
  if (actual === id) return;
  actual = id;
  oyentes.forEach((f) => f());
}

export const useTiendaEnPantalla = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => actual);

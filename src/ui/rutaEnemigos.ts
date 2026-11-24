import { useSyncExternalStore } from 'react';
import type { Rol } from '../domain/roles';
import type { Sincronizacion } from '../store/sesion';

export function accesoEnemigos(rol: Rol | null, sync: Pick<Sincronizacion, 'activa' | 'codigo' | 'cuentas'>) {
  return !!sync.codigo && sync.activa?.id === sync.codigo && !sync.activa.local
    && rol?.tipo === 'dm' && sync.cuentas?.esDm === true && sync.cuentas.rol?.tipo === 'dm';
}

function leer() {
  const ruta = /^#\/?enemigos(?:\/([^/]*))?$/.exec(window.location.hash);
  return ruta ? ruta[1] ?? '' : null;
}
function suscribir(f: () => void) {
  window.addEventListener('hashchange', f);
  window.addEventListener('popstate', f);
  return () => { window.removeEventListener('hashchange', f); window.removeEventListener('popstate', f); };
}
export const useRutaEnemigos = () => useSyncExternalStore(suscribir, leer);

export function irAEnemigos(id = '') { window.location.hash = id ? 'enemigos/' + id : 'enemigos'; }

export function salirDeEnemigos() {
  if (leer() === null) return;
  window.history.pushState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new Event('hashchange'));
}

// Exportar e importar una campaña (docs/vtt/ANALISIS.md, A4.7): una copia de seguridad en un archivo JSON con todo su
// estado. Importarla crea siempre una campaña nueva («… (copia)»), nunca pisa una que ya exista. Las imágenes van como
// enlaces (las de una campaña compartida siguen en su almacenamiento): la copia no las lleva dentro.
// Ojo: con la campaña en tablas, el DM no recibe lo de dentro de las bolsas privadas de los jugadores, así que su copia
// tampoco lo lleva (como no lo ve en su pantalla).

import type { Estado } from './tipos';

export const FORMATO_COPIA = 'cofre-campana';
export const VERSION_COPIA = 1;

export interface Copia {
  formato: typeof FORMATO_COPIA;
  version: number;
  /** Cuándo se hizo (ms). */
  exportada: number;
  estado: Estado;
}

/** El texto del archivo. */
export function exportarCampana(e: Estado, ahora = Date.now()): string {
  const copia: Copia = { formato: FORMATO_COPIA, version: VERSION_COPIA, exportada: ahora, estado: e };
  return JSON.stringify(copia, null, 1);
}

/** Nombre del archivo: «cofre-la-mina-perdida-2026-11-22.json». */
export function nombreArchivo(e: Estado, ahora = Date.now()): string {
  const base = e.party.nombre.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'campana';
  return `cofre-${base}-${new Date(ahora).toISOString().slice(0, 10)}.json`;
}

const esLista = (x: unknown) => Array.isArray(x);

/**
 * Lee un archivo de copia. Devuelve el estado (aún sin migrar: eso lo hace quien la abre, como con cualquier campaña
 * guardada) con el nombre cambiado a «… (copia)», o el motivo si no vale. Admite también el estado suelto (un JSON
 * de antes de este formato).
 */
export function leerCopia(texto: string): { ok: true; estado: Estado; exportada?: number } | { ok: false; motivo: string } {
  let x: unknown;
  try { x = JSON.parse(texto); } catch { return { ok: false, motivo: 'El archivo no es un JSON válido' }; }
  const c = x as Partial<Copia> & Partial<Estado>;
  const e = (c?.formato === FORMATO_COPIA ? c.estado : c) as Partial<Estado> | undefined;
  if (c?.formato === FORMATO_COPIA && (c.version ?? 0) > VERSION_COPIA) return { ok: false, motivo: 'La copia es de una versión más nueva de la app: recarga la página' };
  if (!e || typeof e !== 'object' || !e.party || typeof e.party.nombre !== 'string' || !esLista(e.personajes) || !esLista(e.objetos)) {
    return { ok: false, motivo: 'No es una copia de una campaña del Cofre' };
  }
  const estado = { ...e, movimientos: e.movimientos ?? [], party: { ...e.party, nombre: `${e.party.nombre.trim()} (copia)`.slice(0, 80) } } as Estado;
  // El combate en marcha no se trae: la copia empieza tranquila
  delete estado.encuentro;
  return { ok: true, estado, ...(c.exportada ? { exportada: c.exportada } : {}) };
}

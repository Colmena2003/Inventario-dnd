// Plantillas de tienda (C-7, tercera vuelta): el Máster guarda una tienda montada para volver a montarla en otro sitio o
// en otra campaña. Se guardan en este navegador (son del Máster, no de la campaña) y se pueden pasar a un archivo.
import type { DatosTienda } from '../../domain/accionesTiendas';
import type { Tienda } from '../../domain/tiendas';

export interface Plantilla { id: string; nombre: string; guardada: number; datos: DatosTienda }
const CLAVE = 'cofre:plantillas-tienda';

export function leerPlantillas(): Plantilla[] {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as Plantilla[]; } catch { return []; }
}
const escribir = (l: Plantilla[]) => localStorage.setItem(CLAVE, JSON.stringify(l.slice(0, 50)));

/** Lo que se lleva una plantilla: todo menos lo de esta campaña (quién la ve, los fondos que le quedan, el día). */
export function datosPlantilla(t: Tienda): DatosTienda {
  const { id: _i, creada: _c, actualizada: _a, abierta: _ab, abiertaPara: _p, descuentosPj: _d, diaRepuesto: _r, ...resto } = t;
  return { ...resto, articulos: t.articulos.map((a) => ({ ...a, ...(a.inicial != null ? { quedan: a.inicial } : {}) })) };
}

export function guardarPlantilla(t: Tienda): Plantilla {
  const p: Plantilla = { id: crypto.randomUUID(), nombre: t.nombre, guardada: Date.now(), datos: datosPlantilla(t) };
  escribir([p, ...leerPlantillas().filter((x) => x.nombre !== p.nombre)]);
  return p;
}

export const borrarPlantilla = (id: string) => escribir(leerPlantillas().filter((x) => x.id !== id));

/** Una plantilla con ids nuevos en sus artículos y servicios (las fichas maestras se buscan o crean al guardar). */
export function desdePlantilla(d: DatosTienda): DatosTienda {
  const nuevoId = () => crypto.randomUUID();
  return {
    ...d,
    articulos: d.articulos.map((a) => ({ ...a, id: nuevoId() })),
    ...(d.ocultos ? { ocultos: d.ocultos.map((a) => ({ ...a, id: nuevoId() })) } : {}),
    ...(d.servicios ? { servicios: d.servicios.map((s) => ({ ...s, id: nuevoId() })) } : {}),
  };
}

export function exportar(t: Tienda) {
  const blob = new Blob([JSON.stringify({ tipo: 'plantilla-tienda', version: 1, datos: datosPlantilla(t) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${t.nombre.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'tienda'}.tienda.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importar(f: File): Promise<DatosTienda> {
  const j = JSON.parse(await f.text()) as { tipo?: string; datos?: DatosTienda };
  if (j.tipo !== 'plantilla-tienda' || !j.datos?.nombre || !Array.isArray(j.datos.articulos)) throw new Error('Ese archivo no es una plantilla de tienda');
  return j.datos;
}

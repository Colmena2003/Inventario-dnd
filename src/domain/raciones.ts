// Las raciones del compendio son comida (decisión D3 de la dueña, 2026-12-26): 4 puntos de saciedad por ración en la escala
// de la casa (0 a SACIEDAD_MAX = 7). 5etools las trae como equipo de aventurero («Rations (1 day)» en 2014, «Rations» en
// 2024) y la Despensa decía «No hay comida» con diez en la mochila. Los JSON del compendio son generados y regenerarlos
// necesita fuentes/5etools: se corrige al leer, aquí, en un solo sitio para todo lo que llega del compendio
// (data/compendio/index.ts: creador, tiendas, Biblioteca del Máster, paquetes) y para lo ya guardado (objetos.ts, `migrar`:
// inventarios, biblioteca de la party y artículos de las tiendas). Puro.

import type { EntradaCompendio, EntradaObjeto } from './compendio';
import { norm } from './texto';
import type { DatosFicha, Estado } from './tipos';

/** [casera] Puntos de saciedad que da una ración (D3). */
export const SACIEDAD_RACION = 4;

/** «Rations» (2024) o «Rations (1 day)» (2014), como las nombra el compendio. */
export const esRacion = (nombre: string) => /^rations?( \(1 day\))?$/.test(norm(nombre));

type ComoComida = Partial<Pick<DatosFicha, 'categoria' | 'tipo' | 'subtipo' | 'saciedad' | 'ranuraEquipo'>> & { nombre: string };

/**
 * La ración como comida: categoría «Comida», tipo «comida» y 4 de saciedad por unidad. Lo editado a mano se respeta: si ya
 * es comida, solo se rellena la saciedad que falte; si alguien la pasó a otra categoría que no es «Varios», no se toca.
 * El mismo objeto si no hay nada que cambiar.
 */
export function racionComoComida<T extends ComoComida>(o: T): T {
  if (!esRacion(o.nombre)) return o;
  if (o.categoria === 'Comida') return o.saciedad != null ? o : { ...o, saciedad: SACIEDAD_RACION };
  if (o.categoria != null && o.categoria !== 'Varios') return o;
  return { ...o, categoria: 'Comida', tipo: 'comida', subtipo: 'ración', saciedad: SACIEDAD_RACION, ranuraEquipo: null };
}

/** Una lista con las raciones como comida; la misma lista si no cambia nada. */
function enLista<T extends ComoComida>(l: T[]): T[] {
  let cambia = false;
  const r = l.map((o) => { const x = racionComoComida(o); if (x !== o) cambia = true; return x; });
  return cambia ? r : l;
}

/**
 * Lo guardado antes de D3: las raciones de los inventarios, de la biblioteca de la party y de los escaparates pasan a
 * comida. Sin versión nueva del modelo (como los brazales): es barato, no pierde nada y vale también para lo que llegue
 * de otro cliente. El mismo estado si no hay ninguna que cambiar.
 */
export function racionesComoComida(e: Estado): Estado {
  const objetos = enLista(e.objetos);
  const biblioteca = e.biblioteca && enLista(e.biblioteca);
  let tiendasCambian = false;
  const tiendas = e.tiendas?.map((t) => {
    let cambia = false;
    const articulos = t.articulos.map((a) => { const datos = racionComoComida(a.datos); if (datos === a.datos) return a; cambia = true; return { ...a, datos }; });
    if (!cambia) return t;
    tiendasCambian = true;
    return { ...t, articulos };
  });
  if (objetos === e.objetos && biblioteca === e.biblioteca && !tiendasCambian) return e;
  return { ...e, objetos, ...(biblioteca ? { biblioteca } : {}), ...(tiendasCambian ? { tiendas } : {}) };
}

/** Una entrada del compendio al leerla: la ración, y las de dentro de un paquete (Explorer's Pack), como comida. */
export function entradaComoComida<T extends EntradaCompendio>(entrada: T): T {
  const x = entrada as unknown as EntradaObjeto;
  // Solo tipos de compendio.ts (no `esObjeto`): objetos.ts importa este módulo y compendio.ts acaba importando objetos.ts
  if (x.categoria !== 'objeto' && x.categoria !== 'magico') return entrada;
  const objeto = racionComoComida(x.objeto);
  let cambia = objeto !== x.objeto;
  const contenido = x.contenido?.map((c) => { const o = racionComoComida(c.objeto); if (o === c.objeto) return c; cambia = true; return { ...c, objeto: o }; });
  return cambia ? ({ ...x, objeto, ...(contenido ? { contenido } : {}) } as unknown as T) : entrada;
}

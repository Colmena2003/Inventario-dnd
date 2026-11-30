// La barra de mano de la Mesa (A5.9, a lo Baldur's Gate 3): qué va en cada grupo de su rejilla y cómo la ha colocado
// cada uno. Todo sale de la ficha: las acciones son los rasgos que se usan (con tiradas, salvación, usos o un coste de
// acción), los conjuros son los trucos y los preparados (y los que dan sus objetos), y los objetos son los que lleva y
// se pueden usar. Las armas equipadas no van aquí: van junto al token.
// La colocación (cuántas filas, el orden de cada grupo y lo que se ha quitado) es de cada navegador y de cada personaje.

import { esConjuro, nivelDeConjuro } from './conjuros';
import { tiradasDe } from './habilidades';
import type { HabilidadPj, Objeto } from './tipos';
import { usable } from './uso';

export type GrupoBarra = 'acciones' | 'conjuros' | 'objetos';
export const GRUPOS_BARRA: { id: GrupoBarra; nombre: string }[] = [
  { id: 'acciones', nombre: 'Acciones' },
  { id: 'conjuros', nombre: 'Conjuros' },
  { id: 'objetos', nombre: 'Objetos' },
];

export const FILAS_MIN = 1;
export const FILAS_MAX = 5;

export interface DisposicionBarra {
  filas: number;
  /** El orden que ha dejado en cada grupo (ids de entrada); lo nuevo va detrás. */
  orden: Partial<Record<GrupoBarra, string[]>>;
  /** Lo que ha quitado de la barra (se puede devolver con la barra desbloqueada). */
  quitados: string[];
}

export const DISPOSICION_INICIAL: DisposicionBarra = { filas: 2, orden: {}, quitados: [] };

/** El id de una entrada: «h:» para un rasgo o conjuro y «o:» para un objeto. */
export const idHab = (h: Pick<HabilidadPj, 'id'>) => `h:${h.id}`;
export const idObj = (o: Pick<Objeto, 'id'>) => `o:${o.id}`;

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const filasValidas = (n: number) => Math.max(FILAS_MIN, Math.min(FILAS_MAX, Math.round(n)));

/** Lo guardado; si falta o está roto, lo de por defecto campo a campo. */
export function leerDisposicion(texto: string | null | undefined): DisposicionBarra {
  let d: unknown = null;
  try { d = texto ? JSON.parse(texto) : null; } catch { d = null; }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ...DISPOSICION_INICIAL, orden: {}, quitados: [] };
  const o = d as Record<string, unknown>;
  const orden: DisposicionBarra['orden'] = {};
  const ordenGuardado = o.orden && typeof o.orden === 'object' ? o.orden as Record<string, unknown> : {};
  for (const g of GRUPOS_BARRA) { const l = lista(ordenGuardado[g.id]); if (l.length) orden[g.id] = l; }
  return {
    filas: typeof o.filas === 'number' && Number.isFinite(o.filas) ? filasValidas(o.filas) : DISPOSICION_INICIAL.filas,
    orden,
    quitados: lista(o.quitados),
  };
}

/** Un rasgo que se usa en combate: tiene tiradas, salvación, usos o cuesta una acción, adicional o reacción. */
export function esAccionDeBarra(h: HabilidadPj): boolean {
  if (esConjuro(h)) return false;
  return tiradasDe(h).length > 0 || !!h.salvacion || h.usosMax != null || /acci[oó]n|reacci[oó]n/i.test(h.coste ?? '');
}

/** Un conjuro de la barra: los trucos, los preparados y los que siempre tiene (de un rasgo o de un objeto). */
export const esConjuroDeBarra = (h: HabilidadPj) => esConjuro(h) && (nivelDeConjuro(h) === 0 || !!h.preparado || !!h.origen || !!h.fuente);

export interface ContenidoBarra {
  acciones: HabilidadPj[];
  conjuros: HabilidadPj[];
  objetos: Objeto[];
}

/**
 * Lo que va en la rejilla para un personaje: sus rasgos de combate, sus conjuros (de menor a mayor nivel) y los objetos
 * que lleva y se pueden usar. `conjurosObjeto` son los de sus objetos (conjurosObjeto.ts).
 */
export function contenidoBarra(habilidades: HabilidadPj[], conjurosObjeto: HabilidadPj[], objetos: Objeto[], personajeId: string): ContenidoBarra {
  const conjuros = [...habilidades, ...conjurosObjeto].filter(esConjuroDeBarra);
  return {
    acciones: habilidades.filter(esAccionDeBarra),
    conjuros: conjuros.map((h, i) => ({ h, i })).sort((a, b) => nivelDeConjuro(a.h) - nivelDeConjuro(b.h) || a.i - b.i).map((x) => x.h),
    objetos: objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === personajeId && !o.equipadoEn && usable(o)),
  };
}

/**
 * Las entradas de un grupo en el orden que dejó (lo que ya no existe se olvida y lo nuevo va detrás, en el orden de la
 * ficha), separando lo que ha quitado.
 */
export function ordenarGrupo(ids: string[], d: DisposicionBarra, grupo: GrupoBarra): { visibles: string[]; quitados: string[] } {
  const hay = new Set(ids);
  const guardado = (d.orden[grupo] ?? []).filter((x) => hay.has(x));
  const visto = new Set(guardado);
  const todos = [...guardado, ...ids.filter((x) => !visto.has(x))];
  const fuera = new Set(d.quitados);
  return { visibles: todos.filter((x) => !fuera.has(x)), quitados: todos.filter((x) => fuera.has(x)) };
}

/** Mueve una entrada del grupo al sitio de otra (arrastrar y soltar con la barra desbloqueada). */
export function moverEntrada(d: DisposicionBarra, grupo: GrupoBarra, visibles: string[], id: string, sobre: string): DisposicionBarra {
  const desde = visibles.indexOf(id), hasta = visibles.indexOf(sobre);
  if (desde < 0 || hasta < 0 || desde === hasta) return d;
  const nuevo = [...visibles];
  nuevo.splice(desde, 1);
  nuevo.splice(hasta, 0, id);
  return { ...d, orden: { ...d.orden, [grupo]: nuevo } };
}

export const quitarEntrada = (d: DisposicionBarra, id: string): DisposicionBarra =>
  (d.quitados.includes(id) ? d : { ...d, quitados: [...d.quitados, id] });
export const devolverEntrada = (d: DisposicionBarra, id: string): DisposicionBarra => ({ ...d, quitados: d.quitados.filter((x) => x !== id) });

/** Una fila más o menos, entre 1 y 5. */
export const cambiarFilas = (d: DisposicionBarra, delta: number): DisposicionBarra => ({ ...d, filas: filasValidas(d.filas + delta) });

/** Columnas de un grupo para que quepan sus entradas en esas filas (al menos una, para que el grupo se vea). */
export const columnasGrupo = (n: number, filas: number) => Math.max(1, Math.ceil(n / Math.max(1, filas)));

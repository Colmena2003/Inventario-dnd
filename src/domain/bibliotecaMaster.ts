// La biblioteca como almacén del Máster (docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md, fase 1): carpetas, etiquetas,
// búsqueda, fichas nuevas sin objeto, copias y variantes mágicas. Todo puro; las acciones, en accionesBiblioteca.ts.
//
// Carpeta: una por ficha, con ruta «Arco 2/Cripta de Vell» (se anidan con «/»). Etiquetas: varias, en minúsculas.

import { sinAcentos } from './texto';
import type { Categoria, DatosFicha, FichaObjeto, Rareza, TipoObjeto } from './tipos';

export const SEP_CARPETA = '/';
export const CARPETA_MAX = 120;
export const ETIQUETA_MAX = 40;
export const ETIQUETAS_MAX = 20;

/** «  Arco 2 /  / Cripta » → «Arco 2/Cripta»; vacía → undefined. */
export function normCarpeta(s: string | null | undefined): string | undefined {
  const r = (s ?? '').split(SEP_CARPETA).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean).join(SEP_CARPETA).slice(0, CARPETA_MAX);
  return r || undefined;
}

/** «  Veneno  » → «veneno»; vacía → undefined. */
export function normEtiqueta(s: string): string | undefined {
  const r = s.trim().replace(/^#/, '').replace(/\s+/g, ' ').toLocaleLowerCase('es').slice(0, ETIQUETA_MAX);
  return r || undefined;
}

/** Está en esa carpeta o en una de dentro. */
export const enCarpeta = (f: Pick<FichaObjeto, 'carpeta'>, carpeta: string) =>
  !!f.carpeta && (f.carpeta === carpeta || f.carpeta.startsWith(carpeta + SEP_CARPETA));

export interface NodoCarpeta {
  ruta: string;
  nombre: string;
  nivel: number;
  /** Fichas en ella o en sus subcarpetas. */
  total: number;
}

/** Todas las carpetas (también las intermedias), en orden de árbol. */
export function arbolCarpetas(fichas: Pick<FichaObjeto, 'carpeta'>[]): NodoCarpeta[] {
  const total = new Map<string, number>();
  for (const f of fichas) {
    if (!f.carpeta) continue;
    const partes = f.carpeta.split(SEP_CARPETA);
    for (let i = 1; i <= partes.length; i++) {
      const r = partes.slice(0, i).join(SEP_CARPETA);
      total.set(r, (total.get(r) ?? 0) + 1);
    }
  }
  // Ordenar por partes, no por la cadena: «A/B» va justo detrás de «A» y antes que «A B»
  const clave = (r: string) => r.split(SEP_CARPETA).map((p) => sinAcentos(p));
  return [...total.keys()]
    .sort((a, b) => {
      const x = clave(a); const y = clave(b);
      for (let i = 0; i < Math.min(x.length, y.length); i++) { const c = x[i].localeCompare(y[i], 'es'); if (c) return c; }
      return x.length - y.length;
    })
    .map((ruta) => { const partes = ruta.split(SEP_CARPETA); return { ruta, nombre: partes[partes.length - 1], nivel: partes.length - 1, total: total.get(ruta)! }; });
}

/** Las etiquetas usadas, de más a menos usada. */
export function etiquetasUsadas(fichas: Pick<FichaObjeto, 'etiquetas'>[]): { etiqueta: string; total: number }[] {
  const n = new Map<string, number>();
  for (const f of fichas) for (const t of f.etiquetas ?? []) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].map(([etiqueta, total]) => ({ etiqueta, total })).sort((a, b) => b.total - a.total || a.etiqueta.localeCompare(b.etiqueta, 'es'));
}

/**
 * Busca sin mayúsculas ni acentos, palabra a palabra («pocion curacion» encuentra «Poción de curación mayor»), en el
 * nombre, el subtipo, las etiquetas, la categoría, la rareza y la carpeta.
 */
export function coincideBusqueda(f: Pick<FichaObjeto, 'nombre' | 'subtipo' | 'etiquetas' | 'categoria' | 'rareza' | 'carpeta'>, q: string): boolean {
  const palabras = sinAcentos(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const pajar = sinAcentos([f.nombre, f.subtipo ?? '', ...(f.etiquetas ?? []), f.categoria, f.rareza, f.carpeta ?? ''].join(' '));
  return palabras.every((p) => pajar.includes(p));
}

// ── Fichas nuevas ─────────────────────────────────────────────────

const POR_CATEGORIA: Record<Categoria, { tipo: TipoObjeto; icono: string } & Partial<DatosFicha>> = {
  Armas: { tipo: 'arma', icono: 'sword', ranuraEquipo: 'cuerpoACuerpo', tipoArma: 'sencilla', dado: '1d6', tipoDano: 'cortante', propiedades: [] },
  Armaduras: { tipo: 'armadura', icono: 'armor', ranuraEquipo: 'armadura', armadura: { tipo: 'ligera', caBase: 11 } },
  Pociones: { tipo: 'pocion', icono: 'potion', ranuraEquipo: null },
  Pergaminos: { tipo: 'pergamino', icono: 'scroll', ranuraEquipo: null },
  Materiales: { tipo: 'material', icono: 'herb', ranuraEquipo: null },
  Comida: { tipo: 'comida', icono: 'bread', ranuraEquipo: null, saciedad: 1 },
  'Llaves/misión': { tipo: 'mision', icono: 'key', ranuraEquipo: null },
  Varios: { tipo: 'varios', icono: 'gem', ranuraEquipo: null },
};

export interface OrganizacionFicha { carpeta?: string; etiquetas?: string[] }

/** Una ficha nueva con solo el nombre: lo demás, lo que se estaba mirando (carpeta, rareza, categoría) o lo de siempre. */
export function datosFichaNueva(nombre: string, con: { categoria?: Categoria; rareza?: Rareza; carpeta?: string; etiquetas?: string[] } = {}): DatosFicha & OrganizacionFicha {
  const categoria = con.categoria ?? 'Varios';
  const base = POR_CATEGORIA[categoria];
  return {
    ...base,
    icono: base.icono as DatosFicha['icono'],
    nombre: nombre.trim(),
    categoria,
    rareza: con.rareza ?? 'común',
    pesoKg: 0,
    valorPo: 0,
    ...(normCarpeta(con.carpeta) ? { carpeta: normCarpeta(con.carpeta) } : {}),
    ...(con.etiquetas?.length ? { etiquetas: con.etiquetas } : {}),
  };
}

/**
 * Cambia la categoría. Si el objeto seguía siendo el genérico de su categoría (su tipo y su icono son los de por
 * defecto), pasa a ser el genérico de la nueva: una «Daga de hueso» creada como Varios y pasada a Armas se vuelve un
 * arma con dado y daño. Lo que ya tenga puesto no se pisa.
 */
export function conCategoria<T extends DatosFicha>(f: T, categoria: Categoria): T {
  if (f.categoria === categoria) return f;
  const antes = POR_CATEGORIA[f.categoria];
  const nueva = POR_CATEGORIA[categoria];
  if (f.tipo && f.tipo !== antes.tipo) return { ...f, categoria };
  const r: Record<string, unknown> = { ...f, categoria, tipo: nueva.tipo };
  if (!f.icono || f.icono === antes.icono) r.icono = nueva.icono;
  for (const [k, v] of Object.entries(nueva)) if (k !== 'tipo' && k !== 'icono' && r[k] === undefined) r[k] = structuredClone(v);
  return r as T;
}

/** «Espada (copia)», «Espada (copia 2)»… sin repetir ninguno de los que ya hay. */
export function nombreCopia(nombre: string, usados: string[]): string {
  const ya = new Set(usados.map((n) => sinAcentos(n.trim())));
  const raiz = nombre.replace(/\s*\(copia(?: \d+)?\)$/, '');
  for (let i = 1; ; i++) {
    const n = `${raiz} (copia${i > 1 ? ` ${i}` : ''})`;
    if (!ya.has(sinAcentos(n))) return n;
  }
}

/** Lo que identifica a una ficha y no se copia. */
const SIN_COPIAR = ['id', 'creada', 'actualizada', 'creadaPor', 'ultimoDueno', 'soloPara', 'soloDm'] as const;

/** Los datos de una ficha para crear otra igual (con su carpeta y etiquetas). */
export function datosCopia(f: FichaObjeto): DatosFicha & OrganizacionFicha {
  const r = structuredClone(f) as unknown as Record<string, unknown>;
  for (const k of SIN_COPIAR) delete r[k];
  return r as unknown as DatosFicha & OrganizacionFicha;
}

/** Se le pueden hacer variantes +1, +2 y +3: armas, munición, armaduras y escudos sin bono mágico. */
export const admiteVariantes = (f: Pick<FichaObjeto, 'tipo' | 'categoria' | 'bonoMagico'>) =>
  !f.bonoMagico && (f.categoria === 'Armas' || f.categoria === 'Armaduras' || f.tipo === 'arma' || f.tipo === 'municion' || f.tipo === 'armadura' || f.tipo === 'escudo');

/**
 * Las versiones +1, +2 y +3 con la rareza de la Guía del Dungeon Master: armas, munición y escudos poco común, raro y
 * muy raro; las armaduras, un escalón más (raro, muy raro, legendario).
 */
export function variantesMagicas(f: FichaObjeto): (DatosFicha & OrganizacionFicha)[] {
  const armadura = f.tipo === 'armadura' || (f.categoria === 'Armaduras' && f.tipo !== 'escudo' && !!f.armadura);
  const rarezas: Rareza[] = armadura ? ['raro', 'muy raro', 'legendario'] : ['poco común', 'raro', 'muy raro'];
  return [1, 2, 3].map((n, i) => ({ ...datosCopia(f), nombre: `${f.nombre} +${n}`, bonoMagico: n, rareza: rarezas[i] }));
}

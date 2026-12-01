// El Atlas (herramienta opcional `atlas`): el mapa del mundo de la campaña, donde la party y el DM apuntan lo que
// descubren, viven o escuchan de cada lugar. Va en el cofre, no en la Mesa.
//
// Cada mapa del atlas (continente, región, ciudad…) es una imagen de Recursos (un documento del diario con `recurso`);
// sobre él van las marcas, en píxeles de la imagen. Los mapas y las marcas viven en la misma tabla, e_atlas
// (supabase/19-atlas.sql), una fila cada uno, para que dos personas que marcan a la vez no se pisen.
//
// Lo secreto (las marcas del DM) se esconde en pantalla según el rol: confiamos en los jugadores, el servidor no lo
// filtra. Las acciones que lo cambian están en accionesAtlas.ts. Puro.

import type { Estado } from './tipos';

// ── Lo que se guarda ──────────────────────────────────────────

export interface MapaAtlas {
  clase: 'mapa';
  id: string;
  nombre: string;
  /** La imagen: un recurso de tipo mapa de la biblioteca de recursos (un documento con `recurso`). */
  recursoId: string;
  creada: number;
  actualizada: number;
}

export type IconoMarca =
  | 'enemigos' | 'calavera' | 'cofre' | 'gema' | 'pnj' | 'corona' | 'mision' | 'exclamacion'
  | 'taberna' | 'ciudad' | 'campamento' | 'misterio';

/** El color dice qué es: peligro, clave, seguro, PNJ, magia o ya despejado. */
export type ColorMarca = 'peligro' | 'clave' | 'seguro' | 'pnj' | 'magia' | 'gris';

/** Rumor (borde discontinuo, algo traslúcido) → confirmado (sólido) → despejado o completado (apagado). */
export type EstadoMarca = 'rumor' | 'confirmado' | 'despejado';

export interface MarcaAtlas {
  clase: 'marca';
  id: string;
  mapaId: string;
  /** Dónde está, en píxeles de la imagen del mapa. */
  x: number;
  y: number;
  nombre: string;
  /** Una o dos frases: lo que sale en el aviso al pasar por encima. */
  resumen?: string;
  icono: IconoMarca;
  color: ColorMarca;
  estado: EstadoMarca;
  /** Solo la ve el DM (semitransparente) hasta que la enseña. */
  secreta?: true;
  /** Quién la puso: el id de su personaje o «dm». Solo quien la puso (o el DM) la cambia o la borra. */
  autor: string;
  creada: number;
  actualizada: number;
}

export type ElementoAtlas = MapaAtlas | MarcaAtlas;

/** Lo que se puede elegir de una marca al ponerla o editarla. */
export interface DatosMarca {
  nombre: string;
  resumen?: string;
  icono: IconoMarca;
  color: ColorMarca;
  estado: EstadoMarca;
}

// ── Catálogos para la pantalla ────────────────────────────────

export const ICONOS_MARCA: { id: IconoMarca; nombre: string; grupo: string }[] = [
  { id: 'enemigos', nombre: 'Enemigos', grupo: 'Peligro' },
  { id: 'calavera', nombre: 'Muerte', grupo: 'Peligro' },
  { id: 'cofre', nombre: 'Cofre', grupo: 'Botín' },
  { id: 'gema', nombre: 'Gema', grupo: 'Botín' },
  { id: 'pnj', nombre: 'Personaje', grupo: 'PNJ' },
  { id: 'corona', nombre: 'Noble', grupo: 'PNJ' },
  { id: 'mision', nombre: 'Encargo', grupo: 'Misión' },
  { id: 'exclamacion', nombre: 'Aviso', grupo: 'Misión' },
  { id: 'taberna', nombre: 'Taberna', grupo: 'Lugar' },
  { id: 'ciudad', nombre: 'Ciudad', grupo: 'Lugar' },
  { id: 'campamento', nombre: 'Campamento', grupo: 'Lugar' },
  { id: 'misterio', nombre: 'Misterio', grupo: 'Lugar' },
];

export const COLORES_MARCA: { id: ColorMarca; nombre: string; significado: string; hex: string }[] = [
  { id: 'peligro', nombre: 'Rojo', significado: 'Peligro', hex: '#b3402f' },
  { id: 'clave', nombre: 'Dorado', significado: 'Clave o botín', hex: '#d4a94a' },
  { id: 'seguro', nombre: 'Verde', significado: 'Seguro o aliados', hex: '#5f9a58' },
  { id: 'pnj', nombre: 'Azul', significado: 'PNJ o facción', hex: '#4f7fb0' },
  { id: 'magia', nombre: 'Morado', significado: 'Magia', hex: '#8a5cb3' },
  { id: 'gris', nombre: 'Gris', significado: 'Despejado', hex: '#8a8478' },
];

export const ESTADOS_MARCA: { id: EstadoMarca; nombre: string; texto: string }[] = [
  { id: 'rumor', nombre: 'Rumor', texto: 'Lo habéis oído; nadie lo ha visto' },
  { id: 'confirmado', nombre: 'Confirmado', texto: 'Está ahí: lo habéis visto' },
  { id: 'despejado', nombre: 'Despejado', texto: 'Ya resuelto o completado' },
];

/** El color que se le propone a cada icono al elegirlo (se puede cambiar). */
export const COLOR_DE_ICONO: Record<IconoMarca, ColorMarca> = {
  enemigos: 'peligro', calavera: 'peligro', cofre: 'clave', gema: 'clave', pnj: 'pnj', corona: 'pnj',
  mision: 'clave', exclamacion: 'clave', taberna: 'seguro', ciudad: 'seguro', campamento: 'seguro', misterio: 'magia',
};

export const hexDeColor = (c: ColorMarca) => COLORES_MARCA.find((x) => x.id === c)?.hex ?? '#8a8478';
export const nombreEstado = (s: EstadoMarca) => ESTADOS_MARCA.find((x) => x.id === s)?.nombre ?? s;

// ── Límites ───────────────────────────────────────────────────

export const NOMBRE_MAX = 80;
export const RESUMEN_MAX = 300;
export const MAPAS_MAX = 40;
export const MARCAS_POR_MAPA = 400;
/** «dm» como autor: lo puso el DM. */
export const AUTOR_DM = 'dm';

// ── Leer ──────────────────────────────────────────────────────

export const elementosAtlas = (e: Pick<Estado, 'atlas'>): ElementoAtlas[] => e.atlas ?? [];
export const mapasAtlas = (e: Pick<Estado, 'atlas'>): MapaAtlas[] => elementosAtlas(e).filter((x): x is MapaAtlas => x.clase === 'mapa');
export const marcasAtlas = (e: Pick<Estado, 'atlas'>): MarcaAtlas[] => elementosAtlas(e).filter((x): x is MarcaAtlas => x.clase === 'marca');
export const mapaAtlas = (e: Pick<Estado, 'atlas'>, id: string) => mapasAtlas(e).find((x) => x.id === id);
export const marcaAtlas = (e: Pick<Estado, 'atlas'>, id: string) => marcasAtlas(e).find((x) => x.id === id);

/** Quién mira: el DM lo ve todo; los demás, sin las marcas secretas. */
export interface Mirada { esDm: boolean }

/** Las marcas de un mapa que ve quien mira, de abajo arriba (las de antes debajo). */
export function marcasDeMapa(e: Pick<Estado, 'atlas'>, mapaId: string, m: Mirada): MarcaAtlas[] {
  return marcasAtlas(e).filter((x) => x.mapaId === mapaId && (m.esDm || !x.secreta));
}

/** El mapa que se abre al entrar: el que se dejó abierto si sigue, o el primero. */
export function mapaInicial(e: Pick<Estado, 'atlas'>, recordado?: string | null): MapaAtlas | undefined {
  const mapas = mapasAtlas(e);
  return mapas.find((x) => x.id === recordado) ?? mapas[0];
}

// ── Comprobar ─────────────────────────────────────────────────

export function motivoNombre(nombre: string | undefined, que = 'la marca'): string | null {
  if (nombre === undefined) return null;
  const t = nombre.trim();
  if (!t) return `Ponle nombre a ${que}`;
  if (t.length > NOMBRE_MAX) return `El nombre es muy largo: como mucho ${NOMBRE_MAX} letras`;
  return null;
}

/** Por qué no valen estos datos de una marca (null si valen). */
export function motivoDatosMarca(d: Partial<DatosMarca>): string | null {
  const n = motivoNombre(d.nombre);
  if (n) return n;
  if (d.resumen !== undefined && d.resumen.length > RESUMEN_MAX) return `El resumen es muy largo: como mucho ${RESUMEN_MAX} letras`;
  if (d.icono !== undefined && !ICONOS_MARCA.some((x) => x.id === d.icono)) return 'Ese icono no existe';
  if (d.color !== undefined && !COLORES_MARCA.some((x) => x.id === d.color)) return 'Ese color no existe';
  if (d.estado !== undefined && !ESTADOS_MARCA.some((x) => x.id === d.estado)) return 'Ese estado no existe';
  return null;
}

/** La marca tiene que caer dentro de la imagen del mapa. */
export function motivoSitio(x: number, y: number, tam?: { ancho: number; alto: number }): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Ese sitio no está en el mapa';
  if (x < 0 || y < 0) return 'Esa marca queda fuera del mapa';
  if (tam && (x > tam.ancho || y > tam.alto)) return 'Esa marca queda fuera del mapa';
  return null;
}

/** Los datos limpios: sin espacios de más y sin resumen vacío. */
export function limpiarDatos<T extends Partial<DatosMarca>>(d: T): T {
  const r = { ...d };
  if (r.nombre !== undefined) r.nombre = r.nombre.trim();
  if (r.resumen !== undefined) {
    const t = r.resumen.trim();
    if (t) r.resumen = t; else delete r.resumen;
  }
  return r;
}

// ── Permisos (los mismos en la pantalla, en el reductor y en supabase/19-atlas.sql) ──

/** Quién es quien toca: su personaje o «dm». */
export const autorDe = (rol: { tipo: string; personajeId?: string }): string | null =>
  rol.tipo === 'dm' ? AUTOR_DM : rol.tipo === 'jugador' && rol.personajeId ? rol.personajeId : null;

/** Puede cambiar o borrar esta marca: el DM cualquiera; un jugador, las que puso él. */
export const puedeTocarMarca = (m: Pick<MarcaAtlas, 'autor'>, rol: { tipo: string; personajeId?: string }) =>
  rol.tipo === 'dm' || (rol.tipo === 'jugador' && !!rol.personajeId && m.autor === rol.personajeId);

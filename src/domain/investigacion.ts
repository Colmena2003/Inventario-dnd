// El tablero de investigación (herramienta opcional `investigacion`; docs/hoja-de-ruta/TABLERO-INVESTIGACION.md): una
// mesa de madera donde la party y el DM extienden pergaminos con pistas, retratos, notas y fichas de la campaña, los
// sujetan con sellos de lacre y los unen con cordel. Va en el cofre, no en la Mesa.
//
// Hay varios tableros por campaña («Trama principal», «Facciones»…). Tableros, pergaminos («piezas») y cordeles viven en
// la misma tabla, e_investigacion (supabase/22-investigacion.sql), una fila cada uno, para que dos personas que
// trabajan a la vez no se pisen. Una pieza se coloca por su sello: (x, y) es donde está clavado, en píxeles de la mesa,
// y el pergamino cuelga debajo. Así el cordel va siempre de sello a sello.
//
// Las acciones que lo cambian están en accionesInvestigacion.ts. Puro.

import { conMeses, fechaDeDia, textoFecha } from './calendario';
import { leerReloj, segundosDe } from './reloj';
import type { Estado } from './tipos';

// ── Lo que se guarda ──────────────────────────────────────────

/** El color del lacre: dice de qué va la pista de un vistazo. */
export type ColorSello = 'rojo' | 'oro' | 'verde' | 'morado' | 'azul' | 'negro';

/** Lo que lleva grabado el sello (game-icons, ui/investigacion/iconosInvestigacion.ts). */
export type DibujoSello =
  | 'liso' | 'interrogacion' | 'calavera' | 'ojo' | 'corona' | 'espada' | 'escudo' | 'corazon'
  | 'pergamino' | 'estrella' | 'rayo' | 'gema' | 'cofre' | 'aviso' | 'persona';

export interface Sello { color: ColorSello; dibujo: DibujoSello }

/** El tamaño de un sello suelto: mediano si no dice nada. */
export type TamanoSello = 'pequeno' | 'mediano' | 'grande';
export const TAMANOS_SELLO: { id: TamanoSello; nombre: string; px: number }[] = [
  { id: 'pequeno', nombre: 'Pequeño', px: 28 },
  { id: 'mediano', nombre: 'Mediano', px: 38 },
  { id: 'grande', nombre: 'Grande', px: 58 },
];
export const pxSello = (t?: TamanoSello) => TAMANOS_SELLO.find((x) => x.id === (t ?? 'mediano'))?.px ?? 38;

/** El color del cordel: el tipo de relación. */
export type ColorCordel = 'natural' | 'rojo' | 'azul' | 'oro' | 'verde' | 'negro';

/** El color de la cinta de un tablero, arriba. */
export type ColorCinta = 'rojo' | 'verde' | 'azul' | 'morado' | 'oro' | 'gris';

/**
 * Qué es cada pergamino: una imagen con marco, una nota corta, una pista larga, una ficha traída de la campaña o un
 * sello suelto (un punto de anclaje sin papel).
 */
export type TipoPieza = 'imagen' | 'nota' | 'pista' | 'enlace' | 'sello';

/**
 * Lo que se puede traer de la campaña a la mesa: abre su ficha de verdad. `documento`: una página del Diario; `lugar`:
 * una marca del Atlas.
 */
export type TipoEnlace = 'personaje' | 'conocido' | 'criatura' | 'objeto' | 'documento' | 'lugar';
export const TIPOS_ENLACE: readonly TipoEnlace[] = ['personaje', 'conocido', 'criatura', 'objeto', 'documento', 'lugar'];
export interface EnlaceInv { tipo: TipoEnlace; id: string }

/** En qué punto está una pieza: teoría (sin marca), confirmada o descartada. */
export type EstadoPieza = 'teoria' | 'confirmado' | 'descartado';
export const ESTADOS_PIEZA: { id: EstadoPieza; nombre: string; texto: string }[] = [
  { id: 'teoria', nombre: 'Teoría', texto: 'Sin confirmar' },
  { id: 'confirmado', nombre: 'Confirmado', texto: 'Se ha comprobado' },
  { id: 'descartado', nombre: 'Descartado', texto: 'No era eso' },
];

/**
 * Lo que el Máster esconde de una pieza: entera (`todo`) o solo su contenido (`texto`: la party ve el título y nada más,
 * la «pista a medias»). Lo decide solo el Máster; se esconde en pantalla, como en el Atlas.
 */
export type OcultaPieza = 'todo' | 'texto';

/** Lo que ve alguien de una pieza: entera, solo el título o nada. */
export type VistaPieza = 'todo' | 'titulo' | 'nada';

export interface TableroInv {
  clase: 'tablero';
  id: string;
  nombre: string;
  color: ColorCinta;
  /** Quién lo creó: el id de su personaje o «dm». */
  autor: string;
  creada: number;
  actualizada: number;
}

export interface PiezaInv {
  clase: 'pieza';
  id: string;
  tableroId: string;
  tipo: TipoPieza;
  /** Dónde está clavado el sello, en píxeles de la mesa. */
  x: number;
  y: number;
  titulo?: string;
  texto?: string;
  /** La imagen (solo `imagen`): ya subida al almacenamiento de la campaña, o dentro de ella sin servidor. */
  imagenUrl?: string;
  /** La ficha a la que lleva (solo `enlace`). */
  enlace?: EnlaceInv;
  sello: Sello;
  /** Solo los sellos sueltos: su tamaño (sin él, mediano). Su `titulo` es el nombre que se lee al lado. */
  tamano?: 'pequeno' | 'grande';
  /** Nadie la mueve sin querer: hay que desbloquearla antes. */
  bloqueada?: true;
  /** Confirmada o descartada; sin él, teoría. */
  estado?: 'confirmado' | 'descartado';
  /** Lo que el Máster esconde de ella (solo él lo cambia). */
  oculta?: OcultaPieza;
  /** Solo la ven estos personajes (y el Máster); sin él, todos. Solo lo cambia el Máster. */
  loVen?: string[];
  /** Cuándo la reveló el Máster por última vez: quien la vea aparecer después la ve estamparse. */
  revelada?: number;
  /** El día de la campaña en que se descubrió (el del reloj: 1 es el primero); se puede corregir. */
  dia?: number;
  autor: string;
  creada: number;
  actualizada: number;
}

export interface CordelInv {
  clase: 'cordel';
  id: string;
  tableroId: string;
  /** Las dos piezas que une (de sello a sello). */
  desde: string;
  hasta: string;
  color: ColorCordel;
  /** A trazos: sospecha o teoría sin confirmar. Liso: relación confirmada. */
  trazos?: true;
  /** La tirilla de papel atada al cordel («Le debe dinero», «¿Traidor?»…). */
  etiqueta?: string;
  /** Dónde cuelga la etiqueta, de 0 (en `desde`) a 1 (en `hasta`); sin él, en el medio. */
  pos?: number;
  /** Solo lo ve el Máster (solo él lo cambia). */
  oculta?: true;
  /** Cuándo lo reveló el Máster por última vez. */
  revelada?: number;
  autor: string;
  creada: number;
  actualizada: number;
}

/**
 * Una zona de tinta: una mancha de color con nombre debajo de los pergaminos, para agrupar una facción, un lugar o una
 * época. (x, y) es su esquina de arriba a la izquierda, en píxeles de la mesa. El color, el de los lacres (mismo
 * significado).
 */
export interface ZonaInv {
  clase: 'zona';
  id: string;
  tableroId: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  nombre: string;
  color: ColorSello;
  autor: string;
  creada: number;
  actualizada: number;
}

export type ElementoInv = TableroInv | PiezaInv | CordelInv | ZonaInv;

/** Lo que se elige de una pieza al ponerla o editarla. */
export interface DatosPieza {
  titulo?: string;
  texto?: string;
  imagenUrl?: string;
  enlace?: EnlaceInv;
  sello: Sello;
  /** Solo los sellos sueltos. */
  tamano?: TamanoSello;
  /** El día de la campaña en que se descubrió (sin él, al clavarla: el de hoy en el reloj). */
  dia?: number;
}

/** Lo que se elige de un cordel. */
export interface DatosCordel { color: ColorCordel; trazos?: boolean; etiqueta?: string; pos?: number }

/** Hasta dónde se puede llevar la etiqueta hacia cada extremo (para que no tape el sello). */
export const POS_MIN = 0.06;
export const POS_MAX = 0.94;

// ── Catálogos para la pantalla ────────────────────────────────

export const COLORES_SELLO: { id: ColorSello; nombre: string; significado: string; lacre: string; brillo: string }[] = [
  { id: 'rojo', nombre: 'Rojo', significado: 'Peligro o sospechoso', lacre: '#8e1f1b', brillo: '#c4554c' },
  { id: 'oro', nombre: 'Oro', significado: 'Aliados', lacre: '#a8801c', brillo: '#e2c46a' },
  { id: 'verde', nombre: 'Verde', significado: 'Lugares', lacre: '#2f5a22', brillo: '#7fae6a' },
  { id: 'morado', nombre: 'Morado', significado: 'Magia o culto', lacre: '#5b2f73', brillo: '#a77bc0' },
  { id: 'azul', nombre: 'Azul', significado: 'Facciones', lacre: '#1f4f7a', brillo: '#6f9ccc' },
  { id: 'negro', nombre: 'Negro', significado: 'Muerte o lo prohibido', lacre: '#2a2420', brillo: '#7d7268' },
];

export const DIBUJOS_SELLO: { id: DibujoSello; nombre: string }[] = [
  { id: 'liso', nombre: 'Liso' },
  { id: 'interrogacion', nombre: 'Interrogación' },
  { id: 'calavera', nombre: 'Calavera' },
  { id: 'ojo', nombre: 'Ojo' },
  { id: 'corona', nombre: 'Corona' },
  { id: 'espada', nombre: 'Espada' },
  { id: 'escudo', nombre: 'Escudo' },
  { id: 'corazon', nombre: 'Corazón' },
  { id: 'pergamino', nombre: 'Pergamino' },
  { id: 'estrella', nombre: 'Estrella' },
  { id: 'rayo', nombre: 'Rayo' },
  { id: 'gema', nombre: 'Gema' },
  { id: 'cofre', nombre: 'Cofre' },
  { id: 'aviso', nombre: 'Aviso' },
  { id: 'persona', nombre: 'Persona' },
];

export const COLORES_CORDEL: { id: ColorCordel; nombre: string; significado: string; hex: string }[] = [
  { id: 'natural', nombre: 'Cáñamo', significado: 'Relación sin más', hex: '#c8ab73' },
  { id: 'rojo', nombre: 'Rojo', significado: 'Enemistad o sospecha', hex: '#b03a2e' },
  { id: 'azul', nombre: 'Azul', significado: 'Alianza', hex: '#3d6e9e' },
  { id: 'oro', nombre: 'Oro', significado: 'Línea temporal', hex: '#c9a032' },
  { id: 'verde', nombre: 'Verde', significado: 'Motivo o lugar', hex: '#4e7a3a' },
  { id: 'negro', nombre: 'Negro', significado: 'Muerte o deuda', hex: '#2b2522' },
];

export const COLORES_CINTA: { id: ColorCinta; nombre: string; tela: string; letra: string }[] = [
  { id: 'rojo', nombre: 'Granate', tela: '#7a1f1a', letra: '#f6dccb' },
  { id: 'verde', nombre: 'Musgo', tela: '#2c4a2a', letra: '#cfe3c8' },
  { id: 'azul', nombre: 'Añil', tela: '#1f3c5c', letra: '#cbdcef' },
  { id: 'morado', nombre: 'Ciruela', tela: '#4a2a5c', letra: '#e6d3f0' },
  { id: 'oro', nombre: 'Ocre', tela: '#7a5a16', letra: '#f7e7bf' },
  { id: 'gris', nombre: 'Ceniza', tela: '#4a4440', letra: '#e8e2da' },
];

export const TIPOS_PIEZA: { id: TipoPieza; nombre: string; texto: string }[] = [
  { id: 'imagen', nombre: 'Imagen', texto: 'Un retrato, una carta o un documento, con marco' },
  { id: 'nota', nombre: 'Nota', texto: 'Una teoría o un recordatorio corto' },
  { id: 'pista', nombre: 'Pista', texto: 'Una pista con todo su detalle' },
  { id: 'enlace', nombre: 'Ficha', texto: 'Algo de la campaña: abre su ficha' },
  { id: 'sello', nombre: 'Sello suelto', texto: 'Un punto donde atar cordeles' },
];

/** El sello que se le propone a cada tipo de pieza al crearla (se puede cambiar). */
export const SELLO_DE_TIPO: Record<TipoPieza, Sello> = {
  imagen: { color: 'rojo', dibujo: 'ojo' },
  nota: { color: 'oro', dibujo: 'interrogacion' },
  pista: { color: 'verde', dibujo: 'pergamino' },
  enlace: { color: 'azul', dibujo: 'persona' },
  sello: { color: 'rojo', dibujo: 'liso' },
};

export const colorSello = (c: ColorSello) => COLORES_SELLO.find((x) => x.id === c) ?? COLORES_SELLO[0];
export const hexCordel = (c: ColorCordel) => COLORES_CORDEL.find((x) => x.id === c)?.hex ?? '#c8ab73';
export const colorCinta = (c: ColorCinta) => COLORES_CINTA.find((x) => x.id === c) ?? COLORES_CINTA[0];

// ── Límites ───────────────────────────────────────────────────

export const NOMBRE_TABLERO_MAX = 40;
export const TITULO_MAX = 80;
/** El nombre de un sello suelto, que se lee a su lado. */
export const NOMBRE_SELLO_MAX = 40;
export const NOTA_MAX = 280;
export const PISTA_MAX = 2000;
export const ETIQUETA_MAX = 40;
export const TABLEROS_MAX = 30;
export const PIEZAS_POR_TABLERO = 300;
export const CORDELES_POR_TABLERO = 400;
export const ZONAS_POR_TABLERO = 60;
export const NOMBRE_ZONA_MAX = 40;
/** Lo más pequeña que puede ser una zona (píxeles de la mesa). */
export const ZONA_MIN = 120;
/** La mesa es grande, pero no infinita: lo que se clava cae dentro (píxeles). */
export const MESA_LADO = 20000;
/** «dm» como autor: lo puso el DM. */
export const AUTOR_DM = 'dm';
/** Hasta dónde llega el día de una pista (hacia atrás también: lo que pasó antes de empezar la campaña). */
export const DIA_MAX = 1_000_000;

// ── Leer ──────────────────────────────────────────────────────

type ConInv = Pick<Estado, 'investigacion'>;
export const elementosInv = (e: ConInv): ElementoInv[] => e.investigacion ?? [];
export const tablerosInv = (e: ConInv): TableroInv[] => elementosInv(e).filter((x): x is TableroInv => x.clase === 'tablero');
export const piezasInv = (e: ConInv): PiezaInv[] => elementosInv(e).filter((x): x is PiezaInv => x.clase === 'pieza');
export const cordelesInv = (e: ConInv): CordelInv[] => elementosInv(e).filter((x): x is CordelInv => x.clase === 'cordel');
export const zonasInv = (e: ConInv): ZonaInv[] => elementosInv(e).filter((x): x is ZonaInv => x.clase === 'zona');
export const zonaInv = (e: ConInv, id: string) => zonasInv(e).find((x) => x.id === id);
/** Las zonas de un tablero, las grandes debajo (para que una pequeña dentro de otra se pueda coger). */
export const zonasDe = (e: ConInv, tableroId: string) => zonasInv(e).filter((x) => x.tableroId === tableroId).sort((a, b) => b.ancho * b.alto - a.ancho * a.alto);
export const tableroInv = (e: ConInv, id: string) => tablerosInv(e).find((x) => x.id === id);
export const piezaInv = (e: ConInv, id: string) => piezasInv(e).find((x) => x.id === id);
export const cordelInv = (e: ConInv, id: string) => cordelesInv(e).find((x) => x.id === id);

export const piezasDe = (e: ConInv, tableroId: string) => piezasInv(e).filter((x) => x.tableroId === tableroId);
export const cordelesDe = (e: ConInv, tableroId: string) => cordelesInv(e).filter((x) => x.tableroId === tableroId);
/** Los cordeles atados a esta pieza. */
export const cordelesDePieza = (e: ConInv, piezaId: string) => cordelesInv(e).filter((x) => x.desde === piezaId || x.hasta === piezaId);

/** El tablero que se abre al entrar: el que se dejó abierto si sigue, o el primero. */
export function tableroInicial(e: ConInv, recordado?: string | null): TableroInv | undefined {
  const t = tablerosInv(e);
  return t.find((x) => x.id === recordado) ?? t[0];
}

// ── Comprobar ─────────────────────────────────────────────────

const existe = <T extends string>(lista: { id: T }[], v: unknown): v is T => lista.some((x) => x.id === v);

export function motivoNombreTablero(nombre: string | undefined): string | null {
  if (nombre === undefined) return null;
  const t = nombre.trim();
  if (!t) return 'Ponle nombre al tablero';
  if (t.length > NOMBRE_TABLERO_MAX) return `El nombre es muy largo: como mucho ${NOMBRE_TABLERO_MAX} letras`;
  return null;
}

export const motivoColorCinta = (c: unknown) => (c === undefined || existe(COLORES_CINTA, c) ? null : 'Ese color no existe');

export function motivoSello(s: Sello | undefined): string | null {
  if (!s) return 'Falta el sello';
  if (!existe(COLORES_SELLO, s.color)) return 'Ese color de lacre no existe';
  if (!existe(DIBUJOS_SELLO, s.dibujo)) return 'Ese dibujo de sello no existe';
  return null;
}

/** Por qué no valen estos datos para una pieza de este tipo (null si valen). `parcial`: solo lo que cambia. */
export function motivoDatosPieza(tipo: TipoPieza, d: Partial<DatosPieza>, parcial = false): string | null {
  const maxTitulo = tipo === 'sello' ? NOMBRE_SELLO_MAX : TITULO_MAX;
  if (d.titulo !== undefined && d.titulo.length > maxTitulo) return `El nombre es muy largo: como mucho ${maxTitulo} letras`;
  if (d.tamano !== undefined && (tipo !== 'sello' || !TAMANOS_SELLO.some((x) => x.id === d.tamano))) return 'Ese tamaño no vale';
  // La nota es corta; la pista, la imagen y la ficha pueden llevar todas sus anotaciones
  const max = tipo === 'nota' ? NOTA_MAX : PISTA_MAX;
  if (d.texto !== undefined && d.texto.length > max) return `El texto es muy largo: como mucho ${max} letras`;
  if (d.sello !== undefined || !parcial) { const m = motivoSello(d.sello); if (m) return m; }
  if (tipo === 'imagen' && !parcial && !d.imagenUrl) return 'Falta la imagen';
  if (d.imagenUrl !== undefined && tipo !== 'imagen') return 'Solo las imágenes llevan imagen';
  if (d.imagenUrl !== undefined && !/^(https?:|data:image\/)/.test(d.imagenUrl)) return 'Esa imagen no vale';
  if (tipo === 'enlace' && !parcial && !d.enlace) return 'Falta lo que se trae de la campaña';
  if (d.enlace !== undefined) {
    if (tipo !== 'enlace') return 'Solo las fichas llevan enlace';
    if (!TIPOS_ENLACE.includes(d.enlace.tipo) || !d.enlace.id) return 'Ese enlace no vale';
  }
  if (d.dia !== undefined && (!Number.isInteger(d.dia) || Math.abs(d.dia) > DIA_MAX)) return 'Ese día no vale';
  if ((tipo === 'nota' || tipo === 'pista') && !parcial && !(d.titulo?.trim() || d.texto?.trim())) return 'Escribe algo en el pergamino';
  return null;
}

export function motivoDatosCordel(d: Partial<DatosCordel>): string | null {
  if (d.color !== undefined && !existe(COLORES_CORDEL, d.color)) return 'Ese color de cordel no existe';
  if (d.etiqueta !== undefined && d.etiqueta.length > ETIQUETA_MAX) return `La etiqueta es muy larga: como mucho ${ETIQUETA_MAX} letras`;
  if (d.pos !== undefined && (!Number.isFinite(d.pos) || d.pos < POS_MIN || d.pos > POS_MAX)) return 'La etiqueta tiene que quedar sobre el cordel';
  return null;
}

/** Por qué no vale este nombre o este color de zona (null si valen). */
export function motivoDatosZona(d: { nombre?: string; color?: unknown }): string | null {
  if (d.nombre !== undefined) {
    if (!d.nombre.trim()) return 'Ponle nombre a la zona';
    if (d.nombre.trim().length > NOMBRE_ZONA_MAX) return `El nombre es muy largo: como mucho ${NOMBRE_ZONA_MAX} letras`;
  }
  if (d.color !== undefined && !existe(COLORES_SELLO, d.color)) return 'Ese color de tinta no existe';
  return null;
}

/** El rectángulo de una zona: dentro de la mesa y no más pequeño que ZONA_MIN. */
export function motivoMarcoZona(r: { x: number; y: number; ancho: number; alto: number }): string | null {
  if (![r.x, r.y, r.ancho, r.alto].every(Number.isFinite)) return 'Esa zona no está en la mesa';
  if (r.ancho < ZONA_MIN || r.alto < ZONA_MIN) return 'Esa zona es demasiado pequeña';
  if (Math.abs(r.x) > MESA_LADO || Math.abs(r.y) > MESA_LADO || Math.abs(r.x + r.ancho) > MESA_LADO || Math.abs(r.y + r.alto) > MESA_LADO) return 'Eso queda fuera de la mesa';
  return null;
}

/** La pieza tiene que caer en la mesa. */
export function motivoSitio(x: number, y: number): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Ese sitio no está en la mesa';
  if (Math.abs(x) > MESA_LADO || Math.abs(y) > MESA_LADO) return 'Eso queda fuera de la mesa';
  return null;
}

/** Los textos sin espacios de más; lo vacío no se guarda. */
export function limpiarPieza<T extends Partial<DatosPieza>>(d: T): T {
  const r = { ...d };
  for (const k of ['titulo', 'texto'] as const) {
    if (r[k] === undefined) continue;
    const t = (r[k] as string).trim();
    if (t) r[k] = t; else delete r[k];
  }
  return r;
}

export function limpiarCordel<T extends Partial<DatosCordel>>(d: T): T {
  const r = { ...d };
  if (r.etiqueta !== undefined) {
    const t = r.etiqueta.trim();
    if (t) r.etiqueta = t; else delete r.etiqueta;
  }
  return r;
}

// ── Permisos (los mismos en la pantalla, en el reductor y en supabase/22-investigacion.sql) ──

type RolMin = { tipo: string; personajeId?: string };

/** Quién es quien toca: su personaje o «dm». */
export const autorDe = (rol: RolMin): string | null =>
  rol.tipo === 'dm' ? AUTOR_DM : rol.tipo === 'jugador' && rol.personajeId ? rol.personajeId : null;

/** Es suyo (o es el DM): lo cambia y lo quita. */
export const esSuyo = (x: { autor: string }, rol: RolMin) =>
  rol.tipo === 'dm' || (rol.tipo === 'jugador' && !!rol.personajeId && x.autor === rol.personajeId);

/**
 * Puede cortar este cordel: quien lo ató, el DM o quien puso cualquiera de las dos piezas que une (al quitar su pieza
 * se van sus cordeles, aunque los atara otro).
 */
export function puedeCortar(e: ConInv, c: CordelInv, rol: RolMin): boolean {
  if (esSuyo(c, rol)) return true;
  return [c.desde, c.hasta].some((id) => { const p = piezaInv(e, id); return !!p && esSuyo(p, rol); });
}

// ── Lo que ve cada uno (lo secreto se esconde en pantalla, como en el Atlas) ──

/**
 * Lo que ve este rol de una pieza. El Máster y quien la puso, todo; los demás, lo que el Máster haya enseñado: nada si
 * está escondida o es para otros personajes, y solo el título si es una pista a medias.
 */
export function vistaPieza(p: Pick<PiezaInv, 'oculta' | 'loVen' | 'autor'>, rol: RolMin): VistaPieza {
  if (esSuyo(p, rol)) return 'todo';
  if (p.oculta === 'todo') return 'nada';
  if (p.loVen && !(rol.tipo === 'jugador' && rol.personajeId && p.loVen.includes(rol.personajeId))) return 'nada';
  return p.oculta === 'texto' ? 'titulo' : 'todo';
}

/** Una pieza como la ve este rol: sin lo que no puede ver (null si no la ve). `aMedias`: solo ve el título. */
export function piezaVista(p: PiezaInv, rol: RolMin): (PiezaInv & { aMedias?: true }) | null {
  const v = vistaPieza(p, rol);
  if (v === 'nada') return null;
  if (v === 'todo') return p;
  const { texto: _t, imagenUrl: _i, enlace: _e, ...resto } = p;
  return { ...resto, aMedias: true };
}

/** El cordel lo ve quien ve sus dos piezas, salvo que el Máster lo esconda. */
export function cordelVisto(e: ConInv, c: CordelInv, rol: RolMin): boolean {
  if (rol.tipo === 'dm') return true;
  if (c.oculta && !esSuyo(c, rol)) return false;
  return [c.desde, c.hasta].every((id) => { const p = piezaInv(e, id); return !!p && vistaPieza(p, rol) !== 'nada'; });
}

/** Lo que ve toda la party (para saber si un cambio se cuenta en el registro de partida). */
export const deTodos = (p: Pick<PiezaInv, 'oculta' | 'loVen'>) => !p.oculta && !p.loVen;

/** El nombre con que se cuenta una pieza en el registro. */
export const nombrePieza = (p: Pick<PiezaInv, 'titulo' | 'tipo'>) => p.titulo || TIPOS_PIEZA.find((x) => x.id === p.tipo)?.nombre.toLowerCase() || 'un pergamino';

// ── La fecha de la campaña ────────────────────────────────────

/** El día de hoy en el reloj de la campaña (1 es el primero). */
export const diaDeHoy = (e: Pick<Estado, 'reloj'>) => leerReloj(segundosDe(e)).dia;

/** «3 de Mirtul de 1492 DR» con el calendario de la campaña, o «Día 3» sin él. */
export function textoDia(e: Pick<Estado, 'party'>, dia: number): string {
  const c = e.party.calendario;
  return c && conMeses(c) ? textoFecha(c, fechaDeDia(c, dia)) : `Día ${dia}`;
}

/** Los días distintos en que se descubrió algo de estas piezas, de menor a mayor (para la línea del tiempo). */
export const diasDe = (piezas: Pick<PiezaInv, 'dia'>[]) => [...new Set(piezas.flatMap((p) => (p.dia === undefined ? [] : [p.dia])))].sort((a, b) => a - b);

// ── La mesa ───────────────────────────────────────────────────

/** Un giro pequeño y siempre el mismo para cada pergamino (sale de su id): la mesa no parece una rejilla. */
export function giroDe(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 9) - 4) * 0.75; // de −3° a 3°
}

/**
 * La curva del cordel entre dos sellos: cuelga por su peso, más cuanto más largo (curva cuadrática). Devuelve el
 * punto de control y el del medio, donde va la etiqueta.
 */
export function curvaCordel(a: { x: number; y: number }, b: { x: number; y: number }) {
  const largo = Math.hypot(b.x - a.x, b.y - a.y);
  const caida = Math.min(160, 16 + largo * 0.16);
  const control = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + caida };
  const medio = { x: (a.x + 2 * control.x + b.x) / 4, y: (a.y + 2 * control.y + b.y) / 4 };
  return { control, medio, d: `M ${a.x} ${a.y} Q ${control.x} ${control.y} ${b.x} ${b.y}` };
}

/** El punto del cordel en `t` (0: en `a`; 1: en `b`), siguiendo su curva. */
export function puntoCordel(a: { x: number; y: number }, b: { x: number; y: number }, t: number) {
  const { control: c } = curvaCordel(a, b);
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** El `t` del punto del cordel más cercano a `p` (para arrastrar la etiqueta a lo largo de él), dentro de los límites. */
export function tMasCercano(a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }): number {
  let mejor = 0.5, dist = Infinity;
  for (let i = 0; i <= 100; i++) {
    const t = POS_MIN + (POS_MAX - POS_MIN) * (i / 100);
    const q = puntoCordel(a, b, t);
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (d < dist) { dist = d; mejor = t; }
  }
  return Math.round(mejor * 1000) / 1000;
}

/** El rectángulo que ocupa todo lo de un tablero (para «Centrar»), con sus zonas de tinta, o null si está vacío. */
export function marcoDe(piezas: Pick<PiezaInv, 'x' | 'y'>[], zonas: Pick<ZonaInv, 'x' | 'y' | 'ancho' | 'alto'>[] = []) {
  if (!piezas.length && !zonas.length) return null;
  const xs = [...piezas.flatMap((p) => [p.x - 160, p.x + 160]), ...zonas.flatMap((z) => [z.x, z.x + z.ancho])];
  const ys = [...piezas.flatMap((p) => [p.y - 60, p.y + 320]), ...zonas.flatMap((z) => [z.y, z.y + z.alto])];
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
}

// Imágenes grandes (docs/vtt/ANALISIS.md, A1.10): a qué tamaño se guardan, la miniatura, el límite de archivo y el
// espacio que usa cada campaña. Las cuentas son puras; convertir (a WebP, en el navegador) y subir están en la pantalla
// (ui/interaccion.tsx, convertirImagen) y en el store (areas/ficha.ts, prepararRecurso).
//
// Coste en Supabase (medido el 2026-11-29 con scripts/medir-imagenes.ts; ver ANALISIS.md, A1.10): lo que cuenta es
// la transferencia de salida, porque cada jugador baja cada imagen que ve.

/** Lado mayor con el que se guarda un mapa. */
export const LADO_MAPA = 8000;
/** Sin servidor la imagen va dentro de la campaña, en el navegador: un mapa grande no cabría. */
export const LADO_MAPA_LOCAL = 1600;
/** Lado mayor de la miniatura de un recurso (la lista de la biblioteca de recursos baja esta, no el mapa entero). */
export const LADO_MINIATURA = 320;
/**
 * Píxeles que puede tener un lienzo en cualquier navegador: Safari (iPad, iPhone) deja en blanco los de más de 4096×4096.
 * Un mapa de 8000 px de lado que pase de esto se guarda algo más pequeño, con la misma forma.
 */
export const PIXELES_MAX = 16_777_216;
/** Archivo más grande que se acepta (antes de convertirlo). */
export const MB_ARCHIVO_MAX = 40;
/** Espacio de imágenes por campaña antes de avisar. Provisional: lo decide la pregunta 6 de A.6 (DECISIONES-TABLERO.md). */
export const CUOTA_CAMPANA_MB = 200;
/** Calidad WebP: la de siempre para retratos y objetos; algo menos para mapas, que pesan mucho y se ven de lejos. */
export const CALIDAD_IMAGEN = 0.85;

export type FormatoImagen = 'image/webp' | 'image/jpeg' | 'image/png';

/** En qué se guarda una imagen: WebP; si el navegador no sabe hacerlo, JPEG, o PNG si tiene huecos (`rgba`: sus píxeles). */
export function formatoGuardado(sabeWebp: boolean, rgba: ArrayLike<number>): FormatoImagen {
  if (sabeWebp) return 'image/webp';
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 250) return 'image/png';
  return 'image/jpeg';
}
export const CALIDAD_MAPA = 0.8;

const MB = 1024 * 1024;

/** El tamaño con el que se guarda una imagen: su lado mayor no pasa de `lado` ni su área de PIXELES_MAX. */
export function tamanoSeguro(ancho: number, alto: number, lado: number): { ancho: number; alto: number } {
  const a = Math.max(1, ancho), h = Math.max(1, alto);
  const k = Math.min(1, lado / Math.max(a, h), Math.sqrt(PIXELES_MAX / (a * h)));
  return { ancho: Math.max(1, Math.floor(a * k)), alto: Math.max(1, Math.floor(h * k)) };
}

/** Por qué no se acepta un archivo (null si vale). */
export function motivoArchivo(bytes: number, tipo: string): string | null {
  if (!tipo.startsWith('image/')) return 'Eso no es una imagen';
  if (bytes > MB_ARCHIVO_MAX * MB) return `Pesa ${fmtMb(bytes)}: el máximo es ${MB_ARCHIVO_MAX} MB`;
  return null;
}

export const fmtMb = (bytes: number) => `${(bytes / MB).toLocaleString('es', { maximumFractionDigits: bytes < 10 * MB ? 1 : 0 })} MB`;

export interface Cuota { usado: number; maximo: number; pct: number; nivel: 'bien' | 'aviso' | 'lleno'; texto: string }

/** Cómo va el espacio de imágenes de una campaña: aviso a partir del 80 %. */
export function estadoCuota(bytes: number, cuotaMb = CUOTA_CAMPANA_MB): Cuota {
  const maximo = cuotaMb * MB;
  const pct = Math.round((bytes / maximo) * 100);
  const nivel = pct >= 100 ? 'lleno' : pct >= 80 ? 'aviso' : 'bien';
  const texto = `Imágenes de la campaña: ${fmtMb(bytes)} de ${cuotaMb} MB`
    + (nivel === 'lleno' ? '. Ya no caben más imágenes: borra recursos que no uséis' : nivel === 'aviso' ? '. Queda poco sitio' : '');
  return { usado: bytes, maximo, pct, nivel, texto };
}

/** La subida se ha frenado porque la campaña ya no tiene sitio (A.6: 200 MB por campaña, con bloqueo). */
export class CuotaLlena extends Error {
  constructor(texto: string) { super(texto); this.name = 'CuotaLlena'; }
}

/**
 * Por qué no se puede subir una imagen de `bytes` a una campaña que ya usa `usado` (null si se puede). Si no se sabe
 * cuánto usa (sin almacenamiento o sin respuesta), no se bloquea: el aviso es para no pasarse, no para dejar sin subir.
 */
export function motivoCuota(usado: number | null, bytes: number, cuotaMb = CUOTA_CAMPANA_MB): string | null {
  if (usado === null || usado + bytes <= cuotaMb * MB) return null;
  return `No caben más imágenes: la campaña usa ${fmtMb(usado)} de ${cuotaMb} MB y esta ocupa ${fmtMb(bytes)}. `
    + 'Borra en Recursos las que no uséis';
}

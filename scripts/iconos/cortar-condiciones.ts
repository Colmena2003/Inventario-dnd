// Corta la hoja de iconos de condiciones (14 condiciones + agotamiento, fondo negro, en filas) y deja cada uno en
// src/assets/condiciones/<id>.webp, con el negro vuelto transparencia para que el brillo se funda con la etiqueta.
//
//   npx tsx scripts/iconos/cortar-condiciones.ts fuentes/iconos/condiciones.png
//
// Los iconos se encuentran solos: se buscan las bandas de filas con algo encendido y, dentro de cada una, las de
// columnas. Se leen de izquierda a derecha y de arriba abajo, en el orden de ORDEN.

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA = join(RAIZ, 'src', 'assets', 'condiciones');
const LADO = 96;
const ORDEN = [
  'agarrado', 'apresado', 'asustado', 'aturdido', 'cegado', 'derribado', 'ensordecido', 'envenenado',
  'hechizado', 'incapacitado', 'inconsciente', 'invisible', 'paralizado', 'petrificado', 'agotamiento',
];
/** Brillo mínimo (el canal más alto) para contar un píxel como parte de un icono. */
const UMBRAL = 40;

const hoja = process.argv[2];
if (!hoja) throw new Error('Uso: cortar-condiciones.ts <imagen>');
const { data, info } = await sharp(hoja).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const encendido = (x: number, y: number) => { const i = (y * W + x) * 3; return Math.max(data[i], data[i + 1], data[i + 2]) > UMBRAL; };

/** Tramos seguidos donde la cuenta es mayor que 0, sin los muy finos (motas sueltas). */
function tramos(cuentas: number[], minimo: number): [number, number][] {
  const r: [number, number][] = [];
  let ini = -1;
  cuentas.forEach((n, i) => {
    if (n > 0 && ini < 0) ini = i;
    if (n === 0 && ini >= 0) { r.push([ini, i - 1]); ini = -1; }
  });
  if (ini >= 0) r.push([ini, cuentas.length - 1]);
  return r.filter(([a, b]) => b - a >= minimo);
}

const cajas: { x0: number; x1: number; y0: number; y1: number }[] = [];
const filas = tramos(Array.from({ length: H }, (_, y) => { let n = 0; for (let x = 0; x < W; x++) if (encendido(x, y)) n++; return n; }), 20);
for (const [y0, y1] of filas) {
  const cols = tramos(Array.from({ length: W }, (_, x) => { let n = 0; for (let y = y0; y <= y1; y++) if (encendido(x, y)) n++; return n; }), 20);
  for (const [x0, x1] of cols) {
    // Dentro de la columna, el alto justo del icono (la banda es la de toda la fila).
    const alto = tramos(Array.from({ length: y1 - y0 + 1 }, (_, k) => { let n = 0; for (let x = x0; x <= x1; x++) if (encendido(x, y0 + k)) n++; return n; }), 0);
    cajas.push({ x0, x1, y0: y0 + alto[0][0], y1: y0 + alto[alto.length - 1][1] });
  }
}
if (cajas.length !== ORDEN.length) throw new Error(`Se esperaban ${ORDEN.length} iconos y salen ${cajas.length}`);

mkdirSync(SALIDA, { recursive: true });
for (const [i, c] of cajas.entries()) {
  // Cuadrado centrado en el icono, con un margen para que el brillo no toque el borde.
  const lado = Math.round(Math.max(c.x1 - c.x0, c.y1 - c.y0) * 1.08);
  const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  const left = Math.round(cx - lado / 2), top = Math.round(cy - lado / 2);
  // Se amplía con negro antes (en otra pasada: sharp recorta antes de ampliar) por si el cuadrado se sale de la hoja.
  const ampliada = await sharp(hoja).removeAlpha().extend({ top: lado, bottom: lado, left: lado, right: lado, background: '#000' }).png().toBuffer();
  const recorte = await sharp(ampliada)
    .extract({ left: left + lado, top: top + lado, width: lado, height: lado })
    .resize(LADO, LADO).raw().toBuffer();
  // «Color a alfa» contra el negro: la opacidad es el canal más brillante y el color se recupera dividiendo por ella.
  const px = Buffer.alloc(LADO * LADO * 4);
  for (let p = 0; p < LADO * LADO; p++) {
    const [r, g, b] = [recorte[p * 3], recorte[p * 3 + 1], recorte[p * 3 + 2]];
    const a = Math.max(r, g, b);
    if (a < 6) continue;
    px[p * 4] = Math.min(255, Math.round((r * 255) / a));
    px[p * 4 + 1] = Math.min(255, Math.round((g * 255) / a));
    px[p * 4 + 2] = Math.min(255, Math.round((b * 255) / a));
    px[p * 4 + 3] = a;
  }
  await sharp(px, { raw: { width: LADO, height: LADO, channels: 4 } }).webp({ quality: 90, alphaQuality: 90 }).toFile(join(SALIDA, `${ORDEN[i]}.webp`));
  console.log(`  ${String(i + 1).padStart(2)} ${ORDEN[i]}`);
}

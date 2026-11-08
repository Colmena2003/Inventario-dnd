// Corta una hoja de 4 × 4 iconos de conjuro hecha con ChatGPT (ver el encargo en fuentes/iconos/) y deja cada icono
// listo para subir en fuentes/iconos/cortados/<slug>.webp, más una vista previa de la hoja ya cortada.
//
//   npx tsx scripts/iconos/cortar-hoja.ts fuentes/iconos/hoja-01.png 1
//   npx tsx scripts/iconos/cortar-hoja.ts fuentes/iconos/hoja-01.png 1 --centro-blanco 7,10   esos iconos tienen el centro
//                                                       blanco a propósito: no se toma por hueco
//
// El orden de los conjuros es el del encargo (scripts/iconos/orden.json): la hoja 1 son los iconos 1-16.
// Si la hoja viene con fondo claro, el blanco se vuelve transparencia (los brillos se conservan) y cada icono se
// pone sobre una baldosa oscura, como los de BG3. Si viene con fondo oscuro, se usa tal cual.

import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { slugIcono } from './slug';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA = join(RAIZ, 'fuentes', 'iconos', 'cortados');
const LADO = 256;
const POR_HOJA = 16;


const [hoja, numero] = [process.argv[2], Number(process.argv[3])];
if (!hoja || !Number.isInteger(numero) || numero < 1) throw new Error('Uso: cortar-hoja.ts <imagen> <número de hoja>');
const orden = JSON.parse(readFileSync(join(RAIZ, 'scripts', 'iconos', 'orden.json'), 'utf8')) as string[];
const centroBlanco = new Set((process.argv[process.argv.indexOf('--centro-blanco') + 1] ?? '').split(',').map(Number).filter(Boolean));
const nombres = orden.slice((numero - 1) * POR_HOJA, numero * POR_HOJA);

/** Baldosa oscura de esquinas redondeadas, con un viñeteado suave. */
const baldosa = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}">
  <defs><radialGradient id="g" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#1c1712"/><stop offset="1" stop-color="#060505"/></radialGradient></defs>
  <rect width="${LADO}" height="${LADO}" rx="30" fill="url(#g)"/></svg>`);
const mascara = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}"><rect width="${LADO}" height="${LADO}" rx="30" fill="#fff"/></svg>`);

/**
 * Quita el fondo blanco. Es fondo el blanco que se alcanza desde el borde de la casilla sin cruzar ningún trazo; el
 * blanco de dentro de un trazo (su centro brillante) se queda. Los píxeles de color pegados al fondo pasan a
 * semitransparentes («color a alfa»), para que el borde del brillo se funda con la baldosa oscura.
 */
function quitarFondo(px: Buffer, w: number, h: number, huecos = true): Buffer {
  const casiBlanco = (i: number) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 228;
  const fondo = new Uint8Array(w * h);
  const pila: number[] = [];
  for (let x = 0; x < w; x++) pila.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) pila.push(y * w, y * w + w - 1);
  // Los huecos encerrados en un anillo (el centro de un círculo) también son fondo: se distinguen del centro de un
  // trazo porque son anchos. Se siembra el relleno en el blanco que no tiene nada de color a 6 píxeles.
  const R = 6;
  for (let y = R; huecos && y < h - R; y++) {
    for (let x = R; x < w - R; x++) {
      const i = y * w + x;
      if (!casiBlanco(i)) continue;
      let ancho = true;
      for (let dy = -R; dy <= R && ancho; dy += 2) for (let dx = -R; dx <= R; dx += 2) if (!casiBlanco(i + dy * w + dx)) { ancho = false; break; }
      if (ancho) pila.push(i);
    }
  }
  while (pila.length) {
    const i = pila.pop()!;
    if (fondo[i] || !casiBlanco(i)) continue;
    fondo[i] = 1;
    const x = i % w, y = (i - x) / w;
    if (x > 0) pila.push(i - 1);
    if (x < w - 1) pila.push(i + 1);
    if (y > 0) pila.push(i - w);
    if (y < h - 1) pila.push(i + w);
  }
  // Lo que toca el fondo (a 2 píxeles) es borde: ahí el blanco se vuelve transparencia.
  const borde = (i: number) => {
    const x = i % w, y = (i - x) / w;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && fondo[yy * w + xx]) return true;
    }
    return false;
  };
  const out = Buffer.alloc(px.length);
  for (let i = 0; i < w * h; i++) {
    if (fondo[i]) continue;
    const [r, g, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    let a = 1;
    if (borde(i)) a = Math.max(0, (Math.max(255 - r, 255 - g, 255 - b) / 255 - 0.07) / 0.93);
    if (a <= 0) continue;
    const c = (v: number) => (a >= 1 ? v : Math.max(0, Math.min(255, Math.round(255 - (255 - v) / a))));
    out[i * 4] = c(r); out[i * 4 + 1] = c(g); out[i * 4 + 2] = c(b); out[i * 4 + 3] = Math.round(a * 255);
  }
  return out;
}

const img = sharp(hoja);
const { width = 0, height = 0 } = await img.metadata();
const celda = { w: width / 4, h: height / 4 };
const { data: todo } = await img.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const claro = (() => { let s = 0, n = 0; for (let i = 0; i < todo.length; i += 3 * 97) { s += todo[i]; n++; } return s / n > 160; })();
console.log(`Hoja ${numero}: ${width}×${height}, fondo ${claro ? 'claro (se quita)' : 'oscuro (se deja)'}`);

mkdirSync(SALIDA, { recursive: true });
const piezas: { input: Buffer; left: number; top: number }[] = [];
for (const [i, nombre] of nombres.entries()) {
  const x = Math.round((i % 4) * celda.w), y = Math.round(Math.floor(i / 4) * celda.h);
  const corte = sharp(hoja).extract({ left: x, top: y, width: Math.floor(celda.w), height: Math.floor(celda.h) })
    .resize(LADO - 24, LADO - 24, { fit: 'contain', background: claro ? '#ffffff' : '#000000' });
  let icono: Buffer;
  if (claro) {
    const { data, info } = await corte.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const sinFondo = await sharp(quitarFondo(data, info.width, info.height, !centroBlanco.has(i + 1)), { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
    icono = await sharp(baldosa).composite([{ input: sinFondo, left: 12, top: 12 }]).png().toBuffer();
  } else {
    icono = await sharp({ create: { width: LADO, height: LADO, channels: 4, background: '#000' } })
      .composite([{ input: await corte.png().toBuffer(), left: 12, top: 12 }]).png().toBuffer();
  }
  const final = await sharp(icono).composite([{ input: mascara, blend: 'dest-in' }]).webp({ quality: 88 }).toBuffer();
  await sharp(final).toFile(join(SALIDA, `${slugIcono(nombre)}.webp`));
  piezas.push({ input: final, left: (i % 4) * (LADO + 8), top: Math.floor(i / 4) * (LADO + 8) });
  console.log(`  ${String(i + 1).padStart(2)} ${nombre}`);
}
const vista = join(RAIZ, 'fuentes', 'iconos', `vista-hoja-${String(numero).padStart(2, '0')}.png`);
await sharp({ create: { width: 4 * LADO + 24, height: 4 * LADO + 24, channels: 4, background: '#2a2219' } }).composite(piezas).png().toFile(vista);
console.log(`Vista previa: ${vista}`);

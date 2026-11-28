// Cuánto pesa un mapa grande convertido a WebP como lo hace la app (A1.10), para calcular la transferencia de Supabase.
//   npx tsx scripts/medir-imagenes.ts [mapa.jpg …]
// Sin archivos, mide mapas sintéticos: «detallado» (textura fina, el peor caso) y «pintado» (más liso, como un mapa
// de batalla dibujado). Con archivos, mide esos (tus mapas). Imprime el tamaño guardado, el peso y el de la miniatura.

import sharp from 'sharp';
import { CALIDAD_MAPA, LADO_MAPA, LADO_MINIATURA, tamanoSeguro } from '../src/domain/imagenes';

const MB = 1024 * 1024;
const fmt = (b: number) => `${(b / MB).toFixed(2)} MB`;

async function sintetico(ancho: number, alto: number, sigma: number): Promise<Buffer> {
  // Ruido de colores suavizado: cuanto menos se suaviza, más detalle y más pesa
  const base = sharp({ create: { width: Math.ceil(ancho / 4), height: Math.ceil(alto / 4), channels: 3, background: { r: 96, g: 84, b: 60 }, noise: { type: 'gaussian', mean: 110, sigma: 45 } } });
  return base.resize(ancho, alto, { kernel: 'cubic' }).blur(sigma).png().toBuffer();
}

async function medir(nombre: string, entrada: Buffer) {
  const m = await sharp(entrada).metadata();
  const t = tamanoSeguro(m.width!, m.height!, LADO_MAPA);
  const mapa = await sharp(entrada).resize(t.ancho, t.alto).webp({ quality: Math.round(CALIDAD_MAPA * 100) }).toBuffer();
  const mini = tamanoSeguro(m.width!, m.height!, LADO_MINIATURA);
  const miniatura = await sharp(entrada).resize(mini.ancho, mini.alto).webp({ quality: 85 }).toBuffer();
  console.log(`${nombre.padEnd(28)} ${m.width}×${m.height} → ${t.ancho}×${t.alto}: ${fmt(mapa.length)} · miniatura ${(miniatura.length / 1024).toFixed(0)} kB`);
  return mapa.length;
}

const archivos = process.argv.slice(2);
if (archivos.length) {
  for (const f of archivos) await medir(f, await sharp(f).toBuffer());
} else {
  for (const [ancho, alto] of [[8000, 5000], [4096, 4096], [8000, 2000]]) {
    await medir(`detallado ${ancho}×${alto}`, await sintetico(ancho, alto, 0.8));
    await medir(`pintado ${ancho}×${alto}`, await sintetico(ancho, alto, 3));
  }
}

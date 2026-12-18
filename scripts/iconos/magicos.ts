// Imágenes de los objetos mágicos: baja las de 5etools (repositorio 5etools-img), las reduce a 384 px y las sube al
// bucket bajo compendio/magicos/. Apunta la URL de cada una en scripts/iconos/magicos.json, que usa el importador
// (importar-5etools.ts --escribir magicos). Lo ya bajado se queda en fuentes/iconos/magicos (fuera del repositorio).
//
//   npx tsx scripts/iconos/magicos.ts            baja, reduce y sube lo que falte
//   npx tsx scripts/iconos/magicos.ts --medir    baja y reduce, sin subir: dice cuánto pesan

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { slug } from '../5etools/conjuros';
import { RAIZ_5ETOOLS } from '../5etools/cargar';

const RAIZ = join(import.meta.dirname, '..', '..');
const CACHE = join(RAIZ, 'fuentes', 'iconos', 'magicos');
const SALIDA = join(import.meta.dirname, 'magicos.json');
const ORIGEN = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/';
const LADO = 384;
const A_LA_VEZ = 8;
const medir = process.argv.includes('--medir');

type Fluff = { images?: { href?: { path?: string } }[] };
const fluff = (JSON.parse(readFileSync(join(RAIZ_5ETOOLS, 'data', 'fluff-items.json'), 'utf8')) as { itemFluff: Fluff[] }).itemFluff;
const rutas = [...new Set(fluff.flatMap((x) => (x.images ?? []).slice(0, 1).map((i) => i.href?.path)).filter((x): x is string => !!x?.startsWith('items/')))].sort();

const env = Object.fromEntries(readFileSync(join(RAIZ, '.env'), 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => {
  const i = l.indexOf('=');
  return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
}));
// Las políticas del bucket solo dejan subir a la carpeta que nombra la cabecera x-party
const almacen = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { global: { headers: { 'x-party': 'compendio' } } }).storage.from('imagenes');

mkdirSync(CACHE, { recursive: true });
const hechas: Record<string, string> = existsSync(SALIDA) ? JSON.parse(readFileSync(SALIDA, 'utf8')) : {};
const guardar = () => writeFileSync(SALIDA, `${JSON.stringify(Object.fromEntries(Object.entries(hechas).sort(([a], [b]) => a.localeCompare(b, 'en'))), null, 1)}\n`);

let siguiente = 0, bytes = 0, listas = 0;
const fallos: string[] = [];
await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
  while (siguiente < rutas.length) {
    const ruta = rutas[siguiente++];
    if (hechas[ruta] && !medir) continue;
    try {
      const nombre = slug(ruta.replace(/^items\//, '').replace(/\.\w+$/, '').replace('+', 'mas '));
      const local = join(CACHE, `${nombre}.webp`);
      if (!existsSync(local)) {
        const r = await fetch(ORIGEN + ruta.split('/').map(encodeURIComponent).join('/'));
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        writeFileSync(local, await sharp(Buffer.from(await r.arrayBuffer())).resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
      }
      const datos = readFileSync(local);
      bytes += datos.length;
      listas++;
      if (listas % 200 === 0) { console.log(`  ${listas}/${rutas.length}`); if (!medir) guardar(); }
      if (medir) continue;
      const archivo = `compendio/magicos/${nombre}-${createHash('sha1').update(datos).digest('hex').slice(0, 8)}.webp`;
      const { error } = await almacen.upload(archivo, datos, { contentType: 'image/webp', cacheControl: '31536000' });
      if (error && !/exists|duplicate/i.test(error.message)) throw new Error(error.message);
      hechas[ruta] = almacen.getPublicUrl(archivo).data.publicUrl;
    } catch (e) { fallos.push(`${ruta}: ${(e as Error).message}`); }
  }
}));
if (!medir) guardar();
console.log(`${listas} imágenes, ${(bytes / 1e6).toFixed(1)} MB en total, ${(bytes / 1e3 / Math.max(1, listas)).toFixed(0)} KB de media. Fallos: ${fallos.length}${fallos.length ? `\n${fallos.slice(0, 15).join('\n')}` : ''}`);

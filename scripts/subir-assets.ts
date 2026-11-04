// Sube los iconos que bajó scripts/scraper-bg3.ts al bucket `imagenes` de Supabase, bajo compendio/, y escribe
// sus URL públicas en los JSON del compendio. Genera además iconos.json: los iconos secundarios de cada icono
// principal de la app, para el editor de objetos.
//
//   npx tsx scripts/subir-assets.ts              sube lo que falte y actualiza los JSON
//   npx tsx scripts/subir-assets.ts --solo-json  no sube nada: solo escribe las URL y iconos.json
//
// Usa las claves de .env (la pública, la misma que la app): el bucket deja subir pero no sobrescribir, así que lo
// que ya está se salta. La limpieza de imágenes de sincro.ts solo mira la carpeta de cada campaña: compendio/ no
// se toca.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICONOS = join(RAIZ, 'scripts', '.cache-bg3', 'iconos');
const DATOS = join(RAIZ, 'src', 'data', 'compendio');
const BUCKET = 'imagenes';
const CARPETA = 'compendio';
const A_LA_VEZ = 6;
const ARCHIVOS = ['armas', 'armaduras', 'hechizos', 'dotes', 'razas', 'clases'];

function leerEnv(): Record<string, string> {
  const f = join(RAIZ, '.env');
  if (!existsSync(f)) throw new Error('Falta .env con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY');
  return Object.fromEntries(readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
  }));
}

function todos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? todos(p) : [p];
  });
}

const TIPOS: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

async function main() {
  const env = leerEnv();
  const url = env.VITE_SUPABASE_URL, clave = env.VITE_SUPABASE_ANON_KEY;
  if (!url || !clave) throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env');
  const sb = createClient(url, clave, { auth: { persistSession: false } });
  const almacen = sb.storage.from(BUCKET);
  const publica = (archivo: string) => almacen.getPublicUrl(`${CARPETA}/${archivo}`).data.publicUrl;
  const sinSubir = new Set<string>();

  if (!process.argv.includes('--solo-json')) {
    // Solo lo que usan los JSON: nada de lo que sobre en la caché llega al bucket
    const usados = new Set([
      ...ARCHIVOS.flatMap((n) => (JSON.parse(readFileSync(join(DATOS, `${n}.json`), 'utf8')) as { iconoArchivo?: string }[]).map((x) => x.iconoArchivo)),
      ...(JSON.parse(readFileSync(join(RAIZ, 'scripts', '.cache-bg3', 'variantes.json'), 'utf8')) as { iconoArchivo: string }[]).map((x) => x.iconoArchivo),
    ]);
    const locales = todos(ICONOS).map((p) => relative(ICONOS, p).replace(/\\/g, '/')).filter((x) => usados.has(x));
    const carpetas = [...new Set(locales.map((x) => x.split('/')[0]))];
    const ya = new Set<string>();
    for (const c of carpetas) {
      for (let desde = 0; ; desde += 1000) {
        const { data, error } = await almacen.list(`${CARPETA}/${c}`, { limit: 1000, offset: desde });
        if (error) throw error;
        for (const a of data ?? []) ya.add(`${c}/${a.name}`);
        if (!data || data.length < 1000) break;
      }
    }
    const faltan = locales.filter((x) => !ya.has(x));
    console.log(`${locales.length} iconos · ${ya.size} ya subidos · ${faltan.length} por subir`);
    let hechos = 0;
    const fallos: string[] = [];
    let siguiente = 0;
    // Un icono que no se ha subido no recibe URL: se vería roto en la app
    await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
      while (siguiente < faltan.length) {
        const archivo = faltan[siguiente++];
        const ext = archivo.split('.').pop()!.toLowerCase();
        const { error } = await almacen.upload(`${CARPETA}/${archivo}`, readFileSync(join(ICONOS, archivo)), { contentType: TIPOS[ext] ?? 'image/webp', cacheControl: '31536000' });
        if (error && !/already exists|duplicate/i.test(error.message)) { fallos.push(`${archivo}: ${error.message}`); sinSubir.add(archivo); }
        if (++hechos % 100 === 0) console.log(`  ${hechos}/${faltan.length}`);
      }
    }));
    if (fallos.length) {
      console.error(`Fallaron ${fallos.length}:\n${fallos.slice(0, 20).join('\n')}`);
      process.exitCode = 1;
    }
    console.log(`Subidos ${faltan.length - fallos.length}.`);
  }

  // Las URL a los JSON
  type Entrada = { iconoArchivo?: string; iconoUrl?: string };
  for (const nombre of ARCHIVOS) {
    const f = join(DATOS, `${nombre}.json`);
    if (!existsSync(f)) continue;
    const lista = JSON.parse(readFileSync(f, 'utf8')) as Entrada[];
    for (const x of lista) if (x.iconoArchivo && !sinSubir.has(x.iconoArchivo)) x.iconoUrl = publica(x.iconoArchivo);
    writeFileSync(f, `${JSON.stringify(lista, null, 1)}\n`);
  }

  // Los secundarios de cada icono principal. Muchos objetos (+1, +2…) comparten dibujo: se compara el contenido
  const dibujos = JSON.parse(readFileSync(join(RAIZ, 'scripts', '.cache-bg3', 'variantes.json'), 'utf8')) as { principal: string; nombre: string; iconoArchivo: string }[];
  const variantes: Record<string, { nombre: string; url: string }[]> = {};
  const vistos = new Set<string>();
  for (const d of dibujos) {
    const contenido = join(ICONOS, d.iconoArchivo);
    if (!existsSync(contenido) || sinSubir.has(d.iconoArchivo)) continue;
    const huella = `${d.principal}:${createHash('sha1').update(readFileSync(contenido)).digest('hex')}`;
    if (vistos.has(huella)) continue;
    vistos.add(huella);
    (variantes[d.principal] ??= []).push({ nombre: d.nombre, url: publica(d.iconoArchivo) });
  }
  for (const l of Object.values(variantes)) l.sort((a, b) => a.nombre.localeCompare(b.nombre));
  writeFileSync(join(DATOS, 'iconos.json'), `${JSON.stringify(variantes, null, 1)}\n`);
  console.log('Variantes:', Object.entries(variantes).map(([k, v]) => `${k} ${v.length}`).join(' · '));
}

main().catch((err) => { console.error(err); process.exit(1); });

// Sube al bucket los iconos cortados por cortar.ts con el tipo conjuros (fuentes/iconos/cortados/) y apunta su URL en
// scripts/iconos/propios.json, que el importador (scripts/importar-5etools.ts) usa para los conjuros de las dos
// ediciones. Cada archivo lleva un trozo de su hash en el nombre: rehacer un icono sube uno nuevo en vez de chocar
// con el anterior (el bucket no deja sobrescribir).
//
//   npx tsx scripts/iconos/subir.ts             sube los que falten
//   npx tsx scripts/iconos/subir.ts --sin spare-the-dying   no sube esos (separados por comas)

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { slugIcono } from './slug';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CORTADOS = join(RAIZ, 'fuentes', 'iconos', 'cortados');
const PROPIOS = join(RAIZ, 'scripts', 'iconos', 'propios.json');

type Propio = { iconoArchivo: string; iconoUrl: string };

const env = Object.fromEntries(readFileSync(join(RAIZ, '.env'), 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => {
  const i = l.indexOf('=');
  return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
}));
// Las políticas del bucket (supabase/06-miembros.sql) solo dejan subir a la carpeta que nombra la cabecera x-party
const almacen = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { global: { headers: { 'x-party': 'compendio' } } }).storage.from('imagenes');

const sin = new Set((process.argv[process.argv.indexOf('--sin') + 1] ?? '').split(',').filter(Boolean));
const orden = JSON.parse(readFileSync(join(RAIZ, 'scripts', 'iconos', 'orden.json'), 'utf8')) as string[];
const porSlug = new Map(orden.map((n) => [slugIcono(n), n]));
const propios: Record<string, Propio> = existsSync(PROPIOS) ? JSON.parse(readFileSync(PROPIOS, 'utf8')) : {};

let subidos = 0;
for (const f of readdirSync(CORTADOS).filter((x) => x.endsWith('.webp')).sort()) {
  const slug = f.replace(/\.webp$/, '');
  const nombre = porSlug.get(slug);
  if (!nombre || sin.has(slug)) continue;
  const datos = readFileSync(join(CORTADOS, f));
  const archivo = `conjuros/propios/${slug}-${createHash('sha1').update(datos).digest('hex').slice(0, 8)}.webp`;
  if (propios[nombre]?.iconoArchivo === archivo) continue;
  const { error } = await almacen.upload(`compendio/${archivo}`, datos, { contentType: 'image/webp', cacheControl: '31536000' });
  if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`${f}: ${error.message}`);
  propios[nombre] = { iconoArchivo: archivo, iconoUrl: almacen.getPublicUrl(`compendio/${archivo}`).data.publicUrl };
  subidos++;
  console.log(`  ${nombre}`);
}
const ordenado = Object.fromEntries(Object.entries(propios).sort(([a], [b]) => a.localeCompare(b, 'en')));
writeFileSync(PROPIOS, `${JSON.stringify(ordenado, null, 1)}\n`);
console.log(`${subidos} subidos; ${Object.keys(ordenado).length} conjuros con icono propio`);

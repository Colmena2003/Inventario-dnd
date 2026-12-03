// Los iconos de resistencia, inmunidad y vulnerabilidad de Baldur's Gate 3 (bg3.wiki, Template:Resistance): uno por
// tipo de daño y estado («Fire_Resistance_Full.png», «Cold_Vulnerability.png»…). Los baja a src/assets/bg3 como los
// demás (128 px, webp) y los apunta en data/iconosBg3.json como «defensa:<estado>:<tipo>». iconos-tablero.ts también
// los tiene en su lista (FIJOS), así que una pasada completa no los borra.
//   npx tsx scripts/bg3/iconos-defensas.ts

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORIGINALES = join(RAIZ, 'scripts', '.cache-bg3', 'originales');
const ASSETS = join(RAIZ, 'src', 'assets', 'bg3');
const INDICE = join(RAIZ, 'src', 'data', 'iconosBg3.json');
const WIKI = 'https://bg3.wiki';
const AGENTE = 'inventario-dnd-compendio/0.1 (herramienta personal de una mesa de rol)';

export const TIPOS_EN: Record<string, string> = {
  acido: 'Acid', contundente: 'Bludgeoning', cortante: 'Slashing', perforante: 'Piercing', fuego: 'Fire', frio: 'Cold',
  relampago: 'Lightning', trueno: 'Thunder', veneno: 'Poison', necrotico: 'Necrotic', radiante: 'Radiant', psiquico: 'Psychic', fuerza: 'Force',
};
export const ESTADOS: Record<string, string> = {
  resistencia: 'Resistance_Full', resistenciaNM: 'Resistance_NM', inmunidad: 'Immunity', inmunidadNM: 'Immunity_NM', vulnerabilidad: 'Vulnerability',
};

const ruta = (n: string) => { const h = createHash('md5').update(n).digest('hex'); return `/w/images/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(n)}`; };
const slug = (a: string) => a.replace(/\.png$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  const indice = JSON.parse(readFileSync(INDICE, 'utf8')) as { nombres: Record<string, string>; fijos: Record<string, string> };
  mkdirSync(ORIGINALES, { recursive: true });
  mkdirSync(ASSETS, { recursive: true });
  for (const [es, en] of Object.entries(TIPOS_EN)) {
    for (const [estado, sufijo] of Object.entries(ESTADOS)) {
      const archivo = `${en}_${sufijo}.png`;
      const orig = join(ORIGINALES, archivo);
      if (!existsSync(orig)) {
        await new Promise((r) => setTimeout(r, 1000));
        const r = await fetch(WIKI + ruta(archivo), { headers: { 'User-Agent': AGENTE } });
        if (!r.ok) { console.warn(`  ${r.status}: ${archivo}`); continue; }
        writeFileSync(orig, Buffer.from(await r.arrayBuffer()));
      }
      const s = slug(archivo);
      const destino = join(ASSETS, `${s}.webp`);
      if (!existsSync(destino)) {
        await sharp(orig).resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86, alphaQuality: 90 }).toFile(destino);
      }
      indice.fijos[`defensa:${estado}:${es}`] = s;
    }
  }
  const orden = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(INDICE, `${JSON.stringify({ nombres: orden(indice.nombres), fijos: orden(indice.fijos) }, null, 1)}\n`);
  console.log('Listo.');
}

// Solo al llamarlo directamente (iconos-tablero.ts lo importa por sus listas)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });

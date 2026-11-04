// Extrae de bg3.wiki conjuros, dotes, razas, clases, armas y armaduras base, y los deja como JSON
// estáticos en src/data/compendio/ con `version: "2014"`. Los objetos mágicos y únicos del juego NO se bajan: ni sus
// fichas ni sus dibujos. Los iconos se guardan en scripts/.cache-bg3/iconos/ y se suben con scripts/subir-assets.ts.
//
//   npx tsx scripts/scraper-bg3.ts               todo (la primera vez, unos 30 minutos)
//   npx tsx scripts/scraper-bg3.ts --limite 20   solo 20 fichas por lista, para probar (escribe en la caché, no en los JSON)
//
// Respeta el robots.txt de la wiki: solo pide páginas /wiki/... e imágenes /w/images/..., nunca /w/api.php ni
// URL con «?action=», una petición por segundo. Lo ya bajado se guarda en la caché y no se vuelve a pedir.
// Los textos de bg3.wiki son CC BY-NC-SA 4.0 / CC BY-SA 4.0: ver src/data/compendio/LICENCIA.md.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import type { EntradaClase, EntradaConjuro, EntradaDote, EntradaObjeto, EntradaRaza } from '../src/domain/compendio';
import {
  CAR_INGLES, CLASE_INGLES, costeEnEspanol, DANO_INGLES, duracionDe, ESCUELA_INGLES, nivelAutomatizacion,
} from '../src/domain/compendioEfectos';
import type { Caracteristica, DatosArmadura, PlantillaEfecto, PropiedadArma, Rareza, SalvacionHab, Tamano, TiradaHab } from '../src/domain/tipos';
import { ARMADURAS_BASE, ARMAS_BASE, DOTES, EFECTOS_CONJURO, ESCUDOS_BASE, NO_SON_CONJUROS, POR_NIVEL, RAZAS } from './bg3/curado';
import { conLanzamiento } from './bg3/lanzamientos';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RAIZ, 'scripts', '.cache-bg3');
const SALIDA = join(RAIZ, 'src', 'data', 'compendio');
const WIKI = 'https://bg3.wiki';
const VERSION = '2014' as const;
const AGENTE = 'inventario-dnd-compendio/0.1 (herramienta personal de una mesa de rol)';
const PAUSA_MS = 1000;

const limite = (() => {
  const i = process.argv.indexOf('--limite');
  return i > 0 ? Number(process.argv[i + 1]) : Infinity;
})();

// ── Red, con caché y a una petición por segundo ────────────────────

let ultima = 0;
let pedidas = 0;

async function pedir(ruta: string): Promise<Response> {
  if (!/^\/(wiki\/|w\/images\/)/.test(ruta) || ruta.includes('?') || ruta.includes('Special:')) throw new Error(`robots.txt no permite pedir ${ruta}`);
  for (let intento = 0; ; intento++) {
    const espera = ultima + PAUSA_MS - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    ultima = Date.now();
    pedidas++;
    const r = await fetch(WIKI + ruta, { headers: { 'User-Agent': AGENTE } });
    if ((r.status === 429 || r.status >= 500) && intento < 4) {
      const pausa = Number(r.headers.get('retry-after')) * 1000 || 5000 * 2 ** intento;
      console.warn(`  ${r.status} en ${ruta}: espero ${Math.round(pausa / 1000)} s`);
      await new Promise((res) => setTimeout(res, pausa));
      continue;
    }
    return r;
  }
}

const enCache = (ruta: string) => join(CACHE, 'html', `${ruta.replace(/^\/wiki\//, '').replace(/[^\w.%-]+/g, '_')}.html`);

/** La página HTML (de la caché si ya se bajó); null si no existe. */
async function pagina(ruta: string): Promise<CheerioAPI | null> {
  const f = enCache(ruta);
  if (existsSync(f)) return cheerio.load(readFileSync(f, 'utf8'));
  const r = await pedir(ruta);
  if (!r.ok) { console.warn(`  ${r.status}: ${ruta}`); return null; }
  const html = await r.text();
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
  return cheerio.load(html);
}

const texto = (s: string) => s.replace(/[⁠​]/g, '').replace(/\[[^\]]{0,30}\]/g, '').replace(/\s+/g, ' ').trim();

/** Para el nombre de un archivo: sin caracteres que Supabase Storage rechaza. */
const slug = (s: string) => decodeURIComponent(s).replace(/^\/wiki\//, '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

/**
 * Baja un icono en miniatura (o el original si no hay miniatura) a la caché. Devuelve su ruta relativa: es la
 * misma que tendrá en el bucket, bajo compendio/.
 */
async function bajarIcono(original: string | undefined, carpeta: string, nombre: string, ancho = 128): Promise<string | undefined> {
  if (!original) return undefined;
  const m = original.match(/^\/w\/images\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)$/);
  if (!m) return undefined;
  const ext = /\.webp$/i.test(m[2]) ? '' : '.webp';
  const miniatura = `${carpeta}/${nombre}.webp`;
  if (existsSync(join(CACHE, 'iconos', miniatura))) return miniatura;
  const propia = (m[2].match(/\.\w+$/)?.[0] ?? '.webp').toLowerCase();
  const entera = `${carpeta}/${nombre}${propia}`;
  if (existsSync(join(CACHE, 'iconos', entera))) return entera;
  let r = await pedir(`/w/images/thumb/${m[1]}/${m[2]}/${ancho}px-${m[2]}${ext}`);
  let archivo = miniatura;
  if (!r.ok) {
    // Imagen más pequeña que la miniatura: se usa la original, con su extensión
    r = await pedir(original);
    if (!r.ok) { console.warn(`  sin icono ${nombre}: ${r.status}`); return undefined; }
    archivo = entera;
  }
  const destino = join(CACHE, 'iconos', archivo);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
  return archivo;
}

/** Baja un archivo tal cual: las siluetas de arma son de 60 px y no tienen miniatura mayor. */
async function bajarOriginal(original: string, carpeta: string, nombre: string): Promise<string | undefined> {
  const archivo = `${carpeta}/${nombre}${(original.match(/\.\w+$/)?.[0] ?? '.png').toLowerCase()}`;
  const destino = join(CACHE, 'iconos', archivo);
  if (existsSync(destino)) return archivo;
  const r = await pedir(original);
  if (!r.ok) { console.warn(`  sin icono ${nombre}: ${r.status}`); return undefined; }
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
  return archivo;
}

// ── Piezas comunes de una ficha de la wiki ─────────────────────────

const cuerpo = ($: CheerioAPI) => $('.mw-parser-output').first();

/** La imagen grande de la ficha (`a.mw-file-source` es su enlace al archivo original). */
function imagenDe($: CheerioAPI): string | undefined {
  const c = cuerpo($);
  return c.find('.bg3wiki-tooltip-box figure a.mw-file-source').first().attr('href') ?? c.find('figure a.mw-file-source').first().attr('href');
}

/** dt y dd de la lista de propiedades. */
function propiedades($: CheerioAPI): { dt: string; dd: string[] }[] {
  const r: { dt: string; dd: string[] }[] = [];
  cuerpo($).find('.bg3wiki-property-list dl').first().children().each((_, e) => {
    const s = texto($(e).text());
    if (e.tagName === 'dt') r.push({ dt: s, dd: [] });
    else if (r.length) r[r.length - 1].dd.push(s);
  });
  return r;
}

/** Lo que hay debajo de un título, hasta el siguiente: incluye el texto suelto, que MediaWiki no siempre envuelve. */
function seccion($: CheerioAPI, titulo: RegExp): string {
  let r = '';
  cuerpo($).find('h2, h3').each((_, h) => {
    if (r || !titulo.test(texto($(h).find('.mw-headline').text() || $(h).text()))) return;
    const trozos: string[] = [];
    let n = h.next;
    while (n && !('tagName' in n && /^h[23]$/.test(n.tagName))) {
      if (!('tagName' in n && /^(style|script|figure)$/.test(n.tagName))) trozos.push($(n).text());
      n = n.next;
    }
    r = texto(trozos.join(' '));
  });
  return r;
}

/** Todo lo que se extrae de equipo es base, así que siempre es común. */
const RAREZA_BASE: Rareza = 'común';

const datoItem = (dds: string[]) => {
  const de = (re: RegExp) => dds.map((d) => d.match(re)).find(Boolean);
  return {
    pesoKg: Number(de(/Weight:\s*([\d.]+)\s*kg/)?.[1] ?? 0),
    valorPo: Number((de(/Price:\s*([\d,.]+)\s*gp/)?.[1] ?? '0').replace(',', '')),
  };
};

/** Las filas de «Item» de una lista, sin las del apartado de contenido antiguo. */
function filasDeLista($: CheerioAPI): { href: string; nombre: string; seccion: string }[] {
  const r: { href: string; nombre: string; seccion: string }[] = [];
  let actual = '';
  let parar = false;
  cuerpo($).find('h2, h3, table.wikitable').each((_, n) => {
    if (parar) return;
    if (n.tagName !== 'table') {
      actual = texto($(n).find('.mw-headline').text() || $(n).text());
      if (/legacy|unused|unobtainable|inaccessible/i.test(actual)) parar = true;
      return;
    }
    if (!/^\s*Item/.test($(n).find('tr').first().text())) return;
    $(n).find('tr').slice(1).each((_, tr) => {
      const a = $(tr).find('a[title]').first();
      const href = a.attr('href');
      if (href?.startsWith('/wiki/') && !href.includes(':')) r.push({ href, nombre: a.attr('title') ?? texto(a.text()), seccion: actual });
    });
  });
  return [...new Map(r.map((x) => [x.href, x])).values()];
}

// ── Objetos ────────────────────────────────────────────────────────

/** Familia de arma de la wiki: su icono principal en la app y su nombre en español. */
const FAMILIAS: Record<string, { icono: string; es: string }> = {
  Longswords: { icono: 'sword', es: 'Espada larga' }, Greatswords: { icono: 'sword', es: 'Espadón' }, Shortswords: { icono: 'sword', es: 'Espada corta' },
  Scimitars: { icono: 'sword', es: 'Cimitarra' }, Rapiers: { icono: 'sword', es: 'Estoque' },
  Battleaxes: { icono: 'axe', es: 'Hacha de batalla' }, Greataxes: { icono: 'axe', es: 'Gran hacha' }, Handaxes: { icono: 'axe', es: 'Hacha de mano' },
  Daggers: { icono: 'dagger', es: 'Daga' }, Sickles: { icono: 'dagger', es: 'Hoz' },
  Longbows: { icono: 'bow', es: 'Arco largo' }, Shortbows: { icono: 'bow', es: 'Arco corto' }, 'Hand Crossbows': { icono: 'bow', es: 'Ballesta de mano' },
  'Light Crossbows': { icono: 'bow', es: 'Ballesta ligera' }, 'Heavy Crossbows': { icono: 'bow', es: 'Ballesta pesada' },
  Warhammers: { icono: 'hammer', es: 'Martillo de guerra' }, Mauls: { icono: 'hammer', es: 'Mazo' }, 'Light Hammers': { icono: 'hammer', es: 'Martillo ligero' },
  Maces: { icono: 'hammer', es: 'Maza' }, Morningstars: { icono: 'hammer', es: 'Lucero del alba' }, Clubs: { icono: 'hammer', es: 'Clava' }, Greatclubs: { icono: 'hammer', es: 'Gran clava' },
  Flails: { icono: 'hammer', es: 'Mangual' }, 'War Picks': { icono: 'hammer', es: 'Pico de guerra' },
  Quarterstaves: { icono: 'staff', es: 'Bastón' }, Spears: { icono: 'staff', es: 'Lanza' }, Pikes: { icono: 'staff', es: 'Pica' }, Halberds: { icono: 'staff', es: 'Alabarda' },
  Glaives: { icono: 'staff', es: 'Guja' }, Tridents: { icono: 'staff', es: 'Tridente' }, Javelins: { icono: 'staff', es: 'Jabalina' },
};

const PROP_ARMA: [RegExp, PropiedadArma][] = [
  [/^finesse$/i, 'sutil'], [/^light$/i, 'ligera'], [/^heavy$/i, 'pesada'], [/^two-handed$/i, 'dosManos'], [/^versatile$/i, 'versatil'],
  [/^reach$/i, 'alcance'], [/^thrown$/i, 'arrojadiza'], [/^ammunition$/i, 'municion'], [/^loading$/i, 'recarga'],
];

const dadosDe = (s: string) => s.match(/\d+d\d+(?:\s*\+\s*\d+)?/)?.[0].replace(/\s+/g, '');
const tipoDanoDe = (s: string) => {
  // «8d6Fire»: al quitar el separador invisible, el tipo queda pegado a los dados
  const m = s.replace(/(\d)([A-Za-z])/g, '$1 $2').match(new RegExp(`\\b(${Object.keys(DANO_INGLES).join('|')})\\b`, 'i'));
  return m ? DANO_INGLES[m[1].toLowerCase()] : undefined;
};

/** La cita de ambientación de la ficha: lo único que tiene de texto un objeto base. */
const citaDe = ($: CheerioAPI) => texto(cuerpo($).find('.bg3wiki-blockquote-text').first().text());

/** Un arma base con el icono de su familia (la silueta que la wiki usa para cada tipo de arma). */
async function arma(href: string, nombre: string, tipoArma: 'sencilla' | 'marcial', familia: string, iconoArchivo?: string): Promise<EntradaObjeto | null> {
  const $ = await pagina(href);
  if (!$) return null;
  const props = propiedades($);
  const dds = props.flatMap((p) => p.dd);
  const danos = props.filter((p) => /damage/i.test(p.dt));
  const una = danos.find((p) => /one-handed/i.test(p.dt)) ?? danos[0];
  const dos = danos.find((p) => /two-handed/i.test(p.dt));
  const dado = una && dadosDe(una.dd.join(' '));
  if (!dado) { console.warn(`  sin daño: ${nombre}`); return null; }
  const { pesoKg, valorPo } = datoItem(dds);
  const rareza = RAREZA_BASE;
  const propiedadesArma = PROP_ARMA.filter(([re]) => dds.some((d) => re.test(d))).map(([, p]) => p);
  const alcanceODistancia = dds.map((d) => d.match(/^Range:\s*([\d.]+\s*m)/)?.[1]).find(Boolean);
  const distancia = /bow/i.test(familia);
  if (distancia && !propiedadesArma.includes('municion')) propiedadesArma.push('municion');
  // En un arma cuerpo a cuerpo, «Range» es su alcance (guja, alabarda, pica), no una distancia de tiro
  if (!distancia && alcanceODistancia && !propiedadesArma.includes('alcance') && !propiedadesArma.includes('arrojadiza')) propiedadesArma.push('alcance');
  const rango = distancia || propiedadesArma.includes('arrojadiza') ? alcanceODistancia : undefined;
  const fam = FAMILIAS[familia];
  return {
    id: `arma:${slug(href)}`, version: VERSION, categoria: 'arma', nombre, familia: fam?.es ?? familia, descripcion: citaDe($),
    wiki: WIKI + href, automatizacion: 'completa', ...(iconoArchivo ? { iconoArchivo } : {}),
    objeto: {
      nombre, icono: (fam?.icono ?? 'sword') as never, categoria: 'Armas', tipo: 'arma', subtipo: fam?.es ?? familia, rareza, pesoKg, valorPo, ranuraEquipo: distancia ? 'distancia' : 'cuerpoACuerpo', tipoArma, dado,
      ...(dos ? { dadoVersatil: dadosDe(dos.dd.join(' ')) } : {}), tipoDano: tipoDanoDe(una.dd.join(' ')) ?? 'cortante', propiedades: propiedadesArma, ...(rango ? { rango } : {}),
    },
  };
}

const TIPO_ARMADURA: [RegExp, DatosArmadura['tipo']][] = [[/light/i, 'ligera'], [/medium/i, 'media'], [/heavy/i, 'pesada']];

async function armadura(href: string, nombre: string, seccionLista: string): Promise<EntradaObjeto | null> {
  const $ = await pagina(href);
  if (!$) return null;
  // Armaduras y escudos no traen lista de propiedades: los datos van sueltos en el texto de la ficha
  const todo = texto(cuerpo($).find('.bg3wiki-tooltip-box').first().text());
  const ca = todo.match(/(\d+)\s*Armou?r Class/i);
  if (!ca) { console.warn(`  sin CA: ${nombre}`); return null; }
  const tipo = TIPO_ARMADURA.find(([re]) => re.test(seccionLista) || re.test(todo.slice(0, 200)))?.[1] ?? 'ropa';
  const { pesoKg, valorPo } = datoItem([todo]);
  const rareza = RAREZA_BASE;
  const sigilo = /stealth[^.]{0,40}disadvantage|disadvantage[^.]{0,40}stealth/i.test(todo);
  const iconoArchivo = await bajarIcono(imagenDe($), 'armaduras', slug(href));
  return {
    id: `armadura:${slug(href)}`, version: VERSION, categoria: 'armadura', nombre, descripcion: citaDe($), wiki: WIKI + href, automatizacion: 'completa', ...(iconoArchivo ? { iconoArchivo } : {}),
    objeto: {
      nombre, icono: 'armor' as never, categoria: 'Armaduras', tipo: 'armadura', rareza, pesoKg, valorPo, ranuraEquipo: 'armadura',
      armadura: { tipo, caBase: Number(ca[1]), ...(sigilo ? { sigiloDesventaja: true } : {}) },
    },
  };
}

async function escudo(href: string, nombre: string): Promise<EntradaObjeto | null> {
  const $ = await pagina(href);
  if (!$) return null;
  const todo = texto(cuerpo($).find('.bg3wiki-tooltip-box').first().text());
  const ca = todo.match(/\+?(\d+)\s*Armou?r Class/i);
  const { pesoKg, valorPo } = datoItem([todo]);
  const rareza = RAREZA_BASE;
  const iconoArchivo = await bajarIcono(imagenDe($), 'escudos', slug(href));
  return {
    id: `armadura:${slug(href)}`, version: VERSION, categoria: 'armadura', nombre, familia: 'Escudo', descripcion: citaDe($), wiki: WIKI + href, automatizacion: 'completa', ...(iconoArchivo ? { iconoArchivo } : {}),
    objeto: {
      nombre, icono: 'shield' as never, categoria: 'Armaduras', tipo: 'escudo', rareza, pesoKg, valorPo, ranuraEquipo: 'cuerpoACuerpo', bonoCa: Number(ca?.[1] ?? 2),
    },
  };
}

/** Iconos secundarios del selector: las siluetas de cada familia y los dibujos del equipo base. Lo lee scripts/subir-assets.ts. */
const variantes: { principal: string; nombre: string; iconoArchivo: string }[] = [];
const anotarDibujo = (principal: string, nombre: string, iconoArchivo?: string) => { if (iconoArchivo) variantes.push({ principal, nombre, iconoArchivo }); };

// ── Conjuros ───────────────────────────────────────────────────────

const CARS_ABREV = /\b(STR|DEX|CON|INT|WIS|CHA)\b/;

function exitoEnEspanol(s: string) {
  if (/half/i.test(s)) return 'mitad de daño';
  if (/no effect|negat|unaffected|not affected/i.test(s)) return 'no le afecta';
  return s;
}

async function conjuro(href: string, nombre: string, nivelLista: number): Promise<EntradaConjuro | null> {
  const $ = await pagina(href);
  if (!$) return null;
  const c = cuerpo($);
  const props = propiedades($);
  const dds = props.flatMap((p) => p.dd);
  const intro = texto(c.find('.bg3wiki-tooltip-box').first().text()).slice(0, 300);
  const coste = props.find((p) => /^cost$/i.test(p.dt))?.dd.join(' ') ?? '';
  // La lista enlaza también páginas que no son conjuros («Concentration», «Spells»…): esas no tienen coste
  if (!coste || NO_SON_CONJUROS.has(nombre)) return null;
  const nivel = Number(coste.match(/Level (\d) Spell Slot/i)?.[1] ?? nivelLista);
  const escuela = ESCUELA_INGLES[(intro.match(/\b(abjuration|conjuration|divination|enchantment|evocation|illusion|necromancy|transmutation)\b/i)?.[1] ?? '').toLowerCase()];
  const concentracion = dds.some((d) => /^concentration$/i.test(d));
  const alcance = dds.map((d) => d.match(/^(?:Range|Melee):\s*([\d.]+\s*m|Self)/i)?.[1]).find(Boolean)?.replace(/^self$/i, 'Personal').replace('.', ',');
  const tecnico = c.text().match(/Spell flags[\s\S]{0,400}/)?.[0] ?? '';

  const tiradas: TiradaHab[] = [];
  const descripcion = seccion($, /^Description$/i);
  // Ataque de conjuro: la wiki lo anuncia en sus detalles, en los datos técnicos o en la descripción
  if (/\battack roll\b|\bspell attack\b/i.test(dds.join(' ')) || /\b(?:IsAttack|SpellAttack|Spell Attack)\b/i.test(tecnico) || /\bmake a (?:melee |ranged )?spell attack\b/i.test(descripcion)) {
    tiradas.push({ tipo: 'ataque', formula: '1d20', bonoConjuros: true });
  }
  for (const p of props) {
    if (/^damage/i.test(p.dt)) {
      for (const dd of p.dd) {
        const f = dadosDe(dd);
        if (f) tiradas.push({ tipo: 'dano', formula: f, ...(tipoDanoDe(dd) ? { etiqueta: tipoDanoDe(dd) } : {}), ...(/spellcasting modifier/i.test(dd) ? { modConjuros: true } : {}) });
      }
    } else if (/^healing/i.test(p.dt)) {
      const dd = p.dd.join(' ');
      const f = dadosDe(dd);
      if (f) tiradas.push({ tipo: 'curacion', formula: f, ...(/spellcasting modifier/i.test(dd) ? { modConjuros: true } : {}) });
    }
  }

  let salvacion: SalvacionHab | undefined;
  const dSalv = dds.find((d) => /\bSave\b/.test(d) && CARS_ABREV.test(d));
  if (dSalv) {
    const car = CAR_INGLES[dSalv.match(CARS_ABREV)![1].toLowerCase()] as Caracteristica;
    const exito = dSalv.match(/On Save:\s*(.+?)\)?$/)?.[1];
    salvacion = { car, cdConjuros: true, ...(exito ? { exito: exitoEnEspanol(exito.replace(/\.$/, '')) } : {}) };
  }

  // Niveles superiores
  const superior = seccion($, /^At higher levels$/i).replace(/Technical details[\s\S]*$/, '').replace(/(\dd\d+)(?=[A-Za-z])/g, '$1 ').trim();
  const sinMejora = /no additional benefit/i.test(superior);
  // «Cada dos niveles» o «a nivel 3 o 4 sube a…» no son dados por nivel: se quedan en el texto de la tarjeta
  const porTramos = /every (?:two|2)|\d(?:st|nd|rd|th)[ -](?:or|and) \d(?:st|nd|rd|th)/i.test(superior);
  const porNivel = POR_NIVEL[nombre] ?? (sinMejora || porTramos || nivel === 0 ? undefined : superior.match(/(\d+d\d+)/)?.[1]);
  const escalaTruco = nivel === 0 && tiradas.some((t) => t.tipo === 'dano') && /level 5|levels? 5|5th/i.test(superior + descripcion);

  // Los estados se enseñan; solo los conjuros de EFECTOS_CONJURO se pueden poner en la hoja de quien los lanza
  const curado = EFECTOS_CONJURO[nombre];
  const estados: string[] = [];
  let efecto: PlantillaEfecto | undefined;
  let duracion: PlantillaEfecto['duracion'] = concentracion ? { tipo: 'tiempo', segundos: 60 } : { tipo: 'indefinida' };
  let sueltas = 0;
  const entendidas = (tiradas.length ? 1 : 0) + (salvacion ? 1 : 0) + (curado ? 1 : 0);
  c.find('h2, h3').filter((_, h) => /^Condition:/i.test(texto($(h).text()))).each((_, h) => {
    const nombreEstado = texto($(h).find('.mw-headline').text() || $(h).text()).replace(/^Condition:\s*/i, '');
    const t = seccion($, new RegExp(`^Condition:\\s*${nombreEstado.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    if (!t) return;
    estados.push(`${nombreEstado}: ${t}`);
    if (estados.length === 1 && /Duration:/i.test(t)) duracion = duracionDe(t);
    // Lo que le pasa al objetivo lo aplica la mesa
    if (!curado) sueltas++;
  });
  if (curado) efecto = { nombre, modificadores: curado, duracion, ...(concentracion ? { concentracion: true } : {}) };

  const clases = new Set<string>();
  c.find('h2, h3').filter((_, h) => /How to learn/i.test($(h).text())).first().nextUntil('h2').find('a[title]').each((_, a) => {
    const es = CLASE_INGLES[($(a).attr('title') ?? '').toLowerCase()];
    if (es) clases.add(es);
  });

  const largo = [descripcion, superior && !sinMejora ? `A niveles superiores: ${superior}` : '', ...estados].filter(Boolean).join('\n\n');
  const iconoArchivo = await bajarIcono(imagenDe($), 'conjuros', slug(href));
  return {
    id: `conjuro:${slug(href)}`, version: VERSION, categoria: 'conjuro', nombre, descripcion: largo, wiki: WIKI + href,
    automatizacion: nivelAutomatizacion(entendidas, sueltas), ...(iconoArchivo ? { iconoArchivo } : {}),
    coste: costeEnEspanol(coste) || (nivel ? `Nivel ${nivel}` : 'Truco'), ...(alcance ? { alcance } : {}), clases: [...clases].sort(),
    conjuro: {
      nivel, ...(escuela ? { escuela } : {}), ...(concentracion ? { concentracion: true } : {}), ...(porNivel ? { porNivel } : {}), ...(escalaTruco ? { escalaTruco: true } : {}), ...(efecto ? { efecto } : {}),
    },
    mecanica: salvacion ? 'salvacion' : tiradas.length ? 'tirada' : 'texto',
    ...(salvacion ? { tiradas: tiradas.filter((t) => t.tipo !== 'ataque'), salvacion } : tiradas.length ? { tiradas } : {}),
  };
}

function listaConjuros($: CheerioAPI): { href: string; nombre: string; nivel: number }[] {
  const r: { href: string; nombre: string; nivel: number }[] = [];
  let nivel = -1;
  cuerpo($).children().each((_, e) => {
    if (/^h[23]$/.test(e.tagName)) {
      const t = texto($(e).find('.mw-headline').text());
      nivel = /^Cantrips/i.test(t) ? 0 : Number(t.match(/^Level (\d) spells/i)?.[1] ?? -1);
    } else if (nivel >= 0) {
      $(e).find('li a[title]').each((_, a) => {
        const href = $(a).attr('href');
        if (href?.startsWith('/wiki/') && !href.includes(':')) r.push({ href, nombre: $(a).attr('title')!, nivel });
      });
    }
  });
  return [...new Map(r.map((x) => [x.href, x])).values()];
}

// ── Dotes ──────────────────────────────────────────────────────────

async function dotes(): Promise<EntradaDote[]> {
  const $ = await pagina('/wiki/Feats');
  if (!$) throw new Error('No se pudo leer la lista de dotes');
  const crudas: { nombre: string; href: string; texto: string[] }[] = [];
  let actual: (typeof crudas)[number] | null = null;
  let saltar = false;
  cuerpo($).find('table.wikitable').first().find('tr').slice(1).each((_, tr) => {
    const cab = $(tr).children('th').first();
    const td = $(tr).children('td').last();
    // «Bugs» y «Notes» son subtítulos sin celda de texto: la fila que les sigue no es de la dote
    if (cab.length && !td.length) { saltar = true; return; }
    if (saltar) { saltar = false; return; }
    if (cab.length) {
      const nombre = texto(cab.text());
      actual = { nombre, href: `/wiki/${nombre.replace(/ /g, '_')}`, texto: [] };
      crudas.push(actual);
    }
    if (actual && td.length) actual.texto.push(texto(td.text()));
  });
  const r: EntradaDote[] = [];
  for (const d of crudas.slice(0, limite)) {
    const todo = d.texto.join(' ').replace(new RegExp(`^${d.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:?\\s*`), '');
    // Las dotes van revisadas a mano; una nueva en la wiki se queda como texto y avisa
    const curada = DOTES[d.nombre];
    if (!curada) console.warn(`  dote sin curar: ${d.nombre}`);
    const $d = await pagina(d.href);
    const iconoArchivo = $d ? await bajarIcono(imagenDe($d), 'dotes', slug(d.href)) : undefined;
    r.push({
      id: `dote:${slug(d.href)}`, version: VERSION, categoria: 'dote', nombre: d.nombre, descripcion: todo, wiki: WIKI + d.href, modificadores: curada?.modificadores ?? [],
      automatizacion: curada?.nivel ?? 'texto', ...(curada?.prerrequisito ? { prerrequisito: curada.prerrequisito } : {}), ...(curada?.eleccion ? { eleccion: curada.eleccion } : {}), ...(curada?.eligeHabilidades ? { eligeHabilidades: curada.eligeHabilidades } : {}),
      ...(curada?.usosMax ? { usosMax: curada.usosMax, recarga: curada.recarga } : {}), ...(iconoArchivo ? { iconoArchivo } : {}),
    });
  }
  return r;
}

// ── Razas ──────────────────────────────────────────────────────────

/** La tabla como rejilla, repitiendo las celdas que ocupan varias filas o columnas. */
function rejilla($: CheerioAPI, tabla: Parameters<CheerioAPI>[0]): string[][] {
  const filas: string[][] = [];
  const pendientes: Record<number, { t: string; n: number }> = {};
  $(tabla).find('tr').each((_, tr) => {
    const fila: string[] = [];
    let col = 0;
    const hijos = $(tr).children('th, td').toArray();
    let i = 0;
    while (i < hijos.length || pendientes[col]) {
      if (pendientes[col]) {
        fila[col] = pendientes[col].t;
        if (--pendientes[col].n === 0) delete pendientes[col];
        col++;
        continue;
      }
      const c = $(hijos[i++]);
      const t = texto(c.text());
      const ancho = Number(c.attr('colspan') ?? 1), alto = Number(c.attr('rowspan') ?? 1);
      for (let k = 0; k < ancho; k++) {
        fila[col] = t;
        if (alto > 1) pendientes[col] = { t, n: alto - 1 };
        col++;
      }
    }
    filas.push(fila);
  });
  return filas;
}

/** «Elf» → icono /w/images/…/Race_Elf.png de su página. */
async function iconoRaza(padre: string): Promise<string | undefined> {
  const $ = await pagina(`/wiki/${padre.replace(/ /g, '_')}`);
  if (!$) return undefined;
  const src = cuerpo($).find('img[src*="Race_"]').first().attr('src');
  const m = src?.match(/^\/w\/images\/thumb\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)\//);
  return m ? `/w/images/${m[1]}/${m[2]}` : undefined;
}

const PEQUENAS = /halfling|gnome/i;

async function razas(): Promise<EntradaRaza[]> {
  const $ = await pagina('/wiki/Races');
  if (!$) throw new Error('No se pudo leer la lista de razas');
  const filas = rejilla($, cuerpo($).find('table.wikitable').first()).slice(2);
  const r: EntradaRaza[] = [];
  const iconos = new Map<string, string | undefined>();
  for (const f of filas) {
    const [padre, sub, vel, compRaza, compSub, rasgosRaza, rasgosSub] = f;
    if (!padre || !vel) continue;
    const nombre = sub && sub !== padre ? sub : padre;
    if (r.some((x) => x.nombre === nombre)) continue;
    const pies = Number(vel.match(/\((\d+)\s*ft\)/)?.[1] ?? 30);
    const curada = RAZAS[nombre];
    if (!curada) console.warn(`  raza sin curar: ${nombre}`);
    const partes = [
      `Velocidad: ${vel.replace(/^[A-Za-z]+/, '')}.`, compRaza && compRaza !== '-' ? `Competencias: ${compRaza}.` : '', compSub && compSub !== compRaza && compSub !== '-' ? `De la subraza: ${compSub}.` : '',
      rasgosRaza && rasgosRaza !== '-' ? `Rasgos: ${rasgosRaza}.` : '', rasgosSub && rasgosSub !== rasgosRaza && rasgosSub !== '-' ? `De la subraza: ${rasgosSub}.` : '',
    ].filter(Boolean);
    if (!iconos.has(padre)) iconos.set(padre, await iconoRaza(padre));
    const iconoArchivo = await bajarIcono(iconos.get(padre), 'razas', slug(padre));
    const tamano: Tamano = PEQUENAS.test(nombre) ? 'pequeño' : 'mediano';
    r.push({
      id: `raza:${slug(nombre)}`, version: VERSION, categoria: 'raza', nombre, ...(nombre !== padre ? { padre } : {}), descripcion: partes.join(' '), wiki: `${WIKI}/wiki/${padre.replace(/ /g, '_')}`,
      velocidad: pies, tamano, modificadores: curada?.modificadores ?? [], automatizacion: !curada ? 'texto' : curada.parcial ? 'parcial' : 'completa', ...(curada?.eligeHabilidades ? { eligeHabilidades: curada.eligeHabilidades } : {}),
      ...(curada?.tiradas ? { mecanica: 'salvacion' as const, tiradas: curada.tiradas, salvacion: curada.salvacion } : {}), ...(curada?.usosMax ? { usosMax: curada.usosMax, recarga: curada.recarga } : {}),
      ...(iconoArchivo ? { iconoArchivo } : {}),
    });
  }
  return r;
}

// ── Clases: emblema y datos de creación ─────────────────────────────

const CAR_LARGA: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };

const carsDe = (s: string) => [...s.toLowerCase().matchAll(/strength|dexterity|constitution|intelligence|wisdom|charisma/g)].map((m) => CAR_LARGA[m[0]]);

async function clases(): Promise<EntradaClase[]> {
  const $ = await pagina('/wiki/Classes');
  if (!$) throw new Error('No se pudo leer la lista de clases');
  const imgs = cuerpo($).find('img').toArray().map((i) => $(i).attr('src') ?? '');
  const r: EntradaClase[] = [];
  for (const [ingles, nombre] of Object.entries(CLASE_INGLES)) {
    const titulo = ingles[0].toUpperCase() + ingles.slice(1);
    const src = imgs.find((x) => x.includes(`Class_${titulo}_Badge_Icon`));
    const m = src?.match(/^\/w\/images\/thumb\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)\//);
    const iconoArchivo = m ? await bajarIcono(`/w/images/${m[1]}/${m[2]}`, 'clases', slug(titulo), 256) : undefined;
    if (!iconoArchivo) console.warn(`  sin emblema: ${titulo}`);
    const $p = await pagina(`/wiki/${titulo}`);
    if (!$p) throw new Error(`No se pudo leer la clase ${titulo}`);
    // Los datos van en listas de definición: «Hit points», «Saving throw proficiencies»…
    const datos: Record<string, string> = {};
    cuerpo($p).find('dl dt').each((_, dt) => {
      const k = texto($p(dt).text());
      if (!(k in datos)) datos[k] = texto($p(dt).nextUntil('dt').toArray().map((d) => $p(d).text()).join(', '));
    });
    const seccion = (id: string) => $p(`[id="${id}"]`).closest('h2');
    const resumen = texto(seccion('Overview').nextAll('p').first().text());
    const subclases = [...new Set(seccion('Subclasses').nextAll('div').first().find('a').toArray().map((a) => texto($p(a).text())).filter(Boolean))].join(', ');
    const dato = (re: RegExp) => Object.entries(datos).find(([k]) => re.test(k))?.[1] ?? '';
    const pv = Number(dato(/^hit points/i).match(/level 1:\s*(\d+)/i)?.[1]);
    const principal = carsDe(dato(/^key ability/i) || resumen)[0];
    const salvaciones = carsDe(dato(/^saving throw/i));
    if (!pv || !principal || salvaciones.length !== 2) throw new Error(`Datos incompletos de ${titulo}: ${JSON.stringify(datos)}`);
    const equipo = dato(/^equipment/i);
    const habilidades = dato(/^skills/i).replace(/,?\s*You receive a bonus.*$/i, '');
    const descripcion = [
      resumen,
      subclases && `Subclasses: ${subclases}.`,
      equipo && `Equipment proficiencies: ${equipo}.`,
      habilidades && `Skills (choose ${/^skills.*?(\d)/i.exec(Object.keys(datos).find((k) => /^skills/i.test(k)) ?? '')?.[1] ?? 2}): ${habilidades}`,
    ].filter(Boolean).join('\n\n');
    r.push({
      id: `clase:${ingles}`, version: VERSION, categoria: 'clase', nombre, ingles: titulo, wiki: `${WIKI}/wiki/${titulo}`, descripcion, automatizacion: 'completa',
      dadoGolpe: pv, principal, salvaciones, ...(iconoArchivo ? { iconoArchivo } : {}),
    });
  }
  return r;
}

// ── Principal ──────────────────────────────────────────────────────

function guardar(nombre: string, datos: unknown) {
  // Una prueba con --limite no pisa los datos de verdad
  const dir = Number.isFinite(limite) ? join(CACHE, 'prueba') : SALIDA;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, nombre), `${JSON.stringify(datos, null, 1)}\n`);
}

function resumen(nombre: string, xs: { automatizacion?: string }[]) {
  const n = (a: string) => xs.filter((x) => x.automatizacion === a).length;
  console.log(`${nombre}: ${xs.length} · completa ${n('completa')} · parcial ${n('parcial')} · texto ${n('texto')}`);
}

function dedup<T extends { id: string }>(xs: T[]): T[] {
  return [...new Map(xs.map((x) => [x.id, x])).values()];
}

/** Si la wiki cambia un nombre, mejor enterarse que perder un arma en silencio. */
function avisarFaltan(que: string, nombres: Iterable<string>, hay: { nombre: string }[]) {
  if (Number.isFinite(limite)) return;
  const faltan = [...nombres].filter((n) => !hay.some((x) => x.nombre === n));
  if (faltan.length) console.warn(`  ${que} base que no están en la wiki: ${faltan.join(', ')}`);
}

/** Lista de páginas → fichas, de una en una, con aviso de avance. */
async function recorrer<I, O>(etiqueta: string, lista: I[], f: (x: I) => Promise<O | null>): Promise<O[]> {
  const parte = lista.slice(0, limite);
  const r: O[] = [];
  for (let i = 0; i < parte.length; i++) {
    try {
      const x = await f(parte[i]);
      if (x) r.push(x);
    } catch (err) {
      console.warn(`  fallo en ${etiqueta}: ${(err as Error).message}`);
    }
    if ((i + 1) % 25 === 0) console.log(`  ${etiqueta}: ${i + 1}/${parte.length} · ${pedidas} peticiones`);
  }
  return r;
}

async function main() {
  console.log('Clases…');
  guardar('clases.json', await clases());

  console.log('Dotes…');
  const listaDotes = await dotes();
  guardar('dotes.json', listaDotes);
  resumen('Dotes', listaDotes);
  avisarFaltan('dotes curadas', Object.keys(DOTES), listaDotes);

  console.log('Razas…');
  const listaRazas = await razas();
  guardar('razas.json', listaRazas);
  resumen('Razas', listaRazas);
  avisarFaltan('razas curadas', Object.keys(RAZAS), listaRazas);

  console.log('Conjuros…');
  const $c = await pagina('/wiki/List_of_all_spells');
  const hechizos = (await recorrer('conjuros', listaConjuros($c!), (x) => conjuro(x.href, x.nombre, x.nivel))).map(conLanzamiento);
  guardar('hechizos.json', hechizos);
  resumen('Conjuros', hechizos);
  avisarFaltan('conjuros curados', [...Object.keys(EFECTOS_CONJURO), ...Object.keys(POR_NIVEL)], hechizos);

  console.log('Armas…');
  const $w = await pagina('/wiki/Weapons');
  const familias: { href: string; nombre: string; tipo: 'sencilla' | 'marcial' }[] = [];
  cuerpo($w!).find('table.wikitable').each((_, t) => {
    const cab = texto($w!(t).find('tr').first().text());
    const tipo = /Simple Weapons/.test(cab) ? 'sencilla' : /Martial Weapons/.test(cab) ? 'marcial' : null;
    if (!tipo) return;
    $w!(t).find('a[title]').each((_, a) => {
      const href = $w!(a).attr('href');
      const nombre = $w!(a).attr('title')!;
      if (href?.startsWith('/wiki/') && !href.includes(':') && !familias.some((x) => x.href === href)) familias.push({ href, nombre, tipo });
    });
  });
  const armas: EntradaObjeto[] = [];
  for (const fam of familias) {
    // La silueta de la familia: define el arma, tanto en su ficha como en el selector de iconos
    const silueta = $w!(`img[src*="/${fam.nombre.replace(/ /g, '_')}_Icon."]`).first().attr('src')?.match(/^\/w\/images\/thumb\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)\//);
    const iconoArchivo = silueta ? await bajarOriginal(`/w/images/${silueta[1]}/${silueta[2]}`, 'armas', slug(fam.nombre)) : undefined;
    if (!iconoArchivo) console.warn(`  sin silueta: ${fam.nombre}`);
    if (!FAMILIAS[fam.nombre]) console.warn(`  familia sin traducir: ${fam.nombre}`);
    anotarDibujo(FAMILIAS[fam.nombre]?.icono ?? 'sword', FAMILIAS[fam.nombre]?.es ?? fam.nombre, iconoArchivo);
    const $f = await pagina(fam.href);
    if ($f) armas.push(...await recorrer(fam.nombre, filasDeLista($f).filter((x) => ARMAS_BASE.has(x.nombre)), (x) => arma(x.href, x.nombre, fam.tipo, fam.nombre, iconoArchivo)));
  }
  const armasBase = dedup(armas);
  guardar('armas.json', armasBase);
  resumen('Armas base', armasBase);
  avisarFaltan('armas', ARMAS_BASE, armasBase);

  console.log('Armaduras y escudos base…');
  const $a = await pagina('/wiki/Armour');
  const armaduras = await recorrer('armaduras', filasDeLista($a!).filter((x) => x.nombre in ARMADURAS_BASE), (x) => armadura(x.href, x.nombre, x.seccion));
  const $s = await pagina('/wiki/Shields');
  const escudos = await recorrer('escudos', filasDeLista($s!).filter((x) => x.nombre in ESCUDOS_BASE), (x) => escudo(x.href, x.nombre));
  const armadurasBase = dedup([...armaduras, ...escudos]);
  guardar('armaduras.json', armadurasBase);
  resumen('Armaduras base', armadurasBase);
  avisarFaltan('armaduras', [...Object.keys(ARMADURAS_BASE), ...Object.keys(ESCUDOS_BASE)], armadurasBase);
  for (const a of armadurasBase) anotarDibujo(a.objeto.icono, ARMADURAS_BASE[a.nombre] ?? ESCUDOS_BASE[a.nombre], a.iconoArchivo);

  if (Number.isFinite(limite)) { console.log('Prueba terminada: resultados en scripts/.cache-bg3/prueba/'); return; }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, 'variantes.json'), JSON.stringify(variantes));
  console.log(`Iconos para el selector: ${variantes.length}`);

  console.log(`Hecho: ${pedidas} peticiones nuevas. Ahora: npx tsx scripts/subir-assets.ts`);
}

main().catch((err) => { console.error(err); process.exit(1); });

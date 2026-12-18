// Baja de bg3.wiki los iconos de todo lo que se ve en el tablero y no es un conjuro: los rasgos de clase y subclase,
// los de raza, las dotes, las opciones (metamagia, invocaciones, maniobras, estilos de combate…), los recursos (espacios
// de conjuro, los morados del brujo, ki, puntos de hechicería, canalizar divinidad…), los tipos de daño, las
// condiciones, las acciones comunes, las propiedades de las ventanas informativas y las armas base.
//
//   npx tsx scripts/bg3/iconos-tablero.ts
//
// Deja los dibujos en src/assets/bg3/ (webp de 128 px, transparentes) y el índice en src/data/iconosBg3.json:
//   nombres:  nombre normalizado de un rasgo, dote u opción → archivo (lo usa IconoRasgo para lo que venga del compendio)
//   fijos:    «dano:fuego», «recurso:ki», «condicion:cegado», «glifo:atacar», «arma:longsword»… → archivo
//
// Como scraper-bg3.ts, respeta el robots.txt de la wiki (solo /wiki/... y /w/images/..., una petición por segundo) y
// guarda las páginas en scripts/.cache-bg3/html. Nada de objetos mágicos (ni sus dibujos): solo armas base.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import { ESTADOS, TIPOS_EN } from './iconos-defensas';
import { normalizarBg3 as normalizar } from '../../src/domain/nombresBg3';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(RAIZ, 'scripts', '.cache-bg3');
const ORIGINALES = join(CACHE, 'originales');
const ASSETS = join(RAIZ, 'src', 'assets', 'bg3');
const INDICE = join(RAIZ, 'src', 'data', 'iconosBg3.json');
const COMPENDIO = join(RAIZ, 'src', 'data', 'compendio');
const WIKI = 'https://bg3.wiki';
const AGENTE = 'inventario-dnd-compendio/0.1 (herramienta personal de una mesa de rol)';
const PAUSA_MS = 1000;
const LADO = 128;

// ── Red ─────────────────────────────────────────────────────────────

let ultima = 0;
async function pedir(ruta: string): Promise<Response> {
  if (!/^\/(wiki\/|w\/images\/)/.test(ruta) || ruta.includes('?') || ruta.includes('Special:')) throw new Error(`robots.txt no permite pedir ${ruta}`);
  for (let intento = 0; ; intento++) {
    const espera = ultima + PAUSA_MS - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    ultima = Date.now();
    const r = await fetch(WIKI + ruta, { headers: { 'User-Agent': AGENTE } });
    if ((r.status === 429 || r.status >= 500) && intento < 4) {
      await new Promise((res) => setTimeout(res, 5000 * 2 ** intento));
      continue;
    }
    return r;
  }
}

const enCache = (titulo: string) => join(CACHE, 'html', `${titulo.replace(/[^\w.%-]+/g, '_')}.html`);

async function pagina(titulo: string): Promise<cheerio.CheerioAPI | null> {
  const f = enCache(titulo);
  if (existsSync(f)) return cheerio.load(readFileSync(f, 'utf8'));
  if (existsSync(`${f}.404`)) return null;
  const r = await pedir(`/wiki/${encodeURI(titulo)}`);
  mkdirSync(dirname(f), { recursive: true });
  if (!r.ok) { console.warn(`  ${r.status}: ${titulo}`); writeFileSync(`${f}.404`, ''); return null; }
  const html = await r.text();
  writeFileSync(f, html);
  return cheerio.load(html);
}

/** La ruta de un archivo de la wiki: MediaWiki la deriva del MD5 de su nombre. */
const rutaArchivo = (nombre: string) => {
  const n = nombre.replace(/ /g, '_');
  const h = createHash('md5').update(n).digest('hex');
  return `/w/images/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(n)}`;
};

const slugArchivo = (a: string) => a.replace(/\.(png|webp|jpe?g)$/i, '').replace(/_Icons?$/i, '').toLowerCase().normalize('NFD')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

/** Baja el original (si no está ya) y lo deja en src/assets/bg3 como webp cuadrado de 128 px. null si no existe. */
async function bajar(archivo: string): Promise<string | null> {
  const slug = slugArchivo(archivo);
  const destino = join(ASSETS, `${slug}.webp`);
  const orig = join(ORIGINALES, archivo.replace(/[^\w.+-]+/g, '_'));
  if (!existsSync(orig)) {
    if (existsSync(`${orig}.404`)) return null;
    const r = await pedir(rutaArchivo(archivo));
    mkdirSync(ORIGINALES, { recursive: true });
    if (!r.ok) { writeFileSync(`${orig}.404`, ''); return null; }
    writeFileSync(orig, Buffer.from(await r.arrayBuffer()));
  }
  if (!existsSync(destino)) {
    mkdirSync(ASSETS, { recursive: true });
    await sharp(orig).resize(LADO, LADO, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 86, alphaQuality: 90 }).toFile(destino);
  }
  return slug;
}

// ── Páginas que se recorren ─────────────────────────────────────────

const CLASES = ['Barbarian', 'Bard', 'Cleric', 'Druid', 'Fighter', 'Monk', 'Paladin', 'Ranger', 'Rogue', 'Sorcerer', 'Warlock', 'Wizard'];
const SUELTAS = ['Classes', 'Subclasses', 'Races', 'Feats', 'Conditions', 'Actions', 'Resources', 'Damage_types', 'Metamagic', 'Weapons',
  'Eldritch_Invocations', 'Fighting_Style', 'Manoeuvres', 'Arcane_Shot', 'Passive_feature', 'Class_actions', 'Proficiency'];

interface Hallazgo { titulo: string; archivo: string }

function cosechar($: cheerio.CheerioAPI): Hallazgo[] {
  const out: Hallazgo[] = [];
  $('#mw-content-text a img').each((_, i) => {
    const src = $(i).attr('src') ?? '';
    const m = src.match(/\/w\/images\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/);
    if (!m) return;
    const href = $(i).closest('a').attr('href') ?? '';
    if (!href.startsWith('/wiki/') || href.startsWith('/wiki/File:')) return;
    out.push({ titulo: decodeURIComponent(href.slice(6).split('#')[0]), archivo: decodeURIComponent(m[1]) });
  });
  return out;
}

/** Los enlaces del cuerpo de una página (sin las cajas de navegación del pie). */
function enlaces($: cheerio.CheerioAPI): string[] {
  const s = new Set<string>();
  $('#mw-content-text .mw-parser-output a[href^="/wiki/"]').each((_, a) => {
    if ($(a).closest('.navbox').length) return;
    const t = decodeURIComponent(($(a).attr('href') ?? '').slice(6).split('#')[0]);
    if (t && !/^(File|Category|Special|Template|Guide|Help):/.test(t)) s.add(t);
  });
  return [...s];
}

/** Un icono de habilidad o rasgo (no el dibujo de un objeto mágico, ni el de una raza o clase entera). */
const esIcono = (a: string) => /_Icons?\.(png|webp)$/i.test(a) && !/Unfaded|_Hotbar_|_Small_Icon|^Race_|^Class_|^Background_/i.test(a);

// ── Lo que se busca en la app ───────────────────────────────────────

interface Entrada { nombre: string; rasgos?: { nombre: string }[]; subclases?: { nombre: string; rasgos?: { nombre: string }[] }[]; descripcion?: string }

function nombresDeLaApp(): string[] {
  const leer = (n: string) => JSON.parse(readFileSync(join(COMPENDIO, `${n}.json`), 'utf8')) as Entrada[];
  const s = new Set<string>();
  for (const c of leer('clases')) {
    for (const r of c.rasgos ?? []) s.add(r.nombre);
    for (const sub of c.subclases ?? []) { s.add(sub.nombre); for (const r of sub.rasgos ?? []) s.add(r.nombre); }
  }
  for (const x of [...leer('dotes'), ...leer('opciones')]) s.add(x.nombre);
  // Los rasgos de raza van en la descripción, cada uno en su párrafo: «Breath Weapon. You can use…»
  for (const r of leer('razas')) for (const m of (r.descripcion ?? '').matchAll(/(?:^|\n)([A-Z][A-Za-z' -]{2,40})\. /g)) s.add(m[1]);
  return [...s];
}

/** Variantes con las que un nombre de la app puede coincidir con un título de la wiki. */
function variantes(nombre: string): string[] {
  const n = normalizar(nombre);
  const v = [n];
  const partes = nombre.split(':');
  if (partes.length > 1) v.push(normalizar(partes.slice(1).join(':')), normalizar(partes[0]));
  v.push(n.replace(/^(improved|greater|superior) /, ''));
  return [...new Set(v.filter(Boolean))];
}

// ── Lo fijo: recursos, daño, condiciones, glifos, armas ─────────────
// «t:Título» se busca entre lo cosechado; lo demás es el nombre del archivo tal cual. El primero que exista gana.

const FIJOS: Record<string, string[]> = {
  // Tipos de daño
  'dano:acido': ['Acid_Damage_Icon.png'], 'dano:contundente': ['Bludgeoning_Damage_Icon.png'], 'dano:cortante': ['Slashing_Damage_Icon.png'],
  'dano:perforante': ['Piercing_Damage_Icon.png'], 'dano:fuego': ['Fire_Damage_Icon.png'], 'dano:frio': ['Cold_Damage_Icon.png'],
  'dano:relampago': ['Lightning_Damage_Icon.png'], 'dano:trueno': ['Thunder_Damage_Icon.png'], 'dano:veneno': ['Poison_Damage_Icon.png'],
  'dano:necrotico': ['Necrotic_Damage_Icon.png'], 'dano:radiante': ['Radiant_Damage_Icon.png'], 'dano:psiquico': ['Psychic_Damage_Icon.png'],
  'dano:fuerza': ['Force_Damage_Icon.png'],
  // Recursos (como salen en la barra de BG3)
  'recurso:espacio': ['Spell_Slot_Icon.png'], 'recurso:pacto': ['Warlock_Spell_Slot_Icon.webp'], 'recurso:sombra': ['Shadow_Spell_Slot_Icon.png'],
  'recurso:ki': ['Monk_Ki_Icon.png'], 'recurso:hechiceria': ['Sorcery_Points_Icons.png'], 'recurso:furia': ['Rage_Charges_Icons.png'],
  'recurso:inspiracion': ['Bardic_Inspiration_Resource_Icon.png'], 'recurso:canalizar': ['Channel_Divinity_Charges_Icon.png'],
  'recurso:juramento': ['Channel_Oath_Icon.png'], 'recurso:imposicion': ['Lay_on_Hands_Resource_Icon.png'],
  'recurso:superioridad': ['Superiority_Die_d8_Icon.png'], 'recurso:formaSalvaje': ['Wild_Shape_Charges_Icon.png'],
  'recurso:recuperacionArcana': ['Arcane_Recovery_Charges_Icons.png'], 'recurso:recuperacionNatural': ['Natural_Recovery_Charges_Icon.png'],
  'recurso:suerte': ['Luck_Point_Resource_Icon.png'], 'recurso:heroica': ['Inspiration_Icon.png'], 'recurso:cancionHoja': ['Bladesong_Resource_Icon.png'],
  'recurso:mareas': ['Tides_of_Chaos_Resource_Icon.png'], 'recurso:disparoArcano': ['Arcane_Arrow_Resource_Icon.png'],
  'recurso:sacerdoteGuerra': ['War_Priest_Charges_Icon.png'], 'recurso:mapaEstelar': ['Star_Map_Resource_Icon.png'],
  'recurso:presagio': ['Cosmic_Omen_Resource_Icon.png'], 'recurso:infestacion': ['Fungal_Infestation_Charge_Icon.png'],
  'recurso:movimiento': ['Movement_Speed_Icon.png'], 'recurso:dadosGolpe': ['HP_Icon.png'],
  // Condiciones (las que BG3 no tiene se quedan con las propias)
  'condicion:cegado': ['Blinded_Condition_Icon.webp'], 'condicion:hechizado': ['Charmed_Condition_Icon.webp'],
  'condicion:asustado': ['Frightened_Condition_Icon.webp'], 'condicion:incapacitado': ['Incapacitated_Condition_Icon.webp'],
  'condicion:paralizado': ['Paralysed_Condition_Icon.webp'], 'condicion:petrificado': ['Petrified_Condition_Icon.webp'],
  'condicion:envenenado': ['Poisoned_Condition_Icon.webp'], 'condicion:derribado': ['Prone_Condition_Icon.webp'],
  'condicion:apresado': ['Restrained_Condition_Icon.webp'], 'condicion:aturdido': ['Stunned_Condition_Icon.webp'],
  'condicion:invisible': ['Invisible_Condition_Icon.webp', 'Invisibility_Condition_Icon.webp'],
  'condicion:sorprendido': ['Surprised_Condition_Icon.webp'], 'condicion:inconsciente': ['Downed_Condition_Icon.webp', 'Unconscious_Condition_Icon.webp', 'Sleeping_Condition_Icon.webp'],
  'condicion:ensordecido': ['Deafened_Condition_Icon.webp', 'Silenced_Condition_Icon.webp'], 'condicion:agarrado': ['Grappled_Condition_Icon.webp', 'Ensnared_Condition_Icon.webp'],
  'condicion:agotamiento': ['Exhausted_Condition_Icon.webp', 'Exhaustion_Condition_Icon.webp'],
  'condicion:concentracion': ['Concentration_Condition_Icon.webp', 'Concentration_Icon.png'], 'condicion:ensangrentado': ['Bleeding_Condition_Icon.webp'],
  // Los glifos del catálogo (glifos.tsx): acciones, rasgos con receta, categorías y propiedades
  'glifo:atacar': ['Main_Hand_Attack_Icon.webp'], 'glifo:correr': ['Dash_Icon.webp'], 'glifo:saltar': ['Jump_Icon.webp'],
  'glifo:retirarse': ['Disengage_Icon.webp'], 'glifo:esquivar': ['t:Dodge', 'Dodge_Icon.webp', 'Patient_Defence_Icon.webp'], 'glifo:ayudar': ['Help_Icon.webp'],
  'glifo:esconderse': ['Hide_Icon.webp', 't:Hide'], 'glifo:empujar': ['Shove_Icon.webp'], 'glifo:derribar': ['t:Topple', 'Topple_Icon.webp'], 'glifo:agarrar': ['t:Grapple', 'Grapple_Icon.webp', 'Grappled_Condition_Icon.webp'],
  'glifo:preparar': ['Initiative_Icon.png'], 'glifo:buscar': ['Perception_Icon.png'], 'glifo:objeto': ['Consumables_Icon.png'],
  'glifo:oportunidad': ['Opportunity_Attack_Icon.webp', 't:Opportunity_Attack'], 'glifo:otraMano': ['Off-Hand_Attack_Melee_Icon.webp'],
  'glifo:desarmado': ['Unarmed_Strike_Icon.webp'], 'glifo:lanzar': ['Throw_Icon.webp'], 'glifo:estabilizar': ['Help_Icon.webp'],
  'glifo:imposicion': ['Lay_on_Hands_Greater_Healing_Icon.webp'], 'glifo:canalizar': ['Turn_Undead_Icon.webp'],
  'glifo:castigo': ['Divine_Smite_Icon.webp'], 'glifo:oleada': ['Action_Surge_Icon.webp'], 'glifo:segundoAliento': ['Second_Wind_Icon.webp'],
  'glifo:indomable': ['t:Indomitable', 'Indomitable_Icon.webp'], 'glifo:furtivo': ['Sneak_Attack_Melee_Icon.webp'],
  'glifo:astuta': ['t:Cunning_Action:_Dash', 'Cunning_Action_Dash_Icon.webp'], 'glifo:esquivaAsombrosa': ['t:Uncanny_Dodge', 'Uncanny_Dodge_Icon.webp'],
  'glifo:furia': ['Rage_Icon.webp'], 'glifo:temerario': ['t:Reckless_Attack', 'Reckless_Attack_Icon.webp'],
  'glifo:inspiracion': ['Bardic_Inspiration_Icon.webp'], 'glifo:formaSalvaje': ['Wild_Shape_Icon.webp'], 'glifo:ki': ['t:Flurry_of_Blows', 'Flurry_of_Blows_Icon.webp'],
  'glifo:golpeAturdidor': ['t:Stunning_Strike', 't:Stunning_Strike_(Melee)', 'Stunning_Strike_Icon.webp'], 'glifo:metamagia': ['Metamagic_Twinned_Spell_Icon.webp'],
  'glifo:recuperacionArcana': ['Arcane_Recovery_Icon.webp'], 'glifo:expulsar': ['Turn_Undead_Icon.webp'], 'glifo:maniobra': ['Martial_Adept_Icon.webp'],
  'glifo:sentidoDivino': ['t:Divine_Sense', 'Divine_Sense_Icon.webp'], 'glifo:aura': ['t:Aura_of_Protection', 'Aura_of_Protection_Icon.webp'],
  'glifo:aliento': ['Dragon_Breath_Fire_Icon.webp', 'Draconic_Ancestry_Red_Fire_Icon.webp'],
  'glifo:aguante': ['t:Relentless_Endurance', 'Relentless_Endurance_Icon.webp'], 'glifo:suerte': ['t:Lucky', 'Lucky_Icon.webp'], 'glifo:vision': ['Darkvision_Icon.webp'],
  'glifo:invocacion': ['Agonising_Blast_Icon.webp'], 'glifo:cazador': ['t:Favoured_Enemy', 'Favoured_Enemy_Icon.webp'], 'glifo:marca': ["Hunter's_Mark_Icon.webp"],
  'glifo:defensa': ['t:Patient_Defence', 'Patient_Defence_Icon.webp'], 'glifo:pasoViento': ['t:Step_of_the_Wind:_Dash', 'Step_of_the_Wind_Dash_Icon.webp'],
  'glifo:curar': ['Regain_Hit_Points_Icon.webp', 'Healing_Icon.png'],
  'glifo:racial': ['Generic_Feature_Icon.webp'], 'glifo:clase': ['Generic_Feature_Icon.webp'], 'glifo:deObjeto': ['Consumables_Icon.png'],
  'glifo:pasiva': ['Generic_Feature_Icon.webp'], 'glifo:reaccionHab': ['Reaction_Icon.png'], 'glifo:recurso': ['Generic_Feature_Icon.webp'],
  'glifo:especial': ['Generic_Feature_Icon.webp'], 'glifo:beneficio': ['Generic_Buff_Condition_Icon.webp'], 'glifo:perjuicio': ['Generic_Debuff_Condition_Icon.webp'],
  'glifo:neutro': ['Generic_Feature_Icon.webp'], 'glifo:conjuro': ['Prepared_Spells_Icon.webp'], 'glifo:rasgo': ['Generic_Feature_Icon.webp'],
  'glifo:alcance': ['Range_Icon.png'], 'glifo:salvacion': ['Saving_Throw_Icon.png'], 'glifo:tiradaAtaque': ['Attack_Roll_Icon.png'],
  'glifo:ventaja': ['Advantage_Icon.png'], 'glifo:desventaja': ['Disadvantage_Icon.png'],
  'glifo:descansoCorto': ['Short_Rest_Icon.png', 'Short_Rest_Icon.webp'], 'glifo:descansoLargo': ['Long_Rest_Icon.png', 'Long_Rest_Icon.webp', 'Camp_Supplies_Icon.png'],
};
// Resistencia, inmunidad y vulnerabilidad por tipo de daño (Template:Resistance; los baja también iconos-defensas.ts)
for (const [es, en] of Object.entries(TIPOS_EN)) for (const [estado, sufijo] of Object.entries(ESTADOS)) FIJOS[`defensa:${estado}:${es}`] = [`${en}_${sufijo}.png`];

/** Las armas base de 5e con su página en la wiki (el icono del arma, no la silueta de la familia). */
const ARMAS = ['Battleaxe', 'Club', 'Dagger', 'Flail', 'Glaive', 'Greataxe', 'Greatclub', 'Greatsword', 'Halberd', 'Hand_Crossbow', 'Handaxe',
  'Heavy_Crossbow', 'Javelin', 'Light_Crossbow', 'Light_Hammer', 'Longbow', 'Longsword', 'Mace', 'Maul', 'Morningstar', 'Pike', 'Quarterstaff',
  'Rapier', 'Scimitar', 'Shortbow', 'Shortsword', 'Sickle', 'Spear', 'Trident', 'War_Pick', 'Warhammer', 'Dart', 'Sling'];

// ── Principal ───────────────────────────────────────────────────────

async function main() {
  const porTitulo = new Map<string, string>(); // título normalizado → archivo
  const anotar = (h: Hallazgo[]) => {
    for (const x of h) {
      if (!esIcono(x.archivo)) continue;
      const k = normalizar(x.titulo);
      if (k && !porTitulo.has(k)) porTitulo.set(k, x.archivo);
    }
  };
  // «Great_Weapon_Master:_All_In», «Cunning_Action:_Dash»: si el rasgo no tiene icono propio, el de su primera variante
  const deVariante = (h: Hallazgo[]) => {
    for (const x of h) {
      if (!esIcono(x.archivo) || !x.titulo.includes(':')) continue;
      const k = normalizar(x.titulo.slice(0, x.titulo.indexOf(':')));
      if (k && !porTitulo.has(k) && !porVariante.has(k)) porVariante.set(k, x.archivo);
    }
  };
  const porVariante = new Map<string, string>();
  const recorrer = async (t: string) => { const $ = await pagina(t); if ($) { const h = cosechar($); anotar(h); deVariante(h); } return $; };

  console.log('Páginas generales y de clase…');
  for (const t of [...SUELTAS, ...CLASES]) await recorrer(t);
  const $sub = await pagina('Subclasses');
  const ls = $sub ? enlaces($sub) : [];
  const desde = ls.indexOf('Berserker'), hasta = ls.indexOf('Transmutation_School');
  const subclases = desde >= 0 && hasta > desde ? ls.slice(desde, hasta + 1) : [];
  console.log(`${subclases.length} subclases…`);
  for (const t of subclases) await recorrer(t);
  const $razas = await pagina('Races');
  const razas = $razas ? [...new Set(cosechar($razas).filter((x) => /^Race_/.test(x.archivo)).map((x) => x.titulo))] : [];
  console.log(`${razas.length} razas…`);
  for (const t of razas) await recorrer(t);
  // Y lo que ya bajó scraper-bg3.ts (dotes, armas…)
  for (const f of readdirSync(join(CACHE, 'html'))) {
    if (!f.endsWith('.html')) continue;
    const h = cosechar(cheerio.load(readFileSync(join(CACHE, 'html', f), 'utf8')));
    anotar(h);
    deVariante(h);
  }
  for (const [k, a] of porVariante) if (!porTitulo.has(k)) porTitulo.set(k, a);
  console.log(`${porTitulo.size} títulos con icono.`);

  // «Metamagic: Twinned Spell» también vale como «twinned spell», sin pisar a nadie
  const alias = new Map<string, string>();
  for (const [k, a] of porTitulo) {
    const tras = k.match(/^(?:metamagic|channel divinity|channel oath|shadow arts|arcane shot|cunning action|eldritch invocation|fighting style|maneuver|maneuvers)\s+(.+)$/)?.[1];
    if (tras && !porTitulo.has(tras) && !alias.has(tras)) alias.set(tras, a);
  }
  const buscar = (n: string) => porTitulo.get(n) ?? alias.get(n);

  const nombres: Record<string, string> = {};
  const fijos: Record<string, string> = {};
  const sinIcono: string[] = [];

  console.log('Rasgos, dotes y opciones de la app…');
  for (const nombre of nombresDeLaApp()) {
    const v = variantes(nombre).find((x) => buscar(x));
    if (!v) { sinIcono.push(nombre); continue; }
    const slug = await bajar(buscar(v)!);
    if (slug) nombres[normalizar(nombre)] = slug;
  }
  // Lo cosechado en las páginas de clase, subclase y raza vale también por su propio nombre de BG3 (los rasgos
  // escritos a mano en la ficha suelen llevarlo). Los conjuros no: tienen su icono en el compendio.
  const deConjuro = new Set(readdirSync(join(CACHE, 'iconos', 'conjuros')).map((f) => f.replace(/\.\w+$/, '')));
  for (const [k, a] of [...porTitulo, ...alias]) {
    if (nombres[k] || /_Damage_Icon|_Condition_Icon/.test(a)) continue;
    if (deConjuro.has(k.replace(/ /g, '-'))) continue;
    const slug = await bajar(a);
    if (slug) nombres[k] = slug;
  }

  console.log('Recursos, daño, condiciones, glifos…');
  for (const [clave, candidatos] of Object.entries(FIJOS)) {
    for (const c of candidatos) {
      const archivo = c.startsWith('t:') ? porTitulo.get(normalizar(c.slice(2))) : c;
      if (!archivo) continue;
      const slug = await bajar(archivo);
      if (slug) { fijos[clave] = slug; break; }
    }
    if (!fijos[clave]) console.warn(`  sin icono: ${clave}`);
  }

  console.log('Armas base…');
  for (const t of ARMAS) {
    const $ = await pagina(t);
    const candidatos = $ ? cosechar($).map((x) => x.archivo).filter((a) => a.startsWith(`${t}_Unfaded`)) : [];
    const slug = await bajar(candidatos[0] ?? `${t}_Unfaded_Icon.png`) ?? await bajar(`${t}_Unfaded.png`);
    if (slug) fijos[`arma:${normalizar(t)}`] = slug;
    else console.warn(`  sin icono de arma: ${t}`);
  }

  // Lo que sobra en src/assets/bg3 (de una pasada anterior) se borra
  const usados = new Set([...Object.values(nombres), ...Object.values(fijos)]);
  for (const f of readdirSync(ASSETS)) if (!usados.has(f.replace(/\.webp$/, ''))) rmSync(join(ASSETS, f));

  const orden = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(INDICE, `${JSON.stringify({ nombres: orden(nombres), fijos: orden(fijos) }, null, 1)}\n`);
  writeFileSync(join(CACHE, 'sin-icono-bg3.txt'), sinIcono.sort().join('\n'));
  console.log(`Listo: ${Object.keys(nombres).length} nombres, ${Object.keys(fijos).length} fijos, ${usados.size} archivos. Sin icono en BG3: ${sinIcono.length} (scripts/.cache-bg3/sin-icono-bg3.txt).`);
}

main().catch((e) => { console.error(e); process.exit(1); });

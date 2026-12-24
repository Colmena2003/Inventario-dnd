// Los iconos de Baldur's Gate 3 (bg3.wiki) de todo lo que no es un conjuro: rasgos, dotes, opciones de clase, recursos,
// tipos de daño, condiciones, acciones comunes y armas base. Los baja scripts/bg3/iconos-tablero.ts a src/assets/bg3 y
// deja el índice en data/iconosBg3.json. Vite solo sirve los que se pintan (cada uno es su propio archivo).

import indice from '../data/iconosBg3.json';
import { ARMAS } from '../domain/catalogo';
import { normalizarBg3 } from '../domain/nombresBg3';
import { ALIAS_COMPENDIO } from './iconosAlias';
import { iconoSubclase } from './iconosSubclase';

const URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/bg3/*.webp', { eager: true, import: 'default', query: '?url' }))
    .map(([ruta, url]) => [ruta.replace(/^.*\/|\.webp$/g, ''), url]),
);

const NOMBRES: Record<string, string> = indice.nombres;
const FIJOS: Record<string, string> = indice.fijos;

const url = (archivo: string | undefined) => (archivo ? URL[archivo] ?? null : null);

/** Lo de los círculos de druida con otro nombre que en BG3, o que no está en el juego: el icono que mejor lo cuenta. */
const ALIAS: Record<string, string> = {
  'forma estelar': 'starry-form', 'forma estelar arquero': 'starry-form-archer', 'forma estelar caliz': 'starry-form-chalice', 'forma estelar dragon': 'starry-form-dragon',
  'flecha luminosa': 'starry-form-archer', 'entidad simbiotica': 'symbiotic-entity', 'esporas extendidas': 'spreading-spores', 'halo de esporas': 'halo-of-spores',
  'wrath of the sea': 'wild-shape-water-myrmidon', 'ira del mar': 'wild-shape-water-myrmidon',
  'summon wildfire spirit': 'wild-shape-fire-myrmidon', 'espiritu de fuego salvaje': 'wild-shape-fire-myrmidon',
  'land s aid': 'wild-magic-vine-growth', 'ayuda de la tierra': 'wild-magic-vine-growth',
  'nature s sanctuary': 'spike-growth', 'santuario de la naturaleza': 'spike-growth',
  // Las acciones de los compañeros de clase (companeros.ts), por lo que va tras los dos puntos
  flamethrower: 'burning-hands', 'force ballista': 'eldritch-blast', protector: 'false-life', 'cambiar de sitio': 'wild-magic-swap', 'fiendish swap': 'wild-magic-swap', 'cursed invocation': 'bane-spell',
  'wild companion': 'find-familiar-cat', 'companero salvaje': 'find-familiar-cat',
};

const DEL_COMPENDIO = new Map(ALIAS_COMPENDIO.map(([nombre, icono]) => [normalizarBg3(nombre), icono]));

/** Un icono fijo: «dano:fuego», «recurso:ki», «condicion:cegado», «glifo:atacar», «arma:longsword», «car:strength»… */
export const iconoBg3 = (clave: string): string | null => url(FIJOS[clave]);

/** Un icono de BG3 por el nombre de su archivo, para las tablas que lo dan así (iconosEleccion.tsx). */
export const iconoBg3Archivo = (archivo: string): string | null => url(archivo);

/** El prefijo de `icono` en un rasgo casero: guarda el nombre del archivo, porque su dirección cambia en cada publicación. */
const PRE = 'bg3:';
export const claveIconoBg3 = (archivo: string) => `${PRE}${archivo}`;
export const iconoElegido = (icono?: string): string | null => (icono?.startsWith(PRE) ? url(icono.slice(PRE.length)) : null);

/** Todos, para elegir uno: con las palabras por las que se encuentra. Sin las variantes de resistencia, que son el mismo dibujo. */
export const galeriaBg3 = (() => {
  let lista: { archivo: string; url: string; busca: string }[] | null = null;
  return () => {
    if (lista) return lista;
    const palabras = new Map<string, string>();
    for (const [nombre, archivo] of Object.entries(NOMBRES)) palabras.set(archivo, `${palabras.get(archivo) ?? ''} ${nombre}`);
    lista = Object.entries(URL).filter(([a]) => !/-(?:resistance|immunity|vulnerability)(?:-|$)/.test(a)).map(([archivo, u]) => ({ archivo, url: u, busca: `${archivo.replace(/-/g, ' ')}${palabras.get(archivo) ?? ''}` }));
    return lista;
  };
})();

/** Prefijos que un rasgo lleva en la ficha y no en la wiki. */
const PREFIJO = /^(?:metamagic|metamagia|channel divinity|canalizar divinidad|eldritch invocation|invocacion|fighting style|estilo de combate|maneuvers?|maniobra|arcane shot|disparo arcano|elemental discipline|disciplina elemental|rune|runa|pact boon|don del pacto|infusion)\s+/;

/**
 * El icono de BG3 de un rasgo, dote u opción por su nombre («Rage», «Metamagic: Twinned Spell», «Channel Divinity:
 * Turn Undead», «Fighting Style: Archery», «Patient Defense»), o null si BG3 no lo tiene.
 */
export function iconoBg3DeNombre(nombre: string | undefined): string | null {
  if (!nombre) return null;
  const n = normalizarBg3(nombre);
  if (!n) return null;
  // La insignia de la subclase. «War Magic» es también un rasgo del Caballero arcano: por el nombre solo, gana el rasgo
  const insignia = n === 'war magic' ? null : iconoSubclase(nombre);
  if (insignia) return insignia;
  const tras = nombre.includes(':') ? normalizarBg3(nombre.slice(nombre.indexOf(':') + 1)) : '';
  const propio = url(ALIAS[n] ?? ALIAS[tras]);
  if (propio) return propio;
  for (const v of [n, tras, n.replace(PREFIJO, ''), tras.replace(PREFIJO, ''), n.replace(/ \d+$/, ''), n.replace(/^(improved|greater|superior) /, '')]) {
    const u = v ? url(NOMBRES[v]) : null;
    if (u) return u;
  }
  return url(DEL_COMPENDIO.get(n) ?? DEL_COMPENDIO.get(tras));
}

/** Tipos de daño en castellano y sin tildes (actor.ts, tipoDano) → su icono. */
export const iconoDano = (tipo: string): string | null => iconoBg3(`dano:${tipo}`);

/** Qué recurso de clase gasta un rasgo con usos, por su nombre (en inglés o en castellano). El primero que encaja gana. */
const RECURSOS: readonly [RegExp, string, string][] = [
  [/\bki\b|focus points?|puntos de (ki|disciplina|concentracion)|flurry of blows|rafaga de golpes/, 'ki', 'Puntos de ki'],
  [/sorcery points?|puntos de hechiceria|font of magic|fuente de magia|metamagi/, 'hechiceria', 'Puntos de hechicería'],
  [/^rage$|^furia$|^rage\b|^furia\b/, 'furia', 'Furia'],
  [/bardic inspiration|inspiracion bardica/, 'inspiracion', 'Inspiración bárdica'],
  [/channel divinity.*(oath|sacred weapon|vow of enmity|abjure|nature s wrath|turn the (faithless|tide)|champion challenge|conquering|emissary|inspiring smite|rebuke|control undead|dreadful)|canalizar (divinidad|juramento).*juramento/, 'juramento', 'Canalizar juramento'],
  [/channel divinity|canalizar divinidad/, 'canalizar', 'Canalizar divinidad'],
  [/lay on hands|imposicion de manos/, 'imposicion', 'Imposición de manos'],
  [/superiority|superioridad|maneuver|maniobra|combat superiority/, 'superioridad', 'Dados de superioridad'],
  [/wild shape|forma salvaje/, 'formaSalvaje', 'Forma salvaje'],
  [/arcane recovery|recuperacion arcana/, 'recuperacionArcana', 'Recuperación arcana'],
  [/natural recovery|recuperacion natural/, 'recuperacionNatural', 'Recuperación natural'],
  [/^lucky$|^afortunad|luck points?|puntos de suerte/, 'suerte', 'Puntos de suerte'],
  [/bladesong|cancion de (la )?hoja/, 'cancionHoja', 'Canción de la hoja'],
  [/tides of chaos|mareas del caos/, 'mareas', 'Mareas del caos'],
  [/arcane shot|disparo arcano/, 'disparoArcano', 'Disparos arcanos'],
  [/war priest|sacerdote de (la )?guerra/, 'sacerdoteGuerra', 'Sacerdote de guerra'],
  [/star map|mapa estelar/, 'mapaEstelar', 'Mapa estelar'],
  [/cosmic omen|presagio cosmico/, 'presagio', 'Presagio cósmico'],
  [/fungal infestation|infestacion fungica/, 'infestacion', 'Infestación fúngica'],
  [/heroic inspiration|inspiracion heroica/, 'heroica', 'Inspiración heroica'],
];

/** El recurso de clase de un rasgo («Ki», «Sorcery Points», «Channel Divinity»…) con su icono de BG3, o null. */
export function recursoDeRasgo(nombre: string): { clave: string; nombre: string; icono: string } | null {
  const n = normalizarBg3(nombre);
  for (const [re, clave, texto] of RECURSOS) {
    if (!re.test(n)) continue;
    const icono = iconoBg3(`recurso:${clave}`);
    return icono ? { clave, nombre: texto, icono } : null;
  }
  return null;
}

/** Las armas base por nombre normalizado (en castellano y en inglés), las más largas antes («gran clava» antes que «clava»). */
const ARMAS_BASE = ARMAS.flatMap((a) => [[normalizarBg3(a.nombre), a.ingles], [normalizarBg3(a.ingles), a.ingles]] as const)
  .sort(([a], [b]) => b.length - a.length);

/**
 * El icono de BG3 del arma base de un objeto («Espada larga +1», «Longsword», «Ballesta de mano de Yurgir»), o null si
 * no es un arma o BG3 no la tiene (látigo, red, cerbatana, lanza de caballería).
 */
export function iconoArma(o: { nombre: string; tipo?: string; dado?: string }): string | null {
  if (o.tipo && o.tipo !== 'arma' && !o.dado) return null;
  const n = ` ${normalizarBg3(o.nombre)} `;
  const base = ARMAS_BASE.find(([k]) => n.includes(` ${k} `));
  return base ? iconoBg3(`arma:${normalizarBg3(base[1])}`) : null;
}

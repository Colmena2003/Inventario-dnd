// La insignia de cada subclase, en src/assets/subclases: las que trae Baldur's Gate 3 y, para las que no, una propia hecha a
// su estilo (skill integrar-iconos, tipo «subclases»). La de 2014 y la de 2024 comparten la suya. El archivo se llama como
// la subclase en inglés; si las dos ediciones no la llaman igual, el otro nombre va en MISMA.

import { normalizarBg3 } from '../domain/nombresBg3';

const URL = new Map(Object.entries(import.meta.glob<string>('../assets/subclases/*.webp', { eager: true, query: '?url', import: 'default' }))
  .map(([ruta, url]) => [ruta.replace(/^.*\/|\.webp$/g, '').replace(/-/g, ' '), url]));

/** Archivo → los otros nombres de esa subclase, separados por «;». */
const MISMA: Record<string, string> = {
  'path-of-the-totem-warrior': 'Path of the Wild Heart',
  'the-archfey': 'Archfey Patron',
  'the-fiend': 'Fiend Patron',
  'the-great-old-one': 'Great Old One Patron',
  'the-celestial': 'Celestial Patron',
  'the-undead': 'Undead Patron',
  'circle-of-stars': 'Circle of the Stars',
  'purple-dragon-knight': 'Banneret',
  'draconic-bloodline': 'Draconic Sorcery',
  'wild-magic': 'Wild Magic Sorcery',
  'shadow-magic': 'Shadow Sorcery',
  'aberrant-mind': 'Aberrant Sorcery',
  'clockwork-soul': 'Clockwork Sorcery',
  'school-of-abjuration': 'Abjurer',
  'school-of-conjuration': 'Conjurer',
  'school-of-divination': 'Diviner',
  'school-of-enchantment': 'Enchanter',
  'school-of-evocation': 'Evoker',
  'school-of-illusion': 'Illusionist',
  'school-of-necromancy': 'Necromancer',
  'school-of-transmutation': 'Transmuter',
  'bladesinging': 'Bladesinger',
  'way-of-the-four-elements': 'Warrior of the Elements',
  'way-of-the-open-hand': 'Warrior of the Open Hand',
  'way-of-shadow': 'Warrior of Shadow',
  'way-of-mercy': 'Warrior of Mercy',
};

const ALIAS = new Map(Object.entries(MISMA).flatMap(([archivo, l]) => l.split(';').map((n) => [normalizarBg3(n), archivo.replace(/-/g, ' ')] as const)));

/** La insignia de una subclase por su nombre en inglés, o null si no es una del compendio. */
export function iconoSubclase(nombre: string | undefined): string | null {
  const n = normalizarBg3(nombre ?? '');
  return URL.get(ALIAS.get(n) ?? n) ?? null;
}

// El icono de cada cosa que se elige al crear y al subir de nivel (opciones de clase, dotes, conjuros, habilidades, armas de
// maestría, el dragón de un linaje, el animal de un tótem…). Ninguna carta se queda en una inicial: si no tiene icono propio,
// toma el de lo que hace.

import { NOMBRE_HAB } from '../domain/catalogo';
import type { OpcionClase } from '../domain/compendio';
import type { Caracteristica, Habilidad } from '../domain/tipos';
import { normalizarBg3 } from '../domain/nombresBg3';
import { IconoRasgo } from './glifos';
import { IconoObjeto } from './piezas';
import { iconoArma, iconoBg3Archivo, iconoBg3DeNombre } from './iconosBg3';
import { Imagen } from './Imagen';

/** Las seis características: su icono oficial con marco (bg3.wiki, Category:Ability_score_icons). */
export const iconoCar = (c: Caracteristica) => iconoBg3Archivo(`car-${c}`);

const HABILIDAD: Record<Habilidad, string> = {
  acrobacias: 'acrobatics', arcanos: 'arcana', atletismo: 'athletics', engano: 'deception', historia: 'history', interpretacion: 'performance', intimidacion: 'intimidation', investigacion: 'investigation',
  juegoDeManos: 'sleight-of-hand', medicina: 'medicine', naturaleza: 'nature', percepcion: 'perception', perspicacia: 'insight', persuasion: 'persuasion', religion: 'religion', sigilo: 'stealth', supervivencia: 'survival', tratoConAnimales: 'animal-handling',
};
export const iconoHabilidad = (h: Habilidad | string) => iconoBg3Archivo(HABILIDAD[h as Habilidad] ?? 'proficiency');

/** Lo que solo trae el texto de los rasgos, por palabras de su nombre (ya sin tildes ni mayúsculas); gana la primera. */
const POR_TEXTO: [RegExp, string][] = [
  [/^dragon negro/, 'draconic-ancestry-black-acid'], [/^dragon azul/, 'draconic-ancestry-blue-lightning'], [/^dragon (de )?laton/, 'draconic-ancestry-brass-fire'], [/^dragon (de )?bronce/, 'draconic-ancestry-bronze-lightning'],
  [/^dragon (de )?cobre/, 'draconic-ancestry-copper-acid'], [/^dragon (de )?oro/, 'draconic-ancestry-gold-fire'], [/^dragon verde/, 'draconic-ancestry-green-poison'], [/^dragon rojo/, 'draconic-ancestry-red-fire'],
  [/^dragon (de )?plata/, 'draconic-ancestry-silver-cold'], [/^dragon blanco/, 'draconic-ancestry-white-cold'],
  [/^acido/, 'acid-damage'], [/^frio/, 'cold-damage'], [/^fuego/, 'fire-damage'], [/^relampago/, 'lightning-damage'], [/^veneno/, 'poison-damage'], [/^trueno/, 'thunder-damage'],
  [/^bear$/, 'rage-bear-heart'], [/^eagle$/, 'rage-eagle-heart'], [/^elk$/, 'rage-elk-heart'], [/^tiger$/, 'rage-tiger-heart'], [/^wolf$/, 'rage-wolf-heart'], [/^owl$/, 'owl-s-wisdom'], [/^panther$/, 'wild-shape-panther'], [/^salmon$/, 'water-surface'],
  [/^sea$/, 'heart-of-the-storm'], [/^tundra$/, 'arctic'], [/^desert$/, 'desert'],
  [/^life$/, 'disciple-of-life'], [/^light$/, 'radiance-of-the-dawn'], [/^trickery$/, 'invoke-duplicity'], [/^war$/, 'war-priest'],
  [/^protector$/, 'heavy-armour'], [/^thaumaturg|^taumaturg/, 'channel-divinity-charges'], [/^magician$/, 'magic-initiate-druid'], [/^warden$/, 'medium-armour'], [/^druidismo/, 'nature'], [/^prestidigitacion/, 'generic-magical'],
  [/^aberrations/, 'illithid-power'], [/^beasts/, 'beast-tamer'], [/^celestials/, 'planar-ally'], [/^constructs/, 'conjure-elemental-earth-elemental'], [/^dragons/, 'tiamat'], [/^elementals/, 'conjure-elemental-fire-elemental'], [/^fey/, 'fey-presence'], [/^fiends/, 'find-familiar-imp'],
  [/^giants/, 'giant-killer'], [/^monstrosities/, 'wild-shape-owlbear'], [/^oozes/, 'acid-surface'], [/^plants/, 'entangle'], [/^undead/, 'animate-dead-zombie'], [/humanoid/, 'bounty-hunter'],
  // Las variantes de Tasha del explorador
  [/^favored foe/, 'hunter-s-mark'], [/^primeval awareness/, 'divine-sense'], [/^primal awareness/, 'speak-with-animals'], [/^nature s veil/, 'invisibility-spell'],
  [/^stand against/, 'turn-the-tide'], [/^dreadnaught|^guardian/, 'heavy-armour-master'], [/^infiltrator/, 'infiltration-expertise'],
  [/^arcane conduit/, 'war-magic'], [/^ferocity/, 'unrelenting-ferocity'], [/^bloated/, 'gaseous-form'], [/^gaunt/, 'fast-movement'], [/^moist/, 'water-surface'],
  [/alquimista|cervecero/, 'alchemy'], [/caligrafo|cartografo/, 'book-parchment-b-item'], [/pintor/, 'colour-spray'], [/cocinero/, 'camp-supplies'], [/herrero|albanil/, 'light-hammers'], [/joyero/, 'rings'], [/zapatero/, 'boots'], [/peletero|tejedor/, 'clothing'], [/manitas/, 'key-iron-a'], [/carpintero|tallador|alfarero|vidrio/, 'proficiency'],
  [/^instrumento musical/, 'musical-instruments'], [/dados|ajedrez|naipes|dragones$/, 'luck-point-resource'], [/idioma/, 'speak-with-animals'], [/^no la tenia/, 'reapply-hunter-s-mark'],
  // Lo que decide los conjuros de una subclase: genio, tierra (2024), afinidad y luna
  [/^dao$/, 'conjure-elemental-earth-elemental'], [/^djinni$/, 'conjure-elemental-air-elemental'], [/^efreeti$/, 'conjure-elemental-fire-elemental'], [/^marid$/, 'conjure-elemental-water-elemental'],
  [/^arid$/, 'desert'], [/^polar$/, 'arctic'], [/^temperate$/, 'forest'], [/^tropical$/, 'swamp'],
  [/^good$/, 'divine-favour'], [/^evil$/, 'bane-spell'], [/^law$/, 'divine-allegiance'], [/^chaos$/, 'tides-of-chaos'], [/^neutrality$/, 'protection-from-energy'],
  [/^full moon$/, 'moonbeam'], [/^new moon$/, 'cloak-of-shadows'], [/^crescent moon$/, 'lunar-mend'],
  // Armas que BG3 no tiene
  [/^flail|^mangual/, 'flails'], [/^war pick|^pico de guerra/, 'war-picks'], [/^whip|^latigo/, 'thorn-whip'], [/^lance|^lanza de caballeria/, 'pikes'], [/^blowgun|^cerbatana/, 'darts'], [/^musket|^mosquete|^pistol/, 'hand-crossbows'],
];

const HAB_POR_NOMBRE = new Map((Object.keys(HABILIDAD) as Habilidad[]).map((h) => [normalizarBg3(NOMBRE_HAB[h]), HABILIDAD[h]]));

/** El icono de una opción de una elección de clase o de un rasgo; null si de verdad no hay ninguno. */
export function urlDeOpcion(o: Pick<OpcionClase, 'nombre' | 'arma'>): string | null {
  // «Deft Explorer (Sigilo)»: el de su habilidad
  const n = normalizarBg3(/^Deft Explorer \((.+)\)$/.exec(o.nombre)?.[1] ?? o.nombre);
  const hab = HAB_POR_NOMBRE.get(n);
  if (hab) return iconoBg3Archivo(hab);
  const arma = o.arma && iconoArma({ nombre: o.arma });
  if (arma) return arma;
  const texto = POR_TEXTO.find(([re]) => re.test(normalizarBg3(o.arma ?? o.nombre)));
  if (texto) return iconoBg3Archivo(texto[1]);
  return iconoBg3DeNombre(o.nombre) ?? iconoArma({ nombre: o.nombre });
}

export function IconoOpcion({ o, tam }: { o: Pick<OpcionClase, 'nombre' | 'arma' | 'iconoUrl' | 'objeto'>; tam?: number }) {
  if (o.objeto) return <IconoObjeto icono={o.objeto} />;
  const url = o.iconoUrl ?? urlDeOpcion(o);
  return <Imagen src={url} alt="" width={tam} height={tam} loading="lazy" draggable={false} siFalla={<IconoRasgo h={{ nombre: o.nombre, tipo: 'clase' }} tam={tam} />} />;
}

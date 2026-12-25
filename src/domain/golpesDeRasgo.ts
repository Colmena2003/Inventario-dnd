// El daño de más que un rasgo de clase suma a un golpe, casi siempre una vez por turno: Divine Strike y Blessed Strikes del
// clérigo, Primal Strike del druida, Divine Fury y Frenzy del bárbaro, Dreadful Strikes del explorador, Genie's Wrath… Sale
// en la tarjeta del golpe como un «+ 1d8 radiante» que quien juega suma si quiere, igual que el Ataque furtivo
// (furtivo.ts dice cuándo se ofrece). Si el tipo se elige, van todos y se suma uno: comparten `grupo`.
// Se reconocen por el nombre en inglés y la edición, así que valen para los personajes ya hechos. Cada regla está leída del
// compendio de su edición. Puro.

import { dadoMonje } from './desarmado';
import type { Edicion } from './ediciones';
import { opcionElegida } from './opcionesSubclase';
import { rasgoDe } from './pasivasNivel';
import { conSuma } from './piezasRasgo';
import { ATAQUE_TEMERARIO, bonoCompetencia, clasesDeRegla, FURIA, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, DanoExtra, HabilidadPj, Personaje } from './tipos';

/** Lo que tiene que cumplirse en ese momento, además de haber dado: quién es el objetivo o en qué ronda se está. */
export type SiGolpe = 'herido' | 'asustado' | 'primera-ronda' | 'furtivo-primera-ronda' | 'perspicaz';

export type ExtraGolpe = DanoExtra & {
  origen: string;
  /** De los del mismo grupo solo se suma uno: el tipo de daño que se elige. */
  grupo?: string;
  /** Una vez por turno: al sumarlo en combate, ya no se vuelve a ofrecer hasta el turno siguiente. */
  porTurno?: true;
  si?: SiGolpe;
};

/** Con qué se ha dado el golpe: un arma (o un arma natural de un rasgo), sin armas o con el cuerpo de una bestia. */
export interface Golpe { con: 'arma' | 'desarmado' | 'bestia'; distancia: boolean; car: Caracteristica; dado: string; furtivo?: boolean; pacto?: boolean; /** Con los brazos del yo astral. */ astral?: boolean }

interface Ctx { p: Personaje; h: HabilidadPj; g: Golpe; mod: (k: Caracteristica) => number; ed: Edicion; activo: (re: RegExp) => boolean; nivel: (clase: RegExp) => number }
type Suma = { dado: string; tipos?: string[]; condicion?: string; si?: SiGolpe; siempre?: true };
interface Regla { nombre: RegExp; ed?: Edicion; de?: RegExp; con?: Golpe['con'][]; grupo?: string; da: (x: Ctx) => Suma | null }

const BARBARO = /^(?:barbar)/, CLERIGO = /^(?:cleri)/, DRUIDA = /^drui/, EXPLORADOR = /^(?:explorador|ranger)/, MONJE = /^mon[jk]/, PICARO = /^(?:picar|rogue)/;
const TURNO = 'una vez por turno';
const FORMA_PAVOR = /^forma de pavor$/;

/** [2014 y 2024] El bono de daño de la Furia. */
export const danoFuria = (n: number) => (n >= 16 ? 4 : n >= 9 ? 3 : 2);

/** El Golpe divino de cada dominio de 2014; el de la Guerra hace el daño del arma. */
const DOMINIO: Record<string, string[]> = {
  death: ['necrótico'], forge: ['fuego'], life: ['radiante'], nature: ['frío', 'fuego', 'relámpago'], order: ['psíquico'], tempest: ['trueno'], trickery: ['veneno'], twilight: ['radiante'], war: [],
};
const GENIO: Record<string, string> = { dao: 'contundente', djinni: 'trueno', efreeti: 'fuego', marid: 'frío' };
/** Eligió la otra opción (Potent Spellcasting) en Blessed Strikes o Elemental Fury. */
const potente = (p: Personaje) => !!opcionElegida(p, /^(?:golpes benditos|blessed strikes|furia elemental|elemental fury): potent spellcasting$/);

const REGLAS: Regla[] = [
  {
    // [2014] «the first creature you hit on each of your turns with a weapon attack takes extra damage equal to 1d6 + half your barbarian level»;
    // [2024] «with a weapon or an Unarmed Strike». Necrótico o radiante
    nombre: /^divine fury$/,
    da: ({ activo, nivel, ed, g }) => (activo(/^furia$/) && (ed === '2014' || g.con !== 'bestia')
      ? { dado: conSuma('1d6', Math.floor(nivel(BARBARO) / 2)), tipos: ['radiante', 'necrótico'], condicion: 'en Furia, el primer golpe de tu turno' } : null),
  },
  {
    // [2024] «If you use Reckless Attack while your Rage is active… roll a number of d6s equal to your Rage Damage bonus»
    nombre: /^frenzy$/, ed: '2024',
    da: ({ activo, nivel, g }) => (activo(/^furia$/) && activo(new RegExp(`^${norm(ATAQUE_TEMERARIO)}$`)) && g.car === 'fue'
      ? { dado: `${danoFuria(nivel(BARBARO))}d6`, condicion: 'con Ataque temerario, el primer golpe de tu turno' } : null),
  },
  {
    // «Once on each of your turns when you hit a creature with a weapon attack… an extra 1d8… When you reach 14th level, 2d8»
    nombre: /^divine strike$/, ed: '2014', grupo: 'golpe-divino',
    da: ({ h, nivel }) => ({ dado: nivel(CLERIGO) >= 14 ? '2d8' : '1d8', tipos: DOMINIO[/cleric-([a-z]+)/.exec(h.compendioId ?? '')?.[1] ?? ''] ?? [], condicion: 'una vez en tu turno' }),
  },
  // [Tasha] Sustituye a Golpe divino: por eso comparten grupo
  { nombre: /^blessed strikes$/, ed: '2014', grupo: 'golpe-divino', da: () => ({ dado: '1d8', tipos: ['radiante'], condicion: 'una vez hasta tu siguiente turno' }) },
  {
    // [2024] «when you hit a creature with an attack roll using a weapon… an extra 1d8 Necrotic or Radiant damage (your choice)»
    nombre: /^blessed strikes$/, ed: '2024', con: ['arma'],
    da: ({ p, nivel }) => (potente(p) ? null : { dado: nivel(CLERIGO) >= 14 ? '2d8' : '1d8', tipos: ['radiante', 'necrótico'], condicion: 'una vez en tu turno' }),
  },
  {
    // [2024] «with an attack roll using a weapon or a Beast form's attack in Wild Shape»
    nombre: /^elemental fury$/, ed: '2024', con: ['arma', 'bestia'],
    da: ({ p, nivel }) => (potente(p) ? null : { dado: nivel(DRUIDA) >= 15 ? '2d8' : '1d8', tipos: ['frío', 'fuego', 'relámpago', 'trueno'], condicion: 'una vez en tu turno' }),
  },
  // «an extra 1d4 psychic damage… only once per turn. The extra damage increases to 1d6 when you reach 11th level»
  { nombre: /^dreadful strikes$/, con: ['arma'], da: ({ nivel }) => ({ dado: nivel(EXPLORADOR) >= 11 ? '1d6' : '1d4', tipos: ['psíquico'], condicion: 'una vez por turno a cada criatura', siempre: true }) },
  { nombre: /^frigid explorer$/, ed: '2024', con: ['arma'], da: ({ nivel }) => ({ dado: nivel(EXPLORADOR) >= 11 ? '1d6' : '1d4', tipos: ['frío'], condicion: 'una vez por turno a cada criatura', siempre: true }) },
  {
    // [2014] «Once during each of your turns when you hit with an attack roll… equal to your proficiency bonus», del tipo de su genio
    nombre: /^genie's vessel$/, ed: '2014',
    da: ({ p }) => {
      const genio = opcionElegida(p, /: (?:dao|djinni|efreeti|marid)$/), suyo = genio && GENIO[norm(genio.nombre).split(': ').pop()!];
      return { dado: String(bonoCompetencia(nivelTotal(p))), tipos: suyo ? [suyo] : Object.values(GENIO), condicion: 'una vez en tu turno' };
    },
  },
  {
    // [2014] «on your first turn of each combat… one additional weapon attack. If that attack hits, an extra 1d8 damage of the weapon's damage type»
    nombre: /^dread ambusher$/, ed: '2014', da: () => ({ dado: '1d8', condicion: 'solo en el ataque de más de tu primer turno', si: 'primera-ronda' }),
  },
  // [2024] «Once per turn, when you deal damage to a creature that's missing any Hit Points… 1d4 Necrotic. 1d6 at Cleric level 11»
  { nombre: /^circle of mortality$/, ed: '2024', da: ({ nivel }) => ({ dado: nivel(CLERIGO) >= 11 ? '1d6' : '1d4', tipos: ['necrótico'], condicion: `si le faltan PV, ${TURNO}`, si: 'herido' }) },
  // [2024] «When you hit a creature that has the Frightened condition with an attack roll, extra damage equal to your Wisdom modifier»
  { nombre: /^ancient might$/, ed: '2024', da: ({ mod }) => (mod('sab') > 0 ? { dado: String(mod('sab')), condicion: 'si está Asustado', si: 'asustado', siempre: true } : null) },
  // [2014] «Once on each of your turns when you hit a target with the Arms of the Astral Self… equal to your Martial Arts die»
  { nombre: /^body of the astral self$/, ed: '2014', con: ['desarmado'], da: ({ g, nivel, ed }) => (g.astral ? { dado: dadoMonje(nivel(MONJE), ed), condicion: 'una vez en tu turno' } : null) },
  // [2024] «While your Elemental Attunement is active… when you hit it with an Unarmed Strike»
  { nombre: /^elemental epitome$/, ed: '2024', con: ['desarmado'], da: ({ activo, nivel, ed }) => (activo(/^sintonia elemental$/) ? { dado: dadoMonje(nivel(MONJE), ed), condicion: 'una vez en tu turno' } : null) },
  {
    // [2014] «While your Insightful Fighting feature applies to a creature, your Sneak Attack damage against that creature increases by 3d6»
    nombre: /^eye for weakness$/, ed: '2014', con: ['arma'],
    da: ({ g }) => (g.furtivo ? { dado: '3d6', condicion: 'si sumas el Ataque furtivo contra quien has leído, una vez por turno', si: 'perspicaz' } : null),
  },
  {
    // [2024] Surprising Strikes: «If your Sneak Attack hits any target during [the first round], extra damage of the weapon's type equal to your Rogue level»
    nombre: /^assassinate$/, ed: '2024', con: ['arma'],
    da: ({ nivel, g }) => (g.furtivo ? { dado: String(nivel(PICARO)), condicion: 'si sumas el Ataque furtivo en la primera ronda', si: 'furtivo-primera-ronda' } : null),
  },
  {
    // «While you are using your Form of Dread, you can roll one additional damage die when determining the necrotic damage the target takes»
    nombre: /^grave touched$/,
    da: ({ activo, g }) => { const cara = /d\d+/.exec(g.dado)?.[0]; return cara && activo(FORMA_PAVOR) ? { dado: `1${cara}`, tipos: ['necrótico'], condicion: `si el golpe hace daño necrótico, ${TURNO}` } : null; },
  },
];

/** Los daños que sus rasgos suman a ese golpe; los de tipo a elegir, uno por tipo y del mismo grupo. */
export function extrasDeRasgo(p: Personaje, ed: Edicion, mod: (k: Caracteristica) => number, g: Golpe): ExtraGolpe[] {
  const r: ExtraGolpe[] = [];
  const activo = (re: RegExp) => !!p.efectos?.some((x) => re.test(norm(x.nombre)));
  const nivel = (clase: RegExp) => clasesDeRegla(p).reduce((s, c) => (clase.test(norm(c.clase)) ? s + c.nivel : s), 0);
  for (const x of REGLAS) {
    if ((x.ed && x.ed !== ed) || (x.con && !x.con.includes(g.con))) continue;
    const h = rasgoDe(p, x.nombre, x.de);
    const s = h && x.da({ p, h, g, mod, ed, activo, nivel });
    if (!h || !s) continue;
    const tipos = s.tipos?.length ? s.tipos : [undefined], grupo = x.grupo ?? (tipos.length > 1 ? h.nombre : undefined);
    r.push(...tipos.map((tipo) => ({
      dado: s.dado, ...(tipo ? { tipo } : {}), ...(s.condicion ? { condicion: s.condicion } : {}), origen: h.nombre, ...(grupo ? { grupo } : {}), ...(s.siempre ? {} : { porTurno: true as const }), ...(s.si ? { si: s.si } : {}),
    })));
  }
  // [2014] Lifedrinker: «When you hit a creature with your pact weapon, the creature takes extra necrotic damage equal to your Charisma modifier (minimum of 1)»
  const bebe = g.pacto && ed === '2014' ? p.habilidades?.find((h) => !h.conjuro && /(?:^|: )lifedrinker$/.test(norm(h.nombre))) : undefined;
  if (bebe) r.push({ dado: String(Math.max(1, mod('car'))), tipo: 'necrótico', origen: bebe.nombre });
  return r;
}

/** Lo que suma el Crushing Throw del gigante (2014): «a successful ranged attack with a thrown weapon using Strength… add your Rage Damage bonus». */
export function lanzamientoGigante(p: Personaje, ed: Edicion): { valor: number; origen: string } | null {
  const h = ed === '2014' && p.efectos?.some((x) => x.nombre === FURIA) ? rasgoDe(p, /^giant's havoc$/) : undefined;
  return h ? { valor: danoFuria(clasesDeRegla(p).reduce((s, c) => (BARBARO.test(norm(c.clase)) ? s + c.nivel : s), 0)), origen: h.nombre } : null;
}

/** Los pies de más que alcanza: Giant's Havoc en Furia (+5; +10 con Demiurgic Colossus). */
export function brazosDeGigante(p: Personaje): number {
  if (!p.efectos?.some((x) => x.nombre === FURIA)) return 0;
  return rasgoDe(p, /^demiurgic colossus$/) ? 10 : rasgoDe(p, /^giant's havoc$/) ? 5 : 0;
}

/** [2024] Battering Roots: «During your turn, your reach is 10 feet greater with any Melee weapon that has the Heavy or Versatile property». */
export const raicesDe = (p: Personaje, ed: Edicion): string | undefined => (ed === '2024' ? rasgoDe(p, /^battering roots$/)?.nombre : undefined);

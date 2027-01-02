// El golpe de una criatura, leído de su texto (2014 y 2024): el daño que hace siempre y el que solo hace si pasa algo («plus 2
// (1d4) Slashing damage if the attack roll had Advantage», «or 7 (2d6) piercing damage if the swarm has half of its hit
// points or fewer», «moved 20+ feet straight toward it immediately before the hit»). La ficha guardada solo tiene una lista de
// daños: aquí se le quita lo que era con condición y se le pone lo que se dejó. Si alguien ha cambiado el daño a mano, manda él.

import { tipoDano } from './actor';
import type { Caracteristica, HabilidadCriatura, ParteDanoCriatura, Tamano } from './tipos';

/** Cuándo cuenta. */
export type Cuando =
  | 'ventaja' | 'objetivo-herido' | 'objetivo-ensangrentado' | 'yo-ensangrentado' | 'asustado' | 'inconsciente' | 'agarrado'
  /** Lo empuña a dos manos, o depende de algo que la app no sabe: no se suma solo. */
  | 'nunca';

export interface DanoCondicional {
  cuando: Cuando;
  /** Va en lugar del daño principal, en vez de sumarse. */
  sustituye?: true;
  formula: string;
  tipo?: string;
}

/** Lo que gana si ha corrido en línea recta hacia él justo antes. */
export interface Embestida {
  nombre: string;
  /** Pies en línea recta. */
  pies: number;
  /** Solo con ese ataque («hits it with a gore attack»); el texto, en minúsculas. */
  con?: string;
  dano?: { formula: string; tipo?: string; sustituye?: true };
  /** Cae derribado sin salvación (2024), si es de ese tamaño o menor. */
  derriba?: true;
  /** El derribo o el daño solo valen contra ese tamaño o menor. */
  tamanoMax?: Tamano;
  salvacion?: { car: Caracteristica; cd: number };
}

const DADO = String.raw`(?:\d+ \()?((?:\d+d\d+)(?: ?[+\-−–] ?\d+)?)\)?`;
const formula = (s: string) => s.replace(/[−–]/g, '-').replace(/\s+/g, '');
const dados = (f: string) => /\d+d\d+/.exec(f)?.[0];
const conTipo = (t?: string) => { const x = t && tipoDano(t.toLowerCase()); return x ? { tipo: x } : {}; };

function cuandoDe(t: string): Cuando {
  if (/advantage/i.test(t)) return 'ventaja';
  if (/target is frightened/i.test(t)) return 'asustado';
  if (/target is grappled by/i.test(t)) return 'agarrado';
  if (/target is unconscious/i.test(t)) return 'inconsciente';
  if (/target doesn't have all its hit points/i.test(t)) return 'objetivo-herido';
  if (/target is bloodied/i.test(t)) return 'objetivo-ensangrentado';
  if (/is bloodied|has half of its hit points or fewer/i.test(t)) return 'yo-ensangrentado';
  return 'nunca';
}

interface GolpeLeido { siempre: { formula: string; tipo?: string }[]; condicional: DanoCondicional[] }

/** Lo que dice su «Hit: …»; null si no lo tiene o no se entiende. */
function leerGolpe(texto: string | undefined): GolpeLeido | null {
  const golpe = /\bHit: ([^]*)/i.exec(texto ?? '')?.[1];
  if (!golpe) return null;
  const frase = golpe.split(/\.\s/)[0];
  const siempre: GolpeLeido['siempre'] = [], condicional: DanoCondicional[] = [];
  // «11 (1d6 + 3 plus 1d8) piercing damage» (los orcos de Gruumsh)
  const doble = new RegExp(String.raw`^\d+ \((\d+d\d+ ?[+−-] ?\d+) plus (\d+d\d+)\) (\w+) damage`, 'i').exec(frase);
  const resto = doble ? frase.slice(doble[0].length) : frase;
  if (doble) siempre.push({ formula: formula(doble[1]), ...conTipo(doble[3]) }, { formula: doble[2], ...conTipo(doble[3]) });
  const re = new RegExp(String.raw`(^|,? ?\bplus |—plus |(?:, |—| )or |, )${DADO} (\w+) damage((?: (?:if|when|with) [^,.—;]*?(?=,|—| plus |\.|$))?)`, 'gi');
  for (const m of resto.matchAll(re)) {
    const parte = { formula: formula(m[2]), ...conTipo(m[3]) }, si = m[4].trim(), une = m[1].toLowerCase();
    if (/or /.test(une) || (/^, $/.test(une) && si)) condicional.push({ cuando: cuandoDe(si), sustituye: true, ...parte });
    else if (si) condicional.push({ cuando: cuandoDe(si), ...parte });
    else siempre.push(parte);
  }
  // «If the target is unconscious, it takes an extra 10 (3d6) psychic damage»
  const extra = new RegExp(String.raw`if the (target is (?:unconscious|frightened|bloodied)|target doesn't have all its hit points), (?:it|the target) takes an extra ${DADO} (\w+) damage`, 'i').exec(golpe);
  if (extra) condicional.push({ cuando: cuandoDe(extra[1]), formula: formula(extra[2]), ...conTipo(extra[3]) });
  return siempre.length ? { siempre, condicional } : null;
}

const parteDe = (p: { formula: string; tipo?: string }): ParteDanoCriatura => {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(p.formula);
  return { ...(m ? { cantidad: Number(m[1]), caras: Number(m[2]), ...(m[3] ? { bono: Number(m[3]) } : {}) } : { cantidad: 0, caras: 0, bono: Number(p.formula) || 0 }), ...(p.tipo ? { tipo: p.tipo } : {}) } as ParteDanoCriatura;
};
const igual = (a: ParteDanoCriatura, b: { formula: string; tipo?: string }) =>
  `${a.cantidad}d${a.caras}` === dados(b.formula) && (tipoDano(a.tipo) ?? '') === (b.tipo ?? '');

/** El daño del ataque de su ficha, sin lo que solo toca a veces y con lo que se quedó fuera; y lo que solo toca a veces. */
export function danoDelGolpe(h: Pick<HabilidadCriatura, 'ataque' | 'descripcion'>): { danos: ParteDanoCriatura[]; condicional: DanoCondicional[] } {
  const partes = h.ataque?.danos ?? [];
  const leido = h.ataque?.tirada ? leerGolpe(h.descripcion) : null;
  // Si su primer daño no es el del texto, lo ha cambiado alguien: se deja como está
  if (!leido || (partes.length && !igual(partes[0], leido.siempre[0]))) return { danos: partes, condicional: [] };
  const quedan = [...partes], danos: ParteDanoCriatura[] = [];
  for (const x of leido.siempre) {
    const k = quedan.findIndex((p) => igual(p, x));
    danos.push(k >= 0 ? quedan.splice(k, 1)[0] : parteDe(x));
  }
  // Lo que sobra y el texto da con condición, fuera; lo demás lo ha puesto alguien (el amo de un compañero, el Máster)
  for (const x of leido.condicional) { const k = quedan.findIndex((p) => igual(p, x)); if (k >= 0) quedan.splice(k, 1); }
  return { danos: [...danos, ...quedan], condicional: leido.condicional.filter((x) => x.cuando !== 'nunca') };
}

const TAMANO: Record<string, Tamano> = { tiny: 'diminuto', small: 'pequeño', medium: 'mediano', large: 'grande', huge: 'enorme', gargantuan: 'gargantuesco' };

/** Su embestida: la del propio ataque (2024 y algunas de 2014) o la de un rasgo aparte (Charge, Pounce, Trampling Charge). */
export function embestidaDe(h: Pick<HabilidadCriatura, 'nombre' | 'descripcion'>, rasgos: readonly Pick<HabilidadCriatura, 'tipo' | 'nombre' | 'descripcion'>[]): Embestida | null {
  const propia = leerEmbestida(h.descripcion ?? '', h.nombre ?? 'Embestida');
  if (propia) return propia;
  const suyo = (h.nombre ?? '').toLowerCase();
  for (const r of rasgos) {
    if (r.tipo !== 'rasgo') continue;
    const x = leerEmbestida(r.descripcion ?? '', (r.nombre ?? 'Embestida').replace(/ \(.*\)$/, ''));
    // «hits it with a gore attack», «with its tusks», «with its Beast's Strike attack», «with a melee weapon attack»
    if (x && (!x.con || /^(?:an? )?melee weapon/.test(x.con) || raices(x.con).some((w) => raices(suyo).includes(w)))) return x;
  }
  return null;
}
const raices = (s: string) => (s.toLowerCase().match(/[a-z]{3,}/g) ?? []).map((w) => (/s$/.test(w) ? w.replace(/(?:ves|s)$/, (z) => (z === 'ves' ? 'f' : '')) : w)).filter((w) => !['attack', 'its', 'with', 'and'].includes(w));

function leerEmbestida(texto: string, nombre: string): Embestida | null {
  const t = texto.replace(/\s+/g, ' ');
  const m = /(?:moves?|moved|dives?|rolls?) (?:at least )?(\d+)\+? feet straight (?:toward|to)/i.exec(t);
  if (!m) return null;
  const cola = t.slice(m.index), antes = t.slice(0, m.index);
  const con = /hits (?:it|the target|the creature) with (?:an? |its )?([\w' ]+?)(?: attack)?(?: on the same turn|,)/i.exec(cola)?.[1];
  const tam = /target is (?:an? )?(tiny|small|medium|large|huge) or smaller/i.exec(antes)?.[1];
  const extra = new RegExp(String.raw`extra ${DADO}(?: (\w+))? damage`, 'i').exec(cola);
  // «or 11 (2d8 + 2) Bludgeoning damage if the seahorse moved 20+ feet…»
  const cambia = extra ? null : new RegExp(String.raw`or ${DADO} (\w+) damage if (?:the|its) [\w' ]*$`, 'i').exec(antes);
  const s = /DC (\d+) Strength saving throw[^.]*?(?:prone)/i.exec(cola);
  const cae = !s && /has the prone condition|knocked prone/i.test(cola.split(/\.\s/)[0]);
  const dano = extra ? { formula: formula(extra[1]), ...conTipo(extra[2]) } : cambia ? { formula: formula(cambia[1]), ...conTipo(cambia[2]), sustituye: true as const } : undefined;
  if (!dano && !s && !cae) return null;
  return {
    nombre, pies: Number(m[1]), ...(con ? { con: con.toLowerCase() } : {}), ...(dano ? { dano } : {}), ...(cae ? { derriba: true as const } : {}),
    ...(tam ? { tamanoMax: TAMANO[tam.toLowerCase()] } : {}), ...(s ? { salvacion: { car: 'fue' as const, cd: Number(s[1]) } } : {}),
  };
}

/** Un daño de más de un rasgo, una vez por turno. */
export interface EmboscadaLeida { nombre: string; formula: string; tipo?: string; /** Martial Advantage: con un aliado al lado; Sneak Attack: también con ventaja, y nunca con desventaja. */ con: 'aliado' | 'furtivo' | 'herido' | 'sorprendido' | 'arma'; /** Con qué arma, cuerpo a cuerpo. */ arma?: string; /** Gana tantos PV temporales como ese daño. */ temporales?: true; hasta?: number; unaVez: boolean; id: string }

/** [2014] Martial Advantage, Sneak Attack (1/Turn), Wounded Fury y Surprise Attack. */
export function danosDeRasgo(rasgos: readonly Pick<HabilidadCriatura, 'id' | 'tipo' | 'nombre' | 'descripcion'>[]): EmboscadaLeida[] {
  return rasgos.flatMap((r): EmboscadaLeida[] => {
    const t = r.descripcion ?? '';
    const sorpresa = r.tipo === 'rasgo' ? new RegExp(String.raw`surprises a creature and hits it with an attack during the first round of combat, the target takes an extra ${DADO} damage`, 'i').exec(t) : null;
    if (sorpresa) return [{ id: r.id, nombre: r.nombre ?? 'Rasgo', formula: formula(sorpresa[1]), con: 'sorprendido', unaVez: false }];
    // Skewer: «Once per turn, when the lizardfolk makes a melee attack with its trident and hits, the target takes an extra 10 (3d6) damage»
    const ensarta = r.tipo === 'rasgo' ? new RegExp(String.raw`^Once per turn, when the [\w' -]+ makes a melee attack with its (\w+) and hits, the target takes an extra ${DADO} damage`, 'i').exec(t) : null;
    if (ensarta) return [{ id: r.id, nombre: r.nombre ?? 'Rasgo', formula: formula(ensarta[2]), con: 'arma', arma: ensarta[1].toLowerCase(), unaVez: true, ...(/gains temporary hit points equal to the extra damage/i.test(t) ? { temporales: true as const } : {}) }];
    const m = r.tipo === 'rasgo' ? new RegExp(String.raw`deals? an extra ${DADO}(?: (\w+))? damage`, 'i').exec(t) : null;
    if (!m) return [];
    const base = { id: r.id, nombre: r.nombre ?? 'Rasgo', formula: formula(m[1]), ...conTipo(m[2]) };
    if (/hits a target with a weapon attack and has advantage on the attack roll, or when the target is within 5 feet of an ally/i.test(t)) return [{ ...base, con: 'furtivo', unaVez: true }];
    if (/if that creature is within 5 feet of an ally/i.test(t)) return [{ ...base, con: 'aliado', unaVez: true }];
    const hasta = /while it has (\d+) hit points or fewer/i.exec(t);
    return hasta && /with a melee attack/i.test(t) ? [{ ...base, con: 'herido', hasta: Number(hasta[1]), unaVez: false }] : [];
  });
}

// Lo que deja la acción de una criatura, leído de su texto (2014, 2024 y lo que se escriba en español): las condiciones que pone,
// cuánto duran, si se repite la salvación, lo que viene detrás («restrained… On a failure, petrified»), lo que cuelga de otra
// («Until this grapple ends, the target is restrained»), el daño de cada turno y a quién no le afecta. La ficha guardada solo
// tenía sitio para una condición y su duración iba en una nota: el gul paralizaba para siempre y el aliento que petrifica no
// petrificaba. Se lee al usarla, así que vale para las criaturas que ya están en una campaña.
//
// Solo entra lo que el texto da por hecho. Lo que depende de algo que la mesa no sabe (si el manto le tapa la cabeza, si ya
// estaba maldito) se queda en el texto.

import { tipoDano } from './actor';
import { TIPOS_DANO } from './catalogo';
import type { IdCondicion } from './condiciones';
import type { PorTurno } from './porTurno';
import type { TipoCriatura } from './tiposCriatura';
import type { Caracteristica, Duracion, Tamano } from './tipos';

/** Tragado, engullido: no es una condición del manual, pero de ella cuelgan las demás y el daño de cada turno. */
export const TRAGADO = 'tragado';
/** La herida infernal de los diablos: solo su daño de cada turno. */
export const HERIDA = 'herida infernal';

export interface CondicionLeida {
  /** Una del manual, `TRAGADO` o `HERIDA`. */
  condicion: IdCondicion | typeof TRAGADO | typeof HERIDA;
  /** Se acaba con esta otra. */
  mientras?: string;
  /** Hasta su próximo turno; `deQuien: 'criatura'`, hasta el de quien la pone. */
  duracion?: Duracion;
  deQuien?: 'criatura';
  /** Repite la salvación al empezar o al acabar cada uno de sus turnos. */
  repite?: 'inicio' | 'fin';
  /** Si falla la que repite, esto en lugar de lo de ahora. */
  despues?: CondicionLeida[];
  /** Solo si falla por 5 o más. */
  porCinco?: true;
  /** Solo si es de este tamaño o menor. */
  tamanoMax?: Tamano;
  /** Solo si ya lo tenía agarrado («a Large or smaller creature grappled by the kraken, that creature is swallowed»). */
  siAgarrado?: true;
  /** Recibir daño lo acaba («or until it takes damage»). */
  alDano?: 'acaba';
  /** CD para escapar de un agarre. */
  escapeCd?: number;
  /** Lo que le hace en cada turno mientras la tenga; `deQuien: 'criatura'`, al empezar los de quien se la puso. */
  porTurno?: PorTurno & { deQuien?: 'criatura' };
}

export interface AQuienNo { solo?: TipoCriatura; no?: TipoCriatura[]; elfos?: true }

export interface AccionLeida {
  /** La salvación que pide; sin ella, no pide ninguna (o solo tras una embestida: golpeTexto.ts). */
  salvacion?: { car: Caracteristica; cd: number; mitad: boolean };
  /** El daño de fallarla (sin el de cada turno). */
  danos: { formula: string; tipo?: string }[];
  /** Lo que dice de quien falla, para el registro, si no es nada de lo demás («be cursed with werewolf lycanthropy»). */
  nota?: string;
  /** Al impactar, sin salvación. */
  siempre: CondicionLeida[];
  /** Al fallar la salvación. */
  falla: CondicionLeida[];
  /** Aunque la supere («Failure or Success: The target has the Frightened condition»). */
  supera: CondicionLeida[];
  /** A quién no le afecta la salvación («if the target is a creature other than an elf or undead»). */
  aQuien?: AQuienNo;
  /** Quien falla cae a 0 PV; con número, solo si le quedan esos o menos. */
  aCero?: { hasta?: number };
  /** El veneno que deja a 0 PV deja estable, envenenado y paralizado una hora. */
  duerme?: true;
}

const COND: Record<string, IdCondicion> = {
  blinded: 'cegado', charmed: 'hechizado', deafened: 'ensordecido', frightened: 'asustado', grappled: 'agarrado', incapacitated: 'incapacitado', paralyzed: 'paralizado',
  petrified: 'petrificado', poisoned: 'envenenado', prone: 'derribado', restrained: 'apresado', stunned: 'aturdido', unconscious: 'inconsciente',
  cegad: 'cegado', hechizad: 'hechizado', ensordecid: 'ensordecido', asustad: 'asustado', agarrad: 'agarrado', incapacitad: 'incapacitado', paralizad: 'paralizado',
  petrificad: 'petrificado', envenenad: 'envenenado', derribad: 'derribado', apresad: 'apresado', aturdid: 'aturdido', inconsciente: 'inconsciente',
};
const EN = 'blinded|charmed|deafened|frightened|grappled|incapacitated|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious';
const ES = '(?:cegad|hechizad|ensordecid|asustad|agarrad|incapacitad|paralizad|petrificad|envenenad|derribad|apresad|aturdid)[oa]s?|inconscientes?';
const cond = (s: string): IdCondicion => { const k = s.toLowerCase(); return COND[k] ?? COND[k.replace(/(?<=d)[oa]s?$|s$/, '')]; };
const lista = (s: string): IdCondicion[] => [...s.matchAll(new RegExp(`\\b(?:${EN}|${ES})\\b`, 'gi'))].map((m) => cond(m[0]));

const TAMANO: Record<string, Tamano> = {
  tiny: 'diminuto', small: 'pequeño', medium: 'mediano', large: 'grande', huge: 'enorme', diminuto: 'diminuto', pequeño: 'pequeño', mediano: 'mediano', grande: 'grande', enorme: 'enorme',
};
const CAR: Record<string, Caracteristica> = {
  strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car',
  fuerza: 'fue', destreza: 'des', constitucion: 'con', constitución: 'con', inteligencia: 'int', sabiduria: 'sab', sabiduría: 'sab', carisma: 'car',
};
const CARS = Object.keys(CAR).join('|');

/** Lo que dura, tal como lo dice la frase. */
function duracionDe(f: string): Pick<CondicionLeida, 'duracion' | 'deQuien'> {
  // El caparazón del caracol: la luz dura «until the end of the snail's next turn»
  if (/until the light ends/i.test(f)) return { duracion: { tipo: 'turno', momento: 'fin' }, deQuien: 'criatura' };
  const turno = /until the (start|end) of (its|the target's|the creature's|their|the [\w' -]+?'s?) next turn/i.exec(f) ?? /hasta el (inicio|comienzo|principio|final|fin) de(?:l)? (?:su |tu )?(?:próximo |siguiente )?turno(?: siguiente)?(?: (?:del?|de la) ([\p{L}]+))?/iu.exec(f);
  if (turno) {
    if (/^hasta/i.test(turno[0])) turno[2] = !turno[2] || /^(?:objetivo|criatura|víctima)$/i.test(turno[2]) ? 'su' : turno[2];
    const suyo = /^(?:its|their|the target's|the creature's|su|tu)$/i.test(turno[2]);
    return { duracion: { tipo: 'turno', momento: /^(?:end|fin)/i.test(turno[1]) ? 'fin' : 'inicio' }, ...(suyo ? {} : { deQuien: 'criatura' as const }) };
  }
  const t = /(?:for|durante|after) (\d+|un|una) (round|minute|hour|day|ronda|minuto|hora|día)s?/i.exec(f) ?? /\b(\d+) (ronda|minuto|hora)s?\b/i.exec(f);
  if (!t) return {};
  const u: Record<string, number> = { round: 6, ronda: 6, minute: 60, minuto: 60, hour: 3600, hora: 3600, day: 86400, día: 86400 };
  return { duracion: { tipo: 'tiempo', segundos: (Number(t[1]) || 1) * u[t[2].toLowerCase()] } };
}

const REPITE = /repeats? (?:the|this|that) sav(?:e|ing throw) (?:whenever [\w ]+? and )?at the (start|beginning|end) of each of (?:its|their)|rep(?:ite|et\p{L}+) (?:la|esta|esa) (?:tirada de )?salvaci[oó]n (?:\p{L}+ ){0,3}?al (inicio|comienzo|principio|final|fin|terminar|acabar)(?: de)? cada|al (inicio|comienzo|principio|final|fin|terminar|acabar)(?: de)? cada (?:uno de sus )?turnos?,? [^.]*?rep(?:ite|et\p{L}+) (?:la|esta) (?:tirada de )?salvaci[oó]n/iu;
const UNA_VEZ_MAS = /repeats? the sav(?:e|ing throw) at the end of (?:its|their) next turn|until the end of its next turn, (?:when|at which point) it repeats the save/i;
/** Lo que vale para todo lo que deja la salvación, aunque lo diga otra frase. */
const repiteDe = (t: string): Pick<CondicionLeida, 'repite'> => { const m = REPITE.exec(t), q = m?.[1] ?? m?.[2] ?? m?.[3]; return q ? { repite: /^(?:end|fin|terminar|acabar)/i.test(q) ? 'fin' : 'inicio' } : {}; };

/** De qué cuelga lo que dice una frase: «Until this grapple ends», «While Poisoned», «The poisoned target is paralyzed». */
function cuelgaDe(f: string): string | null {
  if (/^(?:until|while)\b[^,]*\b(?:grapple[ds]?)\b|\buntil (?:the|this) grapple ends|\bhasta que (?:se suelte|escape|(?:termine|acabe) (?:el|este) agarre)|\bmientras (?:est[eéaá]|siga) agarrad|\bmientras dure (?:el|este) agarre/i.test(f)) return 'agarrado';
  if (/^(?:until|while)\b[^,]*\bpoison(?:ed)?\b|while (?:it is )?poisoned|^the poisoned (?:target|creature)|\bmientras (?:est[eéaá]|siga) envenenad/i.test(f)) return 'envenenado';
  if (/^while\b[^,]*\bfrightened\b|^the frightened (?:target|creature)|\bmientras (?:est[eéaá]|siga) asustad/i.test(f)) return 'asustado';
  if (/^while\b[^,]*\bcharmed\b|^the charmed (?:target|creature)|\bmientras (?:est[eéaá]|siga) hechizad/i.test(f)) return 'hechizado';
  if (/swallow|engulf/i.test(f)) return TRAGADO;
  return null;
}

/** Las condiciones que esa frase da por puestas (no las que exige, ni las que acaban con algo, ni las de otros). */
function puestas(f0: string): IdCondicion[] {
  let f = f0
    // Lo que exige, lo que las acaba y lo que otros tienen
    .replace(/\b(?:that|which|who|if (?:it|the [\w' -]+?)|unless [\w' ]+?|until the [\w' -]+?|or until [\w' ]+?|while [\w' ]+?) (?:has|have|is|are|had)(?: the)? (?:\w+(?:,| and| or) )*(?:\w+)(?: conditions?)?/gi, (m) => (/\b(?:not already|appears?)\b/i.test(m) || lista(m).length ? ' ' : m))
    .replace(/\bimmun\w* to\b[^.,;]*/gi, ' ').replace(/\b(?:neither|nor)\b[^.;]*/gi, ' ').replace(/\b(?:isn't|aren't)\b(?! an?\b)[^.;,]*?(?=\bbut\b|[.,;]|$)/gi, ' ')
    .replace(/\b(?:other|bolstered|each|all other|nonhostile) creatures?\b[^.]*/gi, ' ')
    .replace(/\bcan't be [^.,]*/gi, ' ').replace(/\b(?:isn't|not|no longer|against being(?: magically)?|immun\w* to(?: being| the)?) (?:\w+ )?(?:blinded|charmed|deafened|frightened|grappled|petrified|restrained|prone)\b/gi, ' ')
    .replace(/^(?:until|while|si (?:el objetivo |la criatura )?est[aá]|mientras|hasta que)(?![\p{L}])[^,]*,/iu, ' ').replace(/\bmientras (?:est[eéaá]|siga) \p{L}+/giu, ' ')
    .replace(/\binmun\p{L}* a\b[^.,;]*/giu, ' ').replace(/\b(?:no|ni) (?:puede|pueden|está|están|queda|quedan|es|estar|quedar)\b[^.,;]*/giu, ' ').replace(/\b(?:cae|caer|caerá|caen) (?:al suelo|tumbad[oa])/giu, 'cae derribado')
    .replace(/\btumbad(?=[oa]s?\b)/gi, 'derribad').replace(/\brestringid(?=[oa]s?\b)/gi, 'apresad').replace(/\bwhile (?:poisoned|frightened|charmed|restrained)\b/gi, ' ').replace(/\bthe (?:poisoned|frightened|charmed|grappled|restrained|paralyzed) (?:target|creature)/gi, 'the target');
  const r: IdCondicion[] = [];
  for (const m of f.matchAll(new RegExp(`\\b(?:has|have|gains?|give (?:it|the target)) the ((?:(?:${EN})(?:, and |, | and )?)+) conditions?`, 'gi'))) r.push(...lista(m[1]));
  f = f.replace(/\bthe [\w, ]+? conditions?\b/gi, ' ');
  for (const m of f.matchAll(new RegExp(`\\b(?:be|is|are|becomes?|also|knocked|falls?|and|or|qued(?:a|an|ar|ará|arán|ando|e|en)|est(?:á|a|án|ará|ar)|ca(?:e|en|er|erá|erán)|es|son|deja|dejan|dejar|dejándol[oa]) (?:also |magically |instantly |both |también |además )*((?:(?:${EN}|${ES})(?:, and |, | and | y )?)+)`, 'gi'))) r.push(...lista(m[1]));
  return [...new Set(r)];
}

const DADO = String.raw`(\d+ \()?(\d+d\d+(?: ?[+−-] ?\d+)?)\)?`;
/** «takes 21 (6d6) acid damage at the start of each of the behir's turns», «loses 10 (3d6) hit points at the start of each of its turns». */
export function danoDeTurno(f: string): CondicionLeida['porTurno'] | null {
  const m = new RegExp(String.raw`(?:takes?|taking|loses?) ${DADO} (?:(\w+) damage|hit points)(?: plus ${DADO} (\w+) damage)?[^.]*? at the (start|end) of each of ([\w' -]+?)(?:'s?)? turns`, 'i').exec(f)
    ?? null;
  const n = m ? null : new RegExp(String.raw`at the (start|end) of each of ([\w' -]+?)(?:'s?)? turns, [^.]*?(?:takes?|loses?) ${DADO} (?:(\w+) damage|hit points)`, 'i').exec(f);
  if (!m && !n) return danoDeTurnoEs(f);
  const limpia = (s: string) => s.replace(/−/g, '-').replace(/\s+/g, '');
  const cuando = m ? m[7] : n![1], de = (m ? m[8] : n![2]).toLowerCase(), t = tipoDano((m ? m[3] : n![5])?.toLowerCase());
  return {
    momento: /end/i.test(cuando) ? 'fin' : 'inicio', formula: limpia(m ? m[2] : n![4]), ...(t ? { tipoDano: t } : {}),
    ...(/^(?:its|their|the (?:grappled |swallowed |poisoned |engulfed )?(?:target|creature))$/.test(de) ? {} : { deQuien: 'criatura' as const }),
  };
}

/** «Recibe 5 (2d4) de daño de ácido al inicio de cada uno de sus turnos». */
function danoDeTurnoEs(f: string): CondicionLeida['porTurno'] | null {
  const cuando = /al (inicio|comienzo|principio|final|fin|empezar|terminar|acabar)(?: de)? cada (?:uno de (sus|los) turnos|turno)(?: del? (?:la )?([\p{L}]+))?/iu.exec(f);
  const d = cuando && /\b(?:recibe|recibirá|sufre|sufrirá|pierde|toma)\b/iu.test(f) ? danosEs(f)[0] : undefined;
  if (!cuando || !d) return null;
  const suyo = !cuando[3] || /^(?:objetivo|criatura|víctima)$/i.test(cuando[3]);
  return { momento: /^(?:fin|terminar|acabar)/i.test(cuando[1]) ? 'fin' : 'inicio', formula: d.formula, ...(d.tipo ? { tipoDano: d.tipo } : {}), ...(suyo ? {} : { deQuien: 'criatura' as const }) };
}
/** «21 (6d6) puntos de daño de fuego», «3d6 de fuego», «2d8 de daño si falla». */
const danosEs = (f: string): AccionLeida['danos'] => (/\bdamage\b/i.test(f) ? [] : [...f.matchAll(/(\d+d\d+(?: ?[+-] ?\d+)?)\)? (?:puntos )?(?:de )?(daño )?(?:de )?(\p{L}+)?/giu)].flatMap((m) => {
  const t = m[3] ? tipoDano(m[3].toLowerCase()) : undefined, vale = !!t && TIPOS.has(t);
  return vale || m[2] ? [{ formula: m[1].replace(/\s+/g, ''), ...(vale ? { tipo: t } : {}) }] : [];
}));
let tipos: Set<string | undefined> | undefined;
const TIPOS = { has: (t: string) => (tipos ??= new Set(TIPOS_DANO.map((x) => tipoDano(x)))).has(t) };

function aQuienNo(t: string): AQuienNo | undefined {
  const no: TipoCriatura[] = [];
  const m = /(?:other than|isn't|is not|aren't|non-|no effect on) ?(?:an? )?((?:undead|constructs?|elf|elves)(?:(?:,? or | and |, )(?:an? )?(?:undead|constructs?|elf|elves))*)/i.exec(t)?.[1] ?? /succeeds automatically if it is (an? (?:undead|construct)(?: or an? (?:undead|construct))?)/i.exec(t)?.[1] ?? '';
  const es = /(?:no sean?|excepto|salvo|no afecta a)\b([^.]*?(?:muertos? vivientes?|constructos?|elf[oa]s?)[^.,]*)/i.exec(t)?.[1] ?? '';
  if (/undead/i.test(m) || /viviente/i.test(es)) no.push('muerto viviente');
  if (/construct/i.test(m + es)) no.push('constructo');
  const solo = /if the target is a (humanoid|beast)\b/i.exec(t)?.[1].toLowerCase();
  const elfos = /\bel(?:f|ves)\b/i.test(m) || /\belf[oa]/i.test(es);
  if (!no.length && !solo && !elfos) return undefined;
  return { ...(solo ? { solo: solo === 'beast' ? 'bestia' as const : 'humanoide' as const } : {}), ...(no.length ? { no } : {}), ...(elfos ? { elfos: true as const } : {}) };
}

/** Sin lo que no es suyo: la embestida (golpeTexto.ts), el veneno que duerme, soltarse de las tripas. */
const AJENAS = /\bmoved (?:at least )?\d+\+? feet|\bmoves at least \d+ feet|reduces the target to 0 hit points, the target is stable|\bregurgitate|\bdisgorges?\b|\bexiting\b|^if the [\w' -]+? dies|takes \d+ (?:or more )?damage or more|\bwas invisible before it attacked|\bhad advantage\b|has advantage (?:against|on the attack roll)|^if (?:the|a) (?:target|creature)(?: has| is)(?: the)? (?:prone|frightened|charmed|already)\b|^(?:if|while) (?:the|a) (?:frightened|charmed) (?:target|creature) is\b|\bif the lizardfolk\b|\bcoated\b.*\bother creatures\b|\bDC \d+ \w+(?: \([\w ]+\))? check or\b|\blet go of the weapon\b|^if the target has \d+ hit points or fewer|\breduces? its (?:strength|intelligence)\b|\buntil it regains at least one\b|\bintelligence score, that score\b/i;

const frasesDe = (t: string) => t.split(/(?<=[.!])\s+(?=[A-Z¡¿"«0-9])/).map((x) => x.trim()).filter(Boolean);

function conEtiquetas(f: string, siempreMientras?: string | null): CondicionLeida[] {
  const de = siempreMientras === undefined ? cuelgaDe(f) : siempreMientras;
  const tam = /(?:target|creature|objetivo|it) (?:is|es) (?:an? |una? (?:criatura )?)?(tiny|small|medium|large|huge|diminut[oa]|peque[ñn][oa]|median[oa]|grande|enorme)(?: or smaller| o (?:más pequeñ|menor))/i.exec(f)?.[1]?.toLowerCase().replace(/a$/, 'o') ?? /\bsi (?:el objetivo |la criatura )?es (?:de tamaño |una criatura )?(diminut[oa]|peque[ñn][oa]|median[oa]|grande|enorme) o (?:m[aá]s peque[ñn]|menor|inferior)/i.exec(f)?.[1]?.toLowerCase().replace(/a$/, 'o') ?? /\ban? (large|medium|small|huge) or smaller target is grappled/i.exec(f)?.[1]?.toLowerCase();
  const esc = Number(/escape DC (\d+)|escapar(?: con)?:?,? CD (\d+)|CD (\d+) para (?:escapar|soltarse)/i.exec(f)?.slice(1).find(Boolean)) || undefined;
  return puestas(f).map((c) => ({
    condicion: c, ...(de && c !== de ? { mientras: de } : {}), ...(de ? {} : duracionDe(f)), ...(tam && TAMANO[tam] ? { tamanoMax: TAMANO[tam] } : {}), ...(c === 'agarrado' && esc ? { escapeCd: esc } : {}),
    ...(/\bfails? (?:the sav(?:e|ing throw)|it)? ?by 5 or more|\bpor (?:5|cinco) o más/i.test(f) ? { porCinco: true as const } : {}),
  }));
}

/** Las de una lista de frases, con lo que cuelga de cada una. */
function deFrases(fs: readonly string[], ya: readonly CondicionLeida[] = []): CondicionLeida[] {
  const r: CondicionLeida[] = [];
  const mete = (x: CondicionLeida) => { const y = r.find((z) => z.condicion === x.condicion && !z.porCinco === !x.porCinco); if (!y) r.push(x); else if (y.duracion === undefined && !y.mientras && x.duracion && !x.mientras) Object.assign(y, { duracion: x.duracion, ...(x.deQuien ? { deQuien: x.deQuien } : {}) }); };
  for (const f of fs) {
    if (AJENAS.test(f)) continue;
    if (/\b(?:is|are|be)(?: then| also)? (?:swallowed|engulfed)|\bswallows (?:the target|a )|\bis pulled into\b[^.]*\bengulf|^while swallowed/i.test(f) && !r.some((x) => x.condicion === TRAGADO)) r.push({ condicion: TRAGADO, ...(/grappled by|target it is grappling/i.test(f) ? { siAgarrado: true as const } : {}) });
    // Una frase puede llevar dos cosas: «is grappled (escape DC 14), and it has the Restrained condition until the grapple ends»
    const partes = /\buntil (?:the|this) grapple ends/i.test(f) && !/^until/i.test(f) ? f.split(/, and (?=(?:it|the target) (?:has|is))/) : [f];
    for (const p of partes) conEtiquetas(p).forEach(mete);
    const d = danoDeTurno(f);
    if (d) {
      if (/infernal wound|\bwounded\b/i.test(f)) r.push({ condicion: HERIDA, porTurno: d });
      else { const de = cuelgaDe(f), y = r.find((x) => x.condicion === de) ?? r.find((x) => !x.mientras); if (y && !y.porTurno) y.porTurno = d; }
    }
  }
  // «If the target fails by 5 or more, it is also paralyzed for the same duration»
  for (const x of r) if (x.porCinco && !x.mientras && !x.duracion && r[0] !== x && r[0]?.duracion) Object.assign(x, { duracion: r[0].duracion, ...(r[0].deQuien ? { deQuien: r[0].deQuien } : {}) });
  // Dormido o hechizado hasta que reciba daño
  if (DESPIERTA.test(fs.join(' '))) for (const x of r) if (['inconsciente', 'hechizado', 'asustado'].includes(x.condicion)) x.alDano = 'acaba';
  // Lo que cuelga de algo que la acción no pone, no cuelga de nada que la mesa sepa
  return r.filter((x) => !x.mientras || [...r, ...ya].some((y) => y.condicion === x.mientras));
}

const DESPIERTA = /\bends? (?:early )?(?:for (?:a|the) (?:target|creature) )?if (?:it|the target|the creature) takes (?:any )?damage|\bwakes up if it takes damage|\buntil it takes damage|\bor until [\w' -]+? harms the creature|\bshake the target awake|\bhasta que recib[ae] (?:algún )?daño|\b(?:termina|acaba|despierta)\b[^.]*? (?:si|al|cuando) recib(?:e|a|ir) (?:algún )?daño/i;

/** El daño de esas frases, sin el que se repite cada turno. */
const danosDe = (t: string): AccionLeida['danos'] => frasesDe(t).filter((f) => !danoDeTurno(f) && !AJENAS.test(f) && !/^if a thrown|extra /i.test(f))
  .flatMap((f) => [...danosEs(f), ...[...f.matchAll(new RegExp(String.raw`${DADO} (\w+) damage`, 'gi'))].map((m) => { const x = tipoDano(m[3].toLowerCase()); return { formula: m[2].replace(/−/g, '-').replace(/\s+/g, ''), ...(x ? { tipo: x } : {}) }; })]);
/** Una salvación que no es de usar la acción, sino de lo que pasa después («Whenever the whirlwind enters a creature's space…»). */
const LUEGO = /^(?:when|whenever|if the target remains|at the end of)\b/i;

const leidas = new Map<string, AccionLeida>();

/** Lee el texto de una acción. Se guarda por texto: se pregunta varias veces por la misma. */
export function leerAccionTexto(descripcion: string | undefined): AccionLeida {
  const clave = descripcion ?? '';
  const ya = leidas.get(clave);
  if (ya) return ya;
  const r = leer(clave);
  if (leidas.size > 4000) leidas.clear();
  leidas.set(clave, r);
  return r;
}

const ENTERA: Record<string, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma', fue: 'Fuerza', des: 'Destreza', sab: 'Sabiduría', car: 'Carisma' };
/** Lo escrito a mano, como en los libros: «DC 13 Con save», «Con save (DC 13)», «salvación de CON (CD 12)», «CD 14 DES». */
const conNombresEnteros = (t: string) => t
  .replace(/\b(str|dex|con|int|wis|cha)\.? (sav(?:e|ing throw)s?)\b/gi, (_m, c: string, s: string) => `${ENTERA[c.toLowerCase()]} ${s}`)
  .replace(/\b(FUE|DES|CON|INT|SAB|CAR)\b/g, (c) => (c === 'CON' ? 'Constitución' : c === 'INT' ? 'Inteligencia' : ENTERA[c.toLowerCase()]))
  .replace(new RegExp(`\\b(${CARS}) sav(?:e|ing throw) \\(DC (\\d+)\\)`, 'gi'), 'DC $2 $1 saving throw')
  .replace(new RegExp(`\\b(DC \\d+ (?:${CARS})) save\\b(?! saving)`, 'gi'), '$1 saving throw');

function leer(descripcion: string): AccionLeida {
  const vacia: AccionLeida = { danos: [], siempre: [], falla: [], supera: [] };
  // Varias a elegir (los rayos del contemplador de 2014): cada una es su acción (opcionesDeAccion)
  if (!descripcion || /\n\s*•/.test(descripcion)) return vacia;
  const t = conNombresEnteros(descripcion.replace(/[‑‐]/g, '-').replace(/−/g, '-').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim());
  const duerme = /reduces the target to 0 hit points, the target is stable but poisoned for 1 hour/i.test(t);
  const frases = frasesDe(t);
  const extra = { ...(duerme ? { duerme: true as const } : {}) };
  const m24 = new RegExp(String.raw`\b(${CARS}) Saving Throws?: DC (\d+)`, 'i').exec(t);
  if (m24) {
    const antes = t.slice(0, m24.index), tras = t.slice(m24.index);
    if (LUEGO.test(frasesDe(antes).at(-1) ?? '')) return { ...vacia, siempre: deFrases(frasesDe(antes)), ...extra };
    // «Failure: … Failure: …»: la segunda es la de repetirla. «5 The target has…»: la de fallar por 5 o más
    const trozos = tras.split(/(?=\b(?:Failure or Success|First Failure|Second Failure|Failure|Success)(?: by \d+ or More)?:)/i);
    const deFallo = trozos.filter((x) => /^(?:(?:First |Second )?Failure)(?: by \d+ or More)?:/i.test(x)).map((x) => x.replace(/^[^:]*:\s*/, ''));
    const deLosDos = trozos.filter((x) => /^Failure or Success:/i.test(x)).map((x) => x.replace(/^[^:]*:\s*/, '')).join(' ');
    let primera = deFallo[0] ?? '', cinco = '';
    const c5 = /(?:^|\. )5 (?=The target)/.exec(primera);
    if (c5) { cinco = primera.slice(c5.index).replace(/^\.? ?5 /, ''); primera = primera.slice(0, c5.index + 1); }
    if (/^5 or more/i.test(deFallo[1] ?? '')) cinco = deFallo[1];
    const falla = deFrases(frasesDe(primera)).map((x) => conRepeticion(x, primera));
    if (cinco) falla.push(...deFrases(frasesDe(cinco)).filter((x) => !falla.some((y) => y.condicion === x.condicion)).map((x) => ({ ...x, porCinco: true as const })));
    if (deFallo[1] && !cinco && UNA_VEZ_MAS.test(primera)) {
      const x = falla.find((y) => !y.mientras);
      const luego = deFrases(frasesDe(deFallo[1])).map((y) => conRepeticion(y, deFallo[1]));
      if (x && luego.length) { x.despues = luego; x.repite = 'fin'; delete x.duracion; }
    }
    const baja = /if the target has (\d+) hit points or fewer, it drops to 0/i.exec(primera), dosDe = deFrases(frasesDe(deLosDos));
    const aQuien = aQuienNo(`${/subjected to|following (?:effect|saving)/i.test(antes) ? antes : ''} ${trozos[0]}`);
    return {
      siempre: deFrases(frasesDe(antes)), falla: [...falla.filter((x) => !dosDe.some((y) => y.condicion === x.condicion)), ...dosDe], supera: dosDe,
      salvacion: { car: CAR[m24[1].toLowerCase()], cd: Number(m24[2]), mitad: /\bSuccess:[^.]*half/i.test(tras) }, ...(aQuien ? { aQuien } : {}), ...(baja ? { aCero: { hasta: Number(baja[1]) } } : {}), ...extra,
      danos: danosDe(primera), ...(primera ? { nota: notaDe(primera) } : {}),
    };
  }
  const re14 = new RegExp(String.raw`\bDC (\d+) (${CARS})(?: or \w+)? saving throw|\bsalvaci[oó]n de (${CARS})\b[^.]*?\bCD (\d+)|\bCD (\d+)(?: de)? (?:salvaci[oó]n de )?(${CARS})\b`, 'i');
  const k = frases.findIndex((f) => re14.test(f) && !AJENAS.test(f) && !/^if the [\w' -]+? takes/i.test(f));
  if (k < 0) return { siempre: deFrases(frases.filter((f) => !re14.test(f) || AJENAS.test(f))), falla: [], supera: [], danos: [], ...extra };
  const f = frases[k], m = re14.exec(f)!;
  const car = CAR[(m[2] ?? m[3] ?? m[6]).toLowerCase()], cd = Number(m[1] ?? m[4] ?? m[5]);
  const antes = f.slice(0, m.index).replace(/\b(?:and|y)? ?(?:it |the target |a target |el objetivo )?(?:must|deben?|has to|hacen?|realizan?)\b[^]*$/i, ''), tras = f.slice(m.index + m[0].length);
  const resto = frases.slice(k + 1);
  const exito = resto.filter((x) => /^(?:on a success|if (?:the|a) saving throw (?:is successful|succeeds)|si la superan?|si (?:tiene|tienen) éxito|(?:con|en caso de) éxito)/i.test(x));
  const otras = resto.filter((x) => !exito.includes(x));
  // «must repeat the saving throw at the end of its next turn. On a success, the effect ends… On a failure, the creature is petrified»
  const j = otras.findIndex((x) => UNA_VEZ_MAS.test(x));
  const segunda = j >= 0 ? otras.slice(j + 1).filter((x) => /^on (?:a )?(?:second )?fail/i.test(x)) : [];
  // La medusa de 2014 lo dice en la misma frase: «becoming petrified on a failure or ending the effect on a success»
  const acaba = j >= 0 && !segunda.length ? /\bbecoming (\w+) on a failure\b/i.exec(otras[j])?.[1] : undefined;
  if (acaba) segunda.push(`On a failure, the creature is ${acaba}.`);
  const primeras = otras.filter((x, n) => !segunda.includes(x) && n !== j);
  // Lo que viene detrás sin salvación de por medio: «The target is also grappled (escape DC 15)»
  const aparte = (x: string) => !/^on (?:a )?fail/i.test(x) && /\bgrappled \(escape/i.test(x);
  let golpeDeAntes = deFrases([...frases.slice(0, k), antes, ...primeras.filter(aparte), ...primeras.filter((x) => cuelgaDe(x) === 'agarrado')]);
  const todo = [tras, ...resto].join(' ');
  const fallo = deFrases([tras, ...primeras.filter((x) => !aparte(x) && cuelgaDe(x) !== 'agarrado')], golpeDeAntes).map((x) => conRepeticion(x, todo)).filter((x) => !golpeDeAntes.some((y) => y.condicion === x.condicion));
  // «…or have the grappled condition. While grappled in this way, the creature is restrained»: cuelga de lo de la salvación
  const deFallo = deFrases([tras, ...primeras.filter((x) => !aparte(x))]).filter((x) => x.mientras === 'agarrado' && fallo.some((y) => y.condicion === 'agarrado'));
  if (deFallo.length) { fallo.push(...deFallo); golpeDeAntes = golpeDeAntes.filter((x) => x.mientras !== 'agarrado'); }
  if (segunda.length) {
    const x = fallo.find((y) => !y.mientras && !y.porCinco), luego = deFrases(segunda);
    if (x && luego.length) { x.despues = luego; x.repite = 'fin'; delete x.duracion; }
  }
  const enExito = deFrases(exito);
  const aQuien = aQuienNo([...frases.slice(0, k).filter((x) => !/\bhit:/i.test(x)), f.slice(0, m.index), ...frases.filter((x) => /\bno afecta a\b/i.test(x))].join(' '));
  return {
    siempre: golpeDeAntes, falla: fallo, supera: enExito,
    salvacion: { car, cd, mitad: /half as much|half damage|half the damage|la mitad/i.test(`${tras} ${exito.join(' ')} ${resto[0] ?? ''}`) },
    ...(aQuien ? { aQuien } : {}), ...((/^[ ,]*(?:against this magic )?or drops? to 0 hit points/i.test(tras) || primeras.some((x) => /^on (?:a )?fail[\w ]*, (?:a|the) (?:creature|target) drops to 0 hit points/i.test(x))) ? { aCero: {} } : {}), ...extra,
    danos: danosDe([tras, ...primeras.slice(0, 2)].join(' ').replace(/half as much|or half/gi, ' ')), nota: notaDe(tras.replace(/^[ ,]*(?:against this magic )?(?:or |, )?/i, '')),
  };
}

const notaDe = (t: string) => { const x = frasesDe(t.trim())[0]?.replace(/\.$/, '') ?? ''; return x.length > 160 ? `${x.slice(0, 157)}…` : x; };

/** Lo que dura y se repite, si lo dice otra frase de la misma salvación («After 1 minute, it succeeds automatically»). */
function conRepeticion(x: CondicionLeida, t: string): CondicionLeida {
  if (x.mientras || x.condicion === 'derribado' || x.condicion === TRAGADO || x.condicion === HERIDA) return x;
  const rep = repiteDe(t);
  if (!rep.repite) return x;
  const minuto = /after (\d+) minute/i.exec(t);
  return { ...x, ...rep, ...(!x.duracion && minuto ? { duracion: { tipo: 'tiempo' as const, segundos: Number(minuto[1]) * 60 } } : {}) };
}

const cuanto = (d: Duracion | undefined, deQuien?: 'criatura'): string => (!d ? ''
  : d.tipo === 'turno' ? `hasta ${d.momento === 'fin' ? 'el final' : 'el inicio'} del próximo turno ${deQuien ? 'de la criatura' : 'del objetivo'}`
  : d.tipo === 'tiempo' && d.segundos ? (d.segundos >= 86400 ? `${d.segundos / 86400} días` : d.segundos >= 3600 ? `${d.segundos / 3600} h` : d.segundos >= 60 ? `${d.segundos / 60} min` : `${d.segundos / 6} rondas`).replace(/^1 (día|ronda)s$/, '1 $1') : '');
/** «paralizado (1 min, repite la salvación al final de cada turno)», para la ficha informativa. */
export function textoCondicionLeida(x: Omit<CondicionLeida, 'condicion' | 'despues'> & { condicion: string; despues?: { condicion: string }[] }): string {
  const mas = [
    cuanto(x.duracion, x.deQuien), x.mientras ? `mientras esté ${x.mientras}` : '', x.repite ? `repite la salvación al ${x.repite === 'fin' ? 'final' : 'inicio'} de cada turno` : '',
    x.despues?.length ? `si vuelve a fallar, ${x.despues.map((y) => y.condicion).join(' y ')}` : '', x.alDano ? 'se acaba si recibe daño' : '',
    x.porTurno ? `${x.porTurno.formula}${x.porTurno.tipoDano ? ` de ${x.porTurno.tipoDano}` : ''} cada turno` : '', x.porCinco ? 'si falla por 5 o más' : '', x.escapeCd ? `escapar CD ${x.escapeCd}` : '', x.tamanoMax ? `hasta tamaño ${x.tamanoMax}` : '',
  ].filter(Boolean);
  return `${x.condicion}${mas.length ? ` (${mas.join(', ')})` : ''}`;
}

/** Una de las que trae una acción «a elegir»: «• 1. Charm Ray. The targeted creature must…». */
export function opcionesDeAccion(descripcion: string | undefined): { nombre: string; texto: string }[] {
  const t = descripcion ?? '';
  if (!/\n\s*•/.test(t)) return [];
  const ops = t.split(/\n\s*•\s*/).slice(1).map((x) => /^(?:\d+[.:]\s*)?([A-Z][\w' -]{2,40}?)[.:]\s+([^]+)$/.exec(x.trim())).map((m) => (m ? { nombre: m[1], texto: m[2].split(/\n\n/)[0].trim() } : null));
  const re = new RegExp(String.raw`DC \d+ (?:${CARS})|(?:${CARS}) Saving Throw: DC`, 'i');
  // Solo si son efectos con su salvación, no una lista de avisos
  return ops.length > 1 && ops.every((x) => !!x) && ops.filter((x) => re.test(x!.texto)).length >= ops.length - 1 ? ops as { nombre: string; texto: string }[] : [];
}

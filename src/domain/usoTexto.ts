// Lo que cuesta usar un rasgo, leído de su texto. El compendio trae los rasgos de clase, subclase, raza y las dotes solo
// como texto en inglés: aquí se saca de él qué acción gasta, cuántos usos tiene y cuándo vuelven, de qué reserva se paga
// (Canalizar divinidad, Inspiración bárdica, ki…), qué dados tira y qué salvación pide. Con eso cada rasgo que se usa
// sale en la barra y su botón gasta, tira y deja la tarjeta (recetaTexto.ts pone los números del personaje).
// Solo lo que el texto dice claro: ante la duda no se inventa nada y el rasgo se queda con su texto. Puro y sin la hoja,
// para que lo pueda leer cualquiera (la economía, la barra).

import { DANO_INGLES } from './compendioEfectos';
import { soloLanza } from './conjurosPagados';
import { norm } from './texto';
import type { Caracteristica, HabilidadPj } from './tipos';

export type CosteUso = 'Acción' | 'Acción adicional' | 'Reacción';
/** De quién es la reserva que se gasta. */
export type Reserva = 'canalizar' | 'inspiracion' | 'ki' | 'hechiceria' | 'forma' | 'furia' | 'superioridad' | 'psi' | 'aliento';
/** Cómo se llama en la ficha el rasgo que lleva cada reserva. */
export const DUENO: Record<Exclude<Reserva, 'forma'>, RegExp> = {
  canalizar: /^(?:canalizar divinidad|channel divinity)$/, inspiracion: /^(?:inspiracion bardica|bardic inspiration)/,
  ki: /^(?:ki|puntos? de (?:ki|foco|enfoque|concentracion)|(?:ki|focus) points?|monk's focus|foco del monje)$/, hechiceria: /^(?:puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/,
  furia: /^(?:furia|rage)$/, superioridad: /^(?:combat superiority|superiority dice|superioridad en combate|dados de superioridad|martial adept$|superior technique$)/, psi: /^(?:psionic power|poder psionico|energia psionica)/,
  aliento: /^(?:second wind|segundo aliento)/,
};
/** Un dado que depende del nivel de clase: el de Inspiración bárdica, el de Artes marciales o el psiónico. */
export type DadoClase = 'inspiracion' | 'marcial' | 'psi';

/** Una suma del texto: «1d8 + your Wisdom modifier», «half your warlock level + your Charisma modifier». */
export interface Cantidad {
  dados?: string;
  dadoClase?: { cual: DadoClase; n: number };
  fijo?: number;
  car?: Caracteristica;
  /** Veces el modificador (el doble). */
  vecesCar?: number;
  competencia?: number;
  /** Nivel de la clase del rasgo (o el total, con `nivelTotal`), multiplicado. */
  nivel?: number;
  nivelTotal?: number;
  /** Los dados (o el número fijo) que tocan desde cada nivel de la clase, si suben. */
  suben?: { nivel: number; valor: string }[];
}

export interface PagoTexto {
  reserva: Reserva;
  n: number;
  /** Se elige cuánto gastar («1 to 10 ki points»). */
  libre?: true;
  /** Solo hace falta cuando ya no le quedan usos propios («…unless you spend 5 sorcery points»). */
  siAgotado?: true;
}

export interface UsoTexto {
  coste?: CosteUso;
  usos?: { max: Cantidad; recarga: string; suben?: { nivel: number; max: number }[] };
  paga?: PagoTexto;
  /** Gasta un espacio de conjuro de ese nivel o más. */
  espacio?: number;
  dados?: { tipo: 'dano' | 'curacion' | 'temporales' | 'reduce'; cantidad: Cantidad; etiqueta?: string; aQuien: 'yo' | 'aliado' | 'enemigo' };
  salvacion?: { car: Caracteristica; cd: 'conjuros' | 'clase' | number | { car: Caracteristica }; mitad?: true; condicion?: string; varias?: true };
  /** El párrafo que dice cómo se usa, para la tarjeta. */
  parrafo: string;
}


const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const CARS = Object.keys(CAR).join('|');
const TIPOS = Object.keys(DANO_INGLES).join('|');
const NUMERO: Record<string, number> = { a: 1, an: 1, one: 1, once: 1, two: 2, twice: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numero = (s: string) => NUMERO[s.toLowerCase()] ?? Number(s);
const N = '\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten';

// ── La acción ─────────────────────────────────────────────────────────

const ACCIONES: [RegExp, CosteUso][] = [
  [/\bas (?:a|part of a) bonus action\b|\b(?:use|take|using|taking) (?:a|your|this) bonus action\b/i, 'Acción adicional'],
  [/\bas a reaction\b|\b(?:use|take|using|taking) (?:a|your|this) reaction\b|\busing your reaction\b/i, 'Reacción'],
  [/\bas an? (?:magic |utilize )?action\b|\b(?:use|take|using|taking) (?:your|an?|this) (?:magic |utilize )?action\b/i, 'Acción'],
];
/** Quien gasta la acción es otro («it can take a Reaction», «each of those allies can…»), no el personaje. */
const OTRO = /\b(?:it|they|he|she|creatures?|targets?|allies|ally|holder|drinker|companion|drake|beast|defender|cannon|spirit|homunculus|servant|mount|rider|vestige|attacker|enemy|person|someone|wielder)\b[^,;:]{0,60}\b(?:can|could|may|must|to|uses?|takes?|using|immediately)\b[^,;:]{0,50}$/i;
/** Lo que se cuenta de otra acción: «When you use your action to cast a spell…», «after you take…». */
const DE_PASO = /\b(?:when|whenever|if|after|once|unless|until|before|each time|as part of the|instead of|without|the only action[^.]*)\b[^,;:.]*$/i;

const frases = (t: string) => t.split(/(?<=[.!?])\s+|\n+/).filter(Boolean);

function accionDeFrase(f: string): CosteUso | null {
  let mejor: { i: number; coste: CosteUso } | null = null;
  for (const [re, coste] of ACCIONES) {
    for (const m of f.matchAll(new RegExp(re.source, 'gi'))) {
      const antes = f.slice(0, m.index);
      const usa = /^(?:use|take|using|taking)/i.test(m[0]);
      if (DE_PASO.test(antes) && !/\byou (?:can|may|must)\b[^,;:]*$/i.test(antes)) continue;
      if (OTRO.test(antes) && !/\byou\b[^,;:]*$/i.test(antes)) continue;
      if (usa && !/\b(?:you|to|and|by|or)\b[^.]*$/i.test(antes)) continue;
      // «Lanza X como acción adicional»: es el conjuro, que ya va en la barra por su cuenta
      if (/\bcast\b[^.;,]*$/i.test(antes)) continue;
      if (/^as an? (?:bonus action|reaction|(?:magic |utilize )?action)$/i.test(m[0]) && /^[^.;]{0,25}\bcast\b/i.test(f.slice(m.index! + m[0].length)) && !/\btarget|creature\b/i.test(f)) continue;
      if (!mejor || m.index! < mejor.i) mejor = { i: m.index!, coste };
      break;
    }
  }
  return mejor?.coste ?? null;
}

// ── Cantidades ────────────────────────────────────────────────────────

function trozo(s: string): Cantidad | null {
  const t = s.trim().replace(/^(?:an? )?(?:extra |additional |number of [\w ]+ equal to )?/i, '').replace(/\s*\((?:a )?minimum[^)]*\)?.*$/i, '').trim();
  let m = t.match(/^(\d*d\d+)$/i);
  if (m) return { dados: m[1].startsWith('d') ? `1${m[1]}` : m[1].toLowerCase() };
  m = t.match(/^(\d+)$/);
  if (m) return { fijo: Number(m[1]) };
  m = t.match(new RegExp(`^(twice )?your (${CARS}) modifier$`, 'i'));
  if (m) return { car: CAR[m[2].toLowerCase()], ...(m[1] ? { vecesCar: 2 } : {}) };
  m = t.match(/^(twice |half )?your proficiency bonus$/i);
  if (m) return { competencia: /twice/i.test(m[1] ?? '') ? 2 : m[1] ? 0.5 : 1 };
  m = t.match(/^(?:(twice|half|three times|five times) )?(?:your )?(?:level in this class|(\w+) level|level)$/i);
  if (m) {
    const k = { twice: 2, half: 0.5, 'three times': 3, 'five times': 5 }[(m[1] ?? '').toLowerCase()] ?? 1;
    return /^(?:character)?$/i.test(m[2] ?? '') && !/this class/i.test(t) ? { nivelTotal: k } : { nivel: k };
  }
  m = t.match(/^(?:a |one |(two) )?(?:rolls? of )?(?:your |the |a )?(bardic inspiration|martial arts|psionic energy) di[ec]e?$/i);
  if (m) return { dadoClase: { cual: /bardic/i.test(m[2]) ? 'inspiracion' : /martial/i.test(m[2]) ? 'marcial' : 'psi', n: m[1] ? 2 : 1 } };
  return null;
}

/** «2d8 + your Wisdom modifier» → sus partes; null si hay algo que no se entiende (mejor nada que un número a medias). */
export function leerCantidad(s: string): Cantidad | null {
  const partes = s.split(/\s*(?:\+|\bplus\b)\s*/i).map(trozo);
  if (!partes.length || partes.some((x) => !x)) return null;
  const r: Cantidad = {};
  for (const x of partes as Cantidad[]) for (const [k, v] of Object.entries(x)) {
    if (k in r) return null;
    (r as Record<string, unknown>)[k] = v;
  }
  return r;
}

/** Los dados (o el número) que suben: «increases to 3d10 when you reach 11th level», «at 10th level (4d8)», «10 at 10th level». */
function queSuben(t: string, base: Cantidad): Cantidad['suben'] {
  const V = base.dados ? '\\d+d\\d+' : '\\d+';
  const r: { nivel: number; valor: string }[] = [];
  for (const f of frases(t)) {
    if (!/\b(?:increases?|becomes?)\b/i.test(f)) continue;
    const pares = (re: string, n: number, v: number) => { for (const m of f.matchAll(new RegExp(re, 'gi'))) if (Number(m[n]) <= 20) r.push({ nivel: Number(m[n]), valor: m[v] }); };
    // «at level 10 (3d6)» es lo más claro: si está, no se mira nada más
    pares(`(\\d+)(?:st|nd|rd|th)?(?: level)? \\((${V})\\)`, 1, 2);
    if (!r.length) pares(`\\b(${V})\\b(?: (?:extra |temporary )?(?:damage|hit points))?,? (?:when you reach|at|starting at|and) (?:\\w+ level |level )?(\\d+)(?:st|nd|rd|th)?\\b`, 2, 1);
    if (!r.length) pares(`(?:at|reach) (?:\\w+ level |level )?(\\d+)(?:st|nd|rd|th)?(?: level)?(?: in this class)?,? [^.\\d]{0,60}?(?:to|becomes) (${V})\\b`, 1, 2);
  }
  return r.length ? r : undefined;
}

const CANTIDAD = '((?:(?!\\bdamage\\b|\\bhit points?\\b)[^.;:])+?)';

function dadosDe(parrafo: string, entero: string): UsoTexto['dados'] {
  const con = (c: Cantidad | null) => {
    const suben = c && (c.dados || c.fijo) ? queSuben(entero, c) : undefined;
    return c && suben ? { ...c, suben } : c;
  };
  for (const f of frases(parrafo)) {
    // Lo que reduce el daño de un golpe
    const red = f.match(/\breduc(?:e|es|ing) (?:the|that|its) (?:total )?(?:attack's )?(?:total )?damage[^.]*? by (?:an amount equal to |a number equal to |a roll of )?((?:\d+d\d+|\d+|your|half your|two rolls|a roll|one roll)[^.,;]*)/i);
    const cRed = red && con(leerCantidad(red[1]));
    if (cRed) return { tipo: 'reduce', cantidad: cRed, aQuien: 'yo' };
    // Curar y puntos de golpe temporales
    const pg = f.match(new RegExp(`\\b(regains?|gains?|give|grant|restores?)\\b[^.]{0,60}?\\b(temporary )?hit points equal to ([^.;:,]+)`, 'i'))
      ?? f.match(/\b(regains?|gains?)\b (?:an? )?(?:additional )?(\d+d\d+|\d+) (temporary )?hit points\b/i);
    if (pg && !/half (?:its|your|their|the) hit point|remaining|roll's total|number rolled/i.test(pg[0])) {
      const temporal = /temporary/i.test(pg[0]);
      const valor = /equal to/i.test(pg[0]) ? pg[3] : pg[2];
      const c = con(leerCantidad(valor.replace(/\s+(?:when|if|and|to|for|until|while)\b.*$/i, '')));
      // «You regain…» (sin la s) es quien lo usa; «the creature regains…», otro
      const yo = /^(?:re)?gain$/i.test(pg[1]) || /give yourself/i.test(f);
      if (c && (temporal || /^(?:regain|restore)/i.test(pg[1]))) return { tipo: temporal ? 'temporales' : 'curacion', cantidad: c, aQuien: yo ? 'yo' : 'aliado' };
    }
    // Daño: «takes 2d10 psychic damage», «fire damage equal to 2d8 + your cleric level»
    const tipos = `(${TIPOS})(?: or (?:${TIPOS}))?`;
    const igual = f.match(new RegExp(`\\b${tipos} damage (?:to \\w+ )?equal to ([^.;:,]+)`, 'i'));
    const cIgual = igual && con(leerCantidad(igual[2].replace(/\s+(?:on|and|to|when|if|or)\b.*$/i, '')));
    if (cIgual) return { tipo: 'dano', cantidad: cIgual, etiqueta: DANO_INGLES[igual![1].toLowerCase()], aQuien: 'enemigo' };
    const directo = f.match(new RegExp(`\\b(?:takes?|taking|deals?|dealing|suffers?)\\b (?:the target |the creature |it )?${CANTIDAD} ${tipos} damage\\b`, 'i'))
      ?? f.match(new RegExp(`\\b(?:takes?|taking|deals?|dealing|suffers?)\\b ${CANTIDAD} damage\\b`, 'i'));
    // «You take 1d10 force damage if you end your turn inside an object»: se lo hace a sí mismo, no es lo que tira al usarlo
    const propio = directo && /\byou (?:also )?$/i.test(f.slice(0, directo.index)) && /^take/i.test(directo[0]);
    const cDir = directo && !propio && con(leerCantidad(directo[1]));
    if (cDir) return { tipo: 'dano', cantidad: cDir, ...(directo![2] ? { etiqueta: DANO_INGLES[directo![2].toLowerCase()] } : {}), aQuien: 'enemigo' };
  }
  return undefined;
}

// ── Usos ──────────────────────────────────────────────────────────────

const descanso = (s: string) => (/short/i.test(s) ? 'Descanso corto' : 'Descanso largo');
// «can't use this feature on that creature again until…» no gasta el rasgo: solo lo cierra contra esa (Hypnotic Gaze, Instinctive Charm de 2014)
const UNA_VEZ = /(?:can't|cannot|can not) (?!use this \w+ on (?:it|that \w+|the attacker) again\b)(?:(?:use|take|do|enter|create|benefit|make|manifest|summon|activate|roll|invoke|assume|call|unleash|capture)\b)[^.]*?until (?:you|he or she) (?:finish(?:es)?|complete|start) (?:an?|\d+d\d+) (short or long|short|long) rest|you must (?:then )?(?:finish|complete) an? (short or long|short|long) rest (?:before you can (?:use|do|take)|to use)|\bonce per (short or long|short|long) rest/i;

function usosDe(texto: string): UsoTexto['usos'] {
  // «…until you finish a long rest or you cast a conjuration spell» (Benign Transposition de 2014): lo del conjuro lo repone `lanzarConjuro`
  const fs = frases(texto).map((f) => f.replace(/(\brest) or you cast an? [^.]*/i, '$1')).filter((f) => !/\b(?:cast (?:it|the|this|a|[A-Z])|the spell)\b/.test(f));
  const recargaEn = (i: number): string => {
    const zona = fs.slice(i, i + 3).join(' ');
    if (/regain (?:one|1) (?:expended )?use[^.]*short rest/i.test(zona)) return 'Descanso corto (recupera 1)';
    const m = zona.match(/(?:finish|complete) an? (short or long|short|long) rest/i);
    return m ? descanso(m[1]) : 'Descanso largo';
  };
  for (let i = 0; i < fs.length; i++) {
    const m = fs[i].match(/number of times equal to ([^.;,]+)/i);
    if (m) {
      const c = leerCantidad(m[1].replace(/\s+(?:and|before|per)\b.*$/i, ''));
      return c ? { max: c, recarga: recargaEn(i) } : undefined;
    }
    const v = fs[i].match(new RegExp(`\\byou can use (?:it|this \\w+(?: \\w+)?|your [\\w' ]+) (twice|(?:${N}) times)\\b`, 'i'));
    if (v && !/\blevel\b/i.test(fs[i])) return { max: { fijo: numero(v[1].split(' ')[0]) }, recarga: recargaEn(i) };
  }
  for (const f of fs) {
    const m = f.match(UNA_VEZ);
    if (!m) continue;
    // «…twice between long rests starting at 13th level and three times between long rests starting at 17th level»
    const suben = fs.flatMap((x) => {
      const veces = [...x.matchAll(/\b(twice|(?:two|three|four) times)\b/gi)], niveles = [...x.matchAll(/\b(\d+)(?:th|rd|nd)? level\b/gi)];
      return veces.length && veces.length === niveles.length ? veces.map((y, k) => ({ nivel: Number(niveles[k][1]), max: numero(y[1].split(' ')[0]) })) : [];
    });
    return { max: { fijo: 1 }, recarga: descanso(m[1] ?? m[2] ?? m[3]), ...(suben.length ? { suben } : {}) };
  }
  return undefined;
}

// ── De qué se paga ────────────────────────────────────────────────────

const RESERVAS: [Reserva, string][] = [
  ['canalizar', 'channel divinity'], ['inspiracion', 'bardic inspiration'], ['ki', 'ki points?|focus points?'], ['hechiceria', 'sorcery points?'],
  ['forma', 'wild shape'], ['furia', 'rage'], ['superioridad', 'superiority di(?:e|ce)'], ['psi', 'psionic energy di(?:e|ce)'], ['aliento', 'second wind'],
];

function pagoDe(texto: string): PagoTexto | undefined {
  let ultimo: PagoTexto | undefined;
  for (const f of frases(texto)) {
    for (const [reserva, re] of RESERVAS) {
      const m = f.match(new RegExp(`\\b(expend|expending|spend|spending|uses?|using)\\b ((?:up to |at least |between )?(?:${N}))?( to (?:${N})| or more)?\\s*(?:additional )?(?:of )?(?:your )?(?:uses? )?(?:of )?(?:the |your |this class's )?(?:${re})\\b( or more)?`, 'i'));
      if (!m) continue;
      const antes = f.slice(0, m.index);
      // «When you use your Channel Divinity…», «if you expend…»: habla de otro momento, no de lo que cuesta este rasgo
      if (/\b(?:when|whenever|if|after|each time|immediately after)\b[^,;:.]*$/i.test(antes)) continue;
      // «Usar» solo vale para Canalizar divinidad («you can use your Channel Divinity to…»)
      if (/^us/i.test(m[1]) && reserva !== 'canalizar') continue;
      if (reserva === 'furia' && !/\buses? of your rage\b/i.test(m[0])) continue;
      // «…unless you spend 5 sorcery points», «restore your use by expending…»: solo cuando ya no le quedan los suyos
      const alt = /\b(?:restore|regain)(?:ing)? (?:(?:your|an?|one|the|that|its)\b[\w ]{0,24}\buses?\b|it\b)|\buse \w+(?: \w+)? again\b|\bagain by\b/i.test(f) || /\b(?:unless you|or|or until you|or you can)\s*$/i.test(antes);
      const cuanto = (m[2] ?? 'one').replace(/^(?:up to|at least|between) /i, '');
      const libre = /up to|at least|between/i.test(m[2] ?? '') || !!m[3] || !!m[4];
      const p: PagoTexto = { reserva, n: numero(cuanto) || 1, ...(libre ? { libre: true } : {}), ...(alt ? { siAgotado: true } : {}) };
      if (!alt) return p;
      ultimo ??= p;
    }
  }
  return ultimo;
}

function espacioDe(texto: string): number | undefined {
  for (const f of frases(texto)) {
    if (/\b(?:cast|unless|without|when|whenever|if|or)\b/i.test(f.split(/\bspell slot\b/i)[0])) continue;
    const m = f.match(/\b(?:expend|expending) (?:an?|one)(?: (\w+))? spell slot\b/i);
    if (m) return 1;
  }
  return undefined;
}

// ── La salvación ──────────────────────────────────────────────────────

const CONDICION: Record<string, string> = {
  blinded: 'Cegado', charmed: 'Hechizado', deafened: 'Ensordecido', frightened: 'Asustado', incapacitated: 'Incapacitado', paralyzed: 'Paralizado',
  poisoned: 'Envenenado', prone: 'Derribado', restrained: 'Apresado', stunned: 'Aturdido', petrified: 'Petrificado',
};
const CONDS = Object.keys(CONDICION).join('|');

function salvacionDe(texto: string): UsoTexto['salvacion'] {
  const fs = frases(texto);
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    const m = f.match(new RegExp(`\\b(?:makes?|making|succeeds? on|attempts?|to) (?:an? )?(?:DC \\d+ )?(${CARS}) saving throw`, 'i'));
    if (!m || /(?<!\b(?:of|from|to|by|than|with|near|against|at|touching|see|hear|hit|damages?) )\byou (?:can |must |may |to )?(?:make|succeed)[^,]*$/i.test(f.slice(0, m.index! + 6))) continue;
    if (/\b(?:advantage|disadvantage|reroll)\b/i.test(f.slice(0, m.index))) continue;
    const zona = fs.slice(i, i + 3).join(' ');
    const fijaCar = zona.match(new RegExp(`DC (?:is |equals? |equal to |of )?(?:to )?8 (?:\\+|plus)[^.]*?(${CARS}) modifier`, 'i')) ?? texto.match(new RegExp(`DC[^.]{0,30}8 (?:\\+|plus)[^.]*?(${CARS}) modifier`, 'i'));
    const fija = f.match(/\bDC (\d{2})\b/);
    const cd = fija ? Number(fija[1]) : fijaCar ? { car: CAR[fijaCar[1].toLowerCase()] } : /\bki save DC\b|\bfocus\b[^.]*save DC/i.test(zona) ? { car: 'sab' as const } : /\bspell save DC\b/i.test(texto) ? 'conjuros' as const : 'clase' as const;
    // La condición, solo si la salvación la deja sin más vueltas: «or be frightened», «On a failed save, the target has the … condition»
    const cond = f.slice(m.index).match(new RegExp(`\\bor (?:be |become |have the |fall |be knocked |be magically )?(${CONDS})\\b`, 'i'))
      ?? zona.match(new RegExp(`(?:on a failed save|if (?:it|the \\w+|they) fails?[^,]*),? (?:the \\w+|it|a \\w+|you)?\\s*(?:is|has the|becomes?|falls)? ?(${CONDS})\\b`, 'i'));
    const varias = /\b(?:each|every|any number of|a number of|all) (?:\w+ ){0,3}(?:creatures?|enem|hostile|fiend|undead|fey)|\bchosen creatures\b|\bcreatures of your choice\b/i.test(fs.slice(Math.max(0, i - 1), i + 1).join(' '));
    return {
      car: CAR[m[1].toLowerCase()], cd,
      ...(/half (?:as much|the|that|damage)[^.]*\bon a success|on a success[^.]*\bhalf|\bhalf as much damage/i.test(zona) ? { mitad: true as const } : {}),
      ...(cond ? { condicion: CONDICION[cond[1].toLowerCase()] } : {}),
      ...(varias ? { varias: true as const } : {}),
    };
  }
  return undefined;
}

// ── El rasgo entero ───────────────────────────────────────────────────

export function leerTexto(texto: string): UsoTexto | null {
  // El encabezado de 5etools («6th-level College of Creation feature») se queda fuera
  const parrafos = texto.replace(/\r/g, '').split(/\n+/).map((x) => x.trim().replace(/^\d+\w\w-level [\w' ]+ feature\s*/i, '')).filter(Boolean);
  const limpio = parrafos.join('\n');
  let coste: CosteUso | undefined;
  let i = -1;
  for (let j = 0; j < parrafos.length && i < 0; j++) for (const f of frases(parrafos[j])) {
    const c = accionDeFrase(f);
    if (c) { coste = c; i = j; break; }
  }
  let paga = pagoDe(limpio);
  let usos = usosDe(limpio);
  // Lo que se paga con Canalizar divinidad no lleva otra cuenta (el «can't… until long rest» de Read Thoughts es de la criatura)
  if (paga?.reserva === 'canalizar' && !paga.siAgotado) usos = undefined;
  // «Puedes lanzar X una vez sin gastar espacio»: el conjuro ya va en la ficha con sus usos (conjurosOtorgados.ts)
  if (!coste && !paga && usos && frases(limpio).some((f, k, fs) => /\bcast\b/i.test(f) && /number of times|(?:can't|must finish)[^.]*rest|once/i.test(`${f} ${fs[k + 1] ?? ''}`))) return null;
  if (!coste && !(paga && !paga.siAgotado) && !usos) return null;
  // Con usos propios y un pago en otro párrafo, el pago es de otra cosa que hace el rasgo (Rage of the Gods)
  if (usos && paga && !paga.siAgotado && i >= 0 && !pagoDe(parrafos[i])) paga = undefined;
  // Sin acción que lo active, el párrafo que lo cuenta; no el que solo dice cuándo vuelve («Once you use this feature…»)
  if (i < 0) i = Math.max(0, parrafos.findIndex((x) => !/^(?:•|once you\b|you can use this (?:feature|bonus action|reaction|ability))\b/i.test(x) && /\b(?:expend|spend|use|once)\b/i.test(x)));
  // Lo que hace se lee del párrafo que lo activa y del siguiente (la salvación y los dados suelen ir detrás)
  let fin = i + 1;
  while (parrafos[fin]?.startsWith('•')) fin++;
  const activa = parrafos.slice(i, fin).join('\n');
  const zona = parrafos.slice(i, Math.max(fin, i + 2)).join('\n');
  const salvacion = salvacionDe(zona);
  const dados = dadosDe(activa, limpio) ?? (salvacion ? dadosDe(zona, limpio) : undefined);
  const espacio = paga && !paga.siAgotado ? undefined : espacioDe(parrafos[i]);
  return { ...(coste ? { coste } : {}), ...(usos ? { usos } : {}), ...(paga ? { paga } : {}), ...(espacio ? { espacio } : {}), ...(dados ? { dados } : {}), ...(salvacion ? { salvacion } : {}), parrafo: textoTarjeta(parrafos, i) };
}

/** Lo que se lee en la tarjeta: el rasgo entero si es corto; si no, el párrafo que lo activa y lo que le sigue mientras quepa. */
function textoTarjeta(parrafos: string[], i: number): string {
  const entero = parrafos.join('\n');
  if (entero.length <= LARGO_TARJETA) return entero;
  let t = parrafos[i];
  for (let j = i + 1; j < parrafos.length && t.length + parrafos[j].length < LARGO_TARJETA; j++) t += `\n${parrafos[j]}`;
  return t;
}
const LARGO_TARJETA = 700;

/** Lo que el texto deja fuera (lo dice la tabla de la clase u otro rasgo) o que se leería mal. Por su nombre en el compendio. */
const CURADO: Record<string, Partial<UsoTexto>> = {
  // 2024: el rasgo se repite en los niveles 13 y 17 («you can use Indomitable twice…»), y en la ficha va una vez
  indomitable: { usos: { max: { fijo: 1 }, recarga: 'Descanso largo', suben: [{ nivel: 13, max: 2 }, { nivel: 17, max: 3 }] } },
  // Las opciones de Canalizar divinidad de estos juramentos de 2014 no lo repiten en su texto
  'champion challenge': { paga: { reserva: 'canalizar', n: 1 } }, 'turn the tide': { paga: { reserva: 'canalizar', n: 1 } },
  'control undead': { paga: { reserva: 'canalizar', n: 1 } }, 'dreadful aspect': { paga: { reserva: 'canalizar', n: 1 } },
  // Los dados que nombran son de otro momento: el conjuro Mending sobre el autómata, la muerte del maldito, el sabueso
  // que acaba el turno dentro de un objeto, el daño de más de una vez por turno mientras dura
  'steel defender': { dados: undefined }, 'hexblade\'s curse': { dados: undefined }, 'hound of ill omen': { dados: undefined }, 'giant\'s might': { dados: undefined },
  // La reacción es gratis; el ki es para devolver el proyectil
  'deflect missiles': { paga: undefined }, 'deflect attacks': { paga: undefined, salvacion: undefined },
  // Lanzan un conjuro como acción adicional y sus usos van con el rasgo, no con el conjuro
  'ethereal step': { coste: 'Acción adicional', usos: { max: { fijo: 1 }, recarga: 'Descanso corto' } },
  'mantle of majesty': { coste: 'Acción adicional', usos: { max: { fijo: 1 }, recarga: 'Descanso largo' } },
  // El primero lanza Summon Beast como acción adicional; el segundo, Summon Dragon con la acción del conjuro
  'beasts of ill omen': { coste: 'Acción adicional' }, 'dragon companion': { coste: 'Acción' },
  // Sus usos son los de sus conjuros, que van en la ficha aparte (conjurosGratis.ts)
  'refined reanimation': { usos: undefined }, 'walker in dreams': { usos: undefined },
  'fey reinforcements': { coste: 'Acción' },
  // «You can use this feature a number of times equal to your Wisdom modifier»: cambia lo que tarda un conjuro, no lanza ninguno suyo
  'embodiment of the law': { usos: { max: { car: 'sab' }, recarga: 'Descanso largo' } },
  // Sus «2d4 Long Rests» son los de Divine Intervention, que lleva su cuenta
  'greater divine intervention': { usos: undefined },
  // El importador deja una referencia rota donde pone «Channel Divinity»
  'elemental smite': { paga: { reserva: 'canalizar', n: 1 } },
  // La reacción es de una de sus opciones (Mobile Flourish), no del rasgo
  'blade flourish': { coste: undefined },
  // Son gratis: el ki o la inspiración que nombran es lo que se ahorra; el toque va con la acción de Imposición de manos
  'flurry of healing and harm': { paga: undefined }, 'master\'s flourish': { paga: undefined },
  'restoring touch': { coste: 'Acción adicional' },
  // Las acciones que nombra son de las filas de su tabla
  'wild magic surge': { coste: undefined, usos: undefined, paga: undefined, salvacion: undefined, dados: undefined },
  // Gasta la acción adicional del Paso sombrío
  'improved shadow step': { coste: 'Acción adicional' },
};
/** Los que solo reparten opciones: lo elegido va en la ficha como otro rasgo, con lo suyo. */
const CONTENEDOR = /^(?:totem spirit|totemic attunement|hunter's prey|multiattack|(?:superior )?(?:hunter's )?defense|defensive tactics|superior hunter's defense|form of the beast)$/;

const memoria = new Map<string, UsoTexto | null>();

/** Los que son una reserva con varias cosas dentro o se gastan desde otra ventana: su receta manda (rasgosAuto.ts). */
// Wild Resurgence va en la ventana de Forma salvaje (formasDruida.ts); Eventide's Splendor, en Moon's Inspiration
const CON_RECETA = /^(?:ki|focus|focus points?|monk's focus|font of magic|sorcery points?|metamagic|channel divinity|combat superiority|superiority dice|arcane shot|canalizar divinidad|spellcasting|pact magic|weapon mastery|sneak attack|extra attack|wild shape|circle forms|combat wild shape|cunning strike|devious strikes|mystic arcanum.*|signature spells|improved cunning strike|heightened focus|arcane apotheosis|eventide's splendor|wild resurgence|disciple of the elements)$/;

/**
 * En 2014 lo que sube un rasgo es otro rasgo: «Bardic Inspiration (d8)», «Action Surge (two uses)». Si la ficha tiene el primero, este no es
 * otra reserva ni otro botón: el dado y los usos del primero ya cuentan el nivel.
 */
export function esSubidaDeOtro(h: Pick<HabilidadPj, 'nombre' | 'conjuro' | 'casero'>, habilidades: readonly HabilidadPj[] = []): boolean {
  const m = !h.conjuro && !h.casero && /^(bardic inspiration|action surge|indomitable) \((?:d\d+|(?:two|three) uses)\)$/.exec(norm(h.nombre));
  return !!m && habilidades.some((x) => norm(x.nombre) === m[1]);
}

/** El uso de un rasgo de la ficha, leído de su texto; null si es pasivo, un conjuro o algo escrito en español a mano. */
export function usoDe(h: Partial<Pick<HabilidadPj, 'nombre' | 'tipo' | 'descripcion' | 'conjuro' | 'compendioId' | 'id'>>): UsoTexto | null {
  if (h.conjuro || !h.descripcion || !h.nombre) return null;
  // «You can spend 2 ki points to cast burning hands»: el conjuro ya va en la ficha y gasta el ki al lanzarlo (conjuros.ts)
  if (soloLanza(h)) return null;
  if (/^You can spend \d+ ki points? to cast [^.]+\.\s*$/i.test(h.descripcion.trim())) return null;
  if (h.tipo !== 'clase' && h.tipo !== 'subclase' && h.tipo !== 'dote' && h.tipo !== 'raza') return null;
  // El rasgo de raza lleva dentro todos los suyos: los que se usan van aparte (usosRaza.ts)
  if (h.tipo === 'raza' && !h.id?.includes('~')) return null;
  if (CON_RECETA.test(norm(h.nombre).replace(/\s*\(.*\)$/, '')) || (CONTENEDOR.test(norm(h.nombre)) && /^At |choice/i.test(h.descripcion.slice(0, 400)) && /\n/.test(h.descripcion)) || /:maneuver|metamagic|arcane-shot/.test(h.compendioId ?? '')) return null;
  const n = norm(h.nombre);
  const clave = `${n}|${h.descripcion}`;
  let r = memoria.get(clave);
  if (r === undefined) { 
    r = leerTexto(h.descripcion);
    if (CURADO[n]) r = { ...(r ?? { parrafo: h.descripcion.split(/\n+/)[0] }), ...CURADO[n] };
    if (r && !r.coste && !r.usos && !r.paga) r = null;
    memoria.set(clave, r);
  }
  return r;
}

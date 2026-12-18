// Los poderes que un objeto mágico solo cuenta en su texto («Dark Blessing. While holding the sword, you can use an
// action to give yourself 1d4 + 4 temporary hit points. This property can't be used again until the next dusk.») →
// habilidades del objeto: con su coste, sus usos o sus cargas, sus dados, su salvación y lo que le hace a quien lo usa.
// Solo lo que el texto dice claro; ante la duda, la habilidad se queda con su texto y sin números.

import { areaDeTexto, textoArea } from '../../src/domain/alcances';
import { HABILIDAD_INGLES, NOMBRE_HAB } from '../../src/domain/catalogo';
import type { Caracteristica, DanoExtra, HabilidadObjeto, Modificador, PlantillaEfecto, TiradaHab } from '../../src/domain/tipos';
import { slug } from './conjuros';

const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const NOMBRE_CAR: Record<Caracteristica, string> = { fue: 'Fuerza', des: 'Destreza', con: 'Constitución', int: 'Inteligencia', sab: 'Sabiduría', car: 'Carisma' };
const CARS = Object.keys(CAR).join('|');
const CONDICION: Record<string, string> = {
  blinded: 'cegado', charmed: 'hechizado', deafened: 'ensordecido', frightened: 'asustado', grappled: 'agarrado', incapacitated: 'incapacitado', paralyzed: 'paralizado',
  petrified: 'petrificado', poisoned: 'envenenado', prone: 'derribado', restrained: 'apresado', stunned: 'aturdido', unconscious: 'inconsciente',
};
const NUMERO: Record<string, number> = { a: 1, an: 1, one: 1, once: 1, two: 2, twice: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = (s: string) => NUMERO[s.toLowerCase()] ?? Number(s);
const N = '(\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)';

// ── Trozos ────────────────────────────────────────────────────────

interface Trozo { nombre?: string; texto: string }

const MENORES = /^(?:of|the|and|to|from|in|on|with|a|an|or|for|by|at|into|\(.*|\d.*|charges?\)?)$/i;

/** «Dark Blessing. While holding…» → su nombre y el resto. Una frase corta («You can fly.») no es un nombre. */
function conNombre(p: string): Trozo {
  const t = p.replace(/^•\s*/, '');
  const m = t.match(/^([A-Z][^.!?:|]{2,55})[.:] (?=\S)/);
  if (!m || m[1].split(/\s+/).length > 7 || !m[1].split(/\s+/).every((w) => MENORES.test(w) || /^[A-Z'"+]/.test(w))) return { texto: t };
  if (/^(?:You|While|When|If|As|The|This|It|In|On|At|Once|Each|For|Any)\b(?! (?:of|\w+'s)\b)/.test(m[1]) && m[1].split(' ').length > 3) return { texto: t };
  return { nombre: m[1].trim(), texto: t.slice(m[0].length) };
}

// ── Cómo se activa ────────────────────────────────────────────────

const ADICIONAL = /\b(?:as|use|take|using|with) (?:a|your) bonus action\b/i;
const REACCION = /\b(?:use|take|using|as) (?:your |a )?reaction\b/i;
const ACCION = /\b(?:as an action|(?:use|using) (?:an|your) action|(?:as|take|using) an? (?:magic|utilize) action|take an action)\b/i;
/** Lo hace otro (el objetivo, quien lo apresa), no quien lleva el objeto. */
const DE_OTRO = /\b(?:creature|target|holder|it|that creature|another creature|anyone|they|he or she)(?: \w+)? (?:can|may|must)? ?(?:use|take)s?\b/i;
/** Ponérselo, guardarlo o apagarlo no es un poder. */
const MANEJO = /\b(?:attach the|detach|don(?:ning)? or doff|seize and stow|toss an ioun|toss a stone|grasp or net)\b|^(?:you can )?(?:use an action to )?(?:end|dismiss) (?:this|the) effect/i;

function costeDe(f: string): string | null {
  if (MANEJO.test(f) || !/\byou(?:r|'re)?\b/i.test(f) || DE_OTRO.test(f.split(/\byou can\b/i)[0])) return null;
  if (/\b(?:can't|cannot|don't|doesn't|until you|unless you|requires?)\b[^,.]*\b(?:action|reaction)\b/i.test(f)) return null;
  // «as a bonus action on each of your turns» después de activarlo se queda con lo primero que cuesta
  const l = ([[ADICIONAL, 'Acción adicional'], [REACCION, 'Reacción'], [ACCION, 'Acción']] as const)
    .map(([re, c]) => ({ c, i: f.search(re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  return l[0]?.c ?? null;
}

const GASTA = new RegExp(`(?:expend|spend|use|using|expending|spending|costs?) ${N}(?: or more)?(?: of (?:its|the [\\w' ]+?))? charges?`, 'i');
const cargasDe = (nombre: string | undefined, t: string) => {
  const m = nombre?.match(/\((\d+) charges?\)/i) ?? t.match(GASTA);
  // «up to 3 of its charges», «any number of charges», «1 to 3 charges»: cada carga, una vez
  return m ? num(m[1]) : /\b(?:up to|any number of|\d+ to \d+|\d+[–-]\d+|one or more)\b(?: of)?(?: \w+){0,3} charges/i.test(t) ? 1 : undefined;
};

const CUANDO: [RegExp, string][] = [
  [/(?:short or long|short) rest/i, 'Descanso corto'], [/long rest/i, 'Descanso largo'], [/dawn/i, 'Al amanecer'], [/dusk|sunset/i, 'Al anochecer'], [/midnight/i, 'A medianoche'], [/24 hours/i, 'Cada 24 horas (descanso largo)'],
];

/** «can't be used again until the next dawn», «You can use this property three times, and you regain…». */
function usosDe(t: string): { usosMax: number; recarga: string } | null {
  // «Once this property has been used, it can't be used again, and the medal becomes nonmagical», «it loses its magic»
  const seVa = t.split(/(?<=\.)\s+/).some((f) => /can't be used again, and|using this property destroys|and (?:the \w+|it) (?:loses its magic|becomes nonmagical)/i.test(f) && !/\b(?:if|last|dies?|other|roll)\b/i.test(f));
  if (seVa) return { usosMax: 1, recarga: 'Nunca' };
  // Cada cuenta de un collar por su lado: no hay un número para todas
  if (/that (?:bead|gem|charm|property) can't be used/i.test(t)) return null;
  const horas = t.match(/can't [^.]*again for (\d+d\d+|\d+) hours/i);
  if (horas) return { usosMax: 1, recarga: `Tras ${horas[1]} horas (descanso largo)` };
  const otra = t.match(/(?:can't|cannot)(?: be used| use| do so| cast)[^.]*?(?:again|this way)?[^.]*? (?:until|for(?: another)?) ([^.]+)|(?:once|twice) (?:per|each|every) (day|long rest|short rest)/i);
  const gastadas = t.match(/\bonce (two|three|four|five|six) [^.]*have been/i);
  const veces = gastadas ?? t.match(/\b(twice|two|three|four|five|six) (?:times|uses)\b|\b(twice)\b/i);
  const vuelve = t.match(/(?:regain|recover)s? (?:all )?(?:expended|of its)? ?uses?[^.]*|(?:per|each|every) day\b/i);
  const cuando = (s: string): string | null => {
    const r = CUANDO.find(([re]) => re.test(s))?.[1];
    if (r) return r;
    const d = s.match(/(\d+d\d+(?: ?\+ ?\d+)?|\d+|\w+) (?:more )?(days?|weeks?|years?)\b/i);
    if (/\bday\b/i.test(s) && !d) return 'Al amanecer';
    return d ? `Nunca sola (${d[1].replace(/\s/g, '')} ${/day/i.test(d[2]) ? 'días' : /week/i.test(d[2]) ? 'semanas' : 'años'})` : null;
  };
  if (otra) {
    const c = cuando(otra[1] ?? otra[2] ?? '');
    if (c) return { usosMax: veces ? num(veces[1] ?? veces[2]) : 1, recarga: c };
  }
  if (veces && vuelve) { const c = cuando(vuelve[0]); if (c) return { usosMax: num(veces[1] ?? veces[2]), recarga: c }; }
  return null;
}

// ── Qué hace ──────────────────────────────────────────────────────

const DADOS = '(\\d+d\\d+(?: ?[+] ?\\d+)?)';
const limpio = (s: string) => s.replace(/\s+/g, '');

function tiradasDe(t: string, dano: Record<string, string>): TiradaHab[] {
  const r: TiradaHab[] = [];
  const poner = (x: TiradaHab) => { if (r.length < 4 && !r.some((y) => y.tipo === x.tipo && y.formula === x.formula && y.etiqueta === x.etiqueta)) r.push(x); };
  for (const m of t.matchAll(new RegExp(`${DADOS}(?: (${Object.keys(dano).join('|')}))? damage`, 'gi'))) {
    const antes = t.slice(Math.max(0, m.index - 60), m.index);
    // Lo que sufre quien lo usa, o lo que se reduce, no es el daño del poder
    if (/\byou (?:also |must )?(?:take|suffer|succeed|make)[^.]*$/i.test(antes) || /reduc\w+[^.]*$/i.test(antes)) continue;
    poner({ tipo: 'dano', formula: limpio(m[1]), ...(m[2] ? { etiqueta: dano[m[2].toLowerCase()] } : {}) });
  }
  const temp = t.match(new RegExp(`${DADOS}[^.]{0,20}temporary hit points`, 'i'));
  if (temp) poner({ tipo: 'otra', formula: limpio(temp[1]), etiqueta: 'PV temporales' });
  const cura = t.match(new RegExp(`(?:regains?|restores?)[^.]{0,40}?${DADOS}(?! temp)[^.]{0,12}hit points`, 'i'));
  if (cura) poner({ tipo: 'curacion', formula: limpio(cura[1]) });
  const reduce = t.match(new RegExp(`reduc\\w+[^.]*damage[^.]*?by ${DADOS}`, 'i'));
  if (reduce) poner({ tipo: 'otra', formula: limpio(reduce[1]), etiqueta: 'daño que se resta' });
  return r;
}

function salvacionDe(t: string): HabilidadObjeto['salvacion'] | null {
  for (const f of t.split(/(?<=[.!?])\s+/)) {
    if (!/saving throw/i.test(f) || /\byou (?:must|have to|need to)[^.]*saving throw|your (?:next )?saving throws?/i.test(f)) continue;
    const m = f.match(new RegExp(`(?:make|succeed on|makes|succeeds on|making)[^.]*?\\b(${CARS}) saving throw`, 'i'));
    if (!m || /advantage on|bonus to/i.test(f.slice(0, m.index))) continue;
    const cd = Number(f.match(/\bDC (\d+)/)?.[1] ?? t.match(/\b(?:save )?DC (?:of |is |equals? )?(\d+)/)?.[1]) || undefined;
    if (!cd && !/spell save DC/i.test(t)) return null;
    const mitad = /half (?:as much|the|that|of the)? ?(?:damage|only)|half damage|takes half/i.test(t);
    const cond = [...t.matchAll(/\b(?:be|is|become|becomes|or|have the|has the|and|being|fall|falls|knocked)\s+(?=(\w+)\b)/gi)].map((x) => CONDICION[x[1].toLowerCase()]).find(Boolean);
    const dura = duracionDe(t);
    return {
      car: CAR[m[1].toLowerCase()], ...(cd ? { cd } : { cdConjuros: true as const }), exito: mitad ? 'mitad de daño' : 'no le afecta',
      ...(cond ? { alFallar: `queda ${cond}${dura && cond !== 'derribado' ? ` ${dura.texto}` : ''}` } : {}),
    };
  }
  return null;
}

/** «for 1 minute», «for the next hour»: en texto y en segundos. */
function duracionDe(t: string): { texto: string; segundos: number } | null {
  const m = t.match(/\b(?:for|lasts(?: for)?|lasting) (?:up to )?(?:the next )?(\d+|an?|one|ten|eight)? ?(round|minute|hour|day)s?\b/i);
  if (!m) return null;
  const n = m[1] ? num(m[1]) : 1;
  const u = m[2].toLowerCase() as 'round' | 'minute' | 'hour' | 'day';
  const [seg, uno, varios] = ({ round: [6, 'ronda', 'rondas'], minute: [60, 'minuto', 'minutos'], hour: [3600, 'hora', 'horas'], day: [86400, 'día', 'días'] } as const)[u];
  return { texto: `${n} ${n === 1 ? uno : varios}`, segundos: n * seg };
}

const VEL = { fly: ['vel:volar', 'volando'], flying: ['vel:volar', 'volando'], swim: ['vel:nadar', 'nadando'], swimming: ['vel:nadar', 'nadando'], climb: ['vel:trepar', 'trepando'], climbing: ['vel:trepar', 'trepando'], burrow: ['vel:excavar', 'excavando'], burrowing: ['vel:excavar', 'excavando'] } as const;

/** Lo que gana quien lo usa mientras dura: velocidad de vuelo, resistencia, CA, ventaja… */
export function modsDeUso(t: string, dano: Record<string, string>): Modificador[] {
  const mods: Modificador[] = [];
  for (const f0 of t.split(/(?<=[.!?;])\s+/)) {
    // Solo lo que es de quien lo usa, y sin otra condición encima
    const f = f0.replace(/^when you (?:use|take) an? [^,]*action[^,]*,/i, '').replace(/^(?:while|if) you(?:'re| are)? (?:wearing|holding|wielding|carrying)[^,]*,/i, '');
    if (!/\b(?:you|your)\b/i.test(f) || /\b(?:choose|your choice|if (?:you|the)|when you|each time|instead|or immunity|instead of|the (?:creature|target)(?:'s)? (?:has|gains?))\b/i.test(f)) continue;
    const vel = f.match(/\b(fly|flying|swim|swimming|climb|climbing|burrow|burrowing) speed (?:of |is |becomes )?(\d+) feet/i);
    if (vel && /\byou(?:r)? (?:gain|have|get|also gain)?/i.test(f)) mods.push({ objetivo: VEL[vel[1].toLowerCase() as keyof typeof VEL][0], valor: Number(vel[2]), fijar: true });
    else {
      const igual = f.match(/\b(fly|flying|swim|swimming|climb|climbing|burrow|burrowing) speed equal to (?:your|twice your)/i);
      if (igual) mods.push({ objetivo: 'nota', texto: `Velocidad ${VEL[igual[1].toLowerCase() as keyof typeof VEL][1]} igual a ${/twice/i.test(igual[0]) ? 'el doble de ' : ''}la de caminar` });
    }
    const res = f.match(/\byou (?:\w+ )?(?:gain|have)[^.]*?\b(resistance|immunity) to ((?:[\w]+(?:, | and |, and | or | damage and )?)+) damage/i);
    if (res) {
      const tipos = res[2].toLowerCase().split(/, and | damage and | and |, /).map((x) => dano[x.trim()]);
      if (tipos.length <= 4 && tipos.every(Boolean) && !/ or /i.test(res[2])) tipos.forEach((x) => mods.push({ objetivo: /immun/i.test(res[1]) ? 'inmunidad' : 'resistencia', texto: x }));
    }
    if (/\byou (?:gain|have) resistance to all damage/i.test(f)) [...new Set(Object.values(dano))].forEach((x) => mods.push({ objetivo: 'resistencia', texto: x }));
    const corre = f.match(/\b(?:walking )?speed (?:increases )?by (\d+) feet/i);
    if (corre && !/fly|swim|climb/i.test(f)) mods.push({ objetivo: 'vel:caminar', valor: Number(corre[1]) });
    const ca = f.match(/\+(\d) bonus to (?:your )?(?:AC|armor class)\b/i);
    if (ca) mods.push({ objetivo: 'ca', valor: Number(ca[1]) });
    for (const a of f.matchAll(/\byou (?:also )?(?:gain|have) advantage on ([^.;]*)/gi)) {
      const hab = a[1].match(/^(?:all )?(?:\w+ )?\(([\w ]+)\) checks(?=,| and| you|\s*for|$|\.)/i);
      const h = hab && HABILIDAD_INGLES[hab[1].toLowerCase()];
      const salv = a[1].match(new RegExp(`^(${CARS})(?: and (${CARS}))? saving throws(?=,| and| for|$|\\.)`, 'i'));
      const pru = a[1].match(new RegExp(`^(?:all )?(${CARS}) checks`, 'i'));
      if (h) mods.push({ objetivo: 'ventaja', texto: NOMBRE_HAB[h], aplicaA: [`hab:${h}`] });
      else if (salv) [salv[1], salv[2]].filter(Boolean).forEach((c) => { const k = CAR[c.toLowerCase()]; mods.push({ objetivo: 'ventaja', texto: `Salvaciones de ${NOMBRE_CAR[k]}`, aplicaA: [`salv:${k}`] }); });
      else if (pru) { const k = CAR[pru[1].toLowerCase()]; mods.push({ objetivo: 'ventaja', texto: `Pruebas de ${NOMBRE_CAR[k]}`, aplicaA: [`prueba:${k}`] }); }
    }
  }
  // Repetido (el texto lo dice dos veces), una
  return mods.filter((m, i) => mods.findIndex((x) => JSON.stringify(x) === JSON.stringify(m)) === i);
}

// ── Todo junto ────────────────────────────────────────────────────

export interface CtxPoderes { nombre: string; cargasMax?: number; /** Ya lanza conjuros por sus datos: sus frases de «cast» sobran. */ conConjuros: boolean; /** El daño extra que ya lleva el arma. */ extras: DanoExtra[]; dano: Record<string, string> }

const recortar = (t: string) => (t.length <= 900 ? t : `${t.slice(0, 900).replace(/\s+\S*$/, '')}…`);

/** Devuelve espacios de conjuro: de qué nivel como mucho (9, el que sea). */
function espacioDe(f: string): number | null {
  if (!/(?:regain|recover)\w* (?:one|an?) (?:expended )?(?:warlock )?(?:expended )?spell slot/i.test(f)) return null;
  const t = f.match(/(?:level (\d)(?:st|nd|rd|th)? or lower)|(\d)(?:st|nd|rd|th)[- ]level or lower/i);
  return t ? Number(t[1] ?? t[2]) : 9;
}

export function poderesDeTexto(cuerpo: string, c: CtxPoderes): HabilidadObjeto[] {
  const r: HabilidadObjeto[] = [];
  let actual: { h: HabilidadObjeto; texto: string; nombrado: boolean } | null = null;
  const cerrar = () => {
    if (!actual) return;
    const { h, texto } = actual;
    actual = null;
    const cargas = c.cargasMax ? cargasDe(h.nombre, texto) : undefined;
    const usos = cargas ? null : usosDe(texto);
    const salvacion = salvacionDe(texto);
    // El daño de más del arma ya está en sus números (Flame Tongue, en llamas)
    const tiradas = tiradasDe(texto, c.dano).filter((t) => t.tipo !== 'dano' || !c.extras.some((d) => d.dado === t.formula && d.tipo === t.etiqueta));
    // La luz que da no es a quién afecta
    const area = areaDeTexto(texto.replace(/[^.]*\b(?:bright|dim) light[^.]*\./gi, ''));
    const lejos = texto.match(/within (\d+) feet of (?:you|yourself|it|the)/i)?.[1];
    const dura = duracionDe(texto);
    // Un encendido sin final («until you use a bonus action to speak the command word again») dura hasta quitarlo
    const mods = salvacion ? [] : modsDeUso(texto, c.dano);
    const espacio = texto.split(/(?<=\.)\s+/).map(espacioDe).find((x) => x != null) ?? undefined;
    const nivel3 = espacio === 9 ? Number(texto.match(/new slot is (\d)/i)?.[1]) || Number(texto.match(/level (\d) or lower|(\d)(?:st|nd|rd|th)[- ]level or lower/i)?.slice(1).find(Boolean)) || 9 : espacio;
    let id = `ho-${slug(h.nombre.replace(/\s*\(.*\)$/, ''))}`.slice(0, 40);
    for (let k = 2; r.some((x) => x.id === id); k++) id = `${id.replace(/-\d$/, '')}-${k}`;
    r.push({
      ...h, id, nombre: h.nombre.replace(/\s*\(\d+ charges?\)$/i, '').slice(0, 80),
      mecanica: salvacion ? 'salvacion' : tiradas.length ? 'tirada' : 'texto',
      descripcion: recortar(texto),
      ...(tiradas.length ? { tiradas } : {}), ...(salvacion ? { salvacion } : {}),
      ...(area ? { area: textoArea(area) } : {}), ...(lejos ? { alcance: `${lejos} pies` } : {}), ...(dura ? { duracion: dura.texto } : {}),
      ...(cargas && cargas <= c.cargasMax! ? { cargas } : usos ?? {}),
      ...(nivel3 ? { recuperaEspacio: nivel3 } : {}),
      ...(mods.length && dura ? { alUsar: { nombre: h.nombre.slice(0, 80), modificadores: mods, duracion: { tipo: 'tiempo', segundos: dura.segundos } } satisfies PlantillaEfecto } : {}),
    });
  };
  let titulo: string | undefined;
  for (const p of cuerpo.split(/\n+/).filter((x) => x.trim() && !x.includes(' | '))) {
    const t = conNombre(p);
    if (t.nombre) {
      cerrar();
      // «Awakened», «Exalted»: en qué estado está la reliquia, no el nombre de un poder
      titulo = /^(?:Dormant|Awakened|Exalted|Curse|Benefits?|Property|Properties|Magic|Spells?|Powers?)(?: State)?$/i.test(t.nombre) ? undefined : t.nombre;
    }
    const fr = t.texto.split(/(?<=[.!?])\s+/);
    for (const f of fr) {
      const coste = costeDe(f);
      const gasta = !coste && /\byou can\b/i.test(f) && ((!!c.cargasMax && GASTA.test(f)) || (!!titulo && !!usosDe(t.texto)) || espacioDe(f) != null);
      const lanza = c.conConjuros && /\bcast(?:s|ing)?\b/i.test(f);
      // Otra vez la misma («use a bonus action to end it») va con la que ya hay
      const sigue = actual && (actual.h.nombre === titulo || /\b(?:again|end (?:it|the|this)|dismiss|on (?:a|your) (?:later|subsequent)|on each|until you)\b/i.test(f));
      if ((coste || gasta) && !lanza && !sigue) {
        cerrar();
        actual = { h: { id: '', nombre: titulo ?? c.nombre, tipo: 'otro', mecanica: 'texto', coste: coste ?? (/\bwhen(?:ever)? you (?:hit|roll|score)\b/i.test(f) ? 'Al impactar' : 'Gratuita') }, texto: '', nombrado: !!titulo };
        // Con título, su párrafo entero: lo de antes explica cuándo se puede
        if (titulo) actual.texto = fr.slice(0, fr.indexOf(f)).join(' ');
      }
      if (actual && (actual as { texto: string }).texto.length < 1500) (actual as { texto: string }).texto += `${(actual as { texto: string }).texto ? ' ' : ''}${f}`;
    }
  }
  cerrar();
  // Sin nombre propio todas se llaman como el objeto: se distinguen por lo que cuestan
  const sueltas = r.filter((h) => h.nombre === c.nombre);
  if (sueltas.length > 1) {
    // «the bag can't be used again until the next dawn» lo dice de todo el objeto: cuenta lo primero que hace
    const [primera, ...resto] = sueltas;
    const todo = resto.find((h) => h.usosMax && /\bthe (?!property|effect)[\w' ]+ can't be used again/i.test(h.descripcion ?? ''));
    if (todo && !primera.usosMax && !primera.cargas) { Object.assign(primera, { usosMax: todo.usosMax, recarga: todo.recarga }); delete todo.usosMax; delete todo.recarga; }
    const de = (h: HabilidadObjeto) => sueltas.filter((y) => y.coste === h.coste);
    sueltas.map((h) => `${c.nombre} · ${h.coste!.toLowerCase()}${de(h).length > 1 ? ` ${de(h).indexOf(h) + 1}` : ''}`).forEach((n, i) => { sueltas[i].nombre = n; });
  }
  return r.slice(0, 12);
}

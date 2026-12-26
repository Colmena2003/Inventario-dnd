// Objetos mágicos de 5etools → entradas del compendio (apartado «Objetos mágicos»). Dos orígenes:
//   · items.json: los objetos con nombre propio (Amulet of Health, Sunblade…);
//   · magicvariants.json: los que se aplican a un arma, armadura o munición cualquiera («+1 Weapon», Flame Tongue):
//     una sola ficha con sus `bases`, y quien la añade elige sobre cuál (domain/objetosMagicos.ts, `conBase`).
// Lo que 5etools trae como dato se aplica solo (sintonización, bonos, características, resistencias, cargas y los
// conjuros que lanza). Lo que el texto condiciona («durante 1 minuto», «si gastas una carga») NO se pone como fijo: se
// queda en la descripción y la ficha se marca «parcial».

import { HABILIDAD_INGLES, NOMBRE_HAB } from '../../src/domain/catalogo';
import type { EligeConjuroMagico, EntradaConjuro, EntradaObjeto } from '../../src/domain/compendio';
import { habilidadDeConjuro } from '../../src/domain/objetosMagicos';
import { ranuraPorNombre } from '../../src/domain/reglas';
import type { Caracteristica, DanoExtra, HabilidadObjeto, Modificador, Movimiento5e, ObjetivoMod, Rareza, TipoRanura } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { objetoDe5e, tipoDe, type MaestriaCruda } from './objetos';
import { poderesDeTexto } from './poderesTexto';
import { aTexto, limpiar } from './texto';

const RAREZA: Record<string, Rareza> = { common: 'común', uncommon: 'poco común', rare: 'raro', 'very rare': 'muy raro', legendary: 'legendario', artifact: 'artefacto' };
/** Precio orientativo por rareza (tabla de la DMG de 2024). Los consumibles, la mitad; los artefactos no se venden. */
const VALOR: Record<Rareza, number> = { común: 100, 'poco común': 400, raro: 4000, 'muy raro': 40000, legendario: 200000, artefacto: 0 };

const CAR: Record<string, Caracteristica> = { str: 'fue', dex: 'des', con: 'con', int: 'int', wis: 'sab', cha: 'car' };
const CAR_LARGA: Record<string, [Caracteristica, string]> = {
  strength: ['fue', 'Fuerza'], dexterity: ['des', 'Destreza'], constitution: ['con', 'Constitución'], intelligence: ['int', 'Inteligencia'], wisdom: ['sab', 'Sabiduría'], charisma: ['car', 'Carisma'],
};
const DANO: Record<string, string> = {
  acid: 'ácido', bludgeoning: 'contundente', cold: 'frío', fire: 'fuego', force: 'fuerza', lightning: 'relámpago', necrotic: 'necrótico', piercing: 'perforante',
  poison: 'veneno', psychic: 'psíquico', radiant: 'radiante', slashing: 'cortante', thunder: 'trueno',
};
const CONDICION: Record<string, string> = {
  blinded: 'cegado', charmed: 'hechizado', deafened: 'ensordecido', exhaustion: 'agotamiento', frightened: 'asustado', grappled: 'agarrado', incapacitated: 'incapacitado',
  invisible: 'invisible', paralyzed: 'paralizado', petrified: 'petrificado', poisoned: 'envenenado', prone: 'derribado', restrained: 'apresado', stunned: 'aturdido', unconscious: 'inconsciente',
};
const MOVIMIENTO: Record<string, { mov: Movimiento5e; nombre: string; re: RegExp }> = {
  walk: { mov: 'caminar', nombre: 'caminar', re: /speed becomes/i }, fly: { mov: 'volar', nombre: 'vuelo', re: /\bfly(?:ing)? speed/i },
  swim: { mov: 'nadar', nombre: 'nado', re: /\bswim(?:ming)? speed/i }, climb: { mov: 'trepar', nombre: 'trepar', re: /\bclimb(?:ing)? speed/i },
  burrow: { mov: 'excavar', nombre: 'excavar', re: /\bburrow(?:ing)? speed/i },
};

export interface CtxMagico {
  nombreFuente: (s: string) => string;
  maestrias: MaestriaCruda[];
  /** Los textos comunes que 5etools guarda aparte (`{#itemEntry Ring of Resistance}`). */
  plantillas: { name: string; source: string; entriesTemplate: unknown[] }[];
  /** Los objetos base de 5etools (con sus marcas `sword`, `bow`…), para saber a cuáles se aplica una variante. */
  bases: Con[];
  /** Las fichas ya importadas de esos objetos base, por id. */
  fichasBase: Map<string, EntradaObjeto>;
  conjuro: (nombre: string, edicion: string) => EntradaConjuro | undefined;
  /** Su dibujo (scripts/iconos/magicos.json), si lo hay. */
  imagen: (nombre: string, fuente: string) => string | undefined;
}

// ── Texto ─────────────────────────────────────────────────────────

const lista = (v: unknown): string => (Array.isArray(v) ? v.map(String).join(', ') : String(v ?? ''));

/** Rellena `{=bonusWeapon}` y `{#itemEntry …}` con los datos del propio objeto. */
export function resolverTexto(v: unknown, x: Con, ctx: Pick<CtxMagico, 'plantillas'>): unknown {
  if (typeof v === 'string') {
    const m = v.match(/^\{#itemEntry ([^|}]+)(?:\|([^}]+))?\}$/);
    if (m) {
      const p = ctx.plantillas.find((q) => q.name === m[1] && q.source === (m[2] ?? 'DMG'));
      if (!p) throw new Error(`${x.name}: no encuentro la plantilla ${v}`);
      const s = JSON.stringify(p.entriesTemplate).replace(/\{\{(?:getFullImmRes )?item\.(\w+)\}\}/g, (_t, k: string) => JSON.stringify(lista(x[k])).slice(1, -1));
      return { type: 'entries', entries: JSON.parse(s) as unknown[] };
    }
    return v.replace(/\{=(\w+)(?:\/\w+)?\}/g, (_t, k: string) => (k === 'baseName' ? 'weapon' : k === 'dmgType' ? "the weapon's" : lista(x[k])));
  }
  if (Array.isArray(v)) return v.map((y) => resolverTexto(y, x, ctx));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, y]) => [k, k === 'type' ? y : resolverTexto(y, x, ctx)]));
  return v;
}

/** Lo que hace que una frase no valga siempre: dura un rato, cuesta algo, se elige o depende de otra cosa. */
const CONDICIONAL = /\b(?:for (?:\d+|an?|one|the next|the duration|that duration|as long as)|until|when you|when the|if you|if the|once per|as an? (?:bonus )?action|use an action|takes? an? (?:\w+ )?action|bonus action|reaction|expend|choose|of your choice|determines?|roll(?:ed)? (?:a|on)|while (?:ablaze|glowing|flying|semi-|in (?:cloud|this|that|the sphere))|the creatures|riders|for example|could|transfer|from it|after you|drink|command word|it has|instead|unless|temporary|cards?|lasts)\b/i;

/** Las filas de tabla («91-92 | …») no cuentan: son una opción entre varias. */
const frases = (texto: string) => texto.split(/(?<=[.!?:])\s+|\n+/).filter((f) => !f.includes(' | '));

/** ¿Hay una frase que lo diga sin condiciones? */
const fijo = (texto: string, re: RegExp) => frases(texto).some((f) => re.test(f) && !CONDICIONAL.test(f));

// ── Lo que cambia en la hoja ──────────────────────────────────────

const num = (v: unknown) => Number(String(v).replace(/^\+/, ''));

/** Los que dan otra forma de calcular la CA sin armadura: Robe of the Archmagi, Barrier Tattoo, las máscaras de dragón. */
function sinArmaduraDe(texto: string): Modificador | null {
  for (const f of frases(texto)) {
    if (/wearing no armor, you can add your charisma bonus/i.test(f)) return { objetivo: 'caBase', valor: 10, sumaCars: ['des', 'car'] };
    const m = /aren't wearing armor/i.test(f) && f.match(/armor class (?:is|of) (\d+)(?: (?:\+|plus) your (dexterity)[^(]*(?:\(maximum of \+(\d+)\))?)?/i);
    if (m) return { objetivo: 'caBase', valor: Number(m[1]), ...(m[2] ? { sumaCar: 'des' as const } : {}), ...(m[3] ? { hasta: Number(m[1]) + Number(m[3]) } : {}) };
  }
  return null;
}

/** Modificadores del objeto, y si algo de lo que trae se ha quedado solo en el texto. */
function modificadoresDe(x: Con, entero: string, esArma: boolean, esProteccion: boolean): { mods: Modificador[]; falta: boolean } {
  // Lo de una baraja lo hace cada carta
  if (/\bDeck\b/.test(String(x.name))) return { mods: [], falta: true };
  const mods: Modificador[] = [];
  // Lo que se gana después (los anillos de los elementales, al matar a uno) no va de entrada
  const texto = entero.split(/you gain access to the following/i)[0];
  let falta = texto !== entero;
  const mas = (objetivo: ObjetivoMod, v: unknown) => { const n = num(v); if (Number.isFinite(n) && n) mods.push({ objetivo, valor: n }); };
  const si = (ok: boolean, hacer: () => void) => { if (ok) hacer(); else falta = true; };

  // Los manuales y tomos suben la característica al leerlos (48 horas), no por llevarlos
  const seLee = /^(Manual|Tome) of\b/.test(String(x.name));
  const ab = x.ability as (Record<string, unknown> & { static?: Record<string, number>; choose?: unknown; from?: unknown }) | undefined;
  if (ab) {
    if (seLee || ab.choose || ab.from) falta = true;
    else {
      const deCar = /\bscores?\b|strength|constitution|intelligence|dexterity|wisdom|charisma/i;
      for (const [k, v] of Object.entries(ab.static ?? {})) si(fijo(texto, deCar), () => mods.push({ objetivo: `car:${CAR[k]}`, valor: v, fijar: true }));
      const tope = texto.match(/(?:maximum of|can't exceed|can't be raised above) (\d+)/i);
      for (const [k, v] of Object.entries(ab)) {
        if (CAR[k]) si(fijo(texto, deCar), () => mods.push({ objetivo: `car:${CAR[k]}`, valor: Number(v), ...(tope && Number(v) > 0 ? { hasta: Number(tope[1]) } : {}) }));
      }
    }
  }

  // «Your Constitution increases by 2, to a maximum of 20», «your Strength is 20 unless…»: 5etools no siempre lo trae
  else if (!seLee) {
    for (const f of frases(texto)) {
      const m = f.match(/^(?:[A-Z][\w ]+\. )?(?:• )?(?:while you are attuned to this magic weapon, )?your (strength|dexterity|constitution|intelligence|wisdom|charisma)(?: score)? (?:increases by (\d+), to a maximum of (\d+)|is (\d+) unless)/i);
      if (!m) continue;
      const car = CAR_LARGA[m[1].toLowerCase()][0];
      mods.push(m[4] ? { objetivo: `car:${car}`, valor: Number(m[4]), fijar: true } : { objetivo: `car:${car}`, valor: Number(m[2]), hasta: Number(m[3]) });
    }
  }

  if (x.bonusAc && !esProteccion && /wearing no armor and using no shield/i.test(texto)) mods.push({ objetivo: 'ca', valor: num(x.bonusAc), sinArmadura: true, sinEscudo: true });
  else if (x.bonusAc && !esProteccion) si(fijo(texto, /\bAC\b|armor class/i), () => mas('ca', x.bonusAc));
  const otraCa = sinArmaduraDe(texto);
  if (otraCa) mods.push(otraCa);
  if (x.bonusSavingThrow) si(fijo(texto, /saving throws?/i), () => mas('salv:todas', x.bonusSavingThrow));
  if (x.bonusSpellAttack) si(fijo(texto, /spell attack|attack rolls/i), () => mas('ataque:conjuro', x.bonusSpellAttack));
  if (x.bonusSpellSaveDc) si(fijo(texto, /save DCs?|saving throw DCs?/i), () => mas('cdConjuros', x.bonusSpellSaveDc));
  if (x.bonusAbilityCheck) si(fijo(texto, /ability checks?/i), () => mas('pruebas:todas', x.bonusAbilityCheck));
  if (x.bonusProficiencyBonus) si(fijo(texto, /proficiency bonus/i), () => mas('competencia', x.bonusProficiencyBonus));
  if (x.bonusSpellDamage || x.bonusSavingThrowConcentration) falta = true;
  if (!esArma) {
    // Wraps of Unarmed Power, Insignia of Claws, Demon Armor: solo el golpe desarmado
    const puno = x.bonusWeapon && frases(texto).some((f) => /\+\d bonus to (?:the |your )?attack (?:rolls )?(?:and|rolls).*unarmed strikes?/i.test(f.replace(/made with your /i, '')) && !CONDICIONAL.test(f));
    if (puno) { mas('ataque:desarmado', x.bonusWeapon); mas('dano:desarmado', x.bonusWeapon); if (/natural weapons|damage die|instead of the usual/i.test(texto)) falta = true; } else if (x.bonusWeapon || x.bonusWeaponAttack) falta = true;
    // Bracers of Archery (solo con arcos)
    if (x.bonusWeaponDamage) si(fijo(texto, /(?:longbow|ranged).*damage rolls|damage rolls.*(?:longbow|ranged)/i), () => mas('dano:dist', x.bonusWeaponDamage));
  }

  const defensa = (campo: string, objetivo: ObjetivoMod, re: RegExp) => {
    const l = (x[campo] as unknown[] | undefined)?.filter((t): t is string => typeof t === 'string' && !!DANO[t]) ?? [];
    // Más de tres es casi siempre «el tipo que elijas»
    if (l.length) si(l.length <= 3 && fijo(texto, re), () => l.forEach((t) => mods.push({ objetivo, texto: DANO[t] })));
  };
  defensa('resist', 'resistencia', /resistan(?:ce|t) (?:to|against)/i);
  defensa('immune', 'inmunidad', /immun(?:e|ity) to/i);
  defensa('vulnerable', 'vulnerabilidad', /vulnerab/i);
  const ci = (x.conditionImmune as string[] | undefined)?.filter((c) => CONDICION[c]) ?? [];
  if (ci.length) si(fijo(texto, /immun|can't (?:be|become)/i), () => ci.forEach((c) => mods.push({ objetivo: 'inmuneCondicion', texto: CONDICION[c] })));

  const v = x.modifySpeed as Record<string, Record<string, unknown>> | undefined;
  if (v) {
    const dice = (k: string) => frases(texto).some((f) => MOVIMIENTO[k].re.test(f) && !CONDICIONAL.test(f.replace(/,? unless your (?:walking )?speed is higher/i, '')));
    for (const [k, n] of Object.entries(v.static ?? {})) si(!!MOVIMIENTO[k] && dice(k), () => mods.push({ objetivo: `vel:${MOVIMIENTO[k].mov}`, valor: Number(n), fijar: true }));
    for (const k of Object.keys(v.equal ?? {})) si(!!MOVIMIENTO[k] && dice(k), () => mods.push({ objetivo: 'nota', texto: `Velocidad de ${MOVIMIENTO[k].nombre} igual a la de caminar` }));
    if (v.multiply) falta = true;
    if (v.bonus) si(fijo(texto, /speeds? increases?/i), () => Object.values(v.bonus).forEach((n) => mas('vel:caminar', n)));
  }

  for (const f of frases(texto)) {
    if (CONDICIONAL.test(f) || /scrying|sensor/i.test(f)) continue;
    const s = f.match(/\byou (?:have|gain)\b[^.]*?\b(darkvision|blindsight|truesight)\b[^.\d]{0,40}(\d+) feet/i);
    if (s && !/already|increases/i.test(f)) {
      const objetivo = ({ darkvision: 'sentido:oscuridad', blindsight: 'sentido:ciega', truesight: 'sentido:verdadera' } as const)[s[1].toLowerCase() as 'darkvision'];
      if (!mods.some((m) => m.objetivo === objetivo)) mods.push({ objetivo, valor: Number(s[2]), fijar: true });
    }
    for (const a of f.matchAll(/\byou (?:also )?have advantage on ([^.;]*)/gi)) {
      const hab = a[1].match(/^\w+ \(([\w ]+)\) checks(?=,| and you|$)/i);
      const salv = a[1].match(/^(\w+) saving throws(?=,| and you|$)/i);
      const h = hab && HABILIDAD_INGLES[hab[1].toLowerCase()];
      const c = salv && CAR_LARGA[salv[1].toLowerCase()];
      if (h) mods.push({ objetivo: 'ventaja', texto: NOMBRE_HAB[h], aplicaA: [`hab:${h}`] });
      else if (c) mods.push({ objetivo: 'ventaja', texto: `Salvaciones de ${c[1]}`, aplicaA: [`salv:${c[0]}`] });
      else if (/^initiative rolls/i.test(a[1])) mods.push({ objetivo: 'ventaja', texto: 'Iniciativa', aplicaA: ['iniciativa'] });
      else if (/^saving throws against spells(?=,| and| while|$)/i.test(a[1])) mods.push({ objetivo: 'ventaja', texto: 'Salvaciones contra conjuros' });
    }
  }
  return { mods, falta };
}

// ── Daño extra de las armas ───────────────────────────────────────

const CONTRA: [RegExp, string][] = [
  [/fiends? or an? undead|undead or (?:an? )?fiends?/i, 'contra infernales y no muertos'], [/undead/i, 'contra no muertos'], [/fiend|demon|devil/i, 'contra infernales'],
  [/dragon/i, 'contra dragones'], [/giant/i, 'contra gigantes'], [/aberration/i, 'contra aberraciones'], [/plant/i, 'contra plantas'], [/elemental/i, 'contra elementales'],
  [/construct/i, 'contra constructos'], [/\bfey\b/i, 'contra feéricos'], [/celestial/i, 'contra celestiales'], [/human(?:oid)?\b/i, 'contra humanoides'],
];

/** «it deals an extra 2d6 Fire damage»: con su condición si la tiene (en llamas, contra dragones). Lo que gasta algo, no. */
function danosExtraDe(texto: string): DanoExtra[] {
  const r: DanoExtra[] = [];
  let antes = '';
  for (const f of frases(texto)) {
    const contexto = antes;
    antes = f;
    const m = f.match(/(?:deals?|takes?|dealing) an extra (\d+d\d+) (?:(\w+) )?damage(?! of your choice)/i);
    if (!m || /expend|charge|roll(?:s|ed)? a 20|critical|natural 20|reaction|once (?:on|per)|you can|not attuned|minute|for each|spell|unarmed|disadvantage|save|saving|failure|fewer hit points/i.test(f)) continue;
    const tipo = m[2] ? DANO[m[2].toLowerCase()] : undefined;
    if (m[2] && !tipo) continue;
    let condicion: string | undefined;
    if (/ablaze|blazing|flaming|while (?:the )?flames/i.test(f)) condicion = 'en llamas';
    else {
      if (/\bwhile\b/i.test(f) && !/while (?:you|attuned|holding)/i.test(f)) continue;
      if (/^(?:that target|such|it deals)/i.test(f) && /\bif\b|saving throw|fails?|for \d+|until/i.test(contexto)) continue;
      const raro = /aren't|isn't|other than|aligned|sworn/i.test(f);
      condicion = raro ? undefined : /breath/i.test(f) ? undefined : CONTRA.find(([re]) => re.test(f))?.[1];
      if (raro || (/\bif\b|\bfull\b/i.test(f) && !condicion)) continue;
    }
    if (!r.some((d) => d.dado === m[1] && d.tipo === tipo)) r.push({ dado: m[1], ...(tipo ? { tipo } : {}), ...(condicion ? { condicion } : {}) });
  }
  return r;
}

// ── Cargas y conjuros ─────────────────────────────────────────────

const CUANDO: Record<string, string> = { dawn: 'al amanecer', dusk: 'al anochecer', midnight: 'a medianoche', restLong: 'con un descanso largo', restShort: 'con un descanso corto' };

function cargasDe(x: Con): { cargasMax?: number; recarga?: string } {
  const n = Number(x.charges);
  if (!Number.isInteger(n) || n < 1) return {};
  const cuando = CUANDO[String(x.recharge ?? '')];
  // «nunca» es lo que entiende uso.ts (descansoDeRecarga) para no devolverlas al descansar
  if (!cuando) return { cargasMax: n, recarga: 'Nunca' };
  const c = x.rechargeAmount;
  const cuantas = c == null || Number(c) >= n ? '' : /^\d+$/.test(String(c)) ? `${c} cargas ` : `${limpiar(String(c)).replace(/\s+/g, '')} `;
  const t = `${cuantas}${cuando}`;
  return { cargasMax: n, recarga: t.charAt(0).toUpperCase() + t.slice(1) };
}

const MAX_HABILIDADES = 20;

/** Los conjuros que lanza el objeto: con sus cargas, sus usos al día o a voluntad, y la CD y el ataque que diga el texto. */
function habilidadesDe(x: Con, texto: string, ctx: CtxMagico, cargasMax?: number): { habilidades: HabilidadObjeto[]; falta: boolean } {
  const a = x.attachedSpells as Record<string, unknown> | unknown[] | undefined;
  if (!a) return { habilidades: [], falta: false };
  if (Array.isArray(a)) return { habilidades: [], falta: true };
  // La CD de sus conjuros, no la de otra cosa que haga el objeto (la explosión del Staff of the Magi, el empujón de una
  // piedra): la que el texto llama «save DC» o la de la frase en la que se lanzan. Sin ella, la de quien lo lleva
  const cd = Number(texto.match(/save DC (?:of |is )?(\d+)/i)?.[1] ?? frases(texto).find((f) => /\bcast/i.test(f) && /\bDC \d+(?! \w+ (?:\(|check|saving))/.test(f))?.match(/\bDC (\d+)/)?.[1]) || undefined;
  // «You can increase the spell slot level by one for each additional charge you expend», con su tope si lo dice
  const topeCargas = Number(texto.match(/no more than (\d+) charges/i)?.[1]) || cargasMax;
  const subeTodo = /each additional charge you expend/i.test(texto) ? topeCargas : undefined;
  // «Cure Wounds | 1 charge per spell level (maximum 4…)», «cure wounds (1 charge per spell level, up to 4th)»
  const porNivelDe = (n: string) => Number(texto.match(new RegExp(`${n}[ |(]+1 charge per spell level[^\\d]*(\\d+)`, 'i'))?.[1]) || undefined;
  const golpe = texto.match(/(\+\d+) (?:bonus )?to hit|attack bonus of (\+\d+)|(\+\d+) (?:to|bonus to) (?:the |your )?(?:spell )?attack/i)?.slice(1).find(Boolean);
  const r: HabilidadObjeto[] = [];
  let falta = false;
  const poner = (ref: string, uso: Partial<HabilidadObjeto>) => {
    const [conFuente, nivelRef] = ref.split('#');
    const nombre = conFuente.split('|')[0];
    const c = ctx.conjuro(nombre, x.edicion);
    if (!c) { falta = true; return; }
    // «the Evard's black tentacles spell (DC 18)», «finger of death (save 18)»: pegada a su nombre, manda
    const suya = Number(texto.match(new RegExp(`${c.nombre.replace(/[^\w ]/g, '.')}(?: spell)? \\((?:save (?:DC )?|DC )(\\d+)`, 'i'))?.[1]) || (Number(texto.match(/\(save (\d+)\)/i)?.[1]) || cd);
    const alcanza = porNivelDe(c.nombre);
    const subeHasta = alcanza ?? (uso.cargas === 1 ? subeTodo : undefined);
    const id = `ho-${slug(nombre)}${nivelRef ? `-${nivelRef}` : ''}`;
    if (r.some((h) => h.id === id)) return;
    r.push(habilidadDeConjuro(c, id, { nivel: Number(nivelRef) || undefined, cd: suya, ataque: golpe, subeHasta, uso: { ...uso, ...(alcanza ? { cargas: 1 } : {}) } }));
  };
  const cada = (grupo: unknown, uso: (n: number) => Partial<HabilidadObjeto> | null) => {
    for (const [k, l] of Object.entries((grupo ?? {}) as Record<string, string[]>)) {
      const u = uso(Number.parseInt(k, 10));
      if (u && Array.isArray(l)) l.forEach((ref) => poner(ref, u)); else falta = true;
    }
  };
  for (const [modo, grupo] of Object.entries(a)) {
    if (modo === 'will' && Array.isArray(grupo)) (grupo as string[]).forEach((ref) => poner(ref, {}));
    else if (modo === 'charges') cada(grupo, (n) => (n >= 1 && cargasMax && n <= cargasMax ? { cargas: n } : null));
    else if (modo === 'daily') cada(grupo, (n) => (n >= 1 ? { usosMax: n, recarga: 'Al amanecer' } : null));
    else if (modo === 'rest') cada(grupo, (n) => (n >= 1 ? { usosMax: n, recarga: 'Descanso corto' } : null));
    else if (modo === 'limited') cada(grupo, (n) => (n >= 1 ? { usosMax: n, recarga: 'Nunca' } : null));
    else falta = true;
  }
  return { habilidades: r.slice(0, MAX_HABILIDADES), falta: falta || r.length > MAX_HABILIDADES };
}

/** La CD y el ataque de un pergamino o un objeto que guarda un conjuro, por su nivel (DMG). */
const CD_NIVEL = [13, 13, 13, 15, 15, 17, 17, 18, 18, 19];

/** «Spell Scroll (3rd Level)», «Enspelled Armor (Level 2)», «Spellwrought Tattoo (Cantrip)»: el conjuro se elige al añadirlo. */
export function eligeConjuroDe(nombre: string): EligeConjuroMagico | undefined {
  const m = nombre.match(/^(Spell Scroll|Enspelled (?:Armor|Staff|Weapon)|Spellwrought Tattoo) \((?:(Cantrip)|Level (\d)|(\d)\w\w Level)\)$/);
  if (!m) return undefined;
  const nivel = m[2] ? 0 : Number(m[3] ?? m[4]);
  const cd = CD_NIVEL[nivel];
  const escuelas = m[1] === 'Enspelled Armor' ? ['Abjuración', 'Ilusión'] : m[1] === 'Enspelled Weapon' ? ['Conjuración', 'Adivinación', 'Evocación', 'Nigromancia', 'Transmutación'] : undefined;
  return { nivel, ...(escuelas ? { escuelas } : {}), cd, ataque: cd - 8, gasta: m[1].startsWith('Enspelled') ? 'carga' : 'objeto' };
}

/** Los manuales y tomos que suben una característica al leerlos: la subida se queda en la ficha, aunque el libro se vaya. */
function lecturaDe(nombre: string, texto: string): HabilidadObjeto[] {
  const m = /^(?:Manual|Tome) of\b/.test(nombre) && texto.match(/spend (\d+) hours over[^.]*your (strength|dexterity|constitution|intelligence|wisdom|charisma)(?: score)? increases by (\d+)/i);
  if (!m) return [];
  const [car, larga] = CAR_LARGA[m[2].toLowerCase()];
  return [{
    id: 'ho-leer', nombre, tipo: 'otro', coste: `${m[1]} horas de estudio`, mecanica: 'texto', usosMax: 1, recarga: 'Nunca sola (un siglo)',
    descripcion: `Al terminar de estudiarlo, tu ${larga} sube ${m[3]} para siempre (hasta un máximo de 30). Después el libro pierde su magia durante un siglo.`,
    paraSiempre: [{ objetivo: `car:${car}`, valor: Number(m[3]), hasta: 30 }],
  }];
}

// ── La entrada ────────────────────────────────────────────────────

/** Prendas que el nombre delata, además de las de `ranuraPorNombre`. */
const PRENDAS: [RegExp, TipoRanura][] = [
  [/\b(bracers?|bracelet)\b/i, 'brazales'], [/\b(gauntlets?|gloves?)\b/i, 'guantes'], [/\b(mantle|wings of flying|piwafwi|shroud)\b/i, 'capa'], [/\b(slippers|greaves|shoes)\b/i, 'botas'],
  [/\b(crown|circlet|headband|cap|goggles|mask|visor|lenses|eyes of|coronet|wreath)\b/i, 'cabeza'],
  [/\b(necklace|periapt|medallion|brooch|scarab|pendant|talisman|medal)\b/i, 'amuleto'],
];
const NO_SE_PONE = /spelljamming|citadel|wand sheath|guardian amulet|\bhorn\b|horseshoes|tattoo|figurine/i;

type Icono = EntradaObjeto['objeto']['icono'];
const ICONO: [RegExp, Icono][] = [
  [/\bbelt|girdle/i, 'amulet'], [/tattoo|needle/i, 'drop'], [/bag|haversack|pouch|quiver|satchel/i, 'bag'], [/ioun stone|gem\b|stone|pearl|\borb\b|crystal|shard/i, 'gem'],
  [/tome|manual|book|grimoire|codex|primer|deck|card/i, 'book'], [/lantern|candle|lamp|torch/i, 'torch'], [/bottle|flask|dust|\boil\b|ointment|decanter|jug|vial|glue|solvent/i, 'flask'],
  [/\bkey|chime|shackles|lock/i, 'key'], [/feather|figurine|statuette/i, 'fang'],
];
const ICONO_RANURA: Record<TipoRanura, Icono> = {
  cabeza: 'helm', capa: 'cloak', armadura: 'armor', guantes: 'gloves', botas: 'boots', amuleto: 'amulet', anillo: 'ring', cuerpoACuerpo: 'sword', distancia: 'bow',
};

const cod = (x: Con) => String(x.type ?? '').split('|')[0];

/** Entra en el compendio: es mágico. Lo de rareza «unknown» a secas no lo es (frutas, curiosidades). */
export const esMagico = (x: { rarity?: unknown }) => !!x.rarity && x.rarity !== 'none' && x.rarity !== 'unknown';

/** Quién puede sintonizarlo, al principio del texto: «Requires attunement by a wizard.» */
const sintonia = (x: Con) => (x.reqAttune === 'optional' ? 'Attunement is optional.' : typeof x.reqAttune === 'string' ? `Requires attunement ${limpiar(x.reqAttune)}.` : '');

/** «longsword|phb» → «Longsword». */
const tituloBase = (s: string) => s.split('|')[0].toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());

/** Un texto corto sin nada que se active: lo que dice ya está en los números. */
const soloNumeros = (t: string) => t.length < 400 && !/\baction\b|reaction|you can|charge|minute|hour/i.test(t);

/** De qué es una variante: del arma o la armadura, aunque también admita munición (Adamantine Weapon). */
const modeloDe = (bases: EntradaObjeto[]) => bases.find((b) => b.objeto.tipo !== 'municion') ?? bases[0];

export interface Variante { bases: string[]; forma: NonNullable<EntradaObjeto['forma']> }

export function magicoDe5e(x0: Con, ctx: CtxMagico, variante?: Variante): EntradaObjeto {
  // En 2014 los bastones vienen sin tipo, pero con su daño: se empuñan como un bastón de combate, igual que en 2024. Y
  // también las varas y varitas que son un arma (Wand of Orcus)
  const comoArma = { ...(x0.dmg1 && (!x0.type || x0.baseItem) && !['M', 'R'].includes(cod(x0)) ? { type: 'M' } : {}), ...(x0.staff && !x0.baseItem ? { baseItem: 'quarterstaff' } : {}) };
  const x = { ...x0, ...comoArma, entries: resolverTexto(x0.entries ?? [], x0, ctx) } as Con;
  const nombre = String(x.name).replace(/ \(\*\)$/, '');
  const cuerpo = aTexto(x.entries as never);
  const t = cod(x);
  const rareza: Rareza = RAREZA[String(x.rarity)] ?? 'poco común';

  // Las armas, armaduras y escudos con nombre propio salen con los números de los del equipo normal
  const conNumeros = !variante && ['M', 'R', 'LA', 'MA', 'HA', 'S'].includes(t) && !!tipoDe(x);
  const propio = conNumeros ? objetoDe5e(x, { nombreFuente: ctx.nombreFuente, maestrias: ctx.maestrias }) : undefined;
  const modelo = propio ?? (variante ? modeloDe(variante.bases.flatMap((id) => ctx.fichasBase.get(id) ?? [])) : undefined);
  const clase = t === 'P' ? 'pocion' : modelo?.clase === 'arma' ? 'arma' : modelo?.clase === 'armadura' ? 'armadura' : 'equipo';
  const municion = (!variante && t === 'A') || modelo?.objeto.tipo === 'municion';
  const consumible = t === 'P' || t === 'SC' || municion;
  const grupo = t === 'P' ? 'Poción' : municion ? 'Munición mágica' : x.staff ? 'Bastón' : cod(x0) === 'RD' ? 'Vara' : cod(x0) === 'WD' ? 'Varita' : clase === 'arma' ? 'Arma mágica' : modelo?.objeto.tipo === 'escudo' ? 'Escudo mágico'
    : clase === 'armadura' ? 'Armadura mágica' : t === 'RG' ? 'Anillo' : t === 'SC' ? 'Pergamino' : x.tattoo ? 'Tatuaje'
      : t === 'INS' ? 'Instrumento' : t === 'SCF' || variante ? 'Canalizador' : 'Objeto maravilloso';

  const { mods, falta: faltaMods } = t === 'P' ? { mods: [], falta: true } : modificadoresDe(x, cuerpo, clase === 'arma' || municion, clase === 'armadura');
  const cargas = consumible ? {} : cargasDe(x);
  const { habilidades: conjuros, falta: faltaHab } = consumible ? { habilidades: [], falta: !!x.attachedSpells } : habilidadesDe(x, cuerpo, ctx, cargas.cargasMax);
  const extras = clase === 'arma' ? danosExtraDe(cuerpo) : [];
  // Lo que el texto cuenta que se activa y 5etools no trae como dato. Una baraja lo hace carta a carta: se lee
  const eligeConjuro = eligeConjuroDe(nombre);
  const lectura = lecturaDe(nombre, cuerpo);
  const poderes = lectura.length ? lectura : consumible || eligeConjuro || /\bDeck\b/.test(nombre) ? [] : poderesDeTexto(cuerpo, { nombre: nombre.slice(0, 60), cargasMax: cargas.cargasMax, conConjuros: conjuros.length > 0, extras, dano: DANO });
  const habilidades = [...conjuros, ...poderes.filter((h) => !conjuros.some((c) => c.id === h.id || c.nombre === h.nombre))].slice(0, MAX_HABILIDADES);

  const ranura: TipoRanura | null = clase !== 'equipo' || municion ? null
    : t === 'RG' ? 'anillo' : !x.wondrous || NO_SE_PONE.test(nombre) ? null : PRENDAS.find(([re]) => re.test(nombre))?.[1] ?? ranuraPorNombre(nombre);
  // En una armadura, el bono mágico es a la CA: el de ataque que traiga (Demon Armor) no va ahí
  const bono = num((clase === 'armadura' ? x.bonusAc : x.bonusWeapon) ?? 0);
  const sintoniza = !!x.reqAttune && x.reqAttune !== 'optional';
  const nombreBase = typeof x.baseItem === 'string' ? tituloBase(x.baseItem) : undefined;
  const base = nombreBase ? ctx.fichasBase.get(`objeto:${slug(nombreBase)}${x.edicion === '2024' ? '-2024' : ''}`) ?? ctx.fichasBase.get(`objeto:${slug(nombreBase)}`) : undefined;
  const contiene = x.containerCapacity as { weightless?: boolean } | undefined;

  const objeto: EntradaObjeto['objeto'] = {
    ...propio?.objeto,
    nombre: nombre.slice(0, 80),
    icono: modelo?.objeto.icono ?? (t === 'P' ? 'potion' : t === 'SC' ? 'scroll' : t === 'RG' ? 'ring' : t === 'WD' || t === 'RD' || x.staff ? 'staff' : ranura ? ICONO_RANURA[ranura] : ICONO.find(([re]) => re.test(nombre))?.[1] ?? 'gem'),
    categoria: modelo?.objeto.categoria ?? (t === 'P' ? 'Pociones' : t === 'SC' ? 'Pergaminos' : municion ? 'Armas' : 'Varios'),
    tipo: modelo?.objeto.tipo ?? (t === 'P' ? 'pocion' : t === 'SC' ? 'pergamino' : municion ? 'municion' : ranura ? 'equipable' : 'varios'),
    rareza,
    pesoKg: x.weight ? Math.max(0.1, Math.round(Number(x.weight) * 4.5) / 10) : 0,
    valorPo: x.value ? Number(x.value) / 100 : Math.round(VALOR[rareza] / (consumible ? 2 : 1)),
    subtipo: grupo,
    ...(ranura ? { ranuraEquipo: ranura } : {}),
    ...(sintoniza ? { requiereSintonizacion: true } : {}),
    ...(x.curse ? { maldito: true } : {}),
    ...(bono && (clase !== 'equipo' || municion) ? { bonoMagico: bono } : {}),
    ...(clase === 'arma' && !x.bonusWeapon && x.bonusWeaponAttack ? { bonoAtaque: num(x.bonusWeaponAttack) } : {}),
    ...(clase === 'arma' && !x.bonusWeapon && x.bonusWeaponDamage ? { bonoDano: num(x.bonusWeaponDamage) } : {}),
    ...(clase === 'arma' && x.critThreshold ? { critico: Number(x.critThreshold) } : {}),
    ...(extras.length ? { danosExtra: extras } : {}),
    ...(mods.length ? { modificadores: mods } : {}),
    ...cargas,
    ...(habilidades.length ? { habilidades } : {}),
    ...(contiene && clase === 'equipo' ? { contenedor: contiene.weightless ? { magica: true } : {} } : {}),
    ...(clase === 'arma' && propio && nombreBase ? { armaBase: nombreBase } : {}),
  };
  // Sin ranura ni sintonía (una varita, una piedra): hace efecto con solo llevarlo encima
  if (clase === 'equipo' && !consumible && !ranura && !sintoniza && (mods.length || habilidades.length)) objeto.funcionaSinEquipar = true;
  const cura = t === 'P' ? cuerpo.match(/regain[^.]*?(\d+d\d+(?: ?\+ ?\d+)?) hit points/i) : null;
  if (cura) objeto.tiradaUso = { formula: cura[1].replace(/\s+/g, ''), efecto: 'curacion' };

  const imagen = ctx.imagen(String(x.name), x.source);
  const algo = !!(bono || mods.length || habilidades.length || extras.length || cargas.cargasMax || objeto.tiradaUso || objeto.critico || contiene || eligeConjuro);
  const sinRareza = RAREZA[String(x.rarity)] ? '' : x.rarity === 'varies' ? 'Rarity: varies.' : 'Rarity: unknown.';
  return {
    id: `${t === 'P' ? 'objeto' : 'magico'}:${slug(nombre.replace('+', 'mas '))}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: t === 'P' ? 'objeto' : 'magico', clase, grupo, nombre,
    descripcion: [[sinRareza, sintonia(x)].filter(Boolean).join(' '), cuerpo].filter(Boolean).join('\n\n'),
    wiki: `https://5e.tools/items.html#${encodeURIComponent(String(x.name).toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion: !algo ? 'texto' : !faltaMods && !faltaHab && soloNumeros(cuerpo) ? 'completa' : 'parcial',
    ...(propio?.maestria ? { maestria: propio.maestria } : {}),
    ...(imagen ?? base?.iconoUrl ? { iconoUrl: imagen ?? base?.iconoUrl } : {}),
    ...(variante ? { bases: variante.bases, forma: variante.forma } : {}),
    ...(eligeConjuro ? { eligeConjuro } : {}),
    objeto,
  };
}

// ── Las variantes ─────────────────────────────────────────────────

type Marca = Record<string, unknown>;
const sinF = (s: unknown) => String(typeof s === 'object' && s ? (s as { uid: string }).uid : s).split('|')[0].toLowerCase();

function cumple(b: Con, marca: Marca): boolean {
  return Object.entries(marca).every(([k, v]) => {
    const pide = ([] as unknown[]).concat(v);
    const tiene = ([] as unknown[]).concat(b[k] ?? []);
    return pide.some((y) => tiene.some((z) => (typeof y === 'string' ? sinF(y) === sinF(z) : y === z)));
  });
}

/** Los ids de las fichas base a las que se aplica una variante, de su misma edición (o de la otra si no hay). */
export function basesDe(v: { requires?: Marca[]; excludes?: Marca }, edicion: string, ctx: CtxMagico): string[] {
  const de = (ed: string) => [...new Set(ctx.bases.filter((b) => b.edicion === ed
    && (v.requires ?? []).some(({ source: _f, ...m }) => cumple(b, m))
    && !Object.entries(v.excludes ?? {}).some(([k, y]) => cumple(b, { [k]: y })),
  ).flatMap((b) => {
    const n = slug(String(b.name));
    // La munición suelta («Arrow») va con la ficha de su paquete («Arrows (20)»)
    return [n, `${n}s-20`, `${n}s-50`].map((q) => `objeto:${q}${ed === '2024' ? '-2024' : ''}`).filter((id) => ctx.fichasBase.has(id)).slice(0, 1);
  }))];
  const l = de(edicion);
  return l.length ? l : de(edicion === '2024' ? '2014' : '2024');
}

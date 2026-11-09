// Del formato de texto de 5etools al texto plano de la ficha. Los textos van en inglés, tal cual; solo se quitan
// las etiquetas `{@tipo contenido|fuente|texto}` dejando lo que 5etools enseñaría, y los bloques (`entries`,
// listas, tablas…) se convierten en párrafos. Además se sacan los datos que sirven para automatizar: dados de
// daño con su tipo, CD fijas y condiciones.

import { DANO_INGLES } from '../../src/domain/compendioEfectos';

const CAR_LARGO: Record<string, string> = {
  str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma',
};

/** En qué parte (contando desde 0) va el texto a mostrar de cada etiqueta, si la trae. */
const PARTE_TEXTO: Record<string, number> = {
  spell: 2, item: 2, creature: 2, condition: 2, disease: 2, status: 2, background: 2, race: 2, optfeature: 2, feat: 2,
  reward: 2, psionic: 2, object: 2, trap: 2, hazard: 2, deity: 2, variantrule: 2, vehicle: 2, action: 2, sense: 2,
  skill: 2, language: 2, table: 2, itemProperty: 2, itemMastery: 2, card: 2, deck: 2, cult: 2, boon: 2, charoption: 2,
  recipe: 2, legroup: 2, class: 2, facility: 2, quickref: 4, subclass: 4, classFeature: 4, subclassFeature: 6,
  dice: 1, damage: 1, autodice: 1, hit: 1, d20: 1,
};

const FIJAS: Record<string, string> = {
  h: 'Hit: ', m: 'Miss: ', actSaveFail: 'Failure:', actSaveSuccess: 'Success:', actSaveSuccessOrFail: 'Failure or Success:',
  actTrigger: 'Trigger:', actResponse: 'Response:', hom: 'Hit or Miss: ',
};

const ATAQUES: Record<string, string> = {
  mw: 'Melee Weapon Attack:', rw: 'Ranged Weapon Attack:', 'mw,rw': 'Melee or Ranged Weapon Attack:', ms: 'Melee Spell Attack:',
  rs: 'Ranged Spell Attack:', 'ms,rs': 'Melee or Ranged Spell Attack:', m: 'Melee Attack Roll:', r: 'Ranged Attack Roll:', 'm,r': 'Melee or Ranged Attack Roll:',
};

const conSigno = (n: string) => (/^[+-]/.test(n.trim()) ? n.trim() : `+${n.trim()}`);

function una(tag: string, cuerpo: string): string {
  const partes = cuerpo.split('|');
  const texto = (i: number) => (partes[i]?.trim() ? partes[i] : partes[0]);
  switch (tag) {
    case 'b': case 'bold': case 'i': case 'italic': case 'u': case 'underline': case 's': case 'strike': case 'note': case 'sup': case 'sub':
    case 'code': case 'kbd': case 'tip': case 'style': case 'font': case 'color': case 'highlight': case 'help': case 'unit':
      return partes[0];
    case 'dc': return `DC ${texto(1)}`;
    case 'dcYourSpellSave': return partes[0]?.trim() ? partes[0] : 'your spell save DC';
    case 'hit': case 'd20': return partes[1]?.trim() ? partes[1] : conSigno(partes[0]);
    case 'chance': return partes[1]?.trim() ? partes[1] : `${partes[0]} percent`;
    case 'recharge': return `(Recharge ${partes[0] ? `${partes[0]}–6` : '6'})`;
    case 'scaledamage': case 'scaledice': return partes[2] ?? partes[0];
    case 'atk': case 'atkr': return ATAQUES[partes[0]] ?? partes[0];
    case 'actSave': return `${CAR_LARGO[partes[0]] ?? partes[0]} Saving Throw:`;
    case 'coinflip': return partes[0] || 'flip a coin';
    default:
      if (tag in FIJAS) return FIJAS[tag];
      return texto(PARTE_TEXTO[tag] ?? 99);
  }
}

/** Quita las etiquetas, empezando por las de dentro: `{@b {@spell fireball}}` → «fireball». */
export function limpiar(s: string): string {
  let antes: string;
  let out = s;
  do {
    antes = out;
    out = out.replace(/\{@(\w+)(?: ([^{}]*))?\}/g, (_m, tag: string, cuerpo = '') => una(tag, cuerpo));
  } while (out !== antes);
  return out;
}

// ── Bloques ───────────────────────────────────────────────────────

type Bloque = string | { type?: string; [k: string]: unknown };

/** Para los bloques que solo hacen referencia a otra cosa (`refClassFeature`), dice cómo se llama o su texto. */
export type ResolverRef = (tipo: string, ref: string) => string | null;

// «Skill Proficiencies:» ya trae su puntuación: no se le añade otro punto
const conNombre = (nombre: unknown, cuerpo: string) => {
  if (!nombre) return cuerpo;
  const n = limpiar(String(nombre));
  return `${n}${/[.:!?]$/.test(n) ? '' : '.'} ${cuerpo}`.trim();
};

function celda(c: unknown): string {
  if (c && typeof c === 'object' && (c as { type?: string }).type === 'cell') {
    const r = (c as { roll?: { exact?: number; min?: number; max?: number; pad?: boolean } }).roll;
    if (r) return r.exact != null ? String(r.exact) : `${r.min}–${r.max}`;
    return parrafos((c as { entry?: Bloque }).entry ?? '', () => null).join(' ');
  }
  return parrafos(c as Bloque, () => null).join(' ');
}

function parrafos(b: Bloque | Bloque[] | undefined, ref: ResolverRef): string[] {
  if (b == null) return [];
  if (Array.isArray(b)) return b.flatMap((x) => parrafos(x, ref));
  if (typeof b === 'string') return [limpiar(b)];
  if (typeof b !== 'object') return [String(b)];
  const hijos = () => parrafos((b.entries ?? b.items) as Bloque[], ref);
  switch (b.type) {
    case 'entries': case 'section': case 'inset': case 'insetReadaloud': case 'variant': case 'variantInner': case 'variantSub':
    case 'quote': case 'options': case 'inline': case 'inlineBlock': case undefined: {
      const h = b.type === 'inline' || b.type === 'inlineBlock' ? [hijos().join('')] : hijos();
      if (b.type === 'quote' && b.by) h.push(`— ${limpiar(String(b.by))}`);
      if (!b.name) return h;
      return h.length ? [conNombre(b.name, h[0]), ...h.slice(1)] : [limpiar(String(b.name))];
    }
    case 'list': {
      const items = (b.items as Bloque[] | undefined) ?? [];
      return [items.map((it) => `• ${parrafos(it, ref).join(' ')}`).join('\n')];
    }
    case 'item': case 'itemSub': case 'itemSpell': {
      const cuerpo = b.entry != null ? parrafos(b.entry as Bloque, ref) : parrafos(b.entries as Bloque[], ref);
      return [conNombre(b.name, cuerpo.join(' '))];
    }
    case 'table': {
      const filas: string[] = [];
      if (b.caption) filas.push(limpiar(String(b.caption)));
      if (Array.isArray(b.colLabels)) filas.push((b.colLabels as unknown[]).map((c) => limpiar(String(c))).join(' | '));
      for (const f of (b.rows as unknown[][] | undefined) ?? []) {
        const celdas = Array.isArray(f) ? f : ((f as { row?: unknown[] }).row ?? []);
        filas.push(celdas.map(celda).join(' | '));
      }
      return [filas.join('\n')];
    }
    case 'tableGroup': return parrafos(b.tables as Bloque[], ref);
    case 'abilityDc': return [`${limpiar(String(b.name))} save DC = 8 + your proficiency bonus + your ${(b.attributes as string[]).map((a) => CAR_LARGO[a]).join(' or ')} modifier`];
    case 'abilityAttackMod': return [`${limpiar(String(b.name))} attack modifier = your proficiency bonus + your ${(b.attributes as string[]).map((a) => CAR_LARGO[a]).join(' or ')} modifier`];
    case 'abilityGeneric': return [limpiar(String(b.text ?? ''))];
    case 'refClassFeature': case 'refSubclassFeature': case 'refOptionalfeature': case 'refFeat': {
      const clave = String(b.classFeature ?? b.subclassFeature ?? b.optionalfeature ?? b.feat ?? '');
      const r = ref(b.type, clave);
      return r == null ? [clave.split('|')[0]] : r ? [r] : [];
    }
    case 'dice': return [((b.toRoll as { number: number; faces: number }[] | undefined) ?? []).map((d) => `${d.number}d${d.faces}`).join(' + ')];
    case 'bonus': return [conSigno(String(b.value))];
    case 'bonusSpeed': return [`${conSigno(String(b.value))} ft.`];
    case 'link': return [limpiar(String(b.text ?? ''))];
    case 'cell': return [celda(b)];
    case 'hr': case 'image': case 'gallery': case 'statblock': case 'statblockInline': case 'flowchart': case 'flowBlock': return [];
    default: return hijos();
  }
}

/** Los bloques de una entrada como texto plano: un párrafo por línea en blanco. */
export function aTexto(b: Bloque | Bloque[] | undefined, ref: ResolverRef = () => null): string {
  return parrafos(b, ref).map((p) => p.trim()).filter(Boolean).join('\n\n');
}

// ── Datos para automatizar ────────────────────────────────────────

/** Un tipo de daño en inglés («fire») → el de la app («fuego»); undefined si no lo es. */
export const tipoDano = (s: string | undefined) => (s ? DANO_INGLES[s.toLowerCase()] : undefined);

/** Las fórmulas de `{@damage}` de un texto crudo, con el tipo de daño que las sigue («{@damage 8d6} fire damage»). */
export function danosDe(crudo: string): { formula: string; tipo?: string }[] {
  const out: { formula: string; tipo?: string }[] = [];
  for (const m of crudo.matchAll(/\{@damage ([^}|]+)[^}]*\}\s*(\w+)?/g)) {
    out.push({ formula: m[1].replace(/\s+/g, ''), ...(tipoDano(m[2]) ? { tipo: tipoDano(m[2]) } : {}) });
  }
  return out;
}

/** CD fijas de un texto crudo (`{@dc 15}`). */
export const cdsDe = (crudo: string) => [...crudo.matchAll(/\{@dc (\d+)/g)].map((m) => Number(m[1]));

/** Condiciones nombradas en un texto crudo (`{@condition prone}`), en minúsculas y sin repetir. */
export const condicionesDe = (crudo: string) => [...new Set([...crudo.matchAll(/\{@condition ([^}|]+)/g)].map((m) => m[1].trim().toLowerCase()))];

/** Todo el texto crudo de unos bloques (para buscar etiquetas sin perder ninguna). */
export const crudoDe = (b: unknown): string => JSON.stringify(b ?? '');

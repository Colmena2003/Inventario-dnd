// Un conjuro de 5etools → una entrada del compendio. Lo mecánico sale de los datos estructurados de 5etools
// (nivel, escuela, tiempo, alcance, duración, salvación, ataque, daño, escalado) y del texto con etiquetas
// (`{@damage 8d6}`, `{@scaledamage 8d6|3-9|1d6}`). Encima se aplica la ficha de lanzamiento curada a mano
// (scripts/bg3/lanzamientos.ts, con los valores del PHB de 2014): en 2014 siempre, y en 2024 solo si la versión
// nueva tira lo mismo que la antigua (`firma`); si no, queda la automática y sale en el informe para revisarla.

import { leerAlcance } from '../../src/domain/alcances';
import type { EntradaConjuro } from '../../src/domain/compendio';
import { CAR_INGLES, CLASE_INGLES, ESCUELA_INGLES, type Automatizacion } from '../../src/domain/compendioEfectos';
import { CASEROS, parsearFormula } from '../../src/domain/dados';
import type { Edicion } from '../../src/domain/ediciones';
import type { DatosConjuro, Duracion, ObjetivosConjuro, SalvacionHab, TiradaHab, TipoConjuro } from '../../src/domain/tipos';
import type { FichaLanzamiento } from '../bg3/lanzamientos';
import type { Con, ListaConjuro } from './cargar';
import { aTexto, condicionesDe, crudoDe, tipoDano } from './texto';

const ESCUELA: Record<string, string> = {
  A: 'abjuration', C: 'conjuration', D: 'divination', E: 'enchantment', V: 'evocation', I: 'illusion', N: 'necromancy', T: 'transmutation',
};

const CLASE_ES: Record<string, string> = { ...CLASE_INGLES, artificer: 'Artífice' };

export const CONDICION_ES: Record<string, string> = {
  blinded: 'cegado', charmed: 'hechizado', deafened: 'ensordecido', frightened: 'asustado', grappled: 'agarrado', incapacitated: 'incapacitado',
  invisible: 'invisible', paralyzed: 'paralizado', petrified: 'petrificado', poisoned: 'envenenado', prone: 'derribado', restrained: 'apresado',
  stunned: 'aturdido', unconscious: 'inconsciente', exhaustion: 'agotamiento',
};

/** Nombres de bg3.wiki que no son los del manual. Los que no tienen pareja (Bursting Sinew…) son solo del juego. */
export const NOMBRE_BG3: Record<string, string> = {
  'Shield (spell)': 'Shield', 'Bane (spell)': 'Bane', 'Resistance (Cantrip)': 'Resistance', 'Darkvision (spell)': 'Darkvision',
  'Invisibility (spell)': 'Invisibility', 'Armour of Agathys': 'Armor of Agathys', 'Colour Spray': 'Color Spray', 'Divine Favour': 'Divine Favor',
  'Mage Armour': 'Mage Armor', 'Bone Chill': 'Chill Touch', 'Enhance Leap': 'Jump', Blindness: 'Blindness/Deafness',
  'Conjure Minor Elemental': 'Conjure Minor Elementals', 'Conjure Woodland Being': 'Conjure Woodland Beings',
};

export const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

// ── Piezas ────────────────────────────────────────────────────────

/** Las distancias van en pies, como en el manual; las largas, en millas. */
export const distancia = (n: number, unidad: 'feet' | 'miles' | string) =>
  (unidad === 'miles' ? `${n} ${n === 1 ? 'milla' : 'millas'}` : `${n} pies`);

const FORMA: Record<string, string> = {
  emanation: 'emanación', line: 'línea', cone: 'cono', radius: 'radio', sphere: 'esfera', hemisphere: 'semiesfera', cube: 'cubo',
};

export function alcanceDe(r: { type: string; distance?: { type: string; amount?: number } }): string | undefined {
  const d = r.distance;
  if (r.type === 'special') return 'Especial';
  if (!d) return undefined;
  if (d.type === 'self') return 'Personal';
  if (d.type === 'touch') return 'Toque';
  if (d.type === 'sight') return 'Vista';
  if (d.type === 'unlimited') return 'Ilimitado';
  const medida = distancia(d.amount ?? 0, d.type);
  // Emanaciones, conos y líneas salen de quien lanza: «Personal (cono de 15 pies)».
  return r.type === 'point' ? medida : `Personal (${FORMA[r.type] ?? r.type} de ${medida})`;
}

type Tiempo = { number: number; unit: string; condition?: string };

const UNIDAD: Record<string, [string, string]> = { minute: ['minuto', 'minutos'], hour: ['hora', 'horas'], round: ['asalto', 'asaltos'] };

export function costeDe(time: Tiempo[], nivel: number): string {
  const t = time[0];
  const base = t.unit === 'action' ? 'Acción' : t.unit === 'bonus' ? 'Acción adicional' : t.unit === 'reaction' ? 'Reacción'
    : `${t.number} ${UNIDAD[t.unit]?.[t.number === 1 ? 0 : 1] ?? t.unit}`;
  return nivel ? `${base} · Nivel ${nivel}` : base;
}

type DuracionCruda = { type: string; duration?: { type: string; amount: number }; concentration?: boolean };

const SEGUNDOS: Record<string, number> = { round: 6, minute: 60, hour: 3600, day: 86400 };

export function duracionDe(d: DuracionCruda[]): Duracion | undefined {
  const x = d[0];
  if (x?.type === 'timed' && x.duration && SEGUNDOS[x.duration.type]) return { tipo: 'tiempo', segundos: x.duration.amount * SEGUNDOS[x.duration.type] };
  if (x?.type === 'permanent') return { tipo: 'indefinida' };
  return undefined;
}

const UNIDAD_DUR: Record<string, [string, string]> = { ...UNIDAD, day: ['día', 'días'] };
const FIN: Record<string, string> = { dispel: 'se disipe', trigger: 'se active' };

/** La duración como la pone el manual, en español: «Instantánea», «Hasta 1 minuto», «Hasta que se disipe». */
export function duracionTextoDe(d: DuracionCruda[]): string {
  const una = (x: DuracionCruda & { ends?: string[]; duration?: { upTo?: boolean } }): string => {
    if (x.type === 'instant') return 'Instantánea';
    if (x.type === 'special') return 'Especial';
    if (x.type === 'permanent') {
      const fines = (x.ends ?? []).map((e) => FIN[e] ?? e);
      return fines.length ? `Hasta que ${fines.join(' o ')}` : 'Permanente';
    }
    if (x.type === 'timed' && x.duration) {
      const n = x.duration.amount;
      const u = UNIDAD_DUR[x.duration.type]?.[n === 1 ? 0 : 1] ?? x.duration.type;
      return `${x.duration.upTo || x.concentration ? 'Hasta ' : ''}${n} ${u}`;
    }
    return 'Especial';
  };
  const partes = [...new Set(d.map(una))];
  return partes.map((p, i) => (i ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join(' o ');
}

/** Las clases que lo tienen en su lista (y en las listas ampliadas del Tasha's), de la misma edición si las hay. */
export function clasesDe(lista: ListaConjuro | undefined, edicion: Edicion, edicionDe: (src: string) => Edicion | null): string[] {
  if (!lista) return [];
  const de = (m: Record<string, Record<string, unknown>> | undefined) => Object.entries(m ?? {}).flatMap(([src, cs]) => Object.keys(cs).map((c) => [src, c] as const));
  const todas = [...de(lista.class), ...de(lista.classVariant as never)].filter(([src]) => edicionDe(src) != null);
  const mias = todas.filter(([src]) => edicionDe(src) === edicion);
  const nombres = (mias.length ? mias : todas).map(([, c]) => CLASE_ES[c.toLowerCase()]).filter(Boolean);
  return [...new Set(nombres)].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Lo que tira y escala el conjuro, en bruto, para comparar la versión de 2014 con la de 2024. */
export function firma(x: Con): string {
  const crudo = crudoDe([x.entries, x.entriesHigherLevel]);
  const dados = [...crudo.matchAll(/\{@(?:damage|dice|scaledamage|scaledice) ([^}]+)\}/g)].map((m) => m[1].replace(/\s+/g, '')).sort();
  const truco = ([] as { scaling: Record<string, string> }[]).concat((x.scalingLevelDice as never) ?? []).map((s) => Object.values(s.scaling).join(','));
  const conc = (x.duration as DuracionCruda[]).some((d) => d.concentration);
  return JSON.stringify([x.level, x.savingThrow ?? [], x.spellAttack ?? [], conc, [...new Set(dados)], truco, x.conditionInflict ?? []]);
}

// ── Conversión ────────────────────────────────────────────────────

export interface Contexto {
  listas: Record<string, Record<string, ListaConjuro>>;
  edicionDe: (src: string) => Edicion | null;
  nombreFuente: (src: string) => string;
  /** Ficha curada a mano para este conjuro, si la hay y vale para esta versión. */
  curada?: FichaLanzamiento;
  /** Lo que hereda de la ficha de bg3.wiki que sustituye: su id (para no romper las fichas) y su icono. */
  previo?: { id?: string; iconoUrl?: string; iconoArchivo?: string };
}

const CUANTOS = /\b(?:up to|choose) (one|two|three|four|five|six|seven|eight|nine|ten|twelve) (?:creatures|targets|willing creatures)/i;
const NUMEROS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };

type EscalaTruco = { scaling: Record<string, string>; label?: string };

/** El texto crudo sin más etiquetas que las de dados: «regains {@variantrule Hit Points|XPHB} equal to {@dice 2d8}». */
const soloDados = (crudo: string) => crudo.replace(/\{@(?!damage |dice |scaledamage |scaledice )\w+ ([^{}|]*)[^{}]*\}/g, '$1');

function tiradasAuto(x: Con, crudoConTodo: string): { tiradas: TiradaHab[]; curacion: boolean } {
  const crudo = soloDados(crudoConTodo);
  const tiradas: TiradaHab[] = [];
  if ((x.spellAttack as string[] | undefined)?.length) tiradas.push({ tipo: 'ataque', formula: '1d20', bonoConjuros: true });
  const curacion = ((x.miscTags as string[] | undefined) ?? []).includes('HL') && !(x.damageInflict as string[] | undefined)?.length;
  const truco = x.scalingLevelDice as EscalaTruco | EscalaTruco[] | undefined;
  if (truco) {
    const primero = Array.isArray(truco) ? truco[0] : truco;
    const tipo = tipoDano(primero.label?.split(' ')[0]) ?? tipoDano((x.damageInflict as string[] | undefined)?.[0]);
    const primerNivel = Object.keys(primero.scaling).map(Number).sort((a, b) => a - b)[0];
    // Algunos trucos solo traen la tabla de dados en el texto (`{@damage}`) con otra forma: entonces se usa esa.
    const formula = primero.scaling[primerNivel]?.replace(/\s+/g, '').replace(/\{@\w+ ([^}|]+)[^}]*\}/g, '$1');
    if (formula) tiradas.push({ tipo: curacion ? 'curacion' : 'dano', formula, ...(tipo ? { etiqueta: tipo } : {}) });
    return { tiradas, curacion };
  }
  if (curacion) {
    const m = crudo.match(/regains? (?:a number of )?hit points equal to \{@dice ([^}|]+)[^}]*\}(\s*\+\s*your spellcasting ability modifier| plus your spellcasting ability modifier)?/i);
    if (m) tiradas.push({ tipo: 'curacion', formula: m[1].replace(/\s+/g, ''), ...(m[2] ? { modConjuros: true } : {}) });
    return { tiradas, curacion };
  }
  const vistos = new Set<string>();
  for (const m of crudo.matchAll(/\{@damage ([^}|]+)[^}]*\}\s*(\w+)?/g)) {
    const formula = m[1].replace(/\s+/g, '');
    const tipo = tipoDano(m[2]);
    const clave = `${formula} ${tipo}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    tiradas.push({ tipo: 'dano', formula, ...(tipo ? { etiqueta: tipo } : {}) });
    if (vistos.size >= 2) break;
  }
  return { tiradas, curacion };
}

/** Señales de que el conjuro hace algo más que su daño: desventajas, velocidad, empujones… */
const OTRO_EFECTO = /\b(disadvantage|advantage|can't|speed|pushed|pulled|moved|knocked|until the start|until the end|repeats? the save|each of (?:its|your) turns|later turns)\b/i;

/** Lo que la app no hace sola, contado en una línea para la tarjeta. */
function pendienteAuto(x: Con, hay: boolean, texto: string, tipo: TipoConjuro): string | undefined {
  const c = condicionesDe(crudoDe(x.entries)).map((k) => CONDICION_ES[k]).filter(Boolean);
  const misc = new Set((x.miscTags as string[] | undefined) ?? []);
  const partes: string[] = [];
  if (c.length) partes.push(`Puede dejar ${c.join(', ')}`);
  if (misc.has('SMN')) partes.push('Convoca criaturas');
  if (misc.has('THP')) partes.push('Da PV temporales');
  if (misc.has('MAC')) partes.push('Cambia la CA');
  if (misc.has('FMV')) partes.push('Mueve a la fuerza');
  if (misc.has('TP')) partes.push('Teletransporta');
  if (misc.has('DFT')) partes.push('Crea terreno difícil');
  if (misc.has('ADV')) partes.push('Da ventaja o desventaja');
  if (partes.length) return `${partes.join('. ')}: los detalles, en el texto`;
  if (!hay) return 'Lo que hace está en el texto';
  if (tipo === 'control') return 'Lo que pasa si falla está en el texto';
  return OTRO_EFECTO.test(texto) ? 'Tiene otro efecto además del daño: está en el texto' : undefined;
}

function objetivosAuto(x: Con, tipo: TipoConjuro, texto: string): ObjetivosConjuro {
  const area = ((x.areaTags as string[] | undefined) ?? []).filter((a) => !['ST', 'MT'].includes(a));
  const rango = x.range as { type: string; distance?: { type: string } };
  const escala = /additional (?:creature|target)s?\b[^.]*for each (?:spell )?slot level/i.test(crudoDe(x.entriesHigherLevel)) ? { escala: { suma: 1 } } : {};
  const base = NUMEROS[texto.match(CUANTOS)?.[1]?.toLowerCase() ?? ''] ?? 1;
  if (tipo === 'curacion' || tipo === 'mejora') return { tipo: 'aliado', base, ...escala };
  if (area.length) return { tipo: 'punto', base: 1 };
  // Los castigos son «Personal» pero el daño va al que golpeas.
  if (rango.distance?.type === 'self' && rango.type === 'point') return tipo === 'dano' ? { tipo: 'enemigo', base: 1 } : { tipo: 'yo', base: 1 };
  if (tipo === 'utilidad') return { tipo: rango.distance?.type === 'touch' ? 'aliado' : 'punto', base: 1 };
  return { tipo: 'enemigo', base, ...escala };
}

export function conjuroDe5e(x: Con, ctx: Contexto): EntradaConjuro {
  const nivel = x.level as number;
  const crudo = crudoDe(x.entries);
  const texto = aTexto(x.entries as never);
  const superior = aTexto(x.entriesHigherLevel as never);
  const dur = x.duration as DuracionCruda[];
  const meta = x.meta as { ritual?: boolean } | undefined;
  const comp = x.components as { v?: boolean; s?: boolean; m?: boolean | string | { text: string } } | undefined;
  const material = typeof comp?.m === 'string' ? comp.m : typeof comp?.m === 'object' ? comp.m.text : undefined;
  const concentracion = dur.some((d) => d.concentration);

  const { tiradas, curacion } = tiradasAuto(x, crudo);
  const salvCar = CAR_INGLES[String((x.savingThrow as string[] | undefined)?.[0] ?? '').slice(0, 3)];
  const salvacion: SalvacionHab | undefined = salvCar
    ? { car: salvCar, cdConjuros: true, exito: /half as much damage|half damage/i.test(texto) ? 'mitad de daño' : 'no le afecta' }
    : undefined;
  const tipoAuto: TipoConjuro = curacion ? 'curacion' : tiradas.some((t) => t.tipo === 'dano') ? 'dano' : salvacion ? 'control' : 'utilidad';
  const escalaSup = crudoDe(x.entriesHigherLevel).match(/\{@scale(?:damage|dice) [^|}]+\|[^|}]+\|([^|}]+)/);
  const duracion = duracionDe(dur);

  const conjuro: DatosConjuro = {
    nivel, escuela: ESCUELA_INGLES[ESCUELA[x.school as string]],
    ...(concentracion ? { concentracion: true } : {}),
    ...(escalaSup && nivel > 0 ? { porNivel: escalaSup[1].replace(/\s+/g, '') } : {}),
    ...(x.scalingLevelDice ? { escalaTruco: true } : {}),
    tipo: tipoAuto,
    objetivos: objetivosAuto(x, tipoAuto, texto),
    ...(duracion && (concentracion || tipoAuto === 'control') ? { duracion } : {}),
    ...(comp ? { componentes: { ...(comp.v ? { v: true } : {}), ...(comp.s ? { s: true } : {}), ...(comp.m ? { m: true } : {}), ...(material ? { material: aTexto(material) } : {}) } } : {}),
    ...(meta?.ritual ? { ritual: true } : {}),
  };
  const pend = pendienteAuto(x, tiradas.length > 0 || !!salvacion, texto, tipoAuto);
  if (pend) conjuro.pendiente = pend;

  let finales = tiradas;
  let salv = salvacion;
  let mecanica: EntradaConjuro['mecanica'] | undefined;
  const f = ctx.curada;
  if (f) {
    const { tiradas: t, salvacion: s, mecanica: m, coste: _c, alcance: _a, efecto, ...datos } = f;
    Object.assign(conjuro, datos);
    if (efecto) conjuro.efecto = { nombre: x.name, ...efecto };
    if (!datos.pendiente) delete conjuro.pendiente;
    if (conjuro.concentracion === false) delete conjuro.concentracion;
    if (conjuro.escalaTruco === false) delete conjuro.escalaTruco;
    if (t) finales = t;
    if (s === null) salv = undefined; else if (s) salv = s;
    mecanica = m;
  }
  // Fuera lo que no se puede tirar (Green-Flame Blade escribe «{{spellcasting_mod}}» como daño).
  finales = finales.filter((t) => parsearFormula(t.formula, CASEROS));
  // Una salvación no lleva tirada de ataque (validarHabilidad): si la curada da salvación, manda; si no, el ataque.
  if (salv && finales.some((t) => t.tipo === 'ataque')) {
    if (f?.salvacion) finales = finales.filter((t) => t.tipo !== 'ataque'); else salv = undefined;
  }
  mecanica ??= salv ? 'salvacion' : finales.length ? 'tirada' : 'texto';
  const automatico = finales.length > 0 || !!salv || !!conjuro.efecto || !!conjuro.curaFija || !!conjuro.quita || !!conjuro.estabiliza;
  // Un conjuro de utilidad curado sin nada que aplicar: su resumen ya es todo lo que hace
  const soloResumen = !!f && conjuro.tipo === 'utilidad' && !automatico;
  const automatizacion: Automatizacion = soloResumen ? 'completa' : !automatico ? 'texto' : conjuro.pendiente ? 'parcial' : 'completa';
  const alcance = alcanceDe(x.range as never);
  const descripcion = [texto, superior].filter(Boolean).join('\n\n');
  // El alcance y el área con número (A2.7): se guardan ya leídos
  const alcancePies = leerAlcance(alcance, descripcion);

  return {
    id: ctx.previo?.id ?? `conjuro:${slug(x.name)}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: 'conjuro', nombre: x.name,
    descripcion,
    wiki: `https://5e.tools/spells.html#${encodeURIComponent(x.name.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion,
    ...(ctx.previo?.iconoUrl ? { iconoUrl: ctx.previo.iconoUrl } : {}), ...(ctx.previo?.iconoArchivo ? { iconoArchivo: ctx.previo.iconoArchivo } : {}),
    coste: costeDe(x.time as Tiempo[], nivel),
    ...(alcance ? { alcance } : {}),
    alcancePies,
    duracionTexto: duracionTextoDe(dur),
    clases: clasesDe(ctx.listas[x.source.toLowerCase()]?.[x.name.toLowerCase()], x.edicion, ctx.edicionDe),
    conjuro, mecanica,
    ...(finales.length ? { tiradas: finales } : {}),
    ...(salv ? { salvacion: salv } : {}),
  };
}

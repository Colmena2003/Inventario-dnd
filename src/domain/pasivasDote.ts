// Las dotes que hacen efecto sin pulsar nada: lo que cambia la hoja (Actor, Dragon Hide, Dual Wielder…), lo que da estar
// ensangrentado, las resistencias que ignora su daño, lo que hacen con los dados (Elemental Adept, Healer, Durable…) y lo que
// quitan al daño que recibe (Heavy Armor Master). Cada número está leído del compendio de su edición. Se reconocen por el
// nombre en inglés, así que valen también para las dotes que ya estuvieran en la ficha. Lo que se pulsa está en
// efectosOrigen.ts; lo que cambia una tirada ya hecha, en respuestasRasgo.ts y atajosTirada.ts.

import { tipoDano } from './actor';
import type { AjusteDados } from './dados';
import { marcaMayor } from './conjurosDeDote';
import { edicionPj, type Edicion } from './ediciones';
import { edicionDeRasgo } from './iniciativaRasgos';
import { caracteristica, modsPersonaje, type ModActivo } from './efectos';
import { desventaja, nota, ventaja } from './piezasRasgo';
import { bonoCompetencia, equipadoEn, modificador, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, Estado, HabilidadPj, Modificador, Objeto, Personaje } from './tipos';

type ConRasgos = Pick<Personaje, 'habilidades' | 'efectos'>;

const esDote = (h: Pick<HabilidadPj, 'tipo' | 'conjuro' | 'compendioId'>) => !h.conjuro && (h.tipo === 'dote' || !!h.compendioId?.startsWith('dote:'));
/** Su dote con ese nombre (en inglés, como en el compendio), si la tiene. */
export const doteDe = (p: ConRasgos, nombre: RegExp): HabilidadPj | undefined => p.habilidades?.find((h) => esDote(h) && nombre.test(norm(h.nombre)));

const FISICO = ['contundente', 'perforante', 'cortante'];
const MENOS_FUERZA = [...FISICO, 'ácido', 'frío', 'fuego', 'relámpago', 'trueno', 'veneno', 'necrótico', 'radiante', 'psíquico'];
const resiste = (tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));

// ── Siempre puestas ──────────────────────────────────────────────────

interface Contexto {
  /** Lo que lleva en las manos. */
  manos: [Objeto | undefined, Objeto | undefined];
  pb: number;
}
interface Pasiva { nombre: RegExp; ed?: Edicion; mods: (x: Contexto) => Modificador[] }

const CIMITARRA_DOBLE = /double-bladed scimitar|cimitarra (?:de )?doble(?: hoja| filo)?/;
export const esCimitarraDoble = (o: Pick<Objeto, 'nombre'> | undefined) => !!o && CIMITARRA_DOBLE.test(norm(o.nombre));
const esArmaCac = (o: Objeto | undefined) => !!o?.dado && o.tipo !== 'escudo' && !o.propiedades?.includes('municion');

const PASIVAS: Pasiva[] = [
  { nombre: /^actor$/, mods: () => [ventaja('Engaño e Interpretación para hacerse pasar por otra persona')] },
  { nombre: /^athlete$/, ed: '2014', mods: () => [nota('Trepar no le cuesta movimiento de más; salta con carrerilla tras solo 5 pies')] },
  { nombre: /^athlete$/, ed: '2024', mods: () => [{ objetivo: 'vel:trepar', texto: 'caminar' }, nota('Salta con carrerilla tras solo 5 pies')] },
  // «You can calculate your AC as 13 + your Dexterity modifier. You can use a shield and still gain this benefit»
  { nombre: /^dragon hide$/, mods: () => [{ objetivo: 'caBase', valor: 13, sumaCar: 'des' }] },
  // «+1 bonus to AC while you are wielding a separate melee weapon in each hand» (en 2024 ya no lo da)
  { nombre: /^dual wielder$/, ed: '2014', mods: ({ manos }) => (manos.every(esArmaCac) ? [{ objetivo: 'ca', valor: 1 }] : []) },
  { nombre: /^infernal constitution$/, mods: () => [ventaja('salvaciones contra Envenenado')] },
  { nombre: /^squat nimbleness$/, mods: () => [{ objetivo: 'vel:caminar', valor: 5 }, ventaja('Atletismo y Acrobacias para soltarse de un agarre')] },
  { nombre: /^mark of passage$/, mods: () => [{ objetivo: 'vel:caminar', valor: 5 }] },
  { nombre: /^revenant blade$/, mods: ({ manos }) => (esCimitarraDoble(manos[0]) && !manos[1] ? [{ objetivo: 'ca', valor: 1 }] : []) },
  { nombre: /^telepathic$/, mods: () => [nota('Telepatía a 60 pies con quien vea (no puede contestarle)')] },
  { nombre: /^boon of communication$/, mods: () => [nota('Telepatía a 120 pies; entiende cualquier idioma que oiga, vea signar o lea'), nota('Sin desventaja al influir en criaturas hostiles')] },
  { nombre: /^touch of death$/, mods: () => [desventaja('salvaciones de muerte', 'salv:muerte')] },
  { nombre: /^skulker$/, ed: '2024', mods: () => [ventaja('Sigilo para Esconderse en combate'), nota('Fallar un ataque escondido no delata dónde está')] },
  { nombre: /^mounted combatant$/, ed: '2024', mods: () => [nota('Montado: ventaja contra quien esté a 5 pies de la montura y sea más pequeño que ella; puede desviar a sí mismo los golpes a la montura'), nota('La montura no recibe daño si supera una salvación de DES de mitad de daño, y solo la mitad si falla')] },
];

/** «While you are Bloodied»: con la mitad de sus PV o menos. */
const ENSANGRENTADO: Pasiva[] = [
  { nombre: /^boon of desperate resilience$/, mods: () => resiste(MENOS_FUERZA) },
  { nombre: /^boon of the furious storm$/, mods: () => [{ objetivo: 'inmunidad', texto: 'relámpago' }, { objetivo: 'inmunidad', texto: 'trueno' }] },
  { nombre: /^purple dragon commandant$/, mods: () => [ventaja('ataques', 'ataque')] },
  { nombre: /^boon of bloodshed$/, mods: ({ pb }) => [{ objetivo: 'danoExtra', texto: String(pb), condicion: 'una vez por turno, ensangrentado' }] },
];

function modsDe(tabla: Pasiva[], e: Estado, p: Personaje, ed: Edicion): ModActivo[] {
  let x: Contexto | undefined;
  const vistas = new Set<string>();
  return (p.habilidades ?? []).flatMap((h) => {
    if (!esDote(h)) return [];
    const n = norm(h.nombre);
    const d = tabla.find((y) => y.nombre.test(n) && (!y.ed || y.ed === ed));
    if (!d || vistas.has(n)) return [];
    vistas.add(n);
    x ??= { manos: [equipadoEn(e, p.id, 'cuerpoACuerpo', 0), equipadoEn(e, p.id, 'cuerpoACuerpo', 1)], pb: bonoCompetencia(nivelTotal(p)) };
    // Lo que el importador ya le puso no se repite
    return d.mods(x).filter((m) => !h.modificadores?.some((y) => y.objetivo === m.objetivo && y.texto === m.texto)).map((m) => ({ ...m, origen: h.nombre, objetoId: `pasiva:${h.id}` }));
  });
}

export const modsPasivasDote = (e: Estado, p: Personaje, ed: Edicion): ModActivo[] => modsDe(PASIVAS, e, p, ed);
/** Los que solo cuentan ensangrentado: la hoja los pide cuando ya sabe sus PV máximos. */
export const modsEnsangrentado = (e: Estado, p: Personaje, ed: Edicion, pvMax: number): ModActivo[] => (p.pvActual <= pvMax / 2 ? modsDe(ENSANGRENTADO, e, p, ed) : []);

/** Medium Armor Master: +3 de DES como mucho en vez de +2. En 2014, además, sin desventaja en Sigilo. */
export function armaduraMedia(p: ConRasgos, ed: Edicion): { origen: string; tope: number; sigilo: boolean } | null {
  const h = doteDe(p, /^medium armor master$/);
  return h ? { origen: h.nombre, tope: 3, sigilo: ed === '2014' } : null;
}

/**
 * Dual Wielder: qué le vale en la mano secundaria aunque no sea ligera. 2014: dos armas cuerpo a cuerpo de una mano
 * cualesquiera. 2024: la principal es ligera y la otra, cuerpo a cuerpo sin «a dos manos».
 */
export function dosArmasCualesquiera(p: ConRasgos, ed: Edicion, secundaria: Objeto, principal: Objeto | undefined): string | null {
  const h = doteDe(p, /^dual wielder$/);
  if (!h || !esArmaCac(secundaria) || secundaria.propiedades?.includes('dosManos') || !principal) return null;
  const vale = ed === '2014' ? esArmaCac(principal) && !principal.propiedades?.includes('dosManos') : !!principal.propiedades?.includes('ligera');
  return vale ? h.nombre : null;
}

// ── Su daño ──────────────────────────────────────────────────────────

/** Los tipos cuya resistencia ignora el daño que hace. `conjuro`: el nombre del conjuro que lo hace, si es uno. */
export function resistenciasIgnoradas(p: ConRasgos, conjuro?: string): string[] {
  const r: string[] = [];
  if (conjuro !== undefined) for (const h of p.habilidades ?? []) if (esDote(h) && /^elemental adept\b/.test(norm(h.nombre)) && h.opcionElegida) r.push(...h.opcionElegida.split(', '));
  // «When you make a damage roll that deals poison damage, it ignores resistance»: con lo que sea, en las dos ediciones
  if (doteDe(p, /^poisoner$/)) r.push('veneno');
  if (doteDe(p, /^spellfire adept$/)) r.push('radiante');
  if (doteDe(p, /^boon of irresistible offense$/)) r.push(...FISICO);
  if (doteDe(p, /^touch of death$/) && norm(conjuro ?? '') === 'chill touch') r.push('necrótico');
  // De clase: [2014] Inescapable Destruction, «Necrotic damage dealt by the character's cleric spells… ignores resistance»; [2024]
  // Grave Power del nigromante, con sus conjuros, y Arcane Necrosis (Grave Touched) del brujo, también con sus ataques
  const tiene = (nombre: RegExp, de?: RegExp) => !!p.habilidades?.some((h) => !h.conjuro && nombre.test(norm(h.nombre)) && (!de || de.test(h.compendioId ?? '')));
  if ((conjuro !== undefined && (tiene(/^inescapable destruction$/) || tiene(/^grave power$/))) || tiene(/^grave touched$/, /2024/)) r.push('necrótico');
  return r.map((t) => tipoDano(t) ?? t);
}

/** Destructive Wrath (dominio de la Tempestad, 2014), encendida antes de lanzar: los dados de relámpago y de trueno, al máximo. */
export const IRA_DESTRUCTORA = 'Ira destructora';
/** Un mínimo que ningún dado alcanza: cada uno cuenta sus caras. */
const AL_MAXIMO = 100;
/** Lo que hacen sus dotes con los dados de daño de un conjuro de ese tipo: los 1 cuentan como 2, o se repiten. */
export function ajusteDanoConjuro(p: ConRasgos | undefined, tipo: string | undefined): AjusteDados | undefined {
  const t = tipo && tipoDano(tipo);
  if (!p || !t) return undefined;
  const adepto = p.habilidades?.find((h) => esDote(h) && /^elemental adept\b/.test(norm(h.nombre)) && h.opcionElegida?.split(', ').some((x) => tipoDano(x) === t));
  const llamas = t === 'fuego' ? doteDe(p, /^flames of phlegethos$/) : undefined;
  // Los dones que se encienden antes de lanzar (efectosDotes.ts): los dados al máximo, o los 1 y los 2 como 3
  const don = p.efectos?.find((x) => (t === 'radiante' && x.nombre === 'Radiancia poderosa') || (t === 'veneno' && x.nombre === 'Envenenador perfecto') || ((t === 'relampago' || t === 'trueno') && x.nombre === IRA_DESTRUCTORA))
    ?? p.efectos?.find((x) => x.nombre === 'Sobrecarga de conjuro');
  if (don) return { minimo: don.nombre === 'Sobrecarga de conjuro' ? 3 : AL_MAXIMO, ...(llamas ? { repetir: 1 } : {}), origen: don.nombre };
  if (!adepto && !llamas) return undefined;
  return { ...(adepto ? { minimo: 2 } : {}), ...(llamas ? { repetir: 1 } : {}), origen: [llamas?.nombre, adepto?.nombre].filter(Boolean).join(', ') };
}

/** El motivo de la tirada con lo que se ha hecho con sus dados: «Fireball · daño fuego · los 1 cuentan como 2 (Elemental Adept)». */
export const conAjuste = (motivo: string, aj: AjusteDados | undefined): string =>
  (aj ? `${motivo} · ${[aj.repetir ? 'repite los 1' : '', aj.minimo === AL_MAXIMO ? 'dados al máximo' : aj.minimo ? `${aj.minimo === 2 ? 'los 1 cuentan' : `los 1 y ${aj.minimo - 1} cuentan`} como ${aj.minimo}` : ''].filter(Boolean).join(' y ')} (${aj.origen})`.slice(0, 120) : motivo);

/** [2024] Healer: «you can reroll the die if it rolls a 1» al curar con un conjuro. */
export function ajusteCura(p: ConRasgos | undefined, ed: Edicion, conjuro = ''): AjusteDados | undefined {
  // Greater Mark of Healing: «when you cast Cure Wounds… you can treat any 1 or 2 on a roll as a 3»
  const marca = p && norm(conjuro) === 'cure wounds' ? doteDe(p, /^greater mark of healing$/) : undefined;
  if (marca) return { minimo: 3, origen: marca.nombre };
  const h = p && ed === '2024' ? doteDe(p, /^healer$/) : undefined;
  return h ? { repetir: 1, origen: h.nombre } : undefined;
}

/** Piercer: «roll one additional damage die» en un crítico perforante, con cualquier arma. */
export function critPerforante(p: ConRasgos, tipo: string | undefined, dadoArma: string): { dado: string; origen: string }[] {
  const cara = dadoArma.match(/d(\d+)/)?.[1];
  const h = cara && tipoDano(tipo) === 'perforante' ? doteDe(p, /^piercer$/) : undefined;
  return h ? [{ dado: `1d${cara}`, origen: h.nombre }] : [];
}

/** Elven Accuracy: con ventaja y DES, INT, SAB o CAR, repite un d20. El peor de los dos, así que se tiran tres y queda el mejor. */
export function precisionElfica(p: ConRasgos | undefined, car: Caracteristica | undefined): string | null {
  return (p && car && car !== 'fue' && car !== 'con' && doteDe(p, /^elven accuracy$/)?.nombre) || null;
}

/** Conjuration Adept: suma a mantener la concentración en un conjuro de conjuración el modificador de lo que subió la dote. */
export function concentracionDeConjuracion(p: ConRasgos, mod: Record<Caracteristica, number>, conjuro: string | null | undefined): { origen: string; valor: number } | null {
  const h = conjuro ? doteDe(p, /^conjuration adept$/) : undefined;
  if (!h || !/^conj/.test(norm(p.habilidades?.find((x) => x.conjuro && norm(x.nombre) === norm(conjuro!))?.conjuro?.escuela ?? ''))) return null;
  const car = h.modificadores?.map((m) => /^car:(\w+)$/.exec(m.objetivo)?.[1]).find(Boolean) as Caracteristica | undefined;
  return car && mod[car] ? { origen: h.nombre, valor: mod[car] } : null;
}

// ── Alcance y movimiento ─────────────────────────────────────────────

/**
 * Spell Sniper en un conjuro con tirada de ataque: 2014, «the spell's range is doubled» (el toque no es una distancia); 2024,
 * +60 pies si llega al menos a 10. Telekinetic en Mage Hand: +30 pies; en 2014, solo «if you already know this spell».
 * Greater Mark of Finding: el Hunter's Mark sin espacio (`gratis`), «the range of the spell is doubled».
 */
export function alcanceConDotes<A extends { tipo: string; pies?: number }>(p: ConRasgos | undefined, ed: Edicion, h: Pick<HabilidadPj, 'tiradas'> & Partial<Pick<HabilidadPj, 'nombre' | 'origen'>>, alc: A, gratis?: boolean): A {
  if (p && alc.pies && norm(h.nombre ?? '') === 'mage hand' && doteDe(p, /^telekinetic$/) && (ed === '2024' || !h.origen?.startsWith('dote:telekinetic'))) return { ...alc, pies: alc.pies + 30 };
  if (p && alc.pies && marcaMayor(p, h, gratis)) return { ...alc, pies: alc.pies * 2 };
  if (!p || !h.tiradas?.some((t) => t.tipo === 'ataque') || !doteDe(p, /^spell sniper$/)) return alc;
  const pies = alc.pies;
  if (!pies || alc.tipo !== 'distancia') return alc;
  if (ed === '2014') return { ...alc, pies: pies * 2 };
  return pies >= 10 ? { ...alc, pies: pies + 60 } : alc;
}

/** Mobile (2014) y Speedy (2024): si ha corrido este turno, el terreno difícil no le cuesta de más. */
export const correSinEstorbos = (p: ConRasgos): boolean => !!doteDe(p, /^(?:mobile|speedy)$/);
/** [2024] Fairy Trickster: lo mismo, si se ha retirado este turno. */
export const retiradaSinEstorbos = (p: ConRasgos): boolean => !!doteDe(p, /^fairy trickster$/);
/** [2014] Alert: quien le ataca sin que él lo vea no gana ventaja por eso. */
export const alertaSinVer = (p: ConRasgos): boolean => { const h = doteDe(p, /^alerta?$/); return !!h && edicionDeRasgo(h, '2024') === '2014'; };
/** [2024] Speedy: los ataques de oportunidad contra él tienen desventaja. */
export const esquivaOportunidad = (p: ConRasgos | undefined): string | null => (p && doteDe(p, /^speedy$/)?.nombre) || null;
/** [2014] Mobile: no provoca de aquel a quien haya atacado cuerpo a cuerpo este turno, acertara o no. */
export function atacadoPorMobile(e: Estado, actorId: string, otroId: string): boolean {
  const p = e.personajes.find((x) => x.id === actorId), desde = e.encuentro?.turnoDesde;
  if (!p || desde === undefined || e.encuentro?.turno !== actorId || (!doteDe(p, /^mobile$/) && !p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === 'fancy footwork'))) return false;
  return !!e.registro?.some((x) => x.fecha >= desde && x.tipo === 'tirada' && x.tirada.quien === actorId && !!x.ataque && x.ataque.ranura !== 'distancia' && !!x.objetivos?.includes(otroId));
}

// ── El daño que recibe ───────────────────────────────────────────────

/**
 * Heavy Armor Master con armadura pesada, antes de sus resistencias. 2014: −3 a cada golpe contundente, cortante o
 * perforante no mágico. 2024: − su competencia al daño de esos tipos de un ataque que le impacta, mágico o no.
 */
export function reduccionArmadura(e: Estado, actorId: string, tipo: string | undefined, magico: boolean): { n: number; origen: string } | null {
  const p = e.personajes.find((x) => x.id === actorId);
  const h = p && doteDe(p, /^heavy armor master$/);
  if (!p || !h || !FISICO.includes(tipoDano(tipo) ?? '') || equipadoEn(e, p.id, 'armadura', 0)?.armadura?.tipo !== 'pesada') return null;
  if (edicionPj(e, p) === '2024') return { n: bonoCompetencia(nivelTotal(p)), origen: h.nombre };
  return magico ? null : { n: 3, origen: h.nombre };
}

// ── Curarse ──────────────────────────────────────────────────────────

/** Lo que recupera con un dado de golpe que ha sacado `valor`: Durable (2014), Bloodlust y Boon of Bountiful Health. */
export function dadoDeGolpe(p: ConRasgos, ed: Edicion, valor: number, caras: number, con: number, min: number): { valor: number; cura: number } {
  // «You can instead use the highest number possible for each die»
  const v = doteDe(p, /^boon of bountiful health$/) ? caras : doteDe(p, /^bloodlust$/) && valor <= 2 ? Math.min(3, caras) : valor;
  // [2014] «The minimum number of HP you regain from the roll equals twice your Constitution modifier (minimum of 2)»
  const suelo = ed === '2014' && doteDe(p, /^durable$/) ? Math.max(2, 2 * con) : min;
  return { valor: v, cura: Math.max(suelo, v + con) };
}

/** Los PV temporales que gana de verdad: Boon of Bountiful Health los sube en 5. */
export const temporalesGanados = (p: ConRasgos | undefined, n: number): number => (n > 0 && p && doteDe(p, /^boon of bountiful health$/) ? n + 5 : n);

/** La marca de haber sumado ya la CON de Boon of Fortitude este turno. */
export const FORTITUD_USADA = 'Boon of Fortitude: ya sumado';
/** Boon of Fortitude: lo que suma cuando se cura, si no lo ha sumado ya desde su último turno. */
export function curaDeMas(e: Estado, p: Personaje): number {
  if (!doteDe(p, /^boon of fortitude$/) || p.efectos?.some((ef) => ef.nombre === FORTITUD_USADA)) return 0;
  return Math.max(0, modificador(caracteristica(p, modsPersonaje(e, p), 'con').total));
}

/** Boon of the Iron Mind: el daño no le hace perder la concentración en nada. */
export const menteDeHierro = (p: ConRasgos): string | null => doteDe(p, /^boon of the iron mind$/)?.nombre ?? null;

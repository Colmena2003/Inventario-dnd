// Lo que enseña la pantalla de subir de nivel: qué pasos tiene ese nivel para esa clase y qué falta en cada uno, cómo queda
// el personaje antes de confirmar, y qué números y rasgos cambian al terminar. La regla de cada nivel es de progresion.ts; esto
// solo la ordena y la compara. Puro.

import { avancesDeOrigen, faltaOrigen, type AvanceOrigen } from './avanceRaza';
import { cambiosDeNivel, type CambioPosible } from './cambiosNivel';
import { ARMAS } from './catalogo';
import { clave, competenciasEquipo, competenteConArmadura, type CompetenciasEquipo } from './competenciasEquipo';
import { rasgoDeEntrada, type EleccionCaracteristica, type EntradaClase, type EntradaDote } from './compendio';
import { esConjuro, espaciosDe } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import type { ConConjuros } from './conjurosOtorgados';
import { edicionPj } from './ediciones';
import { caracteristica, modsHabilidades } from './efectos';
import { hoja } from './hoja';
import { entradaDe, entradaDeClase, faltaAlCambiar, faltaEnNivel, faltaMulticlase, motivoDote, nivelMaxConjuro, subirNivel, type Catalogo, type DecisionesNivel, type EleccionGanada, type Ganancia } from './progresion';
import { tituloEleccion } from './decisiones';
import { esCambioDeConjuro, vaConLosConjuros, hayMagia } from './magiaNivel';
import { clasesDeRegla, modificador, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, Estado, HabilidadPj, Personaje } from './tipos';

export const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

// ── Los pasos ──

export type TipoPaso = 'clase' | 'vida' | 'origen' | 'subclase' | 'conjuros' | 'eleccion' | 'rasgo-conjuros' | 'experto' | 'mejora' | 'cambios' | 'resumen';

export interface PasoNivel {
  id: string;
  tipo: TipoPaso;
  titulo: string;
  /** Lo que falta por decidir en él, en frases. */
  falta: string[];
  /** Se puede dejar como está. */
  opcional?: true;
  eleccion?: EleccionGanada;
  conjurosRasgo?: ConConjuros;
  /** Lo que dan a ese nivel su raza y sus dotes. */
  origen?: AvanceOrigen[];
}

/** Cambiar algo que no es un conjuro: con una sola cosa que cambiar, dice cuál. */
const tituloCambios = (l: CambioPosible[]) => { const otros = l.filter((c) => !esCambioDeConjuro(c)); return otros.length === 1 && otros[0].titulo.length <= 32 ? otros[0].titulo : 'Cambiar algo'; };

const NADA = { eligeSubclase: false, mejora: false, elecciones: [], conjuros: null, experto: null, conjurosRasgo: [] };

/**
 * Los pasos de ese nivel, en el orden en que se deciden, cada uno con lo que le falta: solo los que ese nivel de esa clase
 * tiene. Los conjuros van antes que las opciones de clase porque alguna pide un truco («Truco Eldritch Blast»).
 */
export function pasosDeNivel(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p: Personaje): PasoNivel[] {
  const solo = (parte: Partial<Ganancia>) => faltaEnNivel(cat, { ...g, ...NADA, ...parte }, { ...d, cambios: undefined, pv: undefined }, p);
  const r: PasoNivel[] = [
    { id: 'clase', tipo: 'clase', titulo: 'Lo que ganas', falta: faltaMulticlase(p, g.clase, d) },
    { id: 'vida', tipo: 'vida', titulo: 'Puntos de golpe', falta: faltaEnNivel(cat, { ...g, ...NADA }, { pv: d.pv }, p) },
  ];
  const origen = avancesDeOrigen(cat, p, nivelTotal(p) + 1);
  if (origen.length) r.push({ id: 'origen', tipo: 'origen', titulo: !origen.some((x) => x.deRaza) ? 'Tus dotes' : cat.edicion === '2024' ? 'Tu especie' : 'Tu raza', falta: faltaOrigen(origen, d), origen });
  if (g.eligeSubclase) r.push({ id: 'subclase', tipo: 'subclase', titulo: 'Subclase', falta: solo({ eligeSubclase: true }) });
  const eleccion = (x: EleccionGanada) => r.push({ id: `eleccion:${x.eleccion.nombre}`, tipo: 'eleccion', titulo: tituloEleccion(x.eleccion), falta: solo({ elecciones: [x] }), eleccion: x, ...(x.eleccion.opcional ? { opcional: true as const } : {}) });
  // Lo que decide los conjuros de la subclase (la tierra del druida, la afinidad del Alma divina) va antes: los que da ya no se eligen
  for (const x of g.elecciones) if (x.eleccion.enConjuros) eleccion(x);
  // Todo lo que se hace con los conjuros, en un solo paso: los nuevos de su clase o de la subclase que lanza, y olvidar uno por otro
  const cambios = cambiosDeNivel(cat, g, p);
  const elegidosDe = (deConjuro: boolean) => { const l = cambios.filter((c) => esCambioDeConjuro(c) === deConjuro && d.cambios?.[c.id]).map((c) => [c.id, d.cambios![c.id]]); return l.length ? Object.fromEntries(l) as DecisionesNivel['cambios'] : undefined; };
  if (hayMagia(g, cambios)) {
    const tercio = g.conjurosRasgo.filter(vaConLosConjuros), nuevos = !!(g.conjuros && (g.conjuros.trucos || (g.conjuros.modo !== 'lista' && g.conjuros.conjuros))) || tercio.length > 0;
    r.push({ id: 'conjuros', tipo: 'conjuros', titulo: g.conjuros && !g.conjuros.nivelMax ? 'Trucos' : 'Conjuros', falta: [...solo({ conjuros: g.conjuros, conjurosRasgo: tercio }), ...faltaAlCambiar(cat, g, { ...d, cambios: elegidosDe(true) }, p)], ...(nuevos ? {} : { opcional: true as const }) });
  }
  for (const x of g.conjurosRasgo) if (!vaConLosConjuros(x) && x.conjuros?.some((l) => l.conjuros.some((c) => c.elige))) r.push({ id: `rasgo:${x.id}`, tipo: 'rasgo-conjuros', titulo: x.nombre, falta: solo({ conjurosRasgo: [x] }), conjurosRasgo: x });
  for (const x of g.elecciones) if (!x.eleccion.enConjuros) eleccion(x);
  if (g.experto) r.push({ id: 'experto', tipo: 'experto', titulo: 'Pericias', falta: solo({ experto: g.experto }) });
  if (g.mejora) r.push({ id: 'mejora', tipo: 'mejora', titulo: g.donEpico ? 'Don épico o dote' : 'Mejora o dote', falta: solo({ mejora: true }) });
  if (cambios.some((c) => !esCambioDeConjuro(c))) r.push({ id: 'cambios', tipo: 'cambios', titulo: tituloCambios(cambios), falta: faltaAlCambiar(cat, g, { ...d, cambios: elegidosDe(false) }, p), opcional: true });
  r.push({ id: 'resumen', tipo: 'resumen', titulo: 'Confirmar', falta: [] });
  return r;
}

/** Los cambios que ofrece ese nivel, sin los que otro del mismo grupo ya ha gastado. */
export const cambiosLibres = (l: CambioPosible[], d: DecisionesNivel) => l.map((c) => {
  const otro = c.grupo ? l.find((x) => x !== c && x.grupo === c.grupo && d.cambios?.[x.id]) : undefined;
  return { ...c, ocupado: otro?.titulo };
});

// ── La cinta de niveles ──

export interface HitoNivel { nivel: number; subclase: boolean; mejora: boolean; elecciones: string[]; rasgos: string[]; /** El nivel de conjuro que alcanza por primera vez. */ conjuros?: number }

/** Qué trae cada nivel de la clase, del 1 al 20, para enseñar por dónde va y qué viene. */
export function hitosDeClase(clase: EntradaClase, subclaseId?: string): HitoNivel[] {
  const sub = clase.subclases?.find((s) => s.id === subclaseId);
  return Array.from({ length: 20 }, (_, i) => {
    const nivel = i + 1, rasgos = (clase.rasgos ?? []).filter((r) => r.nivel === nivel);
    const conjuros = nivelMaxConjuro(clase, nivel), alcanza = conjuros > (nivel > 1 ? nivelMaxConjuro(clase, nivel - 1) : 0);
    return {
      nivel, subclase: nivel === (clase.nivelSubclase ?? 3) && !!clase.subclases?.length, mejora: rasgos.some((r) => r.mejora),
      elecciones: [...(clase.elecciones ?? []), ...(sub?.elecciones ?? [])].filter((e) => e.porNivel[nivel]).map(tituloEleccion),
      rasgos: [...rasgos.filter((r) => !r.deSubclase && !r.mejora), ...(sub?.rasgos ?? []).filter((r) => r.nivel === nivel)].map((r) => r.nombre),
      ...(alcanza ? { conjuros } : {}),
    };
  });
}

// ── El personaje, antes y después ──

export interface FotoPersonaje {
  nivel: number;
  pv: number;
  ca: number;
  iniciativa: number;
  competencia: number;
  velocidad: number;
  cd: number | null;
  ataqueConjuro: number | null;
  car: Record<Caracteristica, number>;
  mod: Record<Caracteristica, number>;
  salv: Record<Caracteristica, number>;
  /** Espacios de cada nivel de conjuro; el índice 0 es el nivel 1. */
  espacios: number[];
  pacto: { espacios: number; nivel: number } | null;
  /** Usos de sus rasgos (furias, ki, puntos de hechicería…), por nombre. */
  usos: Record<string, number>;
}

const por = <T>(f: (c: Caracteristica) => T) => Object.fromEntries(CARS.map((c) => [c, f(c)])) as Record<Caracteristica, T>;

/** Los números de la ficha de ese personaje, con sus objetos y sus rasgos. */
export function fotoDe(e: Estado, p: Personaje): FotoPersonaje {
  const h = hoja({ ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) }, p);
  const s = espaciosDe(p, espaciosDeObjetos(e, p), edicionPj(e, p));
  const espacios: number[] = [];
  for (const x of s.niveles) espacios[x.nivel - 1] = x.max;
  return {
    nivel: nivelTotal(p), pv: h.pvMax.total, ca: h.ca.total, iniciativa: h.iniciativa.total, competencia: h.competencia.total, velocidad: h.velocidad.caminar.total,
    cd: h.conjuros?.cd.total ?? null, ataqueConjuro: h.conjuros?.ataque.total ?? null,
    car: por((c) => h.car[c].total), mod: por((c) => h.mod[c]), salv: por((c) => h.salvaciones[c].total),
    espacios: Array.from(espacios, (n) => n ?? 0), pacto: s.pacto ? { espacios: s.pacto.max, nivel: s.pacto.nivel } : null,
    usos: Object.fromEntries((p.habilidades ?? []).filter((x) => x.usosMax && !esConjuro(x)).map((x) => [x.nombre, x.usosMax!])),
  };
}

export interface CambioFoto { clave: string; que: string; antes: string; ahora: string; sube: boolean }

const NOMBRE: Record<Caracteristica, string> = { fue: 'Fuerza', des: 'Destreza', con: 'Constitución', int: 'Inteligencia', sab: 'Sabiduría', car: 'Carisma' };
const signo = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** Lo que cambia entre dos fotos, en el orden de la ficha. */
export function compararFotos(a: FotoPersonaje, b: FotoPersonaje): CambioFoto[] {
  const r: CambioFoto[] = [];
  const poner = (clave: string, que: string, x: number | null, y: number | null, f: (n: number) => string = String) => {
    if (x !== y && y != null) r.push({ clave, que, antes: x == null ? '—' : f(x), ahora: f(y), sube: y > (x ?? -Infinity) });
  };
  poner('pv', 'PV máximos', a.pv, b.pv);
  for (const c of CARS) poner(`car:${c}`, NOMBRE[c], a.car[c], b.car[c]);
  poner('competencia', 'Competencia', a.competencia, b.competencia, signo);
  poner('ca', 'Clase de armadura', a.ca, b.ca);
  poner('iniciativa', 'Iniciativa', a.iniciativa, b.iniciativa, signo);
  poner('velocidad', 'Velocidad', a.velocidad, b.velocidad, (n) => `${n} pies`);
  poner('cd', 'CD de conjuros', a.cd, b.cd);
  poner('ataque', 'Ataque de conjuros', a.ataqueConjuro, b.ataqueConjuro, signo);
  for (const c of CARS) poner(`salv:${c}`, `Salvación de ${NOMBRE[c]}`, a.salv[c], b.salv[c], signo);
  for (let i = 0; i < Math.max(a.espacios.length, b.espacios.length); i++) poner(`esp:${i + 1}`, `Espacios de nivel ${i + 1}`, a.espacios[i] ?? 0, b.espacios[i] ?? 0);
  if (b.pacto) {
    poner('pacto', 'Espacios de pacto', a.pacto?.espacios ?? 0, b.pacto.espacios);
    poner('pacto-nivel', 'Nivel de los espacios de pacto', a.pacto?.nivel ?? 0, b.pacto.nivel);
  }
  for (const [k, n] of Object.entries(b.usos)) if (a.usos[k] != null) poner(`usos:${k}`, k, a.usos[k], n);
  return r;
}

/** Cómo quedaría con lo decidido hasta ahora. Si ya está todo, es exactamente la ficha que saldrá; si no, con lo que hay. */
export function vistaPrevia(e: Estado, p: Personaje, cat: Catalogo, g: Ganancia, d: DecisionesNivel): Personaje {
  let n = 0;
  const ids = () => `previa-${n++}`;
  const con = { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) };
  try { return subirNivel(con, p.id, cat, g.clase.id, d, ids).personajes.find((x) => x.id === p.id)!; } catch { /* aún falta algo por elegir */ }
  // Con lo que falta en blanco: el nivel, los PV y la mejora si ya está repartida
  const tiene = entradaDe(p, g.clase);
  const clases = tiene ? p.clases.map((c) => (c === tiene ? { ...c, nivel: g.nivel } : c)) : [...p.clases, entradaDeClase(g.clase, g.nivel)];
  const dote = g.mejora && d.mejora && !motivoDote(cat, d.mejora) ? cat.dotes.find((x) => x.id === d.mejora!.doteId) : undefined;
  const pv = d.pv && d.pv >= 1 && d.pv <= g.pvDado ? d.pv : g.pvFijo;
  return { ...p, clases, pvMax: p.pvMax + Math.max(1, pv + modificador(p.con)), habilidades: [...(p.habilidades ?? []), ...(dote ? [rasgoDeEntrada(dote, ids(), d.mejora)] : [])] };
}

/** Los rasgos y conjuros que están en la segunda ficha y no en la primera, y al revés. */
export function rasgosNuevos(a: Personaje, b: Personaje): { nuevos: HabilidadPj[]; fuera: HabilidadPj[] } {
  const de = (p: Personaje) => new Set((p.habilidades ?? []).map((h) => h.id));
  const ya = de(a), queda = de(b);
  return { nuevos: (b.habilidades ?? []).filter((h) => !ya.has(h.id)), fuera: (a.habilidades ?? []).filter((h) => !queda.has(h.id)) };
}

// ── La mejora de característica y las dotes ──

/** Sus características con la raza, el trasfondo y las dotes, pero sin objetos ni efectos: el tope de 20 se mira en estas. */
export const caracteristicasPropias = (p: Personaje): Record<Caracteristica, number> => {
  const mods = modsHabilidades(p);
  return por((c) => caracteristica(p, mods, c).total);
};

/** La mejora de característica de cada edición: es una dote más del compendio. */
export const ID_MEJORA: Record<string, string> = { '2014': 'dote:ability-improvement', '2024': 'dote:ability-score-improvement-2024' };

/** Cuántos puntos caben aún en esa característica con ese reparto (su tope es 20, o 30 con los dones épicos). */
export const cabenEn = (el: EleccionCaracteristica, propias: Record<Caracteristica, number>, c: Caracteristica) => Math.max(0, (el.hasta ?? 20) - propias[c]);

const ABREV: Record<string, Caracteristica> = { FUE: 'fue', DES: 'des', CON: 'con', INT: 'int', SAB: 'sab', CAR: 'car' };

/** ¿Es la clave de un arma marcial del catálogo? */
const competenteConMarcial = (k: string) => ARMAS.some((a) => a.tipoArma === 'marcial' && clave(a.ingles) === k);

/** Las razas que piden las dotes de 2014, también como se escribían en español en las fichas de antes. */
const RAZA_ES: Record<string, RegExp> = {
  elf: /\belf|\belfo|\belfa|eladrin|shadar/, 'half-elf': /half-elf|semielf|khoravar/, dwarf: /dwarf|enan[oa]|duergar/, gnome: /gnom/, halfling: /halfling|median[oa]/,
  'half-orc': /half-orc|semiorc/, human: /human/, tiefling: /tiefling|tiflin/, dragonborn: /dragonborn|draconid|draconblood|ravenite/,
};
const SUBRAZA_ES: Record<string, RegExp> = { drow: /drow|oscur/, high: /high|alt[oa]/, wood: /wood|bosque/, deep: /deep|profund|svirfneblin/ };

/** ¿Es de esa raza («Elf (drow)», «Half-orc», «Small race»)? Sin raza escrita no se sabe, y no se avisa. */
function esDeRaza(p: Pick<Personaje, 'raza' | 'tamano'>, pide: string): boolean {
  const raza = norm(p.raza ?? ''), [, base, sub] = /^([^(]+?)(?: \((.+)\))?$/.exec(pide.toLowerCase()) ?? [];
  if (!raza || !base) return true;
  if (base === 'small race') return p.tamano === 'pequeño';
  // «Half-elf» lleva «elf» dentro: el elfo entero no es el semielfo
  if (base === 'elf' && RAZA_ES['half-elf'].test(raza)) return false;
  return (RAZA_ES[base] ?? new RegExp(base)).test(raza) && (!sub || (SUBRAZA_ES[sub] ?? new RegExp(sub)).test(raza));
}

const nivelEn = (p: Personaje, clase: RegExp) => clasesDeRegla(p).reduce((n, c) => (clase.test(norm(c.clase)) ? n + c.nivel : n), 0);
/** ¿Tiene el rasgo Estilo de combate? Guerrero desde el nivel 1; paladín y explorador, desde el 2; un bardo de las espadas, su estilo. */
const conEstilo = (p: Personaje) => nivelEn(p, /^guerrer/) >= 1 || nivelEn(p, /^paladin/) >= 2 || nivelEn(p, /^explorador/) >= 2 || (p.habilidades ?? []).some((h) => /^fighting style|^estilo de combate/i.test(h.nombre));
const ARMADURA_PIDE: Record<string, 'ligera' | 'media' | 'pesada' | 'escudo'> = { 'armadura ligera': 'ligera', 'armadura media': 'media', 'armadura pesada': 'pesada', escudos: 'escudo' };

/**
 * Lo que pide una dote y el personaje no cumple, de lo que la app sabe mirar: el nivel, las características, lanzar conjuros,
 * las competencias, la raza, el trasfondo, el estilo de combate y otra dote con lo que se eligió en ella. Es un aviso y no un
 * candado: la campaña, y lo que la mesa quiera saltarse, lo decide ella.
 */
export function noCumple(dote: Pick<EntradaDote, 'prerrequisito'> & { id?: string }, p: Personaje, nivel: number, car: Record<Caracteristica, number>, lanza: boolean): string | null {
  if (!dote.prerrequisito) return null;
  let equipo: CompetenciasEquipo | undefined;
  const cumple = (x: string): boolean => {
    const s = x.trim();
    if (/ o /.test(s) && /^(?:[A-Z]{3} \d+)(?: o [A-Z]{3} \d+)+$/.test(s)) return s.split(' o ').some(cumple);
    const c = /^([A-Z]{3}) (\d+)$/.exec(s);
    if (c && ABREV[c[1]]) return car[ABREV[c[1]]] >= Number(c[2]);
    const n = /^Nivel (\d+)$/.exec(s);
    if (n) return nivel >= Number(n[1]);
    if (s === 'Poder lanzar conjuros' || s === 'Rasgo Lanzamiento de conjuros o Magia de pacto') return lanza;
    const comp = /^Competencia con (.+)$/.exec(s);
    if (comp) {
      equipo ??= competenciasEquipo(p);
      if (comp[1] === 'armas marciales') return !equipo.armas || equipo.armas.some((a) => a.startsWith('marciales') || competenteConMarcial(a));
      return ARMADURA_PIDE[comp[1]] ? competenteConArmadura(equipo, ARMADURA_PIDE[comp[1]]) : true;
    }
    const estilo = /^Rasgo Estilo de combate(?: de (paladín|explorador))?$/.exec(s);
    if (estilo) return estilo[1] ? nivelEn(p, estilo[1] === 'paladín' ? /^paladin/ : /^explorador/) >= 2 : conEstilo(p);
    const fondo = /^Trasfondo (.+)$/.exec(s);
    if (fondo) return !p.trasfondo || norm(p.trasfondo) === norm(fondo[1]);
    if (s === 'Ninguna otra dracomarca') return !(p.habilidades ?? []).some((h) => h.tipo !== 'conjuro' && h.compendioId !== dote.id && /^(?:mark of|aberrant dragonmark)/i.test(h.nombre));
    const otra = /^Dote ([^(]+?)(?: \((.+)\))?$/.exec(s);
    if (otra) {
      const suyas = (p.habilidades ?? []).filter((h) => !h.conjuro && norm(h.nombre).startsWith(norm(otra[1])));
      // Lo que eligió en ella (el plano, la luna, el golpe de gigante); si es de antes de que se guardara, no se avisa
      return suyas.some((h) => !otra[2] || !h.opcionElegida || norm(h.opcionElegida).includes(norm(otra[2])));
    }
    const razas = s.split(' o ');
    if (razas.every((r) => RAZA_ES[r.toLowerCase().replace(/ \(.+$/, '')] || r === 'Small race')) return razas.some((r) => esDeRaza(p, r));
    return true;
  };
  const vias = dote.prerrequisito.split('; o ').map((v) => v.split(', ').filter((x) => !cumple(x)));
  if (vias.some((v) => !v.length)) return null;
  return `Pide ${vias.sort((a, b) => a.length - b.length)[0].join(' y ')}`;
}

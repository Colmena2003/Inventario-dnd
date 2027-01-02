// Los conjuros que un rasgo deja lanzar gastando ki, puntos de hechicería o Canalizar divinidad en vez de un espacio (Shadow
// Arts, Searing Arc Strike, War God's Blessing…). Van en la ficha como innatos, con su precio en el coste («Acción · 2 Ki ·
// Shadow Arts»): los pone conConjurosDeSubclase y los cobra conjuros.ts. También las disciplinas del monje de los cuatro
// elementos, que se pagan igual, y los conocidos que dan esos mismos rasgos. Puro.

import { clasesDeRegla } from './reglas';
import type { Edicion } from './ediciones';
import { norm } from './texto';
import type { Caracteristica, DatosConjuro, Duracion, HabilidadPj, Personaje } from './tipos';
import { MINUTO } from './uso';
import { DUENO } from './usoTexto';

export type ReservaConjuro = 'ki' | 'canalizar' | 'hechiceria';

export interface ConjuroPagado {
  /** De quién es (id de clase o subclase) y cómo se llama el rasgo. */
  de: string;
  rasgo: string;
  conjuros: string[];
  reserva: ReservaConjuro;
  cuesta: number;
  car: Caracteristica;
  /** «as a bonus action» */
  adicional?: true;
  /** «the spell doesn't require Concentration. Instead the spell lasts for 1 minute» */
  sinConcentracion?: true;
  /** Lo que la app no hace sola. */
  pendiente?: string;
  /** El nivel desde el que se puede pagar, si no es el del rasgo. */
  nivel?: number;
  /** «As a Magic action… you cast that spell»: con una acción, tarde lo que tarde. */
  conAccion?: true;
  /** El rasgo hace algo más que eso: conserva su botón. */
  conBoton?: true;
}

export const CONJUROS_PAGADOS: ConjuroPagado[] = [
  // «As an action, you can spend 2 ki points to cast darkness, darkvision, pass without trace, or silence»
  { de: 'subclase:monk-shadow', rasgo: 'Shadow Arts', conjuros: ['Darkness', 'Darkvision', 'Pass without Trace', 'Silence'], reserva: 'ki', cuesta: 2, car: 'sab' },
  { de: 'subclase:monk-shadow-2024', rasgo: 'Darkness', conjuros: ['Darkness'], reserva: 'ki', cuesta: 1, car: 'sab', pendiente: 'Al empezar cada turno tuyo puedes moverla a un sitio a 60 pies o menos de ti' },
  // «Immediately after you take the Attack action on your turn, you can spend 2 ki points to cast the burning hands spell as a bonus action»
  { de: 'subclase:monk-sun-soul-xge', rasgo: 'Searing Arc Strike', conjuros: ['Burning Hands'], reserva: 'ki', cuesta: 2, car: 'sab', adicional: true },
  { de: 'clase:monk', rasgo: 'Empty Body', conjuros: ['Astral Projection'], reserva: 'ki', cuesta: 8, car: 'sab', pendiente: 'Solo viajas tú: así no puedes llevar a nadie', conBoton: true },
  // «When you cast either spell in this way, the spell doesn't require Concentration»
  { de: 'subclase:cleric-war-2024', rasgo: "War God's Blessing", conjuros: ['Shield of Faith', 'Spiritual Weapon'], reserva: 'canalizar', cuesta: 1, car: 'sab', sinConcentracion: true },
  { de: 'subclase:sorcerer-shadow-xge', rasgo: 'Eyes of the Dark', conjuros: ['Darkness'], reserva: 'hechiceria', cuesta: 2, car: 'car', nivel: 3 },
  // «Choose one spell from the Divination school on the Knowledge Domain Spells table… you cast that spell without expending a spell slot»
  ...([[3, 'Comprehend Languages', 'Detect Magic', 'Detect Thoughts', 'Identify', 'Mind Spike'], [5, 'Tongues'], [7, 'Arcane Eye'], [9, 'Legend Lore', 'Scrying']] as [number, ...string[]][])
    .map(([nivel, ...conjuros]): ConjuroPagado => ({ de: 'subclase:cleric-knowledge-2024-frhof', rasgo: 'Mind Magic', conjuros, reserva: 'canalizar', cuesta: 1, car: 'sab', nivel, conAccion: true })),
];

/** Los que esos rasgos enseñan sin más: se lanzan como cualquier otro de los suyos. */
export const CONJUROS_CONOCIDOS: { de: string; rasgo: string; conjuro: string; nivel: number; car: Caracteristica }[] = [
  { de: 'subclase:monk-shadow', rasgo: 'Shadow Arts', conjuro: 'Minor Illusion', nivel: 3, car: 'sab' },
  { de: 'subclase:monk-shadow-2024', rasgo: 'Shadowy Figments', conjuro: 'Minor Illusion', nivel: 3, car: 'sab' },
  // «When you reach 3rd level in this class, you learn the darkness spell»
  { de: 'subclase:sorcerer-shadow-xge', rasgo: 'Eyes of the Dark', conjuro: 'Darkness', nivel: 3, car: 'car' },
];
export const nivelDePagado = (x: ConjuroPagado, nivelRasgo: number) => x.nivel ?? nivelRasgo;

export const origenPagado = (x: Pick<ConjuroPagado, 'de' | 'rasgo'>) => `${x.de}:gratis:pago-${norm(x.rasgo).replace(/[^a-z0-9]+/g, '-')}`;

const EN_COSTE: Record<ReservaConjuro, string> = { ki: 'Ki', canalizar: 'Canalizar', hechiceria: 'Hechicería' };

/** Cómo queda en la ficha: innato, con su precio, y con lo que el rasgo le cambia. */
export function comoPagado(h: HabilidadPj, x: ConjuroPagado): HabilidadPj {
  const minuto: Duracion = { tipo: 'tiempo', segundos: MINUTO };
  const base = (h.coste ?? '').split(' · ').filter((t) => !(x.sinConcentracion && /^concentraci/i.test(t))).map((t, i) => (x.conAccion && !i ? 'Acción' : x.adicional && t === 'Acción' ? 'Acción adicional' : t));
  const conjuro: DatosConjuro = { ...h.conjuro!, innato: true, caracteristica: x.car, ...(x.pendiente ? { pendiente: x.pendiente } : {}) };
  if (x.sinConcentracion) {
    delete conjuro.concentracion;
    Object.assign(conjuro, { duracion: minuto }, conjuro.efecto ? { efecto: { ...conjuro.efecto, duracion: minuto } } : {});
  }
  return { ...h, coste: [...base, `${x.cuesta} ${x.reserva === 'ki' && x.de.endsWith('-2024') ? 'Foco' : EN_COSTE[x.reserva]}`, x.rasgo].filter(Boolean).join(' · '), conjuro };
}

/** Lo que cuesta un conjuro innato que se paga con una reserva: lo dice su coste. */
export function precioDe(h: Partial<Pick<HabilidadPj, 'coste' | 'usosMax' | 'conjuro'>>): { reserva: ReservaConjuro; cuesta: number; foco?: true } | null {
  if (!h.conjuro?.innato || h.usosMax != null) return null;
  const m = h.coste?.match(/(?:^|· )(\d+) (ki|foco|canalizar|hechicer[ií]a)(?= ·|$)/i);
  if (!m) return null;
  // El ki de 2024 son puntos de foco
  const foco = norm(m[2]) === 'foco';
  return { reserva: foco ? 'ki' : norm(m[2]) as ReservaConjuro, cuesta: Number(m[1]), ...(foco ? { foco: true } : {}) };
}

const nivelEn = (p: Pick<Personaje, 'clases'>, clase: RegExp) => clasesDeRegla(p as Personaje).reduce((n, c) => (clase.test(norm(c.clase)) ? n + c.nivel : n), 0);
const MONJE = /^(?:monje|monk)/;
/** [5e] Los usos de Canalizar divinidad de un clérigo y un paladín de esos niveles: no se suman, cuenta el mayor. */
export const usosCanalizar = (cl: number, pa: number, ed: Edicion) => (ed === '2014'
  ? Math.max(cl >= 18 ? 3 : cl >= 6 ? 2 : cl >= 2 ? 1 : 0, pa >= 3 ? 1 : 0)
  : Math.max(cl >= 18 ? 4 : cl >= 6 ? 3 : cl >= 2 ? 2 : 0, pa >= 11 ? 3 : pa >= 3 ? 2 : 0));
const RECARGA: Record<ReservaConjuro, string> = { ki: 'Descanso corto', canalizar: 'Descanso corto (recupera 1)', hechiceria: 'Descanso largo' };

/** De dónde se paga y lo que queda; null si la reserva no está en su ficha (entonces no se lleva la cuenta). */
export function reservaParaConjuro(p: Personaje, r: ReservaConjuro): { id: string; max: number; quedan: number } | null {
  const h = p.habilidades?.find((x) => !x.conjuro && DUENO[r].test(norm(x.nombre)));
  if (!h) return null;
  const max = h.usosMax ?? (r === 'ki' ? nivelEn(p, MONJE) : r === 'hechiceria' ? nivelEn(p, /^(?:hechicer|sorcerer)/) : usosCanalizar(nivelEn(p, /^(?:clerig|cleric)/), nivelEn(p, /^pal[ad]/), p.edicion ?? '2024'));
  return { id: h.id, max, quedan: h.usos ?? max };
}

/** Cuántas veces puede lanzarlo con lo que le queda; undefined si no se paga con una reserva suya. */
export function lanzamientosPagados(p: Personaje, h: HabilidadPj): number | undefined {
  const x = precioDe(h), r = x && reservaParaConjuro(p, x.reserva);
  return x && r ? Math.floor(r.quedan / x.cuesta) : undefined;
}

/** Gasta esos puntos de su reserva. */
export function gastarReserva(p: Personaje, r: ReservaConjuro, n: number): Personaje {
  const de = reservaParaConjuro(p, r);
  if (!de) return p;
  if (de.quedan < n) throw new Error(`Cuesta ${textoPrecio(r, n)} y quedan ${de.quedan}`);
  return { ...p, habilidades: p.habilidades!.map((x) => (x.id === de.id ? { ...x, usosMax: de.max, usos: de.quedan - n, recarga: x.recarga ?? RECARGA[r] } : x)) };
}

export const textoPrecio = (r: ReservaConjuro, n: number, foco?: boolean) =>
  (r === 'ki' ? `${n} de ${foco ? 'foco' : 'ki'}` : r === 'canalizar' ? `${n} ${n === 1 ? 'uso' : 'usos'} de Canalizar divinidad` : `${n} ${n === 1 ? 'punto' : 'puntos'} de hechicería`);

const SUBE = /At Higher Levels|Using a Higher-Level/i;
/**
 * Cuánto puede gastar como mucho en ese conjuro, para subirlo de nivel. Las disciplinas: 3 de ki desde el nivel 5 de monje, 4
 * desde el 9, 5 desde el 13 y 6 desde el 17. Searing Arc Strike: «equals half your monk level».
 */
export function topeDePrecio(p: Personaje, h: Partial<Pick<HabilidadPj, 'origen' | 'descripcion'>>, cuesta: number): number {
  if (!SUBE.test(h.descripcion ?? '')) return cuesta;
  const n = nivelEn(p, MONJE);
  const tope = h.origen?.startsWith('opcion:') ? (n >= 17 ? 6 : n >= 13 ? 5 : n >= 9 ? 4 : n >= 5 ? 3 : 0) : h.origen === origenPagado({ de: 'subclase:monk-sun-soul-xge', rasgo: 'Searing Arc Strike' }) ? Math.floor(n / 2) : 0;
  return Math.max(cuesta, tope);
}

/** Un rasgo que solo lanza conjuros que ya van en la ficha: no lleva botón propio (usoTexto.ts). */
export const soloLanza = (h: Partial<Pick<HabilidadPj, 'nombre' | 'descripcion'>>) =>
  /\b(?:to|can|you) cast\b/i.test(h.descripcion ?? '') && CONJUROS_PAGADOS.some((x) => !x.conBoton && norm(x.rasgo) === norm(h.nombre ?? ''));

/** «If you cast it with sorcery points, you can see through the darkness» (hechicero); «You can see within the spell's area when you cast it with this feature» (monje de 2024). */
export function veSuOscuridad(h: HabilidadPj): boolean {
  const x = norm(h.nombre) === 'darkness' ? precioDe(h) : null;
  return !!x && (x.reserva === 'hechiceria' || !!x.foco);
}

// Lo que el texto de una raza deja elegir y el compendio no trae como menú: las mejoras del Simic Hybrid (una a nivel 1 y otra a nivel 5),
// el dragón del que desciende un Draconblood o un Ravenite (decide su aliento) y el rasgo de los semielfos con sangre de un
// linaje de elfo (Skill Versatility, Swim, Fleet of Foot…) y las
// competencias (una habilidad, armas o herramientas) que algunas cambian tras cada descanso largo. Lo que es para siempre se pide al
// crear y al subir de nivel (`eleccionDeOrigen`); todo se elige también en la ficha o al pulsar el rasgo, se guarda en `opcionElegida` y se puede cambiar. La lista sale del rasgo
// por su nombre, así que vale para personajes ya creados.

import type { EntradaRaza } from './compendio';
import { eleccionesDeDote, esDoteDelDescanso, modsElegidosDote, sustituidoEnDote } from './elegirDote';
import { esRaza, opcionesVariante } from './pasivasRaza';
import { nivelTotal } from './reglas';
import { segundosDe } from './reloj';
import { norm } from './texto';
import type { Area } from './alcances';
import { ABREV_CAR, ARMAS, HABILIDADES, NOMBRE_HAB } from './catalogo';
import { HERRAMIENTAS_CONOCIDAS } from './herramientasManual';
import type { Estado, Habilidad, HabilidadPj, Modificador, Personaje } from './tipos';
import { separarUsosRaza } from './usosRaza';

export interface OpcionRaza { nombre: string; texto: string; /** Bajo qué rótulo va, si la lista es larga. */ grupo?: string }
export interface EleccionRaza { titulo: string; /** Cuántas le tocan a su nivel. */ cuantas: number; opciones: OpcionRaza[]; elegidas: string[] }

/** [2014, tabla de Draconic Ancestry] El tipo, la forma y la salvación del aliento de cada dragón. */
export const DRAGONES: { nombre: string; tipo: string; area: Area; car: 'des' | 'con' }[] = (() => {
  const linea: Area = { forma: 'linea', pies: 30, ancho: 5 }, cono: Area = { forma: 'cono', pies: 15 };
  return [
    { nombre: 'Black', tipo: 'ácido', area: linea, car: 'des' }, { nombre: 'Blue', tipo: 'relámpago', area: linea, car: 'des' },
    { nombre: 'Brass', tipo: 'fuego', area: linea, car: 'des' }, { nombre: 'Bronze', tipo: 'relámpago', area: linea, car: 'des' },
    { nombre: 'Copper', tipo: 'ácido', area: linea, car: 'des' }, { nombre: 'Gold', tipo: 'fuego', area: cono, car: 'des' },
    { nombre: 'Green', tipo: 'veneno', area: cono, car: 'con' }, { nombre: 'Red', tipo: 'fuego', area: cono, car: 'des' },
    { nombre: 'Silver', tipo: 'frío', area: cono, car: 'con' }, { nombre: 'White', tipo: 'frío', area: cono, car: 'con' },
  ];
})();

/** De qué dragón desciende: por el nombre de su raza («Black Dragonborn») o por el que eligió. */
export function dragonDe(p: Pick<Personaje, 'raza' | 'habilidades'>) {
  const razas = (p.habilidades ?? []).filter((h) => h.tipo === 'raza');
  const n = norm([p.raza, ...razas.filter((h) => !h.id.includes('~')).map((h) => h.nombre)].join(' '));
  return DRAGONES.find((d) => new RegExp(`\\b${norm(d.nombre)}\\b`).test(n)) ?? DRAGONES.find((d) => razas.some((h) => h.opcionElegida === d.nombre));
}

const SIMIC_1: OpcionRaza[] = [
  { nombre: 'Manta Glide', texto: 'Planeas: restas hasta 100 pies a una caída y avanzas 2 pies por cada pie que bajas' },
  { nombre: 'Nimble Climber', texto: 'Trepas a tu velocidad de caminar' },
  { nombre: 'Underwater Adaptation', texto: 'Respiras bajo el agua y nadas a tu velocidad de caminar' },
];
const SIMIC_5: OpcionRaza[] = [
  { nombre: 'Grappling Appendage', texto: 'Dos apéndices: golpean 1d6 + FUE contundente y, al impactar, agarras con la adicional' },
  { nombre: 'Carapace', texto: '+1 a la CA sin armadura pesada' },
  { nombre: 'Acid Spit', texto: 'Acción: escupes ácido a una criatura a 30 pies (salva DES), tantas veces como tu CON' },
];
/** Los rasgos entre los que elige un semielfo con sangre de un linaje de elfo (SCAG), en una línea. */
const VERSATIL = 'Skill Versatility';
const VARIANTE: Record<string, string> = {
  [VERSATIL]: 'Competencia en dos habilidades', Swim: 'Nadas a 30 pies', 'Drow Magic': 'Dancing Lights y, a nivel 3 y 5, Faerie Fire y Darkness una vez al día',
  'Elf Weapon Training': 'Competencia con espada larga y corta, arco largo y corto', Cantrip: 'Un truco de mago, con Inteligencia',
  'Fleet of Foot': 'Caminas a 35 pies', 'Mask of the Wild': 'Puedes esconderte con solo follaje, lluvia o niebla',
};

const partir = (h: Pick<HabilidadPj, 'opcionElegida'>, opciones: OpcionRaza[]) => (h.opcionElegida ?? '').split(', ').filter((x) => opciones.some((o) => o.nombre === x));

type Quien = Pick<Personaje, 'clases' | 'raza' | 'habilidades'>;

/** Lo que ese rasgo de raza (o esa dote: elegirDote.ts) deja elegir a este personaje, con lo ya elegido; vacío si no elige nada. */
export function eleccionesDeRaza(p: Quien, h: HabilidadPj): EleccionRaza[] {
  if (h.tipo === 'dote') return eleccionesDeDote(h);
  if (h.tipo !== 'raza') return [];
  const una = eleccionUnica(p, h);
  return una ? [una] : esRaza(h) ? eleccionesDelDescanso(h) : [];
}

function eleccionUnica(p: Quien, h: HabilidadPj): EleccionRaza | null {
  const n = norm(h.nombre);
  if (n === 'animal enhancement') {
    const cuantas = nivelTotal(p as Personaje) >= 5 ? 2 : 1;
    const elegidas = partir(h, [...SIMIC_1, ...SIMIC_5]).slice(0, cuantas);
    // La primera es de las de nivel 1; la segunda, de todas
    const opciones = cuantas === 2 && elegidas.length ? [...SIMIC_1, ...SIMIC_5] : SIMIC_1;
    return { titulo: cuantas === 2 ? 'Tus dos mejoras' : 'Tu mejora', cuantas, opciones, elegidas };
  }
  if (n === 'breath weapon' && /your draconic ancestry determines the size/i.test(h.descripcion ?? '')) {
    const sin = { ...p, habilidades: (p.habilidades ?? []).map((x) => ({ ...x, opcionElegida: undefined })) };
    if (dragonDe(sin)) return null;
    const opciones = DRAGONES.map((d) => ({ nombre: d.nombre, texto: `${d.tipo.charAt(0).toUpperCase()}${d.tipo.slice(1)}, ${d.area.forma === 'cono' ? 'cono de 15 pies' : 'línea de 30 pies'}` }));
    return { titulo: 'Tu dragón', cuantas: 1, opciones, elegidas: partir(h, opciones) };
  }
  const variantes = esRaza(h) ? opcionesVariante(h.descripcion) : [];
  if (variantes.length) {
    const opciones = variantes.map((v) => ({ nombre: v.nombre, texto: VARIANTE[v.nombre] ?? v.texto }));
    return { titulo: 'Rasgo de tu linaje', cuantas: 1, opciones, elegidas: partir(h, opciones) };
  }
  return null;
}

// ── Lo que cambia tras cada descanso largo ──────────────────────────

const OPCIONES_HAB: OpcionRaza[] = HABILIDADES.map(([, nombre, car]) => ({ nombre, texto: ABREV_CAR[car], grupo: 'Habilidades' }));
const OPCIONES_ARMA: OpcionRaza[] = ARMAS.map((a) => ({ nombre: a.nombre, texto: a.tipoArma === 'marcial' ? 'Marcial' : 'Sencilla', grupo: 'Armas' }));
const OPCIONES_HERR: OpcionRaza[] = HERRAMIENTAS_CONOCIDAS.map((n) => ({ nombre: n.charAt(0).toUpperCase() + n.slice(1), texto: '', grupo: 'Herramientas' }));

interface DelDescanso { habilidad: boolean; /** Khoravar: una habilidad o una herramienta, en la misma elección. */ oHerramienta: boolean; /** Cuántas armas o herramientas. */ armas: number; delCreador: boolean }
/**
 * Las competencias que se vuelven a elegir tras cada descanso largo: Astral Knowledge (githyanki) y Astral Trance (elfo
 * astral), una habilidad y un arma o herramienta; Trance (eladrin, elfo marino y shadar-kai de MPMM), dos armas o
 * herramientas; Severed from Dreams (kalashtar 2024), una habilidad, y Skill Versatility (khoravar), una habilidad o una
 * herramienta.
 */
function delDescanso(h: Pick<HabilidadPj, 'descripcion'>): DelDescanso | null {
  const t = h.descripcion ?? '';
  if (!/when(?:ever)? you finish (?:a|this) (?:long rest|trance)/i.test(t)) return null;
  const habilidad = /when(?:ever)? you finish (?:a|this) (?:long rest|trance), you (?:gain proficiency in one skill|can replace it with another skill)/i.test(t);
  const armas = /gain two proficiencies that you don't have, each one with a weapon or a tool of your choice/i.test(t) ? 2 : /with one weapon or tool of your choice/i.test(t) ? 1 : 0;
  if (!habilidad && !armas) return null;
  return { habilidad, armas, oHerramienta: /one skill or with one tool/i.test(t), delCreador: /Astral Knowledge\./.test(t) };
}

const COMPETENTE = /^Competencia con (?!\d)/;
function eleccionesDelDescanso(h: HabilidadPj): EleccionRaza[] {
  const d = delDescanso(h);
  if (!d) return [];
  const r: EleccionRaza[] = [];
  if (d.habilidad) {
    const opciones = d.oHerramienta ? [...OPCIONES_HAB, ...OPCIONES_HERR] : OPCIONES_HAB;
    // La que eligió en el creador, mientras no la cambie
    const suya = d.delCreador ? h.modificadores?.find((m) => m.objetivo === 'compHab')?.texto : undefined;
    const elegidas = partir(h, opciones);
    r.push({ titulo: d.oHerramienta ? 'Tu habilidad o herramienta hasta el próximo descanso largo' : 'Tu habilidad hasta el próximo descanso largo', cuantas: 1, opciones, elegidas: elegidas.length || !suya ? elegidas : [NOMBRE_HAB[suya as Habilidad]] });
  }
  if (d.armas) {
    const opciones = [...OPCIONES_ARMA, ...OPCIONES_HERR];
    const suya = d.delCreador ? h.modificadores?.find((m) => m.objetivo === 'nota' && COMPETENTE.test(m.texto ?? ''))?.texto?.replace(COMPETENTE, '') : undefined;
    const deAntes = suya && opciones.find((o) => norm(o.nombre) === norm(suya))?.nombre;
    const elegidas = partir(h, opciones);
    r.push({ titulo: `${d.armas === 2 ? 'Tus dos armas o herramientas' : 'Tu arma o herramienta'} hasta el próximo descanso largo`, cuantas: d.armas, opciones, elegidas: elegidas.length || !deAntes ? elegidas : [deAntes] });
  }
  return r;
}

/** Las armas y herramientas con las que es competente hasta que vuelva a elegir, por su nombre en español (competenciasEquipo.ts). */
export function equipoDelDescanso(h: HabilidadPj): string[] {
  if (!h.opcionElegida || !esRaza(h) || !delDescanso(h)) return [];
  return partir(h, [...OPCIONES_ARMA, ...OPCIONES_HERR]);
}

export const faltaElegirRaza = (p: Quien, h: HabilidadPj): boolean => eleccionesDeRaza(p, h).some((x) => x.elegidas.length < x.cuantas);

/** El rasgo con esa opción elegida; pulsar una ya elegida la quita (menos cuando solo hay una que elegir, que se cambia). */
export function elegirDeRaza(p: Quien, h: HabilidadPj, nombre: string): HabilidadPj {
  const todas = eleccionesDeRaza(p, h), x = todas.find((y) => y.opciones.some((o) => o.nombre === nombre));
  if (!x) throw new Error('Eso no se puede elegir en este rasgo');
  let r = x.cuantas === 1 ? [nombre] : x.elegidas.includes(nombre) ? x.elegidas.filter((y) => y !== nombre) : [...x.elegidas, nombre];
  // Con las dos puestas, la nueva entra en lugar de la segunda
  if (r.length > x.cuantas) r = [x.elegidas[0], nombre];
  // El Simic: siempre tiene que haber una de las de nivel 1
  if (norm(h.nombre) === 'animal enhancement' && x.cuantas === 2 && r.length && !r.some((y) => SIMIC_1.some((o) => o.nombre === y))) r = [];
  // Lo elegido en las demás elecciones del mismo rasgo se queda
  const todo = todas.flatMap((y) => (y === x ? r : y.elegidas));
  const { opcionElegida: _antes, ...resto } = h;
  return todo.length ? { ...resto, opcionElegida: todo.join(', ') } : resto;
}

/** ¿Tiene esa mejora de Animal Enhancement? */
export const tieneMejora = (p: Pick<Personaje, 'habilidades'>, nombre: string): boolean =>
  !!p.habilidades?.some((h) => h.tipo === 'raza' && norm(h.nombre) === 'animal enhancement' && partir(h, [...SIMIC_1, ...SIMIC_5]).includes(nombre));

/** Lo que cambia en la hoja lo elegido. El +1 del caparazón va en hoja.ts, que sabe qué armadura lleva. */
export function modsElegidosRaza(h: HabilidadPj): Modificador[] {
  if (h.tipo === 'dote') return modsElegidosDote(h);
  if (h.tipo !== 'raza' || !h.opcionElegida) return [];
  if (norm(h.nombre) !== 'animal enhancement') {
    if (!esRaza(h)) return [];
    if (delDescanso(h)) {
      const habs = partir(h, OPCIONES_HAB).map((n): Modificador => ({ objetivo: 'compHab', texto: HABILIDADES.find(([, nombre]) => nombre === n)![0] }));
      return [...habs, ...equipoDelDescanso(h).map((n): Modificador => ({ objetivo: 'nota', texto: `Competencia con ${n.toLocaleLowerCase('es')}` }))];
    }
    return h.opcionElegida === 'Swim' ? [{ objetivo: 'vel:nadar', valor: 30, fijar: true }] : h.opcionElegida === 'Fleet of Foot' ? [{ objetivo: 'vel:caminar', valor: 35, fijar: true }] : [];
  }
  const x = partir(h, [...SIMIC_1, ...SIMIC_5]);
  return [
    ...(x.includes('Manta Glide') ? [{ objetivo: 'nota' as const, texto: 'Manta Glide: planea y resta hasta 100 pies a una caída' }] : []),
    ...(x.includes('Nimble Climber') ? [{ objetivo: 'vel:trepar' as const, texto: 'caminar' }] : []),
    ...(x.includes('Underwater Adaptation') ? [{ objetivo: 'vel:nadar' as const, texto: 'caminar' }, { objetivo: 'nota' as const, texto: 'Respira dentro y fuera del agua' }] : []),
  ];
}

/** El semielfo que eligió otro rasgo de su linaje no tiene las dos habilidades de Skill Versatility ni las armas de elfo. */
/**
 * Erratas de visión que el compendio ya corrige (scripts/5etools/razas.ts, `visionDelTexto`) y que las fichas de antes
 * guardan copiadas: [2024] Tiefling de legado abisal, «Darkvision with a range of 60 feet» (no 120); el kithkin de Lorwyn
 * no tiene Darkvision (los 120 son del de Shadowmoor). null: se quita.
 */
const VISION_CORREGIDA: Record<string, number | null> = { 'raza:tiefling-abyssal-legacy-2024': 60, 'raza:kithkin-lorwyn-2024-lfl': null };
export function conVisionCorregida(h: HabilidadPj, m: Modificador): Modificador | null {
  const bien = m.objetivo === 'sentido:oscuridad' && h.compendioId ? VISION_CORREGIDA[h.compendioId] : undefined;
  return bien === undefined || m.valor !== 120 ? m : bien === null ? null : { ...m, valor: bien };
}

export function vaDeOtraVariante(h: HabilidadPj, m: Modificador): boolean {
  if (h.tipo === 'dote') return sustituidoEnDote(h, m);
  // El githyanki que ya ha vuelto a elegir: lo del creador deja de contar
  if (h.opcionElegida && esRaza(h) && delDescanso(h)?.delCreador && (m.objetivo === 'compHab' || (m.objetivo === 'nota' && COMPETENTE.test(m.texto ?? '')))) return true;
  if (!h.opcionElegida || !esRaza(h) || !opcionesVariante(h.descripcion).length) return false;
  if (h.opcionElegida !== VERSATIL && m.objetivo === 'compHab') return true;
  return h.opcionElegida !== 'Elf Weapon Training' && m.objetivo === 'nota' && /^Competencia con espada larga/.test(m.texto ?? '');
}

/** Un Simic Hybrid con mejoras elegidas, y ninguna de las que se usan. */
export const mejoraSinUso = (h: HabilidadPj): boolean =>
  h.tipo === 'raza' && !!h.opcionElegida && norm(h.nombre) === 'animal enhancement' && !/Acid Spit|Grappling Appendage/.test(h.opcionElegida);

// ── Al crear y al subir de nivel ────────────────────────────────────

/** Lo que su raza le deja elegir para siempre (no lo de cada descanso) a su nivel, y el rasgo en que se guarda. */
export function eleccionDeOrigen(p: Personaje): { h: HabilidadPj; x: EleccionRaza } | null {
  for (const h of separarUsosRaza(p).habilidades ?? []) {
    const x = h.tipo === 'raza' ? eleccionUnica(p, h) : null;
    if (x) return { h, x };
  }
  return null;
}

/** Un personaje con solo esa raza a ese nivel: para saber qué elige antes de que exista. */
export const soloConRaza = (raza: Pick<EntradaRaza, 'id' | 'nombre' | 'descripcion' | 'modificadores'>, nivel: number): Personaje =>
  ({ id: '', nombre: '', raza: raza.nombre, clases: [{ clase: '', nivel }], habilidades: [{ id: 'raza', nombre: raza.nombre, tipo: 'raza', compendioId: raza.id, descripcion: raza.descripcion, modificadores: raza.modificadores }] }) as unknown as Personaje;

/** El personaje con esas opciones de su raza elegidas; lo que no cabe a su nivel no entra. */
export function conEleccionDeOrigen(p: Personaje, nombres: readonly string[] | undefined): Personaje {
  return (nombres ?? []).reduce((q, nombre) => {
    const o = eleccionDeOrigen(q);
    if (!o || o.x.elegidas.length >= o.x.cuantas || o.x.elegidas.includes(nombre) || !o.x.opciones.some((y) => y.nombre === nombre)) return q;
    const h = elegirDeRaza(q, o.h, nombre), sep = separarUsosRaza(q);
    return { ...sep, habilidades: sep.habilidades!.map((y) => (y.id === h.id ? h : y)) };
  }, p);
}

/** Solo lo elegido que cuenta a su nivel: al rehacer el nivel 5, la segunda mejora se vuelve a elegir. */
export function soloLoDeSuNivel(p: Personaje): Personaje {
  const o = eleccionDeOrigen(p);
  if (!o?.h.opcionElegida || o.h.opcionElegida === o.x.elegidas.join(', ')) return p;
  return { ...p, habilidades: p.habilidades!.map((h) => (h.id === o.h.id ? { ...h, opcionElegida: o.x.elegidas.join(', ') } : h)) };
}

/** Lo elegido (sin lo que `p` ya tenía) al pulsar `nombre`. */
export function alternarDeOrigen(p: Personaje, nombres: readonly string[] | undefined, nombre: string): string[] {
  const q = conEleccionDeOrigen(p, nombres), o = eleccionDeOrigen(q), ya = eleccionDeOrigen(p)?.x.elegidas ?? [];
  if (!o || ya.includes(nombre) || !o.x.opciones.some((y) => y.nombre === nombre)) return [...(nombres ?? [])];
  const h = elegirDeRaza(q, o.h, nombre);
  return (eleccionUnica(q, h)?.elegidas ?? []).filter((y) => !ya.includes(y));
}

/** De los rasgos de un linaje entre los que se elige, los que dan conjuros. */
const CON_CONJUROS = ['Drow Magic', 'Cantrip'];
/** El semielfo que eligió un rasgo sin conjuros: no tiene los de Drow Magic ni el truco de mago. */
export const varianteSinConjuros = (h: Pick<HabilidadPj, 'tipo' | 'id' | 'descripcion' | 'opcionElegida'>): boolean =>
  !!h.opcionElegida && esRaza(h) && opcionesVariante(h.descripcion).length > 0 && !CON_CONJUROS.includes(h.opcionElegida);
/** El semielfo que eligió el truco de mago: lo elige en la ficha si aún no lo tiene. */
export const varianteConTruco = (h: Pick<HabilidadPj, 'tipo' | 'id' | 'descripcion' | 'opcionElegida'>): boolean => h.opcionElegida === 'Cantrip' && esRaza(h) && opcionesVariante(h.descripcion).length > 0;

/** La raza con lo que deja el rasgo elegido de su linaje: solo Skill Versatility da las dos habilidades, y solo dos dan conjuros. Sin elegir, ni unas ni otros. */
export function razaConVariante<T extends EntradaRaza | undefined>(raza: T, nombres: readonly string[] | undefined): T {
  if (!raza || !opcionesVariante(raza.descripcion).length) return raza;
  const r = { ...raza };
  if (nombres?.[0] !== VERSATIL) delete r.eligeHabilidades;
  if (!CON_CONJUROS.includes(nombres?.[0] ?? '')) delete r.conjuros;
  return r;
}

// ── Una vez por descanso largo ──────────────────────────────────────

/**
 * Por qué no puede cambiar ahora lo que se elige tras cada descanso largo (null: puede). Mientras el reloj de la campaña no se
 * mueva se puede corregir, por si se pulsó la carta de al lado. El Máster lo cambia cuando quiera.
 */
export const motivoTrasDescanso = (e: Estado, h: Pick<HabilidadPj, 'elegidaEn'>, esDm: boolean): string | null =>
  esDm || h.elegidaEn === undefined || h.elegidaEn === segundosDe(e) ? null : 'Ya lo ha cambiado desde su último descanso largo';

/** Apunta cuándo lo ha cambiado. Lo que cambia el Máster no gasta el cambio. */
export const apuntarCambio = (e: Estado, h: HabilidadPj, esDm: boolean): HabilidadPj => (esDm ? h : { ...h, elegidaEn: h.elegidaEn ?? segundosDe(e) });

/** ¿Es de las que se eligen tras cada descanso largo? */
export const esDelDescanso = (h: HabilidadPj): boolean => esDoteDelDescanso(h) || (h.tipo === 'raza' && esRaza(h) && !!delDescanso(h));

/** Tras un descanso largo, todos pueden volver a cambiarlo. */
export const permitirCambioTrasDescanso = (p: Personaje): Personaje =>
  p.habilidades?.some((h) => h.elegidaEn !== undefined) ? { ...p, habilidades: p.habilidades.map(({ elegidaEn: _e, ...h }) => h) } : p;

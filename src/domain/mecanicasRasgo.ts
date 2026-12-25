// Mecánicas de los rasgos: lo que un rasgo de la ficha hace por sí solo, además de su texto. Los datos van en el
// propio rasgo (`HabilidadPj.mecanicas`, copiados del compendio al ganarlo, o escritos a mano en uno casero) y aquí
// está el motor de cada tipo:
//
// - `arma`: un ataque más en la hoja (las garras de la Bestia, la Cuchilla psíquica). La hoja lo calcula como el
//   golpe desarmado, con competencia y la mejor característica de las que admite (hoja.ts, `naturales`).
// - `disparador`: una pasiva que salta en un momento (al curar o dañar con un conjuro) y cambia la tirada sin que
//   el jugador haga nada (Discípulo de la vida, Curación suprema, Lanzamiento potente…). Lo usa lanzamiento.ts.
//
// Para automatizar un rasgo nuevo basta con darle sus mecánicas (scripts/5etools/mecanicasRasgos.ts); para un tipo
// de efecto nuevo, una variante en `MecanicaRasgo` (tipos.ts) y su motor aquí. Puro.

import { clasesDeRegla } from './reglas';
import { tieneMejora } from './elegirRaza';
import { FORMA_BESTIAL } from './pasivasRaza';
import { dadoMonje } from './desarmado';
import type { Edicion } from './ediciones';
import type { ArmaRasgo, CantidadRasgo, Caracteristica, DisparadorRasgo, EfectoAtaque, EfectoConjuroRasgo, EventoRasgo, HabilidadPj, MecanicaRasgo, Personaje, RespuestaRasgo, TiradaHab } from './tipos';
import { norm } from './texto';
import { ABREV_CAR as ABREV } from './catalogo';

/** El id de ataque de un arma de rasgo: no es un objeto, pero se tira y se anota igual. */
export const PREFIJO_NATURAL = 'natural:';
export const idArmaRasgo = (h: Pick<HabilidadPj, 'id'>, a: Pick<ArmaRasgo, 'id'>) => `${PREFIJO_NATURAL}${h.id}:${a.id}`;

/** El arma natural de un rasgo de raza que se usa: va por su nombre, para que valga también en los personajes de antes. */
type ConRasgos = Pick<Personaje, 'habilidades'> & Partial<Pick<Personaje, 'efectos'>>;
const ARMAS_RAZA: { nombre: RegExp; arma: ArmaRasgo; si?: (p: ConRasgos) => boolean }[] = [
  // [VRGR] «You add your Constitution modifier, instead of your Strength modifier, to the attack and damage rolls»
  { nombre: /^vampiric bite$/, arma: { tipo: 'arma', id: 'mordisco', nombre: 'Mordisco', dado: '1d4', dano: 'perforante', cars: ['con'], notas: ['Con la mitad de tus PV o menos, con ventaja (2014)'] } },
  // «Make an unarmed strike with your elongated fangs… 1d6 + your Strength modifier, piercing»: solo transformado
  { nombre: /^shifting \(longtooth\)$/, arma: { tipo: 'arma', id: 'colmillos', nombre: 'Colmillos', dado: '1d6', dano: 'perforante' }, si: (p) => !!p.efectos?.some((x) => x.nombre === FORMA_BESTIAL) },
  { nombre: /^animal enhancement$/, arma: { tipo: 'arma', id: 'apendice', nombre: 'Apéndice', dado: '1d6', dano: 'contundente', notas: ['Al impactar, puede agarrar con su acción adicional'] }, si: (p) => tieneMejora(p, 'Grappling Appendage') },
];
/** Las de una subclase. [XGE] «A ranged spell attack with a range of 30 feet… add your Dexterity modifier to its attack and damage rolls. Its damage is radiant, and its damage die is a d4», el de Artes marciales. */
const ARMAS_SUBCLASE: { nombre: RegExp; arma: ArmaRasgo }[] = [
  { nombre: /^radiant sun bolt$/, arma: { tipo: 'arma', id: 'rayo-solar', nombre: 'Rayo solar', dado: 'artes-marciales', dano: 'radiante', cars: ['des'], distancia: true, rango: '30 pies', notas: ['Ataque de conjuro: vale para cualquier ataque de la acción de Atacar'] } },
];
const armaDeNombre = (p: ConRasgos, h: Pick<HabilidadPj, 'nombre' | 'tipo' | 'conjuro'>) => (h.conjuro ? undefined : armaDeRaza(p, h) ?? ARMAS_SUBCLASE.find((x) => x.nombre.test(norm(h.nombre)))?.arma);
const armaDeRaza = (p: ConRasgos, h: Pick<HabilidadPj, 'nombre' | 'tipo'>) => (h.tipo === 'raza' ? ARMAS_RAZA.find((x) => x.nombre.test(norm(h.nombre)) && (!x.si || x.si(p)))?.arma : undefined);

/** Las armas que dan los rasgos del personaje, cada una con el rasgo que la da. */
export function armasDeRasgos(p: ConRasgos): { rasgo: HabilidadPj; arma: ArmaRasgo }[] {
  return (p.habilidades ?? []).flatMap((rasgo) => [...(rasgo.mecanicas ?? []).filter((m): m is ArmaRasgo => m.tipo === 'arma'), ...[armaDeNombre(p, rasgo)].filter((x): x is ArmaRasgo => !!x)].map((arma) => ({ rasgo, arma })));
}

/** El valor de `ArmaRasgo.dado` que pide el dado de Artes marciales del monje. */
export const DADO_ARTES_MARCIALES = 'artes-marciales';

/**
 * El nivel de la clase de la que sale un rasgo: la que tiene puesta su subclase (el rasgo lo recuerda en su
 * `compendioId`, también el de una opción elegida). Si no se sabe, el nivel total.
 */
export function nivelDeRasgo(p: Pick<Personaje, 'clases'>, rasgo: Pick<HabilidadPj, 'compendioId'>): number {
  const c = p.clases.find((x) => (x.subclaseId && rasgo.compendioId?.startsWith(`${x.subclaseId}:`)) || (x.casera && rasgo.compendioId?.startsWith(`${x.casera}:`)));
  return c?.nivel ?? p.clases.reduce((s, x) => s + x.nivel, 0);
}

/** El dado que hace el arma hoy: el de Artes marciales, o el que toque por el nivel de su clase. */
export function dadoDeArma(p: Pick<Personaje, 'clases'>, rasgo: Pick<HabilidadPj, 'compendioId'>, arma: Pick<ArmaRasgo, 'dado' | 'dadoDesde'>, edicion: Edicion): string {
  if (arma.dado === DADO_ARTES_MARCIALES) {
    const monje = clasesDeRegla(p).filter((c) => /^(monj|monk)/i.test(c.clase.trim())).reduce((s, c) => s + c.nivel, 0);
    return dadoMonje(Math.max(1, monje), edicion);
  }
  const nivel = nivelDeRasgo(p, rasgo);
  return [...(arma.dadoDesde ?? [])].sort((a, b) => a.nivel - b.nivel).filter((x) => x.nivel <= nivel).pop()?.dado ?? arma.dado;
}

// ── Mecánicas de opciones de clase (invocaciones) ──────────────────
// Aquí y no solo en el compendio para que valgan también en los personajes que ya las tenían antes de existir:
// el importador (scripts/5etools/curadoOpciones.ts) las copia de aquí a opciones.json.

/** Explosión agonizante: CAR al daño de Eldritch Blast (2014) o del truco elegido (2024, por defecto el mismo). */
export const EXPLOSION_AGONIZANTE: DisparadorRasgo = { tipo: 'disparador', evento: 'dano-conjuro', si: { conjuroElegido: ['Eldritch Blast'] }, efecto: 'sumar', cantidad: { mod: 'car' } };

const EB = ['Eldritch Blast'];
/** Explosión repulsiva: empuja 10 pies a quien impacta (2024: solo Grande o menor, con el truco elegido). */
export const EXPLOSION_REPULSIVA: EfectoConjuroRasgo = { tipo: 'efecto-conjuro', conjuros: EB, efecto: { id: 'repelling-blast', nombre: 'Explosión repulsiva', disparo: 'impacto', tipo: 'otro', descripcion: 'Si quieres, lo empujas hasta 10 pies en línea recta, alejándolo de ti.', empuje: { pies: 10 } } };
export const EXPLOSION_REPULSIVA_2024: EfectoConjuroRasgo = { tipo: 'efecto-conjuro', conjuroElegido: EB, efecto: { ...EXPLOSION_REPULSIVA.efecto, descripcion: 'Si es Grande o más pequeño, puedes empujarlo hasta 10 pies en línea recta, alejándolo de ti.', empuje: { pies: 10, tamanoMax: 'grande' } } };
/** Garra de Hadar (XGE): una vez por turno, acerca 10 pies en línea recta a quien impacta. */
export const GARRA_HADAR: EfectoConjuroRasgo = { tipo: 'efecto-conjuro', conjuros: EB, efecto: { id: 'grasp-of-hadar', nombre: 'Garra de Hadar', disparo: 'impacto', tipo: 'otro', descripcion: 'Una vez en cada uno de tus turnos: puedes acercarlo 10 pies en línea recta hacia ti.', empuje: { pies: 10, atraer: true } } };
/** Lanza de letargo (XGE): una vez por turno, −10 pies de velocidad hasta el final de tu siguiente turno. */
export const LANZA_LETARGO: EfectoConjuroRasgo = { tipo: 'efecto-conjuro', conjuros: EB, efecto: { id: 'lance-of-lethargy', nombre: 'Lanza de letargo', disparo: 'impacto', tipo: 'otro', descripcion: 'Una vez en cada uno de tus turnos: su velocidad baja 10 pies hasta el final de tu siguiente turno.' } };

/** Las mecánicas que lleva cada opción del compendio, por su id. */
export const MECANICAS_OPCIONES: Record<string, MecanicaRasgo[]> = {
  'opcion:agonizing-blast': [EXPLOSION_AGONIZANTE],
  'opcion:agonizing-blast-2024': [EXPLOSION_AGONIZANTE],
  'opcion:repelling-blast': [EXPLOSION_REPULSIVA],
  'opcion:repelling-blast-2024': [EXPLOSION_REPULSIVA_2024],
  'opcion:grasp-of-hadar-xge': [GARRA_HADAR],
  'opcion:lance-of-lethargy-xge': [LANZA_LETARGO],
};

/** El efecto del espíritu invocado (`EFECTO_FUEGO` de circulosDruida.ts, que no se puede importar aquí: daría la vuelta). */
const ESPIRITU_FUEGO = 'Espíritu de fuego salvaje';
const suma = (evento: EventoRasgo, cantidad: CantidadRasgo, si: DisparadorRasgo['si'] = {}): DisparadorRasgo => ({ tipo: 'disparador', evento, si, efecto: 'sumar', cantidad });
/** «A bonus to one damage or healing roll of the spell»: al daño (de esos tipos) o a la curación. */
const danoOCura = (cantidad: CantidadRasgo, si: DisparadorRasgo['si'] = {}, tiposDano?: string[]): DisparadorRasgo[] =>
  [suma('dano-conjuro', cantidad, { ...si, ...(tiposDano ? { tiposDano } : {}) }), suma('curacion-conjuro', cantidad, si)];

/**
 * Los rasgos de subclase que suman a sus propios conjuros, por el id del rasgo: valen también en los personajes que ya los
 * tenían. Se da por hecho que lanza con su foco (las herramientas del alquimista, el arma del artillero, el foco del bardo).
 */
const MECANICAS_SUBCLASE: Record<string, MecanicaRasgo[]> = {
  // «any damage roll that deals acid, fire, necrotic, or poison damage […] your Intelligence modifier (minimum of +1)»; en 2024, sin necrótico
  'subclase:artificer-alchemist-tce:alchemical-savant': danoOCura({ mod: 'int', minimo: 1 }, {}, ['ácido', 'fuego', 'necrótico', 'veneno']),
  'subclase:artificer-alchemist-2024-efa:alchemical-savant': danoOCura({ mod: 'int', minimo: 1 }, {}, ['ácido', 'fuego', 'veneno']),
  'subclase:artificer-artillerist-tce:arcane-firearm': [suma('dano-conjuro', { dado: '1d8' })],
  'subclase:artificer-artillerist-2024-efa:arcane-firearm': [suma('dano-conjuro', { dado: '1d8' })],
  'subclase:bard-spirits-vrgr:spiritual-focus': danoOCura({ dado: '1d6' }, { nivelRasgo: 6 }),
  // Power from Beyond: «when you cast a Bard spell with a spell slot that deals damage or restores Hit Points, roll 1d6»
  'subclase:bard-spirits-2024-rhw:empowered-channeling': danoOCura({ dado: '1d6' }, { conEspacio: true }),
  'subclase:druid-wildfire-tce:enhanced-bond': danoOCura({ dado: '1d8' }, { conEfecto: ESPIRITU_FUEGO }, ['fuego']),
};

/** Lo que hace solo un rasgo: lo suyo o, si es una opción que ya tenía antes de automatizarse, lo de su id. */
export const mecanicasDe = (h: Pick<HabilidadPj, 'mecanicas' | 'compendioId'>): MecanicaRasgo[] =>
  h.mecanicas ?? (h.compendioId ? MECANICAS_OPCIONES[h.compendioId] ?? MECANICAS_SUBCLASE[h.compendioId] ?? [] : []);

/**
 * Los efectos que los rasgos ponen en los ataques de un conjuro (Explosión repulsiva en Eldritch Blast), con el id
 * del rasgo para que no se repitan aunque el rasgo se tenga dos veces.
 */
export function efectosDeConjuro(p: Pick<Personaje, 'habilidades'>, conjuro: string | undefined): EfectoAtaque[] {
  if (!conjuro) return [];
  const r: EfectoAtaque[] = [];
  for (const rasgo of p.habilidades ?? []) {
    for (const m of mecanicasDe(rasgo)) {
      if (m.tipo !== 'efecto-conjuro') continue;
      const lista = m.conjuroElegido ? (rasgo.opcionElegida ? [rasgo.opcionElegida] : m.conjuroElegido) : m.conjuros ?? [];
      if (lista.some((x) => normal(x) === normal(conjuro)) && !r.some((x) => x.id === m.efecto.id)) r.push(m.efecto);
    }
  }
  return r;
}

/** Los disparadores de un evento en la ficha. */
export function disparadoresDe(p: Pick<Personaje, 'habilidades'>, evento: EventoRasgo): { rasgo: HabilidadPj; d: DisparadorRasgo }[] {
  return (p.habilidades ?? []).flatMap((rasgo) => mecanicasDe(rasgo).filter((m): m is DisparadorRasgo => m.tipo === 'disparador' && m.evento === evento)
    // El truco elegido (Explosión agonizante de 2024) pasa a ser la lista de conjuros del disparador
    .map((d) => ({ rasgo, d: d.si?.conjuroElegido ? { ...d, si: { ...d.si, conjuros: rasgo.opcionElegida ? [rasgo.opcionElegida] : d.si.conjuroElegido } } : d })));
}

/** Cuánto vale una cantidad para quien lanza con ese espacio. */
export function cantidadDe(c: CantidadRasgo | undefined, nivelEspacio: number, mod: Partial<Record<Caracteristica, number>>): number {
  if (!c) return 0;
  return Math.max(c.minimo ?? -Infinity, (c.fijo ?? 0) + (c.porNivelEspacio ?? 0) * nivelEspacio + (c.mod ? mod[c.mod] ?? 0 : 0));
}

const normal = (s: string | undefined) => norm(s ?? '');

/** Lo que sabe el disparador del lanzamiento para decidir si salta. */
export interface ContextoLanzamiento {
  lanzadorId: string;
  /** El nivel del conjuro (0 = truco) y el del espacio con que se lanza. */
  nivelConjuro: number;
  /** No es un conjuro sino equipo que se tira: nada de esto lo mejora. */
  equipo?: true;
  nivelEspacio: number;
  /** Gasta un espacio de conjuro (no un ritual, ni un uso gratis). */
  gastaEspacio?: boolean;
  escuela?: string;
  /** Su nombre (en la ficha, el del compendio en inglés). */
  conjuro?: string;
  /** A quién cura (personajes de la party). */
  objetivos: string[];
  /** Modificadores de característica de quien lo lanza. */
  mod: Partial<Record<Caracteristica, number>>;
}

/** De quién es el rasgo: sus efectos y sus clases solo hacen falta para los que dependen de ellos. */
type Lanzador = Pick<Personaje, 'habilidades'> & Partial<Pick<Personaje, 'efectos' | 'clases'>>;

function encaja(p: Lanzador, rasgo: HabilidadPj, d: DisparadorRasgo, cx: ContextoLanzamiento, tipoDano?: string): boolean {
  const si = d.si ?? {};
  if (cx.equipo) return false;
  if (si.conEspacio && !cx.gastaEspacio) return false;
  if (si.nivelRasgo && nivelDeRasgo({ clases: p.clases ?? [] }, rasgo) < si.nivelRasgo) return false;
  if (si.conEfecto && !p.efectos?.some((x) => x.nombre === si.conEfecto)) return false;
  if (si.nivelMin != null && cx.nivelConjuro < si.nivelMin) return false;
  if (si.soloTrucos && cx.nivelConjuro !== 0) return false;
  if (si.escuela && normal(si.escuela) !== normal(cx.escuela)) return false;
  if (si.escuelas && !si.escuelas.some((x) => normal(x) === normal(cx.escuela))) return false;
  if (si.conjuros && !si.conjuros.some((x) => normal(x) === normal(cx.conjuro))) return false;
  if (si.tiposDano && !si.tiposDano.some((t) => normal(t) === normal(tipoDano))) return false;
  if (si.otroObjetivo && !cx.objetivos.some((id) => id !== cx.lanzadorId)) return false;
  return true;
}

/** Lo que las pasivas cambian en la curación de un conjuro. */
export interface PasivasCuracion {
  /** Los dados de curación dan su máximo (Curación suprema). */
  maximizar: boolean;
  /** Los dan solo para quien está a 0 PV (Círculo de mortalidad). */
  maximizarCaidos: boolean;
  /** Lo que se suma a la curación de cada objetivo (Discípulo de la vida). */
  suma: number;
  /** Dados que se suman a su tirada de curación (Enhanced Bond). */
  dados: string[];
  /** Lo que se cura quien lo lanza (Sanador bendito). */
  curaLanzador: number;
  /** «Discípulo de la vida: +3 a la curación», para la tarjeta. */
  notas: string[];
}

/** Las pasivas de quien lanza un conjuro que cura. Quien llama decide si el conjuro cura. */
export function pasivasCuracion(p: Lanzador, cx: ContextoLanzamiento): PasivasCuracion {
  const r: PasivasCuracion = { maximizar: false, maximizarCaidos: false, suma: 0, dados: [], curaLanzador: 0, notas: [] };
  for (const { rasgo, d } of disparadoresDe(p, 'curacion-conjuro')) {
    if (!encaja(p, rasgo, d, cx)) continue;
    if (d.efecto === 'sumar' && d.cantidad?.dado) { r.dados.push(d.cantidad.dado); r.notas.push(`${rasgo.nombre}: +${d.cantidad.dado} a la curación`); continue; }
    const n = cantidadDe(d.cantidad, cx.nivelEspacio, cx.mod);
    if (d.efecto === 'maximizar' && d.si?.objetivoA0) { r.maximizarCaidos = true; r.notas.push(`${rasgo.nombre}: a quien estaba a 0 PV, los dados de curación le dan su máximo`); }
    else if (d.efecto === 'maximizar') { r.maximizar = true; r.notas.push(`${rasgo.nombre}: los dados de curación dan su máximo`); }
    else if (d.efecto === 'sumar' && n > 0) { r.suma += n; r.notas.push(`${rasgo.nombre}: +${n} a la curación`); }
    else if (d.efecto === 'curar-lanzador' && n > 0) { r.curaLanzador += n; r.notas.push(`${rasgo.nombre}: recuperas ${n} PV`); }
  }
  return r;
}

/** ¿Suma en cada ataque del conjuro? Las del truco elegido (Agonizing Blast) y las de todos los trucos; las demás, a una sola tirada. */
const enCadaAtaque = (d: DisparadorRasgo) => !!d.si?.conjuroElegido || !!d.si?.soloTrucos;

/**
 * Las pasivas de daño: cada una suma a la primera tirada de daño que encaje (por tipo de daño), una sola vez por
 * conjuro, como dicen las reglas («to one damage roll»). Con varios ataques (`ataques`), lo que va a una sola tirada sale
 * aparte, en `unaVez`: lo lleva el primer daño que se tire (unaVez.ts). Devuelve las tiradas ya cambiadas y las notas.
 */
export function pasivasDano(p: Lanzador, cx: ContextoLanzamiento, tiradas: TiradaHab[], ataques = 1): { tiradas: (TiradaHab & { unaVez?: string })[]; notas: string[] } {
  let r: (TiradaHab & { unaVez?: string })[] = tiradas;
  const notas: string[] = [];
  for (const { rasgo, d } of disparadoresDe(p, 'dano-conjuro')) {
    if (d.efecto !== 'sumar') continue;
    const i = r.findIndex((t) => t.tipo === 'dano' && encaja(p, rasgo, d, cx, t.etiqueta));
    if (i < 0) continue;
    const n = d.cantidad?.dado ?? Math.max(0, cantidadDe(d.cantidad, cx.nivelEspacio, cx.mod));
    if (!n) continue;
    const aparte = ataques > 1 && !enCadaAtaque(d);
    r = r.map((t, j) => (j !== i ? t : aparte ? { ...t, unaVez: `${t.unaVez ?? ''}+${n}` } : { ...t, formula: `${t.formula}+${n}` }));
    notas.push(`${rasgo.nombre}: +${n} al daño${r[i].etiqueta ? ` ${r[i].etiqueta}` : ''}${aparte ? ' de un solo ataque' : ''}`);
  }
  return { tiradas: r, notas };
}

function textoCantidad(c: CantidadRasgo | undefined): string {
  const partes = [c?.fijo ? String(c.fijo) : '', c?.porNivelEspacio ? (c.porNivelEspacio === 1 ? 'nivel del espacio' : `${c.porNivelEspacio} × nivel del espacio`) : '', c?.mod ? `tu mod. de ${ABREV[c.mod]}${c.minimo ? ` (mínimo ${c.minimo})` : ''}` : '', c?.dado ?? ''];
  return partes.filter(Boolean).join(' + ');
}

const TIRADA_RESP: Record<RespuestaRasgo['tirada'], string> = { d20: 'una tirada con d20', ataque: 'un ataque', salvacion: 'una salvación', prueba: 'una prueba' };
const DE_RESP: Record<RespuestaRasgo['de'], string> = { mia: 'tuya', aliado: 'de un aliado', enemigo: 'de un enemigo', cualquiera: 'de cualquiera' };
const PIEZA_RESP: Record<RespuestaRasgo['pieza'], string> = {
  sumar: 'suma', restar: 'resta', repetir: 'se repite y cuenta la nueva', 'repetir-mejor': 'se repite y cuenta la mejor',
  'repetir-peor': 'se repite y cuenta la peor', ventaja: 'pasa a tener ventaja', desventaja: 'pasa a tener desventaja', valor: 'el d20 pasa a valer',
};

/** P4, en una frase: «Tras ver un ataque de un enemigo contra ti, si acierta: resta 1d8 (reacción)». */
export function describirRespuesta(m: RespuestaRasgo): string {
  const contra = m.contra === 'mi' ? ' contra ti' : m.contra === 'aliado' ? ' contra ti o un aliado' : '';
  const solo = m.soloSiCambia ? (m.de === 'enemigo' ? ', si acierta' : ', si falla') : '';
  const cant = m.cantidad?.trim() ?? '';
  const pieza = m.pieza === 'sumar' || m.pieza === 'restar' || m.pieza === 'valor'
    ? `${PIEZA_RESP[m.pieza]}${cant ? ` ${cant}` : ''}`
    : `${PIEZA_RESP[m.pieza]}${cant && m.pieza.startsWith('repetir') ? ` +${cant}` : ''}`;
  return `Tras ver ${TIRADA_RESP[m.tirada]} ${DE_RESP[m.de]}${contra}${solo}: ${pieza}${m.reaccion ? ' (reacción)' : ''}`;
}

/** Lo que hace sola una mecánica, en una línea para el jugador: «Ataque: Garras 1d6 cortante (FUE)». */
export function describirMecanica(m: MecanicaRasgo): string {
  if (m.tipo === 'arma') {
    const cars = (m.cars?.length ? m.cars : ['fue' as Caracteristica]).map((c) => ABREV[c]).join(' o ');
    const dado = m.dado === DADO_ARTES_MARCIALES ? 'dado de Artes marciales' : m.dado;
    const sube = m.dadoDesde?.length ? ` (${m.dadoDesde.map((x) => `${x.dado} desde el nivel ${x.nivel}`).join(', ')})` : '';
    return `Ataque en tu hoja: ${m.nombre}, ${dado}${sube} ${m.dano} + ${cars}${m.alcance && m.alcance > 5 ? `, alcance ${m.alcance} pies` : ''}${m.rango ? `, ${m.rango}` : ''}`;
  }
  if (m.tipo === 'respuesta') return describirRespuesta(m);
  if (m.tipo === 'efecto-conjuro') {
    const cuales = m.conjuros?.length ? m.conjuros.join(', ') : `el truco elegido (${(m.conjuroElegido ?? []).join(', ')} si no eliges otro)`;
    return `Al impactar con ${cuales}: ${m.efecto.nombre}${m.efecto.empuje ? ` (${m.efecto.empuje.atraer ? 'atrae' : 'empuja'} ${m.efecto.empuje.pies} pies; la Mesa enseña adónde)` : ''}. Automático`;
  }
  const si = m.si ?? {};
  const cuando = m.evento === 'curacion-conjuro' ? 'Al curar con un conjuro' : 'Al dañar con un conjuro';
  const filtro = [
    si.soloTrucos ? 'truco' : si.nivelMin ? `de nivel ${si.nivelMin} o más` : '',
    si.escuela ? `de ${si.escuela.toLowerCase()}` : '',
    si.escuelas?.length ? `de ${si.escuelas.map((x) => x.toLowerCase()).join(' o ')}` : '',
    si.conjuros?.length ? `de tu lista (${si.conjuros.join(', ')})` : '',
    si.conjuroElegido?.length ? `con el truco elegido (${si.conjuroElegido.join(', ')} si no eliges otro)` : '',
    si.tiposDano?.length ? `de ${si.tiposDano.join(' o ')}` : '',
    si.otroObjetivo ? 'a otra criatura' : '',
    si.objetivoA0 ? 'a quien está a 0 PV' : '',
    si.conEspacio ? 'gastando un espacio' : '',
    si.nivelRasgo ? `desde el nivel ${si.nivelRasgo}` : '',
    si.conEfecto ? `con ${si.conEfecto}` : '',
  ].filter(Boolean).join(', ');
  const que = m.efecto === 'maximizar' ? 'los dados dan su máximo' : m.efecto === 'curar-lanzador' ? `tú recuperas ${textoCantidad(m.cantidad)} PV` : `+${textoCantidad(m.cantidad)}`;
  return `${cuando}${filtro ? ` (${filtro})` : ''}: ${que}. Automático`;
}

/**
 * PV temporales que gana quien lanza cierto conjuro. [2024] Hunter's Rime: «When you cast Hunter's Mark, you gain Temporary Hit
 * Points equal to 1d10 plus your Ranger level»; [2014] Grasping Tentacles: «Whenever you cast [Evard's black tentacles]… a number
 * of temporary hit points equal to your warlock level».
 */
const TEMPORALES_AL_LANZAR: { rasgo: string; conjuro: string; clase: RegExp; dado?: string }[] = [
  { rasgo: "Hunter's Rime", conjuro: "hunter's mark", clase: /^(?:explorador|ranger)/, dado: '1d10' },
  { rasgo: 'Grasping Tentacles', conjuro: "evard's black tentacles", clase: /^(?:brujo|warlock)/ },
];
export function temporalesAlLanzar(p: Pick<Personaje, 'habilidades' | 'clases'>, conjuro: string): { formula: string; origen: string } | null {
  const x = TEMPORALES_AL_LANZAR.find((y) => y.conjuro === norm(conjuro) && p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === norm(y.rasgo)));
  if (!x) return null;
  const nivel = clasesDeRegla(p).reduce((n, c) => (x.clase.test(norm(c.clase)) ? n + c.nivel : n), 0);
  return { formula: [x.dado, nivel].filter(Boolean).join('+'), origen: x.rasgo };
}

// Progresión de un personaje: qué da cada nivel de una clase del compendio (PV, rasgos, subclase, mejora de
// característica o dote, opciones de clase y conjuros) y cómo se aplica a la ficha con lo que el jugador ha elegido.
// Es el motor común del creador de personajes (creador.ts: crear es aplicar el nivel 1) y de la subida de nivel.
// Todo son funciones puras; los ids de los rasgos nuevos se dan desde fuera para que repetir el cambio no los duplique.

import { conCaserasAlDia } from './clasesCaseras';
import { rasgoEnFicha } from './rasgosCaseros';
import { doteDeOpcion, motivoEntrada, motivoRepetida, rasgoDeEntrada, rasgosDeOpcionesDote, type Eleccion, type EleccionClase, type EntradaClase, type EntradaCompendio, type EntradaConjuro, type EntradaDote, type EntradaObjeto, type EntradaOpcion, type EntradaRaza, type EntradaTrasfondo, type OpcionClase, type RasgoClase, type SubclaseCompendio } from './compendio';
import { carsAElegir, conCaracteristica, conjurosAlDia, eleccionPrevia, elegirCarConjuros, faltaConjuros, listaDe, rasgosDeConjuros, type ConConjuros, type EleccionConjuros } from './conjurosOtorgados';
import { conjurosDeRasgos, esDeSavant } from './conjurosRasgo';
import { conPlanos } from './planesArtifice';
import { conMejorasDeft, segunVariante } from './variantesTasha';
import { cambiosDeNivel, carDeDote, claveDe, rasgosDeCambios, faltaEnCambios, quitadosPorCambios, saleDe, type CambioElegido } from './cambiosNivel';
import { preparadosMax, vaAparte } from './conjuros';
import type { Edicion } from './ediciones';
import { rasgoPersonalizado, validarHabilidad } from './habilidades';
import { conEleccionDeOrigen, soloLoDeSuNivel } from './elegirRaza';
import { hoja } from './hoja';
import { competentesEn, conExpertoSiYa, eleccionesTexto, esRasgoDeOpcion, expertoDe, motivoExperto, opcionDeMas, origenesDeRegla, rasgoDeOpcionTexto, rasgoExperto, rasgoQueSigue, rasgosQueQuita, reglaDeTitulo, reglasDe, sinMenus, subDeClase, textoSinOpciones, tituloEleccion } from './decisiones';
import { idMaestria } from './maestrias';
import { ajustarUsosPorNivel } from './rasgosAuto';
import { DESCRIPCION_MAX } from './registro';
import { herramientasDeClase, herramientasElegidas } from './herramientasOrigen';
import { competenciasMulticlase } from './multiclase';
import { modificador, nivelTotal } from './reglas';
import { conConjurosDeSubclase, conjuroPorNombre, conjurosQueDan, siempreConEleccion } from './conjurosSubclase';
import { subConEleccion } from './eleccionConjuros';
import { claseDelCompendio, conSubclase, idDeRasgo, slug } from './subclases';
import { conTruco, sinTruco } from './trucoInvocacion';
import { conTamanoDeNivel } from './usosRaza';
import type { Caracteristica, Estado, Habilidad, HabilidadPj, Personaje } from './tipos';

/** El compendio de una edición, separado por lo que es cada cosa. */
export interface Catalogo {
  edicion: Edicion;
  clases: EntradaClase[];
  razas: EntradaRaza[];
  trasfondos: EntradaTrasfondo[];
  dotes: EntradaDote[];
  opciones: EntradaOpcion[];
  conjuros: EntradaConjuro[];
  objetos: EntradaObjeto[];
}

export function catalogoDe(lista: EntradaCompendio[], edicion: Edicion): Catalogo {
  const de = <T extends EntradaCompendio>(categoria: T['categoria']) => lista.filter((x): x is T => x.categoria === categoria && x.version === edicion);
  return {
    edicion, clases: de<EntradaClase>('clase').map((c) => conPlanos(conMejorasDeft(c), de<EntradaObjeto>('magico' as 'objeto'))), razas: de<EntradaRaza>('raza'), trasfondos: de<EntradaTrasfondo>('trasfondo'), dotes: de<EntradaDote>('dote'),
    opciones: de<EntradaOpcion>('opcion'), conjuros: de<EntradaConjuro>('conjuro'), objetos: de<EntradaObjeto>('objeto'),
  };
}

/** Una dote elegida, con su reparto de puntos y sus habilidades si los pide. */
export interface EleccionDote extends Eleccion { doteId: string }

/** Una opción elegida dentro de una elección de clase; si es una dote (estilos de 2024, dones épicos), con su reparto. */
export interface OpcionElegida extends Eleccion { nombre: string }

export type ModoConjuros = 'preparados' | 'conocidos' | 'libro' | 'lista';

export interface GananciaConjuros {
  /** Cuántos trucos y conjuros NUEVOS se eligen en este nivel. */
  trucos: number;
  conjuros: number;
  /** Nivel de conjuro más alto que puede elegir. */
  nivelMax: number;
  /** `lista`: prepara de toda la lista de su clase (clérigo de 2014): elige los que quiera llevar ya en la ficha. */
  modo: ModoConjuros;
}

export interface EleccionGanada { eleccion: EleccionClase; nuevas: number; deSubclase: boolean }

/** Lo que da un nivel de una clase. */
export interface Ganancia {
  clase: EntradaClase;
  nivel: number;
  /** Es el primer nivel del personaje: el dado de golpe entero y las competencias de la clase. */
  primerNivel: boolean;
  pvDado: number;
  pvFijo: number;
  rasgos: RasgoClase[];
  eligeSubclase: boolean;
  subclase: SubclaseCompendio | null;
  /** Los rasgos de subclase que tocan: con una recién elegida, todos hasta este nivel. */
  rasgosSubclase: RasgoClase[];
  mejora: boolean;
  /** [2024] Nivel 19 (Epic Boon): la mejora es «an Epic Boon feat or another feat of your choice for which you qualify». */
  donEpico?: true;
  elecciones: EleccionGanada[];
  conjuros: GananciaConjuros | null;
  /** [5e] Experto: cuántas competencias se duplican y si pueden ser las herramientas de ladrón. Depende de las competencias ya elegidas. */
  experto: { cuantas: number; herramientas: boolean } | null;
  /** En el creador, que reparte el total entre los niveles y no deja coger los que ya da la clase. */
  alCrear?: true;
  /** Los rasgos de este nivel que dan conjuros a elegir (Arcano místico, «Savant»…: conjurosRasgo.ts). */
  conjurosRasgo: ConConjuros[];
}

/** Un nivel ya subido: lo que se eligió y lo que dejó en la ficha. */
export interface NivelGanado {
  claseId: string;
  nivel: number;
  d: DecisionesNivel;
  /** PV máximos que dio, sin objetos. */
  pv: number;
  /** Ids de los rasgos y conjuros que añadió. */
  nuevos: string[];
  /** En este nivel se eligió la subclase. */
  subclase?: true;
  /** Al crear por encima de nivel 1, los conjuros podían ser de cualquiera de los que ya lanza. */
  nivelMax?: number;
  /** Las habilidades que dio entrar en esta clase como multiclase. */
  habilidades?: Habilidad[];
  /** Y las herramientas. */
  herramientas?: string[];
  /** Lo que salió de la ficha al cambiarlo por otra cosa en este nivel (cambiosNivel.ts): vuelve si el nivel se baja. */
  quitados?: HabilidadPj[];
}

export interface DecisionesNivel {
  /** Lo que salió en el dado de golpe; sin él, el valor fijo. */
  pv?: number;
  subclaseId?: string;
  mejora?: EleccionDote;
  /**
   * En lugar de la mejora o la dote: un rasgo escrito a mano (las «cajas» que el DM hace para cada personaje). Con él,
   * `mejora` no cuenta.
   */
  rasgoPropio?: HabilidadPj;
  /** Por el nombre de la elección («Fighting Style»), las opciones nuevas. */
  elecciones?: Record<string, OpcionElegida[]>;
  /** Ids del compendio de los trucos y conjuros nuevos. */
  conjuros?: string[];
  /** Solo en el primer nivel del personaje: las habilidades de la clase. */
  habilidades?: Habilidad[];
  /** Al entrar en la clase como multiclase, el instrumento del bardo (herramientasOrigen.ts). No es obligatorio. */
  herramientas?: string[];
  /** Las competencias que se duplican con Experto (habilidades, o `herramientas-ladron`). */
  experto?: string[];
  /** Los conjuros elegidos de los rasgos que los dan (conjurosRasgo.ts), por el id del rasgo. */
  conjurosRasgo?: Record<string, EleccionConjuros>;
  /** Lo que cambia por otra cosa de lo que ya tenía (una invocación, un conjuro conocido…), por el id del cambio: cambiosNivel.ts. */
  cambios?: Record<string, CambioElegido>;
  /** Con qué característica lanza los conjuros de una raza o una dote que aún no lo había dicho, por su id: avanceRaza.ts. */
  carOrigen?: Record<string, Caracteristica>;
  /** Un nivel guardado que se vuelve a aplicar tal cual (rehacerNivel.ts): si entonces se pedían menos conjuros o su «Savant» no pedía nada, vale. */
  deAntes?: true;
  /** Lo que su raza deja elegir a ese nivel (la segunda mejora del Simic Hybrid, al 5): elegirRaza.ts. */
  deRaza?: string[];
}

/** El total acumulado de una elección a ese nivel: el valor del último nivel en que cambió. */
const totalEn = (porNivel: Record<number, number>, nivel: number) =>
  Object.entries(porNivel).reduce((mejor, [n, total]) => (Number(n) <= nivel && Number(n) >= mejor[0] ? [Number(n), total] : mejor), [0, 0])[1];

/** [5e] Nivel de conjuro más alto de una clase sola a ese nivel. */
export function nivelMaxConjuro(clase: EntradaClase, nivel: number): number {
  const c = clase.conjuros;
  if (!c) return 0;
  if (c.progresion === 'completo') return Math.min(9, Math.ceil(nivel / 2));
  if (c.progresion === 'propia') return (c.espacios?.[Math.min(20, nivel) - 1] ?? []).reduce((m, n, i) => (n > 0 ? i + 1 : m), 0);
  if (c.progresion === 'pacto') return Math.min(5, Math.ceil(nivel / 2));
  if (c.progresion === 'tercio') return nivel < 3 ? 0 : Math.min(4, Math.ceil(nivel / 6));
  // Medios lanzadores: el de 2014 empieza a nivel 2; el artífice y los de 2024, a nivel 1
  if (c.progresion === 'medio' && nivel < 2 && clase.version !== '2024') return 0;
  return Math.min(5, Math.ceil(Math.ceil(nivel / 2) / 2));
}

function conjurosDe(clase: EntradaClase, nivel: number, nivelMaxForzado?: number): GananciaConjuros | null {
  const c = clase.conjuros;
  if (!c) return null;
  const sube = (t?: number[]) => (t ? (t[nivel - 1] ?? 0) - (nivel > 1 ? t[nivel - 2] ?? 0 : 0) : 0);
  const nivelMax = Math.max(nivelMaxConjuro(clase, nivel), nivelMaxForzado ?? 0);
  const trucos = Math.max(0, sube(c.trucos));
  let modo: ModoConjuros = 'lista';
  let conjuros = 0;
  // [5e y 5.5e] El libro del mago: seis conjuros de nivel 1 y dos más por nivel. «Conjuros preparados» de la tabla de 2024 es otra
  // cosa: cuántos de los del libro puede llevar listos («choose four spells from your spellbook»)
  if (clase.ingles === 'Wizard' || clase.casera?.magia?.modo === 'libro') { modo = 'libro'; conjuros = nivel === 1 ? 6 : 2; }
  else if (c.preparados) { modo = 'preparados'; conjuros = Math.max(0, sube(c.preparados)); }
  else if (c.conocidos) { modo = 'conocidos'; conjuros = Math.max(0, sube(c.conocidos)); }
  if (!trucos && !conjuros && !nivelMax) return null;
  return { trucos, conjuros, nivelMax, modo };
}

export const entradaDe = (p: Personaje | undefined, clase: EntradaClase) => p?.clases.find((c) => claseDelCompendio([clase], c, clase.version));

/** Qué da el nivel `nivel` de esa clase a ese personaje; `subclaseId` es la que está eligiendo ahora, si elige. */
/** Al crear a nivel N, `nivelMaxForzado` es el nivel de conjuro que alcanza al final: el total de conocidos es libre hasta ese nivel (se pueden haber cambiado al subir). */
export function gananciaDeNivel(clase: EntradaClase, nivel: number, p?: Personaje, subclaseId?: string, nivelMaxForzado?: number): Ganancia {
  const tiene = entradaDe(p, clase);
  const primerNivel = !p || nivelTotal(p) === 0;
  const subclases = clase.subclases ?? [];
  const eligeSubclase = !tiene?.subclaseId && subclases.length > 0 && nivel >= (clase.nivelSubclase ?? 3);
  const subclase = subclases.find((s) => s.id === (eligeSubclase ? subclaseId : tiene?.subclaseId)) ?? null;
  const delNivel = (clase.rasgos ?? []).filter((r) => r.nivel === nivel);
  const ganadas = (lista: EleccionClase[] | undefined, deSubclase: boolean, desde: number): EleccionGanada[] => (lista ?? [])
    .map((eleccion) => ({ eleccion, deSubclase, nuevas: totalEn(eleccion.porNivel, nivel) - totalEn(eleccion.porNivel, desde) }))
    .filter((x) => x.nuevas > 0 && (x.eleccion.opciones?.length ?? 0) > 0);
  const variante = segunVariante(clase, p, delNivel, eleccionesTexto(subDeClase(clase), nivel));
  // Una subclase recién elegida trae de golpe todo lo que daba hasta este nivel
  // Las elecciones que el compendio solo trae como texto (espíritu totémico…): una por rasgo, en su nivel
  const deTexto: EleccionGanada[] = [
    ...eleccionesTexto(subclase, nivel, eligeSubclase ? 1 : nivel).map((eleccion) => ({ eleccion, nuevas: 1, deSubclase: true })),
    // Y las de la propia clase (orden divina, furia elemental de 2024: A2.12)
    ...variante.menus.map((eleccion) => ({ eleccion, nuevas: 1, deSubclase: false })),
  ];
  const reglasClase = reglasDe(subDeClase(clase));
  const todas = [...ganadas(clase.elecciones, false, nivel - 1), ...ganadas(subclase?.elecciones, true, eligeSubclase ? 0 : nivel - 1), ...deTexto];
  // [2024] Epic Boon: «You gain an Epic Boon feat or another feat of your choice for which you qualify». No es un menú aparte
  // solo de dones: es la mejora de siempre (subir características o una dote), con los dones épicos entre las dotes
  const esDon = todas.some((x) => x.eleccion.tipo.includes('dote:EB'));
  const elecciones = esDon ? todas.filter((x) => !x.eleccion.tipo.includes('dote:EB')) : todas;
  return {
    clase, nivel, primerNivel, pvDado: clase.dadoGolpe, pvFijo: primerNivel ? clase.dadoGolpe : clase.dadoGolpe / 2 + 1,
    // El rasgo de clase con menú va sin las opciones: la elegida va aparte, como su propio rasgo
    rasgos: variante.rasgos.filter((r) => !r.deSubclase && !r.mejora && r.descripcion).map((r) => {
      const regla = reglasClase.find((x) => x.rasgo === r.nombre && x.nivel === r.nivel);
      return regla ? { ...r, descripcion: textoSinOpciones(r.descripcion, regla) || r.descripcion } : r;
    }),
    eligeSubclase, subclase,
    rasgosSubclase: (subclase?.rasgos ?? []).filter((r) => r.descripcion && !esRasgoDeOpcion(subclase!, r) && (eligeSubclase ? r.nivel <= nivel : r.nivel === nivel)).map((r) => {
      const regla = reglasDe(subclase).find((x) => x.rasgo === r.nombre && x.nivel === r.nivel);
      return regla ? { ...r, descripcion: textoSinOpciones(r.descripcion, regla) || r.descripcion } : r;
    }),
    mejora: delNivel.some((r) => r.mejora) || esDon, ...(esDon ? { donEpico: true as const } : {}),
    elecciones,
    conjuros: conjurosDe(clase, nivel, nivelMaxForzado), ...(nivelMaxForzado ? { alCrear: true as const } : {}),
    experto: expertoDe(clase, nivel),
    conjurosRasgo: conjurosDeRasgos(clase.reglasDe ?? clase.id, subclase?.id, delNivel, (subclase?.rasgos ?? []).filter((r) => (eligeSubclase ? r.nivel <= nivel : r.nivel === nivel)),
      (n) => (eligeSubclase ? n <= nivel : n === nivel)),
  };
}

/** La elección es de dotes (estilos de combate y dones épicos de 2024) y no de opciones de clase. */
export const esDeDotes = (e: EleccionClase) => e.tipo.some((t) => t.startsWith('dote:'));

/** La ficha del compendio de una opción elegida: la dote o la opción de clase con ese nombre. */
export function fichaDeOpcion(cat: Catalogo, e: EleccionClase, nombre: string): EntradaDote | EntradaOpcion | undefined {
  // Las opciones caseras de una lista del manual llevan lo suyo en la propia opción
  if (e.tipo.some((t) => t === 'texto' || t === 'casera' || t.startsWith('plano')) || e.opciones?.find((o) => o.nombre === nombre)?.casero) return undefined;
  return esDeDotes(e) ? cat.dotes.find((d) => d.nombre === nombre) : cat.opciones.find((o) => o.nombre === nombre);
}

/** Por qué no vale esa dote con lo elegido (falta el reparto, sobran puntos…), o null. */
export function motivoDote(cat: Catalogo, el: EleccionDote | undefined): string | null {
  if (!el) return 'Elige una mejora de característica o una dote';
  const dote = cat.dotes.find((d) => d.id === el.doteId);
  if (!dote) return 'Esa dote no está en el compendio de esta edición';
  const m = motivoEntrada(dote, el);
  return m && `${/^ability score improvement$/i.test(dote.nombre) ? 'Mejora de característica' : dote.nombre}: ${m}`;
}

/**
 * Si la opción pide un don del pacto («Pact of the Tome») que aún no tiene ni elige en este mismo nivel, la frase del
 * motivo. El don se gana en el nivel 3 (2014) o es otra invocación (2024), así que en nivel 2 nunca está.
 */
export function pactoQueFalta(o: { prerrequisito?: string }, p?: Personaje, d?: DecisionesNivel): string | undefined {
  const pacto = o.prerrequisito?.match(/Pact of the \w+/)?.[0];
  if (!pacto) return undefined;
  const tiene = (p?.habilidades ?? []).some((h) => h.nombre === pacto)
    || Object.values(d?.elecciones ?? {}).some((l) => l.some((x) => x.nombre === pacto));
  return tiene ? undefined : `Pide ${pacto}`;
}

/** Si la opción pide otra que no se tiene («Thirsting Blade» para «Devouring Blade»), la frase del motivo. */
function opcionQueFalta(cat: Catalogo, o: OpcionClase, p?: Personaje, d?: DecisionesNivel): string | undefined {
  const pide = o.prerrequisito?.split(', ').find((x) => !x.startsWith('Pact of') && cat.opciones.some((y) => y.nombre === x));
  if (!pide) return undefined;
  const tiene = (p?.habilidades ?? []).some((h) => h.nombre === pide) || Object.values(d?.elecciones ?? {}).some((l) => l.some((x) => x.nombre === pide));
  return tiene ? undefined : `Pide ${pide}`;
}

/** Por qué no puede coger esa opción ahora: el nivel, el pacto, otra opción o el truco que pide. null si puede. */
export function motivoOpcion(cat: Catalogo, o: OpcionClase, nivel: number, p?: Personaje, d?: DecisionesNivel): string | null {
  if (o.nivel && o.nivel > nivel) return `Desde el nivel ${o.nivel}`;
  const falta = pactoQueFalta(o, p, d) ?? opcionQueFalta(cat, o, p, d);
  if (falta) return falta;
  const ficha = cat.opciones.find((x) => x.nombre === o.nombre), truco = ficha && sinTruco(cat, ficha, p, d);
  if (truco) return truco;
  if (/Truco Eldritch Blast/.test(o.prerrequisito ?? '')) {
    const nuevos = [...(d?.conjuros ?? []), ...Object.values(d?.cambios ?? {}).map((c) => c.conjuro)];
    if (!(p?.habilidades ?? []).some((h) => h.nombre === 'Eldritch Blast') && !cat.conjuros.some((x) => x.nombre === 'Eldritch Blast' && nuevos.includes(x.id))) return 'Pide el truco Eldritch Blast';
  }
  return null;
}

/** Lo que falta de una opción elegida (o que entra por otra): que se pueda coger y lo que ella pida a su vez. */
function faltaEnOpcion(cat: Catalogo, eleccion: EleccionClase, o: OpcionElegida, nivel: number, nivelPj: number, yaTiene: ReadonlySet<string>, p?: Personaje, d?: DecisionesNivel): string[] {
  const opcion = eleccion.opciones?.find((x) => x.nombre === o.nombre);
  if (!opcion) return [`${tituloEleccion(eleccion)}: ${o.nombre} no es una de sus opciones`];
  if (opcion.nivel && opcion.nivel > nivel) return [`${o.nombre}: se puede desde el nivel ${opcion.nivel}`];
  const pide = pactoQueFalta(opcion, p, d) ?? opcionQueFalta(cat, opcion, p, d);
  if (pide) return [`${o.nombre}: ${pide.charAt(0).toLowerCase()}${pide.slice(1)}`];
  const base = fichaDeOpcion(cat, eleccion, o.nombre), ficha = base && conTruco(cat, base, p, d, o.opcion);
  if (yaTiene.has(o.nombre) && !ficha?.repetible) return [`${tituloEleccion(eleccion)}: ya tiene ${o.nombre}`];
  if (!ficha) return [];
  const falta: string[] = [];
  try { rasgoDeEntrada(ficha, 'x', o); falta.push(...faltaConjuros(ficha, o, nivelPj, cat.conjuros)); } catch (err) { return [`${o.nombre}: ${(err as Error).message}`]; }
  // La dote que da la opción (Lessons of the First Ones): una que no tenga ya, con lo que pida ella
  const sub = doteDeOpcion(cat.dotes, ficha, o);
  if (!sub) return falta;
  if (yaTiene.has(sub.nombre) && !sub.repetible) return [...falta, `${o.nombre}: ya tiene ${sub.nombre}`];
  try { rasgoDeEntrada(sub, 'x', o.doteOpcion ?? {}); falta.push(...faltaConjuros(sub, o.doteOpcion, nivelPj, cat.conjuros)); } catch (err) { falta.push(`${sub.nombre}: ${(err as Error).message}`); }
  return falta;
}

/** Lo que falta en lo que se cambia por otra cosa de lo que ya tenía, con lo que pida la opción que entra. */
export function faltaAlCambiar(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p?: Personaje): string[] {
  if (!p || !d.cambios) return [];
  const falta = faltaEnCambios(cat, g, d, p);
  const nivelPj = nivelTotal(p) + 1;
  const fuera = new Set(quitadosPorCambios(cat, g, d, p).map((h) => h.id));
  const queda = { ...p, habilidades: (p.habilidades ?? []).filter((h) => !fuera.has(h.id)) };
  const tendra = new Set([...queda.habilidades.map((h) => h.nombre), ...Object.values(d.elecciones ?? {}).flat().map((o) => o.nombre)]);
  for (const c of cambiosDeNivel(cat, g, p)) {
    const e = d.cambios[c.id], sale = saleDe(c, e);
    if (!c.eleccion || !e?.opcion || !sale) continue;
    if (e.opcion.nombre === sale.h.nombre && !fichaDeOpcion(cat, c.eleccion, e.opcion.nombre)?.repetible) falta.push(`${c.titulo}: ${sale.h.nombre} no puede entrar por sí misma`);
    else falta.push(...faltaEnOpcion(cat, c.eleccion, e.opcion, g.nivel, nivelPj, tendra, queda, d));
  }
  return falta;
}

/** Lo que falta por decidir de ese nivel, en frases para el jugador. Vacío: se puede aplicar. */
/** Los conjuros que con ese nivel tiene siempre preparados por su clase y su subclase, contando la que se está eligiendo. */
export function conjurosDados(cat: Catalogo, g: Ganancia, p: Personaje | undefined, d: DecisionesNivel): EntradaConjuro[] {
  const deSub = g.subclase ? siempreConEleccion(cat, subConEleccion(g.subclase, p, [d]), g.nivel) : [];
  if (!p) return deSub;
  const tiene = entradaDe(p, g.clase), suya = { ...tiene, ...entradaDeClase(g.clase, g.nivel), ...(g.subclase ? { subclaseId: g.subclase.id } : {}) };
  return [...new Set([...deSub, ...conjurosQueDan(cat, { ...p, clases: [...p.clases.filter((c) => c !== tiene), suya] })])];
}

/**
 * [5.5e] «Choose additional spells until the number of spells on your list matches the number in the table», y los siempre
 * preparados «don't count against» ese número: si este nivel le da uno que ya había elegido, ese hueco se llena con otro.
 */
export function conjurosDeMas(cat: Catalogo, g: Ganancia, p: Personaje | undefined, d: DecisionesNivel): number {
  if (!p || g.alCrear || cat.edicion !== '2024' || !g.conjuros?.conjuros || !['preparados', 'conocidos'].includes(g.conjuros.modo)) return 0;
  const deOtra = new Set((p.niveles ?? []).filter((n) => n.claseId !== g.clase.id).flatMap((n) => n.nuevos)), salen = new Set(Object.values(d.cambios ?? {}).map((c) => c.fuera));
  const suyos = (p.habilidades ?? []).filter((h) => h.conjuro?.nivel && !h.origen && !h.fuente && !h.conjuro.innato && !deOtra.has(h.id) && !salen.has(claveDe(h)));
  if (!suyos.length) return 0;
  const dados = new Set(conjurosDados(cat, g, p, d).map((x) => x.id));
  return suyos.filter((h) => dados.has(h.compendioId ?? '') || dados.has(conjuroPorNombre(cat.conjuros, h.nombre)?.id ?? '')).length;
}

export function faltaEnNivel(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p?: Personaje): string[] {
  const falta: string[] = [];
  if (d.pv != null && !(Number.isInteger(d.pv) && d.pv >= 1 && d.pv <= g.pvDado)) falta.push(`El dado de golpe es un d${g.pvDado}`);
  if (g.eligeSubclase && !g.subclase) falta.push('Elige subclase');
  // El nivel de personaje que tendrá: los conjuros de una dote se eligen para él
  const nivelPj = (p ? nivelTotal(p) : 0) + 1;
  const conjurosDeDote = (doteId: string | undefined, el: Eleccion | undefined) => {
    const dote = cat.dotes.find((x) => x.id === doteId);
    return dote ? faltaConjuros(dote, el, nivelPj, cat.conjuros) : [];
  };
  if (g.mejora && d.rasgoPropio) { const m = validarHabilidad(d.rasgoPropio); if (m) falta.push(`Rasgo personalizado: ${m.charAt(0).toLowerCase()}${m.slice(1)}`); }
  else if (g.mejora) {
    const m = motivoDote(cat, d.mejora), dote = cat.dotes.find((x) => x.id === d.mejora?.doteId);
    if (m) falta.push(m);
    // [5e] Cada dote se coge una sola vez, salvo que su texto diga otra cosa
    else if (dote && !dote.repetible && p?.habilidades?.some((h) => h.compendioId === dote.id)) falta.push(`Ya tiene ${dote.nombre}`);
    else {
      const repetida = dote && motivoRepetida(dote, p, d.mejora);
      if (repetida) falta.push(`${dote.nombre}: ${repetida.charAt(0).toLowerCase()}${repetida.slice(1)}`);
      falta.push(...conjurosDeDote(d.mejora?.doteId, d.mejora));
    }
  }
  if (g.experto) { const m = motivoExperto(p, g.experto.cuantas, g.experto.herramientas, d.experto, d.habilidades); if (m) falta.push(m); }
  for (const x of g.conjurosRasgo) {
    if (d.deAntes && esDeSavant(x.id) && !d.conjurosRasgo?.[x.id]) continue;
    falta.push(...faltaConjuros(x, { conjuros: d.conjurosRasgo?.[x.id] }, nivelPj, cat.conjuros));
    // Un lanzador de un tercio no aprende dos veces el mismo (los insignia del mago, en cambio, son de los que ya tiene)
    const rep = x.id.endsWith(':spellcasting') && Object.values(d.conjurosRasgo?.[x.id]?.elegidos ?? {}).flat().find((id) => p?.habilidades?.some((h) => h.compendioId === id && h.origen?.endsWith(':spellcasting')));
    if (rep) falta.push(`${x.nombre}: ya tiene ${cat.conjuros.find((y) => y.id === rep)?.nombre ?? 'ese conjuro'}`);
  }
  const yaTiene = new Set((p?.habilidades ?? []).map((h) => h.nombre));
  for (const { eleccion, nuevas } of g.elecciones) {
    const elegidas = d.elecciones?.[eleccion.nombre] ?? [];
    if (eleccion.opcional && !elegidas.length) continue;
    if (elegidas.length !== nuevas || new Set(elegidas.map((o) => o.nombre)).size !== nuevas) { falta.push(`${tituloEleccion(eleccion)}: elige ${elegidas.length && elegidas.length < nuevas ? `${nuevas - elegidas.length} más` : nuevas}`); continue; }
    // Al volver atrás y cambiar el trasfondo o la clase, una competencia ya elegida puede quedar repetida: se perdería sin avisar
    const deMas = d.deAntes ? [] : elegidas.flatMap((o) => { const x = eleccion.opciones?.find((y) => y.nombre === o.nombre), m = x && opcionDeMas(eleccion, x, p, d); return m ? [`${tituloEleccion(eleccion)}: ${o.nombre}, ${m.charAt(0).toLowerCase()}${m.slice(1)}`] : []; });
    if (deMas.length) { falta.push(...deMas); continue; }
    for (const o of elegidas) falta.push(...faltaEnOpcion(cat, eleccion, o, g.nivel, nivelPj, yaTiene, p, d));
  }
  falta.push(...faltaAlCambiar(cat, g, d, p));
  if (g.conjuros) {
    const ids = d.conjuros ?? [];
    const elegidos = ids.map((id) => cat.conjuros.find((x) => x.id === id));
    const tiene = new Set((p?.habilidades ?? []).filter((h) => !vaAparte(h)).map((h) => h.compendioId));
    if (elegidos.some((x) => !x) || new Set(ids).size !== ids.length) falta.push('Hay un conjuro repetido o que no es de esta edición');
    else if (ids.some((id) => tiene.has(id))) falta.push(...elegidos.filter((x) => tiene.has(x!.id)).map((x) => `${x!.nombre} ya está en la ficha: elige otro`));
    else {
      const trucos = elegidos.filter((x) => x!.conjuro.nivel === 0).length;
      const conNivel = elegidos.filter((x) => x!.conjuro.nivel > 0);
      if (trucos !== g.conjuros.trucos) falta.push(g.conjuros.trucos ? `Elige ${g.conjuros.trucos} ${g.conjuros.trucos === 1 ? 'truco' : 'trucos'}` : 'En este nivel no se aprenden trucos');
      if (conNivel.some((x) => x!.conjuro.nivel > g.conjuros!.nivelMax)) falta.push(`Solo conjuros de nivel ${g.conjuros.nivelMax} o menos`);
      const tocan = g.conjuros.conjuros + conjurosDeMas(cat, g, p, d);
      if (g.conjuros.modo !== 'lista' && conNivel.length !== tocan && !(d.deAntes && (g.conjuros.modo === 'libro' || cat.edicion === '2024'))) falta.push(tocan ? `Elige ${tocan} ${tocan === 1 ? 'conjuro' : 'conjuros'}` : 'En este nivel no se aprenden conjuros');
    }
  }
  return falta;
}

/** Los rasgos de clase y subclase que da el nivel con lo decidido: sin el que sustituye la variante elegida (o la variante). */
export function rasgosDelNivel(g: Ganancia, d: DecisionesNivel): RasgoClase[] {
  const quita = new Set(rasgosQueQuita(subDeClase(g.clase), d.elecciones));
  return [...g.rasgos.filter((r) => !quita.has(r.nombre)), ...g.rasgosSubclase];
}

/** El id con el que un rasgo de clase recuerda de dónde viene: «clase:fighter-2024:second-wind». */
export const idRasgoClase = (clase: EntradaClase, r: string | Pick<RasgoClase, 'nombre' | 'casero'>) => idDeRasgo(clase.id, r);

/** Cómo queda apuntada en la ficha una clase recién cogida. */
export const entradaDeClase = (clase: EntradaClase, nivel: number): Personaje['clases'][number] => ({ clase: clase.nombre, nivel, ...(clase.casera ? { casera: clase.id, ...(clase.casera.cuentaComo ? { cuentaComo: clase.casera.cuentaComo } : {}) } : {}) });

const rasgoDeClase = (clase: EntradaClase, r: RasgoClase, id: string): HabilidadPj => (r.casero ? rasgoEnFicha(r.casero, clase.id, 'clase', id) : {
  id, nombre: r.nombre.slice(0, 80), tipo: 'clase', compendioId: idRasgoClase(clase, r.nombre), mecanica: 'texto', descripcion: r.descripcion.slice(0, DESCRIPCION_MAX),
});

/** Sus clases con esa ya al nivel que gana (y la subclase recién elegida), aunque la ficha la llame de otra forma: «Maga» es Mago. */
export function clasesAlSubir(p: Personaje, g: Pick<Ganancia, 'clase' | 'nivel' | 'subclase'>): Personaje['clases'] {
  const tiene = entradaDe(p, g.clase);
  return [...p.clases.filter((c) => c !== tiene), { ...tiene, ...entradaDeClase(g.clase, g.nivel), ...(g.subclase ? { subclase: g.subclase.nombre, subclaseId: g.subclase.id } : {}) }];
}

/**
 * Sube un nivel de esa clase (o la añade a nivel 1) con lo elegido. Lanza un error con lo primero que falte.
 * No pone al día los usos de los rasgos que dependen del nivel: eso lo hace `subirNivel` con el estado entero.
 * Con `sinConjuros` no exige los trucos y conjuros de ese nivel ni los añade (la vista previa del creador, que los elige después).
 */
export function aplicarNivel(p0: Personaje, cat: Catalogo, clase: EntradaClase, nivel: number, d0: DecisionesNivel, ids: () => string, nivelMaxForzado?: number, sinConjuros = false): Personaje {
  const p = sumarNivel(p0, cat, clase, nivel, d0, ids, nivelMaxForzado, sinConjuros);
  if (sinConjuros) return p;
  const antes = new Set((p0.habilidades ?? []).map((h) => h.id));
  const teniaSub = !!entradaDe(p0, clase)?.subclaseId;
  const quitados = d0.cambios ? quitadosPorCambios(cat, gananciaDeNivel(clase, nivel, p0, d0.subclaseId, nivelMaxForzado), d0, p0) : [];
  // Lo que ha dado este nivel, para poder quitarlo o rehacerlo después (rehacerNivel.ts)
  const registro: NivelGanado = {
    claseId: clase.id, nivel, d: sinVacios({ ...d0, deAntes: undefined }), pv: p.pvMax - (nivelTotal(p0) ? p0.pvMax : 0), nuevos: (p.habilidades ?? []).filter((h) => !antes.has(h.id)).map((h) => h.id),
    ...(!teniaSub && entradaDe(p, clase)?.subclaseId ? { subclase: true as const } : {}), ...(nivelMaxForzado ? { nivelMax: nivelMaxForzado } : {}), ...(quitados.length ? { quitados } : {}),
  };
  return { ...p, niveles: [...(p0.niveles ?? []), registro] };
}

/** El rasgo de una opción que no tiene ficha propia en el compendio: una maestría, un plano del artífice. */
function rasgoSinFicha(clase: EntradaClase, dueno: string, eleccion: EleccionClase, o: OpcionElegida, tipo: HabilidadPj['tipo'], id: string): HabilidadPj {
  const x = eleccion.opciones!.find((y) => y.nombre === o.nombre)!;
  if (x.casero) return rasgoEnFicha(x.casero, dueno, tipo, id);
  return {
    id, nombre: x.nombre.slice(0, 80), tipo, mecanica: 'texto', descripcion: (x.enFicha ?? x.descripcion).slice(0, DESCRIPCION_MAX), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : {}), ...(x.objeto ? { icono: x.objeto } : {}),
    compendioId: idMaestria(x) ?? `${clase.id}:opcion:${slug(x.nombre)}`,
  };
}

/** Lo elegido, sin las claves sin valor (la ficha viaja al servidor como JSON). */
const sinVacios = (d: DecisionesNivel): DecisionesNivel => JSON.parse(JSON.stringify(d)) as DecisionesNivel;

function sumarNivel(antes: Personaje, cat: Catalogo, clase: EntradaClase, nivel: number, d0: DecisionesNivel, ids: () => string, nivelMaxForzado: number | undefined, sinConjuros: boolean): Personaje {
  // Al rehacer el nivel en que su raza deja elegir algo más, lo de entonces se vuelve a elegir
  const p0 = d0.deRaza?.length ? soloLoDeSuNivel(antes) : antes;
  const d = sinConjuros ? { ...d0, conjuros: undefined } : d0;
  const tiene = entradaDe(p0, clase);
  if ((tiene?.nivel ?? 0) !== nivel - 1) throw new Error(`${clase.nombre}: el siguiente nivel es el ${(tiene?.nivel ?? 0) + 1}`);
  if (nivelTotal(p0) >= 20) throw new Error('Ya es nivel 20');
  const g = gananciaDeNivel(clase, nivel, p0, d.subclaseId, nivelMaxForzado);
  // Sin conjuros tampoco se exige lo que se decide con ellos (la afinidad divina, la tierra del círculo)
  const falta = faltaEnNivel(cat, sinConjuros ? { ...g, conjuros: null, elecciones: g.elecciones.filter((x) => !x.eleccion.enConjuros || !!d.elecciones?.[x.eleccion.nombre]?.length) } : g, d, p0);
  if (falta.length) throw new Error(falta[0]);

  // [5e] PV: el dado (o su valor fijo) más el modificador de CON, como poco 1
  const pv = Math.max(1, (d.pv ?? g.pvFijo) + modificador(p0.con));
  const clases = tiene ? p0.clases.map((c) => (c === tiene ? { ...c, nivel } : c)) : [...p0.clases, entradaDeClase(clase, nivel)];
  let p: Personaje = { ...p0, clases, pvMax: g.primerNivel ? pv : p0.pvMax + pv, pvActual: g.primerNivel ? pv : p0.pvActual + pv };
  const i = p.clases.findIndex((c) => claseDelCompendio([clase], c, clase.version));

  // Lo que se cambia por otra cosa sale antes de que entre lo nuevo
  const cambiado = new Set(quitadosPorCambios(cat, g, d, p0).map((h) => h.id));
  if (cambiado.size) p = { ...p, habilidades: (p.habilidades ?? []).filter((h) => !cambiado.has(h.id)) };
  const yaTiene = new Set((p.habilidades ?? []).map((h) => h.compendioId));
  // El rasgo «Expertise» no se añade como texto: a la ficha llega lo elegido, con sus pericias
  const quita = new Set(rasgosQueQuita(subDeClase(clase), d.elecciones));
  const nuevos: HabilidadPj[] = g.rasgos.filter((r) => !quita.has(r.nombre) && !yaTiene.has(idRasgoClase(clase, r)) && !(g.experto && r.nombre === 'Expertise')).map((r) => rasgoDeClase(clase, r, ids()));
  if (g.experto) nuevos.push(rasgoExperto(clase, nivel, d.experto ?? [], ids()));
  // Los conjuros elegidos de los rasgos que los dan (Arcano místico, «Savant»…)
  for (const x of g.conjurosRasgo) nuevos.push(...rasgosDeConjuros(x, { conjuros: d.conjurosRasgo?.[x.id] }, nivelTotal(p), cat.conjuros, ids, [...(p.habilidades ?? []), ...nuevos]));
  // Una dote u opción de clase con conjuros (Iniciado en la magia, Armor of Shadows, Blessed Warrior…) los pone en la ficha con lo elegido
  const conDote = (dote: EntradaDote | EntradaOpcion, el: Eleccion | undefined): HabilidadPj[] => {
    const rasgo = conExpertoSiYa(rasgoDeEntrada(dote, ids(), el), dote, p);
    const sub = doteDeOpcion(cat.dotes, dote, el);
    const deSub = sub ? [{ ...rasgoDeEntrada(sub, ids(), el?.doteOpcion ?? {}), origen: dote.id }, ...rasgosDeConjuros(sub, el?.doteOpcion, nivelTotal(p), cat.conjuros, ids, [...(p.habilidades ?? []), ...nuevos])] : [];
    return [rasgo, ...rasgosDeOpcionesDote(cat.opciones, dote, el, ids, (o, i, car) => rasgosDeConjuros(conCaracteristica(o, car), {}, nivelTotal(p), cat.conjuros, i)), ...rasgosDeConjuros(dote, el, nivelTotal(p), cat.conjuros, ids, [...(p.habilidades ?? []), ...nuevos]), ...deSub];
  };
  if (g.mejora && d.rasgoPropio) nuevos.push(rasgoPersonalizado(d.rasgoPropio, ids()));
  else if (g.mejora) nuevos.push(...conDote(cat.dotes.find((x) => x.id === d.mejora!.doteId)!, d.mejora));
  for (const { eleccion, deSubclase } of g.elecciones) {
    for (const o of d.elecciones?.[eleccion.nombre] ?? []) {
      // Una elección de texto (espíritu totémico…): a la ficha va solo la opción elegida, con el rasgo que la origina
      if (eleccion.tipo.includes('texto')) {
        const fuente = deSubclase ? g.subclase : subDeClase(clase);
        const regla = reglaDeTitulo(fuente, eleccion.nombre);
        const rasgo = fuente && regla && rasgoDeOpcionTexto(fuente, regla, o.nombre, ids());
        if (rasgo) nuevos.push(deSubclase ? rasgo : { ...rasgo, tipo: 'clase' });
        continue;
      }
      const ficha = fichaDeOpcion(cat, eleccion, o.nombre);
      if (ficha) {
        const [rasgo, ...conjuros] = conDote(conTruco(cat, ficha, p0, d, o.opcion), o);
        nuevos.push({ ...rasgo, tipo: deSubclase ? 'subclase' : ficha.categoria === 'dote' ? 'dote' : 'clase' }, ...conjuros);
        continue;
      }
      nuevos.push(rasgoSinFicha(clase, deSubclase ? g.subclase!.id : clase.id, eleccion, o, deSubclase ? 'subclase' : 'clase', ids()));
    }
  }
  // Las opciones y los conjuros que entran por otros
  if (d.cambios) {
    for (const c of cambiosDeNivel(cat, g, p0)) {
      const o = d.cambios[c.id]?.opcion, sale = saleDe(c, d.cambios[c.id])?.h;
      if (!c.eleccion || !o || !sale) continue;
      const entra = fichaDeOpcion(cat, c.eleccion, o.nombre), ficha = entra && conTruco(cat, entra, p0, d, o.opcion);
      if (!ficha) { nuevos.push(rasgoSinFicha(clase, sale.casero?.dueno ?? clase.id, c.eleccion, o, sale.tipo, ids())); continue; }
      // La que dio una dote (Eldritch Adept) sigue siendo suya, y sus conjuros, de la característica que se eligió con ella
      const [rasgo, ...conjuros] = conDote(c.dote ? conCaracteristica(ficha, carDeDote(p0, c.dote, sale)) : ficha, o);
      nuevos.push({ ...rasgo, tipo: sale.tipo, ...(sale.origen ? { origen: sale.origen } : {}) }, ...conjuros);
    }
    nuevos.push(...rasgosDeCambios(cat, g, d, p0, ids));
  }
  // Los que prepara de su lista salen ya preparados. El libro del mago se prepara cada día; en 2024, al subir el número, se
  // completan en el acto («choose additional Wizard spells until…»): los nuevos salen preparados mientras quepan
  const preparado = g.conjuros?.modo === 'preparados' || g.conjuros?.modo === 'lista';
  let caben = g.conjuros?.modo === 'libro' && cat.edicion === '2024'
    ? (preparadosMax(p, '2024', 0) ?? 0) - [...(p.habilidades ?? []), ...nuevos].filter((h) => h.preparado && (!h.origen || esDeSavant(h.origen))).length : 0;
  for (const id of d.conjuros ?? []) {
    const x = cat.conjuros.find((c) => c.id === id)!;
    nuevos.push({ ...rasgoDeEntrada(x, ids()), ...(x.conjuro.nivel > 0 && (preparado || caben-- > 0) ? { preparado: true } : {}) });
  }
  p = { ...p, habilidades: [...(p.habilidades ?? []), ...nuevos] };
  // Los conjuros de la raza y las dotes que se desbloquean con el nivel de personaje (el Suggestion del yuan-ti a nivel 3)
  // y los que la subclase da siempre preparados (el dominio del clérigo, el juramento del paladín…)
  // Y los recursos y conjuros de sus rasgos caseros, con los números de este nivel
  const alDia = (q: Personaje) => conCaserasAlDia(cat, conConjurosDeSubclase(cat, conjurosAlDia(conCarOrigen(cat, conTamanoDeNivel(d.deRaza?.length ? conEleccionDeOrigen(q, d.deRaza) : q), d.carOrigen), [...cat.razas, ...cat.dotes, ...cat.opciones], cat.conjuros, ids), ids), ids);
  // Lo que continúa una elección de la clase (los golpes benditos mejorados siguen a los del nivel 7)
  const comoSub = subDeClase(clase);
  for (const regla of reglasDe(comoSub).filter((r) => r.sigue && r.nivel === nivel)) {
    const sigue = rasgoQueSigue(p, comoSub, regla, ids());
    if (sigue) p = { ...p, habilidades: [...(p.habilidades ?? []), { ...sigue, tipo: 'clase' }] };
  }
  // La subclase (la nueva o la que ya tenía) añade sus rasgos hasta el nivel de la clase
  if (!g.subclase) return alDia(p);
  p = conSubclase(p, i, g.subclase, ids);
  // Lo que continúa una elección anterior (el alma de la tormenta sigue a su entorno) se añade solo
  for (const regla of reglasDe(g.subclase).filter((r) => r.sigue && r.nivel <= nivel)) {
    if ((p.habilidades ?? []).some((h) => origenesDeRegla(g.subclase!, regla).some((o) => h.compendioId?.startsWith(`${o}:`)))) continue;
    const sigue = rasgoQueSigue(p, g.subclase, regla, ids());
    if (sigue) p = { ...p, habilidades: [...(p.habilidades ?? []), sigue] };
  }
  return alDia(sinMenus(p, g.subclase));
}

/** Con las características elegidas para los conjuros de su raza y sus dotes. */
export function conCarOrigen(cat: Catalogo, p: Personaje, elegidas: DecisionesNivel['carOrigen']): Personaje {
  return Object.entries(elegidas ?? {}).reduce((q, [id, car]) => {
    const x = [...cat.razas, ...cat.dotes, ...cat.opciones].find((y) => y.id === id);
    return x ? elegirCarConjuros(q, id, car, carsAElegir(listaDe(x, eleccionPrevia(x, q.habilidades ?? [], cat.conjuros)))) : q;
  }, p);
}

/** Las clases en las que ese personaje puede subir: las suyas del compendio y, como multiclase, las demás. */
export function clasesParaSubir(cat: Catalogo, p: Personaje): { clase: EntradaClase; nivel: number; nueva: boolean }[] {
  return cat.clases
    .map((clase) => { const t = entradaDe(p, clase); return { clase, nivel: (t?.nivel ?? 0) + 1, nueva: !t }; })
    .filter((x) => x.nivel <= 20)
    .sort((a, b) => Number(a.nueva) - Number(b.nueva) || a.clase.nombre.localeCompare(b.clase.nombre, 'es'));
}

/** Lo que falta por elegir al entrar en una clase nueva siendo ya de otra: la habilidad del bardo, el explorador o el pícaro. */
export function faltaMulticlase(p: Personaje, clase: EntradaClase, d: DecisionesNivel): string[] {
  if (entradaDe(p, clase) || !nivelTotal(p)) return [];
  const { elige } = competenciasMulticlase(clase, clase.version);
  // Las de la raza y el trasfondo también cuentan: elegir una que ya tiene no le da nada
  const tiene = new Set(competentesEn(p));
  return (d.habilidades ?? []).filter((h) => !tiene.has(h)).length === elige ? [] : [`${clase.nombre}: elige ${elige === 1 ? 'una habilidad' : `${elige} habilidades`}`];
}

/** El siguiente nivel de esa clase en la ficha; si es una clase nueva, con sus competencias reducidas de multiclase. */
export function nivelEnFicha(p: Personaje, cat: Catalogo, clase: EntradaClase, d: DecisionesNivel, ids: () => string, nivelMax?: number): Personaje {
  const actual = entradaDe(p, clase)?.nivel ?? 0;
  if (actual || !nivelTotal(p)) return aplicarNivel(p, cat, clase, actual + 1, d, ids, nivelMax);
  const falta = faltaMulticlase(p, clase, d);
  if (falta.length) throw new Error(falta[0]);
  const multi = competenciasMulticlase(clase, clase.version);
  const rasgo: HabilidadPj = { id: ids(), nombre: `Competencias de multiclase: ${clase.nombre}`, tipo: 'clase', mecanica: 'texto', descripcion: multi.texto, compendioId: `${clase.id}:competencias-multiclase` };
  const habilidades = (d.habilidades ?? []).slice(0, multi.elige);
  const sabia = p.competencias?.herramientas ?? [];
  const herramientas = herramientasElegidas(herramientasDeClase(clase, true), d.herramientas).filter((h) => !sabia.includes(h));
  const con = habilidades.length || herramientas.length ? { ...p, competencias: {
    ...p.competencias,
    ...(habilidades.length ? { habilidades: [...(p.competencias?.habilidades ?? []), ...habilidades] } : {}),
    ...(herramientas.length ? { herramientas: [...sabia, ...herramientas] } : {}),
  } } : p;
  const r = aplicarNivel({ ...con, habilidades: [...(p.habilidades ?? []), rasgo] }, cat, clase, 1, d, ids, nivelMax);
  const ultimo = r.niveles!.at(-1)!;
  return { ...r, niveles: [...r.niveles!.slice(0, -1), { ...ultimo, nuevos: [rasgo.id, ...ultimo.nuevos], ...(habilidades.length ? { habilidades } : {}), ...(herramientas.length ? { herramientas } : {}) }] };
}

/** Sube de nivel a un personaje de la party en esa clase y pone al día los usos que dependen del nivel. */
export function subirNivel(e: Estado, personajeId: string, cat: Catalogo, claseId: string, d: DecisionesNivel, ids: () => string): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p) throw new Error('El personaje ya no existe');
  const clase = cat.clases.find((c) => c.id === claseId);
  if (!clase) throw new Error('Esa clase no está en el compendio de esta edición');
  const nuevo = nivelEnFicha(p, cat, clase, d, ids);
  const r = ajustarUsosPorNivel({ ...e, personajes: e.personajes.map((x) => (x.id === p.id ? nuevo : x)) }, p.id);
  // Los PV actuales suben lo mismo que el máximo de la hoja, con la CON de raza, objetos y dotes (la mejora de CON
  // de este nivel cuenta en todos los anteriores)
  const despues = r.personajes.find((x) => x.id === p.id)!;
  const sube = hoja(r, despues).pvMax.total - hoja(e, p).pvMax.total;
  return { ...r, personajes: r.personajes.map((x) => (x.id === p.id ? { ...x, pvActual: Math.max(0, p.pvActual + sube) } : x)) };
}

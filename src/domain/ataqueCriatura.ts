// Una criatura usa una acción de su ficha en combate (fichaCriatura.ts), con todo resuelto por la mesa:
//   1. comprueba que le quede lo que gasta (acción, adicional, reacción, legendarias, usos o recarga);
//   2. tira el ataque contra la CA de cada objetivo (ventaja y desventaja por condiciones y pasivas; crítico con su
//      rango y automático contra paralizados o inconscientes a 5 pies);
//   3. tira el daño de cada componente (el crítico dobla sus dados y suma los de más);
//   4. aplica las inmunidades, resistencias y vulnerabilidades de cada objetivo (actor.ts, ajustarDano: una vez cada una);
//   5. tira las salvaciones que pida (con las pasivas del objetivo) y decide la mitad o nada;
//   6. pone los estados de quien falla (salvo inmunes) y lo que digan sus pasivas «al impactar»;
//   7. baja la vida (los personajes, con su concentración y sus salvaciones de muerte);
//   8. gasta lo que cuesta.
// Igual que los conjuros (lanzamiento.ts): los dados se tiran en el navegador (`prepararAtaqueCriatura`), la acción
// lleva el resultado y `aplicarAtaqueCriatura` es puro y repetible. La tarjeta del registro es la de siempre
// (TarjetaLanzamiento, con sus filas de salvación y de daño).
//
// Las acciones de texto (5etools o apuntadas a mano) también valen: su bono y sus daños se leen de su texto
// (monstruo.ts, leerAccion), como hasta ahora; la ficha estructurada manda si la tiene.

import { absorbe, actorDe, ajustarDano, cambiarCondicionesActor, curarActor, danarAjustado, instancia, motivoActorNoPuedeActuar, modsCriatura, plantillaDe, tipoDano, type Actor } from './actor';
import { agarradoPor, TAMANOS } from './agarres';
import { piesDeEmbestida } from './embestida';
import { armasMagicas } from './rasgosCriatura';
import { comoAccion, leerRafaga } from './rafagaTexto';
import { conTurno } from './duracionTurno';
import { danoDelGolpe, danosDeRasgo, embestidaDe, type DanoCondicional } from './golpeTexto';
import { sorpresaDe, aliadoPegado, apuntarArma, bonoCobertura, caCuerpoACuerpo, contraObjetivo, textoContra } from './apuntar';
import { tiradaDeValor } from './ataques';
import { cdPorDano } from './automatizacion';
import { represaliasDe } from './pasivasNivel';
import { ABREV_CAR } from './catalogo';
import { condicionDe, efectosCondiciones, type IdCondicion } from './condiciones';
import { colchon, pvGuarda } from './guardas';
import { azar, CASEROS, crearTirada, ESTILO_DM, parsearFormula, QUIEN_DM, rango, total, type Modo, type Seleccion, type Tirada } from './dados';
import { reglasMesaDe, type ReglaCritico } from './reglasMesa';
import { atacando, gastar, gastarAtaque, recursoDe, sigueMultiataque, type RecursoTurno, vaPreparada } from './economia';
import { cabeEnMultiataque, recetaMultiataque } from './multiataque';
import { edicionDe } from './ediciones';
import { activosDe, aplicar, sumar, valor, type ModActivo } from './efectos';
import { quitaCriticos } from './pasivasObjeto';
import {
  bonoAtaque, cdSalvacion, costeLegendario, disparosDe, efectoDePasiva, formulaParte, gastoDe, idPasiva, NOMBRE_GASTO, unaVezPorRonda,
} from './fichaCriatura';
import { gastarLegendarias, leerAccion, legendariasMax } from './monstruo';
import { recargaDe, usarRecarga } from './porTurno';
import { anotar } from './registro';
import { gastarRepresalia, represaliasContra } from './devolverGolpe';
import { golpeADoble, romperDobles } from './dobles';
import { usarInvisible } from './invisibles';
import { defensaMultiple } from './opcionesMapa';
import { esquivaAlIrse } from './opcionesSubclase';
import { esquivaOportunidad, reduccionArmadura } from './pasivasDote';
import { primerNombre } from './reglas';
import { evasionDe, mitadDelTotal, salvacionDeTirada } from './lanzamiento';
import { tirarSalvacion } from './salvaciones';
import { ventajaContraCondicion } from './resistenciaMagica';
import { salvacionesPedidas } from './salvacionesPendientes';
import { trasAtacar } from './trasGolpe';
import { desvioDe, prepararDesvio } from './desviar';
import { danosDe, esCritico, estadosDe, golpesDe, tiposEn, type DetalleGolpe, type EsperaRespuesta, type EstadoGolpe } from './ventanaRespuesta';
import type {
  Caracteristica, Criatura, Duracion, EfectoTemporal, EntradaRegistro, Estado, GastoCriatura, GolpeObjetivo, HabilidadCriatura, Instancia, ObjetivoMod,
  ResultadoObjetivo, TarjetaLanzamiento,
} from './tipos';

// ── Lo que hace una acción, venga de la ficha o del texto ──────────

export interface ParteResuelta { formula: string; tipo?: string; critExtra?: string }

export interface DatosAccionCriatura {
  /** Bono de ataque; sin él, no tira ataque. */
  ataque?: number;
  critMin?: number;
  cac: boolean;
  /** Es un conjuro (su daño es mágico). */
  conjuro: boolean;
  /** El daño cuenta como mágico frente a resistencias a ataques no mágicos. */
  magico: boolean;
  /** El daño cuenta como plateado frente a resistencias que lo excluyen. */
  plateada: boolean;
  /** Alcance en pies (cuerpo a cuerpo) y distancia normal y larga. */
  alcance?: { cuerpo?: number; distancia?: number; largo?: number };
  /** Cuántos objetivos (0: los que haya en el área). */
  objetivos: number;
  danos: ParteResuelta[];
  /** El que solo hace si pasa algo (golpeTexto.ts). */
  condicional?: DanoCondicional[];
  salvacion?: {
    car: Caracteristica; cd: number; alSuperar: 'mitad' | 'nada'; soloSiImpacta: boolean;
    condicion?: string; alFallar?: string; danos?: ParteResuelta[]; duracion?: Duracion; repite?: true;
  };
}

/** Lo que hace la acción: de su ficha estructurada si la tiene; si no, lo que se lee de su texto. */
export function datosAccionCriatura(c: Criatura, h: HabilidadCriatura): DatosAccionCriatura {
  const a = h.ataque;
  if (a) {
    const s = a.salvacion;
    const golpe = danoDelGolpe(h);
    return {
      ...(a.tirada ? { ataque: bonoAtaque(c, a), ...(a.tirada.critMin ? { critMin: a.tirada.critMin } : {}) } : {}),
      cac: (a.tirada?.alcance ?? 'cac') === 'cac' && !a.rango,
      conjuro: a.tirada?.clase === 'conjuro',
      magico: a.tirada?.clase === 'conjuro' || !!a.magico,
      plateada: !!a.plateada,
      alcance: a.rango ? { distancia: a.rango.normal, ...(a.rango.largo ? { largo: a.rango.largo } : {}) } : { cuerpo: a.alcancePies ?? 5 },
      objetivos: a.objetivos ?? 1,
      ...(golpe.condicional.length ? { condicional: golpe.condicional } : {}),
      danos: golpe.danos.map((p) => ({ formula: formulaParte(c, p), ...(p.tipo ? { tipo: tipoDano(p.tipo) } : {}), ...(p.critExtra ? { critExtra: p.critExtra } : {}) })),
      ...(s ? { salvacion: {
        ...(s.duracion ? { duracion: s.duracion } : {}), ...(s.repite ? { repite: true as const } : {}),
        car: s.car, cd: cdSalvacion(c, s), alSuperar: s.alSuperar, soloSiImpacta: !!s.soloSiImpacta && !!a.tirada,
        ...(s.condicion ? { condicion: s.condicion } : {}), ...(s.alFallar ? { alFallar: s.alFallar } : {}),
        ...(s.danos?.length ? { danos: s.danos.map((p) => ({ formula: formulaParte(c, p), ...(p.tipo ? { tipo: tipoDano(p.tipo) } : {}) })) } : {}),
      } } : {}),
    };
  }
  // De texto: «+5 to hit… Hit: 7 (2d6) slashing», «DC 13 Dexterity saving throw… half as much damage»
  const d = leerAccion(h);
  const texto = `${h.detalle ?? ''} ${h.descripcion ?? ''}`;
  const sal = h.salvacion ?? (d.salvacion ? { car: d.salvacion.car, cd: d.salvacion.cd } : undefined);
  return {
    ...(d.ataque !== undefined ? { ataque: d.ataque } : {}),
    cac: !d.alcance?.distancia,
    conjuro: /spell attack|ataque de conjuro|ataque con conjuro/i.test(texto),
    magico: /spell attack|ataque de conjuro|ataque con conjuro|magic weapon|arma magica|ataque magico/i.test(texto),
    plateada: /silvered attack|ataque plateado|arma plateada/i.test(texto),
    ...(d.alcance ? { alcance: d.alcance } : {}),
    objetivos: 1,
    danos: d.danos.map((x) => ({ formula: x.formula, ...(x.tipo ? { tipo: x.tipo } : {}) })),
    ...(sal?.cd != null ? { salvacion: {
      car: sal.car, cd: sal.cd, alSuperar: /half|mitad/i.test(texto) ? 'mitad' : 'nada', soloSiImpacta: d.ataque !== undefined,
    } } : {}),
  };
}

/** ¿Hace algo que la mesa pueda resolver sola? (si no, su botón solo la anuncia). */
export const accionResoluble = (d: DatosAccionCriatura) => d.ataque !== undefined || d.danos.length > 0 || !!d.salvacion;

// ── Lo que gasta ───────────────────────────────────────────────────

/** ¿Es un ataque con tirada (de los que entran en su Ataque múltiple)? Los de texto, si su texto trae el bono. */
export const esAtaque = (h: HabilidadCriatura): boolean => (h.ataque ? !!h.ataque.tirada : leerAccion(h).ataque !== undefined);

/** ¿Entra en su Ataque múltiple? Lo que dice su texto (multiataque.ts); si no se entiende, sus ataques y las acciones que nombra. */
export function entraEnMultiataque(c: Criatura | undefined | null, h: HabilidadCriatura): boolean {
  const receta = recetaMultiataque(c);
  if (receta) return cabeEnMultiataque(receta, [], h.id);
  return esAtaque(h) || (!!c?.ataquesPorAccion && c.ataquesPorAccion > 1 && !!c.multiataque?.includes(normalizarNombre(h.nombre ?? '')));
}
const normalizarNombre = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

const RECURSO: Partial<Record<GastoCriatura, RecursoTurno>> = { accion: 'accion', adicional: 'adicional', reaccion: 'reaccion' };

/** ¿Va dentro de la acción que ya está gastando: le queda en su Ataque múltiple, o tiene un ataque ya pagado? */
export function dentroDeSuAtaque(e: Estado, i: Instancia, h: HabilidadCriatura): boolean {
  const c = plantillaDe(e, i);
  if (!recetaMultiataque(c) || (i.economia?.sueltos ?? 0) > 0) return entraEnMultiataque(c, h) && atacando(e, i.id);
  return sigueMultiataque(e, i.id, h.id);
}

/** Lo que le falta para usarla ahora (null si puede): recurso del turno, legendarias, usos o recarga. */
export function motivoNoPuede(e: Estado, i: Instancia, h: HabilidadCriatura): string | null {
  const motivoActor = motivoActorNoPuedeActuar(e, i.id);
  if (motivoActor) return motivoActor;
  const g = gastoDe(h);
  const enCombate = !!e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === i.id);
  if (g === 'legendaria') {
    const max = legendariasMax(e, i);
    const quedan = max - (i.legendarias?.usadas ?? 0);
    const cuesta = costeLegendario(h);
    if (quedan < cuesta) return `Le quedan ${Math.max(0, quedan)} de ${max} acciones legendarias y ${h.nombre ?? 'esta'} cuesta ${cuesta}`;
    if (i.legendarias?.hechas?.includes(h.id)) return `${h.nombre ?? 'Esa acción'}: no puede repetirla hasta su próximo turno`;
  } else if (g && RECURSO[g] && enCombate) {
    // A mitad de su Ataque múltiple, el siguiente ataque va dentro de la misma acción; lo preparado se paga con la reacción
    if (!(g === 'accion' && (dentroDeSuAtaque(e, i, h) || vaPreparada(e, i.id))) && recursoDe(e, i.id, RECURSO[g]!).quedan <= 0) return g === 'accion' && atacando(e, i.id) ? `${h.nombre ?? 'Eso'} ya no le queda en este Ataque múltiple` : `Ya ha gastado su ${NOMBRE_GASTO[g].toLowerCase()} de este turno`;
  }
  if ((i.recargando ?? []).includes(h.id)) return `${h.nombre ?? 'Esa acción'} se está recargando`;
  // La que comparte recarga con otra que se está recargando (el otro aliento del dragón)
  if (h.recargaGrupo) {
    const otra = plantillaDe(e, i)?.habilidades.find((x) => x.id !== h.id && x.recargaGrupo === h.recargaGrupo && (i.recargando ?? []).includes(x.id));
    if (otra) return `${h.nombre ?? 'Esa acción'} comparte la recarga con ${otra.nombre ?? 'otra'}, que se está recargando`;
  }
  if (h.usosMax && (i.usosGastados?.[h.id] ?? 0) >= h.usosMax) return `${h.nombre ?? 'Esa acción'}: sin usos (${h.usosMax})`;
  return null;
}

/** Gasta lo que cuesta. Fuera de combate solo cuentan los usos y la recarga. */
export function gastarCoste(e: Estado, i: Instancia, h: HabilidadCriatura): Estado {
  let r = e;
  const g = gastoDe(h);
  const enCombate = !!e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === i.id);
  if (g === 'legendaria') r = gastarLegendarias(r, i.id, costeLegendario(h), unaVezPorRonda(h) ? h.id : undefined);
  // [5e] Un ataque con su acción cuenta dentro de su Ataque múltiple: el primero gasta la acción y los demás no
  else if (g === 'accion' && enCombate && entraEnMultiataque(plantillaDe(e, i), h)) r = gastarAtaque(r, i.id, h.id);
  else if (g && RECURSO[g] && enCombate) r = gastar(r, i.id, RECURSO[g]!);
  if (recargaDe(h)) r = usarRecarga(r, i.id, h.id);
  if (h.usosMax) r = { ...r, instancias: (r.instancias ?? []).map((x) => (x.id === i.id ? { ...x, usosGastados: { ...x.usosGastados, [h.id]: (x.usosGastados?.[h.id] ?? 0) + 1 } } : x)) };
  return r;
}

// ── Preparar y aplicar ─────────────────────────────────────────────

export interface EleccionAtaqueCriatura {
  instanciaId: string;
  habilidadId: string;
  objetivos: string[];
  /** Objetivos a 5 pies medidos en el tablero; se usa para los críticos automáticos. */
  objetivosA5?: string[];
  /** El área que se puso en el mapa (un aliento): destella en el tablero de todos, como la de un conjuro. */
  estallido?: TarjetaLanzamiento['estallido'];
  /** Ventaja o desventaja elegida a mano (se suma a las de las reglas). */
  modo?: 'ventaja' | 'desventaja' | null;
  /** Es un ataque de oportunidad: gasta su reacción en vez de la acción. */
  reaccion?: boolean;
  /** Un rasgo que sale solo, al morir o al cambiar el turno (rafagas.ts): no gasta nada ni pide poder actuar. */
  rafaga?: true;
  /** Una legendaria que usa otra acción de su ficha («makes one Claw or Tail attack»): cuál (accionLegendaria.ts). */
  con?: string;
}

export interface PlanAtaqueCriatura {
  id: string;
  instanciaId: string;
  habilidadId: string;
  nombre: string;
  /** Todos los dados, para la mesa 3D, en orden. */
  dados: Tirada[];
  /** Daño ya ajustado a las defensas de cada uno (puede haber varias líneas por actor); `critico`, si le ha llegado con un crítico. */
  danos: { actorId: string; n: number; critico?: true; tipos?: string[] }[];
  /** Estados que se ponen (a quien falla la salvación o recibe el impacto). */
  estados: EstadoGolpe[];
  curas: { actorId: string; n: number }[];
  /** Lo de cada objetivo, separado en lo que solo pasa si impacta, para la ventana de respuesta (ventanaRespuesta.ts). */
  detalle: DetalleGolpe[];
  tarjeta: TarjetaLanzamiento;
  texto: string;
  privada: boolean;
  /** Gasta la reacción (un ataque de oportunidad). */
  reaccion?: boolean;
  /** Un rasgo que sale solo (rafagas.ts). */
  rafaga?: true;
  /** La otra acción de su ficha que hace esta legendaria. */
  con?: string;
  /** Cuántos dobles de Mirror Image ha roto a cada uno (dobles.ts). */
  dobles?: Record<string, number>;
  /** Los efectos que han devuelto el golpe y solo pueden una vez por turno (devolverGolpe.ts). */
  devueltos?: { actorId: string; efectoId: string }[];
  /** Rasgos suyos gastados que solo valen una vez por turno (Martial Advantage, Sneak Attack). */
  unaVez?: string[];
}

/** La acción de una legendaria hecha con otra de su ficha (`con`, su id). */
export type HabilidadConOtra = HabilidadCriatura & { con: string };

/** Una legendaria hecha con otra acción de su ficha: lo que hace, de la otra; el nombre, el id y lo que cuesta, suyos. */
export function conOtra(h: HabilidadCriatura, otra: HabilidadCriatura): HabilidadConOtra {
  const { recarga: _r, recargaGrupo: _g, coste: _c, usosMax: _u, ...hace } = otra;
  return {
    ...hace, id: h.id, con: otra.id, nombre: `${h.nombre}: ${otra.nombre}`, tipo: 'legendaria', gasto: 'legendaria', gastoLegendario: costeLegendario(h),
    ...(unaVezPorRonda(h) ? { descripcion: `${otra.descripcion ?? ''} ${h.descripcion}` } : {}),
  };
}

/** La acción de ese plan; como ataque de oportunidad, gasta la reacción en vez de lo suyo. */
const habilidadDePlan = (c: Criatura | undefined | null, p: { habilidadId: string; reaccion?: boolean; con?: string; rafaga?: true }): HabilidadCriatura | undefined => {
  if (p.rafaga) { const x = c?.habilidades.find((y) => y.id === p.habilidadId), r = x && leerRafaga(x); return r ? comoAccion(x, r) : undefined; }
  const suya = c?.habilidades.find((x) => x.id === p.habilidadId), otra = p.con ? c?.habilidades.find((x) => x.id === p.con) : undefined;
  const h = suya && otra ? conOtra(suya, otra) : suya;
  return h && p.reaccion ? { ...h, gasto: 'reaccion' } : h;
};

/**
 * Los dados de una fórmula en un crítico y los de más: doblados [5e] o, con la regla de mesa «Máximo + tirada», una
 * tanda al máximo (que va al número fijo) y la otra tirada. Los dados de más del ataque se tiran siempre.
 */
function formulaCritica(formula: string, extra?: string, mesa: ReglaCritico = 'doblar'): string {
  const f = parsearFormula(formula, CASEROS);
  if (!f) return formula;
  const maximo = mesa === 'maximo';
  const dados = Object.entries(f.seleccion).map(([t, n]) => `${(n ?? 0) * (maximo ? 1 : 2)}${t}`);
  const fijo = f.modificador + (maximo ? rango(f.seleccion).max : 0);
  return [...dados, ...(extra ? [extra] : []), ...(fijo ? [String(fijo)] : [])].join('+').replace(/\+-/g, '-');
}

/** Lo que habría salido sin el crítico: los primeros dados de cada tipo, los que son del golpe normal, y lo fijo. */
function sinCritico(t: Tirada, formula: string): number {
  const f = parsearFormula(formula, CASEROS);
  if (!f) return Math.max(0, Number(formula) || 0);
  const dados = Object.entries(f.seleccion).flatMap(([tipo, n]) => t.dados.filter((x) => x.tipo === tipo).slice(0, n ?? 0));
  return Math.max(0, dados.reduce((s, x) => s + x.valor, f.modificador));
}

/** Tira una fórmula (con mínimo 0) y la deja lista para la mesa. */
function tirarFormula(i: Instancia, formula: string, motivo: string, generar: (caras: number) => number): Tirada | null {
  const f = parsearFormula(formula, CASEROS);
  if (f) return crearTirada({ quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: f.seleccion, modificador: f.modificador, minimo: 0, motivo: motivo.slice(0, 120), ...(i.oculta ? { privada: true } : {}) }, generar);
  const n = Number(formula);
  return Number.isFinite(n) ? crearTirada({ quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: {} as Seleccion, modificador: n, minimo: 0, motivo: motivo.slice(0, 120), ...(i.oculta ? { privada: true } : {}) }, generar) : null;
}

const parteGolpe = (base: number, n: number, tipo?: string, magico?: boolean, plateada?: boolean) =>
  ({ base, n, ...(tipo ? { tipo } : {}), ...(magico ? { magico: true } : {}), ...(plateada ? { plateada: true } : {}) });
/**
 * Lo que queda de cada parte del daño tras la salvación: entero si falla; si la supera, la mitad del total
 * (`mitadDelTotal`: 7 de fuego y 7 de frío hacen 7) o nada. Con Evasión: nada si la supera, la mitad si no.
 */
const quitarMitad = (ns: number[], supera: boolean | undefined, alSuperar: 'mitad' | 'nada', evade = false) =>
  (evade ? (supera ? ns.map(() => 0) : mitadDelTotal(ns)) : !supera ? ns : alSuperar === 'mitad' ? mitadDelTotal(ns) : ns.map(() => 0));
const nombreDe = (e: Estado, id: string) => { const a = actorDe(e, id); return a?.tipo === 'personaje' ? primerNombre(a.nombre) : a?.nombre ?? '?'; };

/**
 * Prepara la acción: comprueba que pueda, tira todos los dados y decide lo que le pasa a cada objetivo. Los números
 * viajan en el plan; `aplicarAtaqueCriatura` solo los aplica.
 */
export function prepararAtaqueCriatura(e: Estado, el: EleccionAtaqueCriatura, generar: (caras: number) => number = azar): { ok: true; plan: PlanAtaqueCriatura } | { ok: false; motivo: string } {
  const i = instancia(e, el.instanciaId);
  if (!i) return { ok: false, motivo: 'Esa criatura ya no está en la mesa' };
  const c = plantillaDe(e, i);
  const h = habilidadDePlan(c, el);
  if (!c || !h) return { ok: false, motivo: 'Esa acción ya no está en su ficha' };
  const motivo = el.rafaga ? null : motivoNoPuede(e, i, h);
  if (motivo) return { ok: false, motivo };
  const d = datosAccionCriatura(c, h);
  const objetivos = [...new Set(el.objetivos)].filter((id) => !!actorDe(e, id));
  if (accionResoluble(d) && !objetivos.length && !el.rafaga) return { ok: false, motivo: 'Elige al menos un objetivo' };
  if (d.objetivos > 0 && objetivos.length > d.objetivos) return { ok: false, motivo: `${h.nombre} afecta como mucho a ${d.objetivos} ${d.objetivos === 1 ? 'objetivo' : 'objetivos'}` };

  const yo = actorDe(e, i.id)!;
  const nombre = h.nombre || 'Ataque';
  const plan: PlanAtaqueCriatura = {
    id: `ac-${crypto.randomUUID().slice(0, 12)}`, instanciaId: i.id, habilidadId: h.id, nombre,
    dados: [], danos: [], estados: [], curas: [], detalle: [], texto: '', privada: !!i.oculta, ...(el.reaccion ? { reaccion: true } : {}), ...(el.con ? { con: el.con } : {}), ...(el.rafaga ? { rafaga: true as const } : {}),
    tarjeta: {
      rasgo: true, criatura: i.id, habilidadId: h.id, nombre, tipo: 'dano', nivel: 0, nivelEspacio: 0, tiradas: [], objetivos: [],
      ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
      ...(el.estallido && !i.oculta ? { estallido: el.estallido } : {}),
      ...(gastoDe(h) ? { coste: gastoDe(h) === 'legendaria' ? `${costeLegendario(h)} ${costeLegendario(h) === 1 ? 'acción legendaria' : 'acciones legendarias'}` : NOMBRE_GASTO[gastoDe(h)!] } : el.rafaga ? { coste: 'Rasgo' } : {}),
      ...(h.descripcion ? { descripcion: h.descripcion.slice(0, 600) } : {}),
    },
  };
  /** A quién le ha valido la Evasión (para decirlo una vez en su fila). */
  const evasionAnotada = new Set<string>();
  const golpes: GolpeObjetivo[] = [];
  const resultados = new Map<string, ResultadoObjetivo>();
  const res = (id: string) => {
    if (!resultados.has(id)) resultados.set(id, { personajeId: id, nombre: nombreDe(e, id), cambios: [] });
    return resultados.get(id)!;
  };
  const danoA = new Map<string, number>();
  const sumarDano = (id: string, n: number) => danoA.set(id, (danoA.get(id) ?? 0) + n);
  /** El daño que absorbe (un gólem, una vez de cada golpe): se cura. */
  const curarse = (id: string, partes: readonly { base: number; tipo?: string }[]) => {
    const cura = absorbe(e, id, partes.map((x) => ({ tipo: x.tipo, n: x.base })));
    if (!cura) return;
    plan.curas.push({ actorId: id, n: cura.n });
    res(id).cambios.push(`Recupera ${cura.n} PV: ${cura.nombre}`);
  };
  // El daño de un ataque de conjuro es mágico; el de un ataque con arma, no (la resistencia «de ataques no mágicos» cuenta)
  const magico = d.magico || (d.ataque !== undefined && armasMagicas(c.habilidades));
  // Lo que le dan sus pasivas y sus efectos al atacar: bono al ataque y al daño, daño de más, ventaja
  const todosMods = modsCriatura(c, i);
  const objetivosAtq: ObjetivoMod[] = ['ataque', d.cac ? 'ataque:cac' : 'ataque:dist', ...(d.conjuro ? ['ataque:conjuro' as const] : [])];
  const objetivosDano: ObjetivoMod[] = ['dano', d.cac ? 'dano:cac' : 'dano:dist'];
  const bonoDano = todosMods.filter((m) => objetivosDano.includes(m.objetivo) && typeof m.valor === 'number').reduce((s, m) => s + (m.valor ?? 0), 0);
  const extrasDano = todosMods.filter((m) => m.objetivo === 'danoExtra' && m.dado).map((m) => ({ formula: m.dado!, ...(m.texto ? { tipo: tipoDano(m.texto) } : {}) }));
  const alImpactar = disparosDe(c, 'al-impactar');
  const misCond = efectosCondiciones(yo, edicionDe(e), yo.inmuneCondiciones);

  const tirarDanos = (partes: ParteResuelta[], critico: boolean, etiqueta: string) => partes.map((p, k) => {
    const formula = critico ? formulaCritica(p.formula, p.critExtra, reglasMesaDe(e).critico) : p.formula;
    const conBono = k === 0 && bonoDano ? `${formula}${bonoDano > 0 ? '+' : '-'}${Math.abs(bonoDano)}` : formula;
    const t = tirarFormula(i, conBono, `${nombre} · ${etiqueta}${p.tipo ? ` ${p.tipo}` : ''}${critico ? ' (crítico)' : ''}`, generar);
    return t ? { t, tipo: p.tipo, ...(critico ? { normal: sinCritico(t, k === 0 && bonoDano ? `${p.formula}${bonoDano > 0 ? '+' : '-'}${Math.abs(bonoDano)}` : p.formula) } : {}) } : null;
  }).filter((x) => !!x);
  /**
   * El daño contra uno, con sus dados en la tarjeta. Lo que no lleva tirada de ataque (un aliento, una explosión) se tira
   * una sola vez y vale para todos: los dos manuales, «if a spell or other effect deals damage to more than one target at
   * the same time, roll the damage once for all of them».
   */
  let paraTodos: ReturnType<typeof tirarDanos> | null = null;
  const danosContra = (id: string, partes: ParteResuelta[], critico: boolean) => {
    if (paraTodos) return paraTodos;
    const tirados = tirarDanos(partes, critico, 'daño');
    const deCadaUno = d.ataque !== undefined && objetivos.length > 1;
    for (const { t, tipo } of tirados) {
      plan.dados.push(t);
      plan.tarjeta.tiradas.push({ tipo: 'dano', etiqueta: `${tipo ?? ''}${deCadaUno ? ` · ${nombreDe(e, id)}` : ''}`.trim() || undefined, tirada: t });
    }
    if (d.ataque === undefined) paraTodos = tirados;
    return tirados;
  };

  // Lo que solo suma a veces: la embestida, Martial Advantage, Sneak Attack… (golpeTexto.ts)
  const embestida = d.cac && d.ataque !== undefined ? embestidaDe(h, c.habilidades) : null;
  const deRasgo = d.ataque !== undefined && !d.conjuro ? danosDeRasgo(c.habilidades) : [];
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  let salvaEmbestida: DatosAccionCriatura['salvacion'];
  /** El daño del golpe contra ese objetivo, con lo que toca ahora. */
  const partesDelGolpe = (id: string, objetivo: Actor, modo: Modo | undefined): { partes: ParteResuelta[]; cambios: string[]; embiste: boolean } => {
    const partes = [...d.danos], cambios: string[] = [], suTipo = d.danos[0]?.tipo ? { tipo: d.danos[0].tipo } : {};
    const mitad = (a: Pick<Actor, 'pvActual' | 'pvMax'>) => a.pvActual * 2 <= a.pvMax;
    const tiene = (x: IdCondicion) => objetivo.condiciones.some((y) => condicionDe(y) === x);
    const pasa: Record<DanoCondicional['cuando'], () => boolean> = {
      ventaja: () => modo === 'ventaja', 'objetivo-herido': () => objetivo.pvActual < objetivo.pvMax, 'objetivo-ensangrentado': () => mitad(objetivo), 'yo-ensangrentado': () => mitad(yo),
      asustado: () => tiene('asustado'), inconsciente: () => tiene('inconsciente'), agarrado: () => agarradoPor(e, id)?.origen === i.id, nunca: () => false,
    };
    const poner = (x: { formula: string; tipo?: string; sustituye?: true }) => {
      const parte = { formula: x.formula, ...(x.tipo ? { tipo: x.tipo } : suTipo) };
      if (x.sustituye) partes[0] = parte; else partes.push(parte);
    };
    for (const x of d.condicional ?? []) if (pasa[x.cuando]()) { poner(x); cambios.push(x.sustituye ? `Daño ${x.formula}` : `+${x.formula}`); }
    for (const x of deRasgo) {
      if (x.unaVez && (plan.unaVez?.includes(x.id) || (turno !== undefined && i.turnoHecho?.[`extra:${x.id}`] === turno))) continue;
      const vale = x.con === 'sorprendido' ? turno !== undefined && e.encuentro!.ronda === 1 && !!sorpresaDe(e, id)?.sorprendido : x.con === 'herido' ? d.cac && yo.pvActual <= x.hasta! : x.con === 'aliado' ? aliadoPegado(e, i.id, id) : modo !== 'desventaja' && (modo === 'ventaja' || aliadoPegado(e, i.id, id));
      if (!vale) continue;
      poner(x);
      cambios.push(`${x.nombre}: +${x.formula}`);
      if (x.unaVez) (plan.unaVez ??= []).push(x.id);
    }
    const cabe = !embestida?.tamanoMax || !objetivo.tamano || TAMANOS.indexOf(objetivo.tamano) <= TAMANOS.indexOf(embestida.tamanoMax);
    const embiste = !!embestida && cabe && piesDeEmbestida(e, i.id, id) >= embestida.pies;
    if (embiste) { if (embestida.dano) poner(embestida.dano); cambios.push(`${embestida.nombre}: ${embestida.pies} pies en línea recta${embestida.dano && !embestida.dano.sustituye ? `, +${embestida.dano.formula}` : ''}`); }
    return { partes, cambios, embiste };
  };

  const sinEncanto = !!yo.inmuneCondiciones?.includes('hechizado') || yo.condiciones.some((x) => condicionDe(x) === 'ensordecido');
  /** «Cada uno tira su salvación»: las salvaciones esperan a su botón (salvacionesPendientes.ts). Los golpes a quien
   * puede reaccionar no: esos los lleva la ventana de respuesta (ventanaRespuesta.ts, P1). */
  const pedirSalv = salvacionesPedidas(e);
  for (const id of objetivos) {
    const objetivo = actorDe(e, id)!;
    let impacta = true;
    let critico = false;
    let s = d.salvacion;
    let modo: Modo | undefined;
    const det: DetalleGolpe = { actorId: id, impacta: true, impacto: [], otro: [], atacanteId: i.id, ...(sinEncanto ? { sinEncanto: true as const } : {}) };
    /** El daño del golpe antes de las defensas de nadie: el de un crítico y el que sería sin serlo. */
    const bruto: { tipo?: string; base: number; normal: number }[] = [];
    plan.detalle.push(det);
    // 2. El ataque
    if (d.ataque !== undefined) {
      // Con las fichas en el mapa, lo mismo que a un personaje: alcance largo, un enemigo pegado y la cobertura. En un ataque
      // de oportunidad el objetivo ya se ha ido: cuenta como a su alcance
      const alc = d.alcance && { ...(d.alcance.cuerpo !== undefined ? { cuerpo: d.alcance.cuerpo } : {}), ...(d.alcance.distancia !== undefined ? { normal: d.alcance.distancia } : {}), ...(d.alcance.largo !== undefined ? { largo: d.alcance.largo } : {}) };
      const ap = el.reaccion || !alc ? null : apuntarArma(e, e.mesa?.activa, i.id, id, alc);
      const contra = ap ? { vent: ap.vent, desv: ap.motivos, autoCrit: !!ap.autoCrit, ayuda: ap.ayuda }
        : contraObjetivo(e, id, { cac: d.cac, atacante: i.id, ...(el.objetivosA5?.includes(id) ? { pies: 5 } : el.reaccion ? { pies: alc?.cuerpo ?? 5 } : {}) });
      const quienHuye = el.reaccion ? e.personajes.find((q) => q.id === id) : undefined;
      const veloz = esquivaOportunidad(quienHuye) ?? esquivaAlIrse(e, quienHuye);
      if (veloz) contra.desv = [...contra.desv, `${veloz}: ataque de oportunidad`];
      if (contra.ayuda) plan.tarjeta.ayuda = contra.ayuda;
      const multiple = defensaMultiple(e, id, i.id), porGolpes = multiple?.ed === '2014' ? 4 : 0;
      const ca = objetivo.ca === undefined ? undefined : objetivo.ca + bonoCobertura(ap?.cobertura) + (d.cac ? caCuerpoACuerpo(objetivo) : 0) + porGolpes;
      let v = aplicar(valor(d.ataque, 'Ataque'), [...todosMods, ...restaAQuienAtaca(objetivo)], objetivosAtq);
      // [2024] El agotamiento resta 2 por nivel a cada prueba d20 (también a las criaturas)
      if (misCond.penD20) v = sumar(v, `Agotamiento ${misCond.agotamiento}`, -misCond.penD20);
      const vent = [...(v.vent ?? []), ...misCond.ventAtaques, ...contra.vent, ...(el.modo === 'ventaja' ? ['A mano'] : [])];
      if (contra.sinVentaja) vent.length = 0;
      const desv = [...(v.desv ?? []), ...misCond.desvAtaques, ...contra.desv, ...(el.modo === 'desventaja' ? ['A mano'] : [])];
      v = { ...v, ...(vent.length ? { vent } : {}), ...(desv.length ? { desv } : {}) };
      const prep = tiradaDeValor(v, `${nombre} · ataque contra ${objetivo.nombre}`, { salvacion: false });
      const t = crearTirada({
        quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: prep.seleccion, modificador: prep.modificador, motivo: prep.motivo,
        ...(prep.modo ? { modo: prep.modo } : {}), ...(d.critMin ? { critMin: d.critMin } : {}), ...(i.oculta ? { privada: true } : {}),
      }, generar);
      modo = prep.modo;
      plan.dados.push(t);
      plan.tarjeta.tiradas.push({ tipo: 'ataque', etiqueta: `contra ${nombreDe(e, id)}`, tirada: t });
      const nat = natural(t);
      const n = total(t);
      critico = nat !== null && nat >= (d.critMin ?? 20);
      impacta = critico || (nat !== 1 && ca !== undefined ? n >= ca : nat !== 1);
      if (impacta && contra.autoCrit) { if (!critico) det.critSiempre = true; critico = true; }
      // Armadura de adamantina: «any critical hit against you becomes a normal hit»
      const dura = critico ? activosDe(e, id).find(quitaCriticos) : undefined;
      if (dura) { critico = false; delete det.critSiempre; res(id).cambios.push(`${dura.nombre}: el crítico es un golpe normal`); }
      // Los dobles de Mirror Image: el golpe se lo lleva uno (dobles.ts)
      const doble = golpeADoble(e, i.id, id, { total: n, critico, pifia: nat === 1, da: impacta }, generar, plan.dobles?.[id], ap ? e.mesa?.activa : undefined);
      if (doble?.desvia) { impacta = false; critico = false; delete det.critSiempre; det.fallado = true; }
      if (doble?.rompe) plan.dobles = { ...plan.dobles, [id]: (plan.dobles?.[id] ?? 0) + 1 };
      det.ataque = { total: n, nat, ...(ca !== undefined ? { ca } : {}), distancia: !d.cac };
      det.impacta = impacta;
      res(id).cambios.push(critico ? `¡Crítico! (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : impacta ? `Impacta (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : doble?.desvia ? `No le da a él (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : nat === 1 ? 'Pifia: falla' : `Falla (${n} contra CA ${ca})`);
      if (doble) res(id).cambios.push(doble.texto);
      const porque = [textoContra({ vent: contra.vent, desv: contra.desv }), ap && bonoCobertura(ap.cobertura) ? `+${bonoCobertura(ap.cobertura)} a la CA por cobertura` : '', porGolpes ? `+${porGolpes} a la CA: ${multiple!.nombre}` : ''].filter(Boolean).join(' · ');
      if (porque) res(id).cambios.push(porque);
    }
    // 3 y 4. El daño del ataque, con sus defensas (el de la salvación va aparte si la acción lo tiene propio)
    const danoPropio = !(s && !s.danos?.length && d.ataque === undefined);
    if (impacta && danoPropio && (d.ataque !== undefined || !s)) {
      const golpe = partesDelGolpe(id, objetivo, modo);
      res(id).cambios.push(...golpe.cambios);
      // La salvación de la embestida (Charge, Pounce), si la acción no pide ya otra
      if (golpe.embiste && embestida?.salvacion && !s) s = salvaEmbestida = { ...embestida.salvacion, alSuperar: 'nada', soloSiImpacta: true, condicion: 'derribado' };
      const partes = [...golpe.partes, ...extrasDano, ...alImpactar.filter((x) => x.formula && !x.cura).map((x) => ({ formula: x.formula!, ...(x.tipo ? { tipo: tipoDano(x.tipo) } : {}) }))];
      let suma = 0, frenado = 0;
      for (const { t, tipo, normal } of danosContra(id, partes, critico)) {
        // Heavy Armor Master quita antes de las resistencias, y una vez por golpe (pasivasDote.ts)
        const quita = reduccionArmadura(e, id, tipo, magico);
        const n = quita ? Math.min(quita.n - frenado, Math.max(0, total(t))) : 0;
        if (n > 0) { frenado += n; res(id).cambios.push(`${quita!.origen}: −${n} al daño`); }
        const base = Math.max(0, total(t) - n), sinCritico = normal === undefined ? undefined : Math.max(0, normal - n);
        const aj = ajustarDano(objetivo, base, tipo, magico, d.plateada);
        det.impacto.push(parteGolpe(base, aj.dano, tipo, magico, d.plateada));
        if (sinCritico !== undefined) (det.normal ??= []).push(parteGolpe(sinCritico, ajustarDano(objetivo, sinCritico, tipo, magico, d.plateada).dano, tipo, magico, d.plateada));
        bruto.push({ ...(tipo ? { tipo } : {}), base, normal: sinCritico ?? base });
        suma += aj.dano;
        if (aj.defensa) res(id).cambios.push(`${aj.defensa === 'inmune' ? 'Inmune' : aj.defensa === 'resistente' ? 'Resiste' : 'Vulnerable'} al ${tipo ?? 'daño'}`);
      }
      sumarDano(id, suma);
      curarse(id, det.impacto);
      // Lo que pone el propio ataque al impactar, sin salvación (agarrado, derribado si es Mediano o menor…)
      for (const x of h.ataque?.impacto ?? []) {
        const tam = objetivo.tamano;
        if (x.tamanoMax && tam && TAMANOS.indexOf(tam) > TAMANOS.indexOf(x.tamanoMax)) { res(id).cambios.push(`Demasiado grande para quedar ${x.condicion}`); continue; }
        ponerEstado(id, x.condicion, x.nota ? `${nombre} (${x.nota})` : nombre, undefined, d.ataque !== undefined, x.escapeCd);
      }
      if (golpe.embiste && embestida?.derriba) ponerEstado(id, 'derribado', embestida.nombre, undefined, true);
      // Las pasivas «al impactar» que ponen un estado
      for (const x of alImpactar.filter((y) => y.condicion)) ponerEstado(id, x.condicion!, x.nombre, x.salvacion, d.ataque !== undefined);
      // Las pasivas del objetivo «al recibir daño» cuerpo a cuerpo (Forma de fuego: quien le golpea a 5 pies se quema)
      const pj = suma > 0 ? e.personajes.find((x) => x.id === id) : undefined;
      for (const x of pj ? represaliasDe(e, pj, { cac: d.cac, partes: det.impacto.map((y) => ({ tipo: y.tipo, dano: y.n })) }) : []) {
        const aj = ajustarDano(yo, x.dano, x.tipo, true);
        sumarDano(i.id, aj.dano);
        det.devuelto = (det.devuelto ?? 0) + aj.dano;
        res(i.id).cambios.push(`${x.nombre} de ${nombreDe(e, id)}: ${aj.dano} de daño ${x.tipo}`);
      }
      // Y lo que quema a quien le golpea: su cuerpo o un conjuro (devolverGolpe.ts)
      const devuelve = represaliasContra(e, i.id, id, { cac: d.cac }).filter((x) => !x.gasta || !plan.devueltos?.some((y) => y.efectoId === x.gasta!.efectoId));
      for (const x of devuelve) {
        const t = tirarFormula(i, x.dados, `${x.nombre} · contra ${i.nombre}`, generar);
        if (!t) continue;
        plan.dados.push(t);
        const tipo = x.tipo;
        if (x.gasta) (plan.devueltos ??= []).push(x.gasta);
        plan.tarjeta.tiradas.push({ tipo: 'dano', etiqueta: `${x.nombre} → ${i.nombre}`, tirada: t });
        const aj = ajustarDano(yo, Math.max(0, total(t)), tipo, true);
        sumarDano(i.id, aj.dano);
        det.devuelto = (det.devuelto ?? 0) + aj.dano;
        res(i.id).cambios.push(`${x.nombre} de ${nombreDe(e, id)}: ${aj.dano} de daño${tipo ? ` ${tipo}` : ''}`);
      }
    }
    // Instinctive Charm (desviar.ts): si puede desviar el golpe, se deja tirado cómo le iría a cada otro
    const desvio = d.ataque !== undefined ? desvioDe(e, id, i.id) : null;
    if (desvio) {
      // Si contra él ha fallado, el daño contra el otro no se ha tirado: se tira aparte, sin enseñarlo
      if (!impacta) for (const { t, tipo } of tirarDanos([...d.danos, ...extrasDano], false, 'daño')) bruto.push({ ...(tipo ? { tipo } : {}), base: Math.max(0, total(t)), normal: Math.max(0, total(t)) });
      const x = prepararDesvio(e, det, { ...desvio, alcance: d.alcance, cac: d.cac, magico, plateada: d.plateada, bruto, mas: !!h.ataque?.impacto?.length || !!s?.soloSiImpacta || alImpactar.some((y) => y.condicion) }, generar);
      if (x) det.desvio = x;
    }
    // 5. La salvación
    if (s && (!s.soloSiImpacta || impacta) && pedirSalv) {
      // Cada uno tira la suya con su botón (salvacionesPendientes.ts): el daño se tira ya y cada rama queda calculada
      const partes = s.danos?.length ? s.danos : !d.ataque && d.danos.length ? d.danos : [];
      const tiradasS = partes.length ? danosContra(id, partes, false) : [];
      const evade = s.alSuperar === 'mitad' && evasionDe(e, id, s.car);
      const baseSi = (supera: boolean) => {
        const bases = quitarMitad(tiradasS.map(({ t }) => Math.max(0, total(t))), supera, s.alSuperar, evade);
        return tiradasS.map(({ tipo }, k) => ({ ...(tipo ? { tipo } : {}), base: bases[k] }));
      };
      const danoSi = (supera: boolean) => baseSi(supera).reduce((n, p) => n + ajustarDano(objetivo, p.base, p.tipo, true).dano, 0);
      const inmune = s.condicion && (objetivo.inmuneCondiciones ?? []).includes(condicionDe(s.condicion) ?? s.condicion);
      res(id).pendiente = {
        tipo: 'salvacion', car: s.car, cd: s.cd,
        falla: {
          ...(tiradasS.length ? { dano: danoSi(false), partes: baseSi(false) } : {}),
          ...(s.condicion && !inmune ? { condiciones: { anadir: [s.condicion], detalle: { origen: i.id, fuente: nombre, desde: 0, ...(h.ataque?.salvacion?.escapeCd ? { escapeCd: h.ataque.salvacion.escapeCd } : {}), ...lapso(s) } } } : {}),
          cambios: [...(evade ? ['Evasión'] : []), ...(s.condicion ? [inmune ? `Inmune a ${s.condicion}` : `Queda ${s.condicion}`] : []), ...(s.alFallar ? [s.alFallar] : [])],
        },
        supera: { ...(tiradasS.length ? { dano: danoSi(true), partes: baseSi(true) } : {}), ...(evade ? { cambios: ['Evasión'] } : {}) },
      };
    } else if (s && (!s.soloSiImpacta || impacta)) {
      const st = tirarSalvacion(e, id, s.car, s.cd, `Salvación de ${ABREV_CAR[s.car]} · ${nombre} (CD ${s.cd})`, generar, undefined,
        ventajaContraCondicion(e, id, s.condicion ? [s.condicion] : [], (s.danos ?? []).map((x) => x.tipo)));
      if (st) {
        plan.dados.push(st.tirada);
        res(id).salvacion = salvacionDeTirada(st.tirada, s.car, s.cd);
        const partes = s.danos?.length ? s.danos : !d.ataque && d.danos.length ? d.danos : [];
        if (partes.length) {
          let suma = 0;
          const tiradasD = danosContra(id, partes, false);
          const evade = s.alSuperar === 'mitad' && evasionDe(e, id, s.car);
          const bases = quitarMitad(tiradasD.map(({ t }) => Math.max(0, total(t))), st.supera, s.alSuperar, evade);
          for (const [k, { tipo }] of tiradasD.entries()) {
            // Lo que pide salvación no es un ataque: la resistencia «de ataques no mágicos» no la para
            // [5e] Evasión (el aliento de un dragón, con salvación de Destreza a mitad): nada si la supera, la mitad si no
            const base = bases[k];
            const aj = ajustarDano(objetivo, base, tipo, true);
            (s.soloSiImpacta && d.ataque !== undefined ? det.impacto : det.otro).push(parteGolpe(base, aj.dano, tipo, true));
            if (det.normal && s.soloSiImpacta) det.normal.push(parteGolpe(base, aj.dano, tipo, true));
            if (evade && !evasionAnotada.has(id)) { evasionAnotada.add(id); res(id).cambios.push('Evasión'); }
            suma += aj.dano;
            if (aj.defensa) res(id).cambios.push(`${aj.defensa === 'inmune' ? 'Inmune' : aj.defensa === 'resistente' ? 'Resiste' : 'Vulnerable'} al ${tipo ?? 'daño'}`);
          }
          sumarDano(id, suma);
          curarse(id, s.soloSiImpacta && d.ataque !== undefined ? det.impacto : det.otro);
        }
        if (!st.supera && s.condicion) ponerEstado(id, s.condicion, nombre, undefined, !!s.soloSiImpacta && d.ataque !== undefined, h.ataque?.salvacion?.escapeCd, lapso(s));
        if (!st.supera && s.alFallar) res(id).cambios.push(s.alFallar);
      }
    }
  }

  /** Lo que dura la condición de una salvación y si se repite. */
  function lapso(s: NonNullable<DatosAccionCriatura['salvacion']>) {
    return { ...(s.duracion ? { duracion: conTurno(s.duracion, e) } : {}), ...(s.repite ? { salvacion: { car: s.car, cd: s.cd, cuando: 'fin' as const } } : {}) };
  }

  function ponerEstado(id: string, condicion: string, fuente: string, salv?: { car: Caracteristica; cd: number }, deImpacto = false, escapeCd?: number, dura: ReturnType<typeof lapso> = {}) {
    const a = actorDe(e, id);
    if (!a) return;
    const clave = condicionDe(condicion) ?? condicion;
    if ((a.inmuneCondiciones ?? []).includes(clave)) { res(id).cambios.push(`Inmune a ${condicion}`); return; }
    if (salv) {
      const st = tirarSalvacion(e, id, salv.car, salv.cd, `Salvación de ${ABREV_CAR[salv.car]} · ${fuente} (CD ${salv.cd})`, generar, undefined, ventajaContraCondicion(e, id, [condicion]));
      if (st) { plan.dados.push(st.tirada); if (st.supera) { res(id).cambios.push(`Se libra de ${condicion}`); return; } }
    }
    plan.estados.push({ actorId: id, condicion, fuente, ...(deImpacto ? { deImpacto: true } : {}), ...(escapeCd ? { escapeCd } : {}), ...dura });
    res(id).cambios.push(`Queda ${condicion}`);
  }

  // 7. Lo que baja la vida de cada uno (y la concentración de quien la tenga)
  for (const [id, n] of danoA) {
    const a = actorDe(e, id)!;
    const despues = Math.max(0, a.pvActual - Math.max(0, n - colchon(a)));
    const conc = cdPorDano(e, id, n - pvGuarda(a));
    golpes.push({ personajeId: id, nombre: nombreDe(e, id), n, pvAntes: a.pvActual, pvDespues: despues, pvMax: a.pvMax, ...(conc ? { concentracion: conc } : {}) });
    if (n > 0) plan.danos.push({ actorId: id, n, ...tiposEn(plan.detalle, id), ...(plan.detalle.some((d) => d.actorId === id && esCritico(d)) ? { critico: true as const } : {}) });
  }
  // Una acción sin nada que resolver (un rugido, una orden): solo se anuncia y gasta lo suyo
  plan.tarjeta.objetivos = [...resultados.values()];
  if (golpes.length) plan.tarjeta.golpes = golpes;
  const atacados = ataquesDe(plan.detalle);
  if (atacados.length) plan.tarjeta.ataques = atacados;
  const s = d.salvacion ?? salvaEmbestida;
  if (s) plan.tarjeta.salvacion = { car: s.car, cd: s.cd, exito: s.alSuperar === 'mitad' ? 'mitad de daño' : 'no le afecta', ...(s.alFallar ? { alFallar: s.alFallar } : {}), ...(s.soloSiImpacta ? { soloSiImpacta: true } : {}) };
  const nombres = plan.tarjeta.objetivos.map((x) => x.nombre);
  plan.texto = `${i.nombre}: ${nombre}${nombres.length ? ` → ${nombres.join(', ')}` : ''}`;
  return { ok: true, plan };
}

/** A quién ha atacado y si le da, para quien pueda contraatacar (contraataque.ts). */
const ataquesDe = (detalle: readonly DetalleGolpe[]) => detalle.flatMap((d) => (d.ataque ? [{ actorId: d.actorId, impacta: d.impacta, cac: !d.ataque.distancia }] : []));

/** El d20 que cuenta (con ventaja, el mayor; con desventaja, el menor). */
function natural(t: Tirada): number | null {
  const d20 = t.dados.filter((x) => x.tipo === 'd20').map((x) => x.valor);
  if (!d20.length) return null;
  return t.modo === 'ventaja' ? Math.max(...d20) : t.modo === 'desventaja' ? Math.min(...d20) : d20[0];
}

/** [2024] Blade Ward: «Whenever a creature makes an attack roll against you before the spell ends, the attacker subtracts 1d4 from the attack roll». */
const restaAQuienAtaca = (a: { efectos: EfectoTemporal[] }): ModActivo[] =>
  a.efectos.flatMap((ef) => (ef.modificadores.some((m) => /^Quien te ataque resta 1d4/.test(m.texto ?? '')) ? [{ objetivo: 'ataque' as const, dado: '-1d4', origen: ef.nombre, objetoId: ef.id }] : []));

/** Apunta lo que solo vale una vez por turno (Martial Advantage, Sneak Attack). */
function marcarUnaVez(e: Estado, plan: PlanAtaqueCriatura): Estado {
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (turno === undefined || !plan.unaVez?.length) return e;
  return conInstancia(e, plan.instanciaId, (x) => ({ ...x, turnoHecho: { ...x.turnoHecho, ...Object.fromEntries(plan.unaVez!.map((id) => [`extra:${id}`, turno])) } }));
}

const sinDobles = (e0: Estado, plan: PlanAtaqueCriatura, e = marcarUnaVez(e0, plan)) => (plan.devueltos ?? []).reduce(gastarRepresalia, Object.entries(plan.dobles ?? {}).reduce((r, [id, n]) => romperDobles(r, id, n), e));

/** Lo que era para «su siguiente ataque» o «el siguiente contra él» se gasta con este (trasGolpe.ts). */
const alAtacar = (e: Estado, id: string, entrada: EntradaRegistro): Estado => {
  const l = entrada.tipo === 'lanzamiento' ? entrada.lanzamiento.ataques : undefined;
  return l?.length ? trasAtacar(e, id, l.map((x) => x.actorId)) : e;
};

/** Aplica el ataque preparado: gasta su coste, baja la vida, pone los estados y deja la tarjeta. Falla si ya no puede. */
export function aplicarAtaqueCriatura(e: Estado, plan: PlanAtaqueCriatura, entrada: EntradaRegistro): Estado {
  if ((e.registro ?? []).some((x) => x.id === entrada.id)) return e;
  const i = instancia(e, plan.instanciaId);
  const h = i && habilidadDePlan(plantillaDe(e, i), plan);
  if (!i || !h) throw new Error('Esa criatura o su acción ya no están');
  const m = plan.rafaga ? null : motivoNoPuede(e, i, h);
  if (m) throw new Error(m);
  if (plan.rafaga) {
    // Lo que estalla al morir sale una vez por muerte; otra ventana puede haberlo sacado ya
    const alMorir = leerRafaga({ ...h, tipo: 'rasgo' })?.cuando === 'morir';
    if (alMorir && i.explota !== h.id) return e;
    const sin = alMorir ? conInstancia(e, i.id, (x) => { const { explota: _x, ...resto } = x; return resto; }) : e;
    return anotar(aplicarResultado(sin, i.id, plan.danos, plan.curas, plan.estados, entrada.fecha), entrada);
  }
  const r = aplicarResultado(sinDobles(alAtacar(gastarCoste(e, i, h), i.id, entrada), plan), plan.instanciaId, plan.danos, plan.curas, plan.estados, entrada.fecha);
  return anotar(usarInvisible(r, i.id, h), entrada);
}

/** Baja la vida, cura y pone los estados (el daño ya lleva contadas sus defensas: se aplica tal cual). */
function aplicarResultado(e: Estado, instanciaId: string, danos: readonly { actorId: string; n: number; critico?: true; tipos?: string[] }[], curas: readonly { actorId: string; n: number }[], estados: readonly EstadoGolpe[], desde: number): Estado {
  let r = e;
  for (const { actorId, n, critico, tipos } of danos) if (actorDe(r, actorId)) r = danarAjustado(r, actorId, n, !!critico, tipos);
  for (const { actorId, n } of curas) if (actorDe(r, actorId)) r = curarActor(r, actorId, n);
  for (const { actorId, condicion, fuente, escapeCd, duracion, salvacion } of estados) {
    if (actorDe(r, actorId)) r = cambiarCondicionesActor(r, actorId, { anadir: [condicion], detalle: { origen: instanciaId, fuente, desde, ...(escapeCd ? { escapeCd } : {}), ...(duracion ? { duracion } : {}), ...(salvacion ? { salvacion } : {}) } });
  }
  return r;
}

/**
 * Ventana de respuesta (ventanaRespuesta.ts): gasta lo que cuesta y deja la tarjeta en el registro esperando las
 * reacciones de `quienes` hasta `hasta`, sin tocar todavía la vida ni los estados de nadie.
 */
export function anunciarAtaqueCriatura(e: Estado, plan: PlanAtaqueCriatura, entrada: EntradaRegistro, hasta: number, quienes: EsperaRespuesta['quienes'], alMaster = false): Estado {
  if ((e.registro ?? []).some((x) => x.id === entrada.id)) return e;
  if (entrada.tipo !== 'lanzamiento') throw new Error('La tarjeta del ataque no es válida');
  const i = instancia(e, plan.instanciaId);
  const h = i && habilidadDePlan(plantillaDe(e, i), plan);
  if (!i || !h) throw new Error('Esa criatura o su acción ya no están');
  const m = plan.rafaga ? null : motivoNoPuede(e, i, h);
  if (m) throw new Error(m);
  const espera: EsperaRespuesta = { hasta, quienes, respuestas: {}, atacanteId: plan.instanciaId, detalle: plan.detalle, estados: plan.estados, curas: plan.curas, ...(alMaster ? { alMaster: true as const } : {}) };
  // Las filas de daño aún no van en la tarjeta: mientras espera, la tarjeta las calcula de `espera` (lo que pasará si
  // nadie hace nada); al resolver se ponen las de verdad, sumadas a las de las salvaciones que se tiren mientras
  const { golpes: _g, ...sinGolpes } = entrada.lanzamiento;
  return anotar(sinDobles(alAtacar(gastarCoste(e, i, h), i.id, entrada), plan), { ...entrada, lanzamiento: { ...sinGolpes, espera } });
}

/**
 * Aplica el golpe que esperaba (con lo que hayan cambiado las reacciones) y deja la tarjeta como cualquier otra. Si ya
 * no espera (otro navegador lo resolvió antes), no hace nada: es repetible.
 */
export function resolverAtaqueCriatura(e: Estado, entradaId: string): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!x || x.tipo !== 'lanzamiento' || !x.lanzamiento.espera) return e;
  const w = x.lanzamiento.espera;
  // Si mientras tanto alguien ya tiró su salvación pendiente (salvacionesPendientes.ts), su fila de daño se suma
  const previos = x.lanzamiento.golpes ?? [];
  const nuevos = golpesDe(e, w.atacanteId, w.detalle);
  const golpes = [
    ...previos.filter((g) => !nuevos.some((n) => n.personajeId === g.personajeId)),
    ...nuevos.map((n) => { const p = previos.find((g) => g.personajeId === n.personajeId); return p ? { ...n, n: n.n + p.n } : n; }),
  ];
  const r = aplicarResultado(e, w.atacanteId, danosDe(w.atacanteId, w.detalle), w.curas, estadosDe(w.estados, w.detalle), x.fecha);
  const { espera: _w, golpes: _g, ...resto0 } = x.lanzamiento;
  // La salvación que solo pide el impacto ya no toca si una reacción lo ha hecho fallar
  const libre = (id: string) => !!resto0.salvacion?.soloSiImpacta && w.detalle.some((d) => d.actorId === id && d.ataque && !d.impacta);
  const resto = { ...resto0, objetivos: resto0.objetivos.map((o) => { if (!o.pendiente || !libre(o.personajeId)) return o; const { pendiente: _p, ...sin } = o; return sin; }) };
  const ataques = ataquesDe(w.detalle);
  const tarjeta: TarjetaLanzamiento = { ...resto, ...(golpes.length ? { golpes } : {}), ...(ataques.length ? { ataques } : {}) };
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId ? { ...x, lanzamiento: tarjeta } : y)) };
}

// ── Pasivas manuales y reponer ─────────────────────────────────────

const conInstancia = (e: Estado, id: string, f: (i: Instancia) => Instancia): Estado => {
  if (!instancia(e, id)) throw new Error('Esa criatura ya no está en la mesa');
  return { ...e, instancias: (e.instancias ?? []).map((x) => (x.id === id ? f(x) : x)) };
};

/**
 * Enciende o apaga una pasiva de activación manual (el Máster decide cuándo cuenta: «Furia», «Forma de niebla»): se
 * pone como un efecto de la instancia, con sus modificadores, hasta que se apague.
 */
export function encenderPasiva(e: Estado, instanciaId: string, habilidadId: string, encendida: boolean, _fecha?: number): Estado {
  const i = instancia(e, instanciaId);
  const h = i && plantillaDe(e, i)?.habilidades.find((x) => x.id === habilidadId);
  if (!i || !h) throw new Error('Esa pasiva ya no está en su ficha');
  const id = idPasiva(h);
  const sin = (i.efectos ?? []).filter((x) => x.id !== id);
  if (!encendida && sin.length === (i.efectos ?? []).length) return e;
  if (encendida && sin.length !== (i.efectos ?? []).length) return e;
  const efectos = encendida ? [...sin, { ...efectoDePasiva(h), id }] : sin;
  return conInstancia(e, instanciaId, (x) => { const { efectos: _e, ...resto } = x; return efectos.length ? { ...resto, efectos } : resto; });
}

/** Le devuelve sus espacios de conjuro, sus usos, sus recargas y sus acciones legendarias. */
export function reponerCriatura(e: Estado, instanciaId: string): Estado {
  return conInstancia(e, instanciaId, (x) => {
    const { espaciosGastados: _g, usosGastados: _u, recargando: _r, legendarias, ...resto } = x;
    const leg = legendarias?.max !== undefined ? { legendarias: { max: legendarias.max } } : {};
    return { ...resto, ...leg };
  });
}
